import { api, demoMod } from '../api.js';
import { esc, IKON, konus } from '../ui.js';

export default {
  async render(kok, app) {
    kok.innerHTML = `
      <header class="ust">
        <div><h1>Başarılar</h1><p>Rozetler, haftalık özet ve hatırlatıcılar</p></div>
        <span class="bosluk"></span>
        <button class="ikon-btn" data-git="/ayarlar" aria-label="Ayarlar">${IKON.ayar}</button>
      </header>
      <div id="icerik"><div class="yukleniyor"><div class="donen"></div></div></div>`;
    const icerik = kok.querySelector('#icerik');

    let b;
    try {
      b = await api.basarilar(app.profil);
    } catch (e) {
      icerik.innerHTML = `<div class="hata-kutu">${esc(e.message)}</div>`;
      return;
    }

    const h = b.hafta;
    const kazanilan = b.rozetler.filter((r) => r.kazanildi).length;
    const bil = b.bildirim || {};

    icerik.innerHTML = `
      <section class="kart ortak">
        <div class="bolum-baslik" style="margin:0"><span class="soluk kucuk">Bu hafta</span><span class="soluk kucuk">son 7 gün</span></div>
        <div class="hafta-ozet">
          <div><b>${h.tamGun}/7</b><span>tam gün</span></div>
          <div><b>${h.okumaDk}</b><span>dk okuma</span></div>
          <div><b>${h.dogruluk === null ? '—' : '%' + h.dogruluk}</b><span>sesli doğruluk</span></div>
        </div>
        ${h.wpmFark ? `<p class="soluk kucuk" style="text-align:center;margin-top:8px">Sesli okuma hızın geçen haftaya göre ${h.wpmFark > 0 ? '+' : ''}${h.wpmFark} kelime/dk</p>` : ''}
      </section>

      <div class="bolum">
        <div class="bolum-baslik"><h2>Rozetler</h2><span>${kazanilan} / ${b.rozetler.length}</span></div>
        <div class="kart rozetler">
          ${b.rozetler.map((r) => `<div class="rozet ${r.kazanildi ? '' : 'kilitli'}"><i>${esc(r.simge)}</i>${esc(r.ad)}</div>`).join('')}
        </div>
      </div>

      <div class="bolum">
        <div class="bolum-baslik"><h2>Kelime defteri</h2><span>son 60 gün</span></div>
        <div class="kart" style="padding:4px 14px">
          ${b.kelimeDefteri.length ? b.kelimeDefteri.slice(0, 10).map((z) => `<div class="kelime-satir"><span>${esc(z.kelime)}</span>
            <span class="sag">${z.sayi} kez<button class="oynat" data-kelime="${esc(z.kelime)}" aria-label="Dinle">${IKON.oynat}</button></span></div>`).join('')
            : '<p class="bos">Zorlandığın kelimeler burada birikecek.</p>'}
        </div>
        ${b.kelimeDefteri.length >= 3 ? '<div class="btn-satir"><button class="btn ikincil" data-act="pratik">Bu kelimelerle pratik yap</button></div>' : ''}
      </div>

      <div class="bolum">
        <div class="bolum-baslik"><h2>Toplam</h2></div>
        <div class="ozet">
          <div class="kart"><b>${b.toplam.okumaDk.toLocaleString('tr-TR')} dk</b><span>kitap okuma</span></div>
          <div class="kart"><b>${b.toplam.nefesDk.toLocaleString('tr-TR')} dk</b><span>nefes egzersizi</span></div>
          <div class="kart"><b>${b.toplam.sesliKontrol}</b><span>sesli kontrol</span></div>
          <div class="kart"><b>${b.toplam.dogruKelime.toLocaleString('tr-TR')}</b><span>doğru okunan kelime</span></div>
        </div>
      </div>

      <div class="bolum">
        <div class="bolum-baslik"><h2>Hatırlatıcılar</h2></div>
        <div class="kart">
          ${demoMod ? '<p class="soluk">Demo modunda bildirim gönderilmez.</p>'
            : bil.konu ? `<p>Bildirimler açık. Telefonundaki <b>ntfy</b> uygulamasında <code class="konu">${esc(bil.konu)}</code> konusuna abone ol.</p>
              <p class="soluk kucuk" style="margin-top:8px">Nefes ${esc(bil.nefesSaat)}:00 · Okuma ${esc(bil.okumaSaat)}:00 · Son uyarı ${esc(bil.sonSaat)}:00. Saatler Google E-Tablolar'daki Ayarlar sayfasından değiştirilir.</p>`
            : '<p class="soluk">Bildirimler henüz ayarlanmadı. Kurulum rehberindeki "Bildirimler" adımını izleyin.</p>'}
        </div>
      </div>`;

    kok.onclick = (e) => {
      const k = e.target.closest('[data-kelime]');
      if (k) return konus(k.dataset.kelime);
      if (e.target.closest('[data-act="pratik"]')) {
        app.oturum.okuma = {
          metinId: 'pratik', baslik: 'Kelime pratiği', alt: 'Zorlandığın kelimeler',
          metin: b.kelimeDefteri.slice(0, 12).map((z) => z.kelime).join(' '),
        };
        app.git('/okuma/seans');
      }
    };
  },
};
