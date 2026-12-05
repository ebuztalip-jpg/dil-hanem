import { api } from '../api.js';
import { esc, konus, IKON } from '../ui.js';
import { cizgiGrafik, cubukGrafik, takvim } from '../lib/grafik.js';

export default {
  async render(kok, app) {
    const d = { gun: 30, kim: 'ben', veri: {} };

    kok.innerHTML = `
      <header class="ust"><div><h1>İstatistik</h1><p>Zaman içindeki gelişim</p></div></header>
      <div class="segment" data-grup="gun">
        ${[7, 30, 90].map((g) => `<button class="cip ${g === d.gun ? 'secili' : ''}" data-gun="${g}">${g} gün</button>`).join('')}
      </div>
      <div class="segment" data-grup="kim" style="margin-top:8px">
        <button class="cip secili" data-kim="ben">Ben</button>
        <button class="cip" data-kim="partner">Partnerim</button>
        <button class="cip" data-kim="ikimiz">İkimiz</button>
      </div>
      <div id="icerik"><div class="yukleniyor"><div class="donen"></div></div></div>`;

    const icerik = kok.querySelector('#icerik');
    const sayac = app.sayac;

    const ciz = () => {
      if (app.sayac !== sayac) return;
      const v = d.veri[d.gun];
      const durum = app.durum;
      if (!v || !durum) return;
      const ben = app.ben(durum), es = app.partner(durum);
      const kisiler = d.kim === 'ben' ? [ben] : d.kim === 'partner' ? [es] : [ben, es];
      const secili = kisiler.filter(Boolean);
      const renk = (k) => k.renk || 'var(--a1)';
      const veriK = (k) => v.kisiler[k.userId];

      let ozet;
      if (secili.length === 1) {
        const o = veriK(secili[0]).ozet;
        ozet = [[o.seri + ' gün', 'Mevcut seri'], [o.rekor + ' gün', 'En uzun seri'], [o.okumaDk + ' dk', `Okuma (${d.gun} gün)`], [o.ortDogruluk === null ? '—' : '%' + o.ortDogruluk, 'Sesli kontrol doğruluğu']];
      } else {
        const dog = secili.map((k) => veriK(k).ozet.ortDogruluk).filter((x) => x !== null);
        ozet = [[v.ortak.seri + ' gün', 'Ortak seri'], [v.ortak.rekor + ' gün', 'Ortak rekor'],
          [secili.reduce((a, k) => a + veriK(k).ozet.okumaDk, 0) + ' dk', `Toplam okuma (${d.gun} gün)`],
          [dog.length ? '%' + Math.round(dog.reduce((a, b) => a + b, 0) / dog.length) : '—', 'Sesli kontrol doğruluğu']];
      }
      const seri = (alan) => secili.map((k) => ({ ad: k.ad, renk: renk(k), degerler: veriK(k)[alan] }));
      const lejant = secili.length > 1 ? `<div class="seri-lejant">${secili.map((k) => `<span><i style="background:${esc(renk(k))}"></i>${esc(k.ad)}</span>`).join('')}</div>` : '';
      const takvimVeri = secili.length === 1 ? veriK(secili[0]).takvim : v.ortak.takvim;

      icerik.innerHTML = `
        <div class="ozet bolum">${ozet.map(([b, s]) => `<div class="kart"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</div>

        <div class="bolum kart">
          <div class="bolum-baslik"><h2>Okuma süresi</h2>${lejant || '<span>dakika</span>'}</div>
          ${cubukGrafik({ tarihler: v.tarihler, seriler: seri('okumaDk') })}
        </div>
        <div class="bolum kart">
          <div class="bolum-baslik"><h2>Nefes süresi</h2><span>dakika</span></div>
          ${cubukGrafik({ tarihler: v.tarihler, seriler: seri('nefesDk') })}
        </div>
        <div class="bolum kart">
          <div class="bolum-baslik"><h2>Sesli kontrol doğruluğu</h2><span>%</span></div>
          ${cizgiGrafik({ tarihler: v.tarihler, seriler: seri('dogruluk'), birim: '%', max: 100 })}
        </div>
        <div class="bolum kart">
          <div class="bolum-baslik"><h2>Sesli okuma hızı</h2><span>kelime/dk</span></div>
          ${cizgiGrafik({ tarihler: v.tarihler, seriler: seri('wpm') })}
        </div>
        <div class="bolum kart">
          <div class="bolum-baslik"><h2>Tamamlama takvimi</h2><span>son 12 hafta</span></div>
          ${takvim(takvimVeri, secili.length === 1 ? renk(secili[0]) : 'var(--a1)')}
          <div class="lejant" style="justify-content:flex-start"><span class="l-soluk">boş</span><span class="l-a1" style="opacity:.5">tek görev</span><span class="l-a1">tam gün</span></div>
        </div>
        <div class="bolum">
          <div class="bolum-baslik"><h2>En çok zorlanılan kelimeler</h2><span>${d.gun} gün</span></div>
          <div class="kart" style="padding:4px 14px">
            ${v.zorKelimeler.length ? v.zorKelimeler.map((z) => `<div class="kelime-satir"><span>${esc(z.kelime)}</span>
              <span class="sag">${z.sayi} kez<button class="oynat" data-kelime="${esc(z.kelime)}" aria-label="Dinle">${IKON.oynat}</button></span></div>`).join('') : '<p class="bos">Henüz hata kaydı yok.</p>'}
          </div>
        </div>`;
    };

    const yukle = async () => {
      if (!d.veri[d.gun]) {
        icerik.innerHTML = '<div class="yukleniyor"><div class="donen"></div></div>';
        try {
          if (!app.durum) await app.durumYenile();
          d.veri[d.gun] = await api.istatistik(d.gun);
        } catch (e) {
          icerik.innerHTML = `<div class="hata-kutu" style="margin-top:16px">${esc(e.message)}</div>`;
          return;
        }
      }
      ciz();
    };

    kok.onclick = (e) => {
      const g = e.target.closest('[data-gun]');
      const k = e.target.closest('[data-kim]');
      const s = e.target.closest('[data-kelime]');
      if (s) return konus(s.dataset.kelime);
      if (g) d.gun = Number(g.dataset.gun);
      else if (k) d.kim = k.dataset.kim;
      else return;
      for (const b of kok.querySelectorAll('[data-gun]')) b.classList.toggle('secili', Number(b.dataset.gun) === d.gun);
      for (const b of kok.querySelectorAll('[data-kim]')) b.classList.toggle('secili', b.dataset.kim === d.kim);
      yukle();
    };

    await yukle();
  },
};
