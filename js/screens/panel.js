import { api, demoMod } from '../api.js';
import { esc, basHarfler, halka, saatMetni, selamla, toast, IKON, dkMetni, sureMetni } from '../ui.js';
import { zamanlayici, gecenSn } from '../lib/zamanlayici.js';

const GUN_KISA = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'];
let oncekiPartner = null;

function kisiKarti(k, parla) {
  const adet = (k.nefes ? 1 : 0) + (k.okuma ? 1 : 0);
  const oran = (Math.min(1, k.nefesDk / k.nefesHedef) + Math.min(1, k.okumaDk / k.okumaHedef)) / 2;
  const renk = k.renk || 'var(--a1)';
  const gorev = (ad, tamam, dk, hedef) => `
    <div class="gorev ${tamam ? 'ok' : ''}"><span>${tamam ? '✓' : '○'} ${ad}</span><span>${dkMetni(dk)}/${hedef} dk</span></div>`;
  return `
    <div class="kart kisi ${parla ? 'parla' : ''}" style="--renk:${esc(renk)}">
      <div class="ad"><span class="avatar kucuk">${esc(basHarfler(k.ad))}</span>${esc(k.ad)}</div>
      ${halka(oran, adet === 2 ? 'var(--iyi)' : renk, adet + '/2')}
      ${gorev('Nefes', k.nefes, k.nefesDk, k.nefesHedef)}
      ${gorev('Okuma', k.okuma, k.okumaDk, k.okumaHedef)}
      <div class="seri">${k.seri} gün seri</div>
      <div class="soluk kucuk">Son: ${saatMetni(k.sonAktivite)}</div>
    </div>`;
}

function mesajMetni(m, d) {
  const kim = d.kullanicilar.find((k) => k.userId === m.kimden);
  const ad = kim ? kim.ad : 'Partnerin';
  return m.tur === 'durt'
    ? `<b>${esc(ad)}</b> seni dürttü: bugünkü görevlerini unutma.`
    : `<b>${esc(ad)}</b> seni tebrik etti. Böyle devam!`;
}

function zamanlayiciBandi() {
  const z = zamanlayici();
  if (!z) return '';
  const kalan = sureMetni(z.hedefSn - gecenSn(z));
  return `<button class="satir bant" data-git="/okuma/zamanlayici">
    <span class="satir-ikon">${IKON.saat}</span>
    <span class="ana-metin"><b>${z.calisiyor ? 'Okuma devam ediyor' : 'Okuma duraklatıldı'}</b>
      <small><span data-bant-kalan>${kalan}</span> kaldı${z.kitap ? ' · ' + esc(z.kitap) : ''}</small></span>
    <span class="sag">›</span></button>`;
}

export default {
  async render(kok, app) {
    const sayac = app.sayac;
    const ciz = (d) => {
      if (app.sayac !== sayac) return; // başka ekrana geçildiyse çizme
      const ben = app.ben(d);
      if (!ben) {
        kok.innerHTML = `<div class="hata-kutu">Seçili profil bulunamadı.</div>
          <div class="btn-satir"><button class="btn" data-git="/profil">Profil seç</button></div>`;
        return;
      }
      const es = app.partner(d);
      const parla = es && oncekiPartner && oncekiPartner.userId === es.userId &&
        ((es.nefes && !oncekiPartner.nefes) || (es.okuma && !oncekiPartner.okuma));
      oncekiPartner = es ? { userId: es.userId, nefes: es.nefes, okuma: es.okuma } : null;

      let sonraki;
      if (!ben.nefes) sonraki = '<button class="btn ana" data-git="/nefes">Nefese başla</button>';
      else if (!ben.okuma) sonraki = '<button class="btn ana" data-git="/okuma">Okumaya başla</button>';
      else sonraki = '<button class="btn ikincil" data-git="/okuma">Bugün tamam! Okumaya devam et</button>';

      const bekleyen = !ben.nefes && !ben.okuma ? 'İki görev bekliyor' : !ben.nefes ? 'Nefes bekliyor' : !ben.okuma ? 'Okuma bekliyor' : '';
      const partnerBtn = es
        ? es.nefes || es.okuma || es.nefesDk || es.okumaDk
          ? `<button class="btn" data-act="tebrik">${esc(es.ad)} için tebrik gönder</button>`
          : `<button class="btn" data-act="durt">${esc(es.ad)} için hatırlatma gönder</button>`
        : '';
      const kuyruk = api.kuyruk().length;

      kok.innerHTML = `
        <header class="ust">
          <div>
            <p class="selam">${selamla()}${demoMod ? '<span class="rozet-demo">Demo</span>' : ''}</p>
            <h1>${esc(ben.ad)}</h1>
          </div>
          <span class="bosluk"></span>
          <button class="avatar" style="--renk:${esc(ben.renk || 'var(--a1)')}" data-git="/ayarlar" aria-label="Ayarlar">${esc(basHarfler(ben.ad))}</button>
        </header>

        ${(d.mesajlar || []).slice(-2).map((m) => `<div class="mesaj">${mesajMetni(m, d)}</div>`).join('')}
        ${zamanlayiciBandi()}

        <section class="kart ortak">
          <div class="ust-satir">
            <span class="alev">${IKON.alev}</span>
            <div><div class="soluk kucuk">Ortak seri</div><div class="deger">${d.ortakSeri} gün</div></div>
            <span class="bosluk" style="flex:1"></span>
            <span class="soluk kucuk">Rekor ${d.ortakRekor}</span>
          </div>
          <div class="hafta">
            ${d.hafta.map((h) => `<div><i class="${h.tam ? 'dolu' : ''}"></i>${GUN_KISA[new Date(h.tarih + 'T12:00:00').getDay()]}</div>`).join('')}
          </div>
        </section>

        <div class="bolum">
          <div class="bolum-baslik"><h2>Bugün</h2>${bekleyen ? `<span class="uyari-yazi">${bekleyen}</span>` : '<span class="l-iyi">Günün tamam</span>'}</div>
          <div class="kisiler">
            ${kisiKarti(ben, false)}
            ${es ? kisiKarti(es, parla) : ''}
          </div>
        </div>

        <div class="bolum">
          ${sonraki}
          <div style="height:10px"></div>
          ${partnerBtn}
          ${kuyruk ? `<p class="bekleyen">${kuyruk} kayıt internet gelince gönderilecek.</p>` : ''}
        </div>`;
    };

    if (app.durum) ciz(app.durum);
    else kok.innerHTML = '<div class="yukleniyor"><div><div class="donen"></div>Durum yükleniyor…</div></div>';

    const yenile = async (sessiz) => {
      try {
        ciz(await app.durumYenile());
      } catch (e) {
        if (app.sayac !== sayac) return;
        if (!app.durum) {
          kok.innerHTML = `<div class="hata-kutu"><b>Durum alınamadı.</b><br>${esc(e.message)}</div>
            <div class="btn-satir"><button class="btn" data-act="yenile">Tekrar dene</button></div>`;
        } else if (!sessiz) {
          toast(e.message, 'hata');
        }
      }
    };
    await yenile(false);

    this.zamanlayici = setInterval(() => document.visibilityState === 'visible' && yenile(true), 30000);
    this.saniye = setInterval(() => {
      const el = kok.querySelector('[data-bant-kalan]');
      const z = zamanlayici();
      if (el && z) el.textContent = sureMetni(z.hedefSn - gecenSn(z));
    }, 1000);
    this.gorunum = () => document.visibilityState === 'visible' && yenile(true);
    document.addEventListener('visibilitychange', this.gorunum);

    kok.onclick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'yenile') return yenile(false);
      const es = app.partner();
      if (!es) return;
      b.disabled = true;
      try {
        await api.tebrik(app.profil, es.userId, b.dataset.act);
        toast(b.dataset.act === 'tebrik' ? 'Tebrik gönderildi' : 'Hatırlatma gönderildi');
      } catch (err) {
        toast(err.message, 'hata');
      }
      b.disabled = false;
    };
  },

  temizle() {
    clearInterval(this.zamanlayici);
    clearInterval(this.saniye);
    document.removeEventListener('visibilitychange', this.gorunum);
  },
};
