import { api } from '../api.js';
import { ayarlar, ayarYaz } from '../store.js';
import { esc, IKON, sureMetni } from '../ui.js';
import { konusmaDestekli } from '../lib/speech.js';
import { bugunIlerleme, hizliDugmeler, hizliEkle } from '../lib/hizli.js';
import { zamanlayici, gecenSn, zamanlayiciBaslat } from '../lib/zamanlayici.js';

const SEVIYE = { 1: 'Seviye 1 · Kolay', 2: 'Seviye 2 · Orta', 3: 'Seviye 3 · İleri' };
const SURELER = [10, 15, 20, 30, 45, 60];

function kelimeSayisi(t) {
  return String(t).split(/\s+/).filter(Boolean).length;
}

export default {
  async render(kok, app) {
    const sayac = app.sayac;
    let metinler = [];
    let sayfalar = [];

    const ciz = () => {
      if (app.sayac !== sayac) return;
      const a = ayarlar();
      const z = zamanlayici();
      kok.innerHTML = `
        <header class="ust"><div><h1>Kitap okuma</h1><p>Süreli oku, bir bölümünü sesli kontrol et</p></div></header>
        ${bugunIlerleme(app.ben(), 'OKUMA')}

        ${z ? `
        <button class="satir bant" data-git="/okuma/zamanlayici">
          <span class="satir-ikon">${IKON.saat}</span>
          <span class="ana-metin"><b>${z.calisiyor ? 'Okuma devam ediyor' : 'Okuma duraklatıldı'}</b>
            <small>${sureMetni(z.hedefSn - gecenSn(z))} kaldı${z.kitap ? ' · ' + esc(z.kitap) : ''}</small></span>
          <span class="sag">Aç ›</span>
        </button>` : `
        <div class="kart">
          <b>Süreli okuma</b>
          <p class="soluk kucuk" style="margin:2px 0 10px">Kitabını oku; süre dolunca otomatik kaydedilir.</p>
          <div class="cip-satir">
            ${SURELER.map((s) => `<button class="cip ${a.okumaSureDk === s ? 'secili' : ''}" data-sure="${s}">${s} dk</button>`).join('')}
          </div>
          <input class="alan" data-kitap placeholder="Kitap adı (isteğe bağlı)" value="${esc(a.kitapAdi)}" style="margin-top:10px">
          <div class="btn-satir" style="margin-top:12px"><button class="btn ana" data-act="basla">Okumaya başla</button></div>
        </div>`}

        <div class="kart">
          <b>Uygulama dışında mı okudun?</b>
          <p class="soluk kucuk" style="margin:2px 0 10px">Okuduğun süreyi doğrudan bugüne ekle.</p>
          ${hizliDugmeler('OKUMA')}
        </div>

        <div class="bolum">
          <div class="bolum-baslik"><h2>Sesli kontrol</h2></div>
          <p class="soluk kucuk" style="margin-bottom:10px">Bir bölümü yüksek sesle oku; uygulama hangi kelimeleri doğru, yanlış okuduğunu ya da atladığını göstersin. Parantez içleri isteğe bağlıdır.</p>
          ${konusmaDestekli ? '' : '<div class="uyari-kutu">Bu tarayıcı konuşma tanımayı desteklemiyor. Android\'de Chrome, iPhone\'da Safari ile açın.</div>'}
          <button class="satir" data-git="/kitap">
            <span class="satir-ikon">${IKON.kamera}</span>
            <span class="ana-metin"><b>Kitaptan sayfa çek</b><small>Bir ya da birkaç sayfanın fotoğrafını çek</small></span>
            <span class="sag">›</span>
          </button>
          <div id="kitaplik"></div>
          <details class="metin-listesi" ${metinler.length ? '' : ''}>
            <summary>Hazır metinler</summary>
            <div id="metinler"><div class="yukleniyor" style="min-height:80px"><div class="donen"></div></div></div>
          </details>
        </div>`;
      metinleriCiz();
      kitapligiCiz();
    };

    const metinleriCiz = () => {
      const alan = kok.querySelector('#metinler');
      if (!alan || !metinler.length) return;
      const gruplar = {};
      for (const m of metinler) (gruplar[m.seviye] = gruplar[m.seviye] || []).push(m);
      alan.innerHTML = `<div class="cip-satir" style="margin:10px 0"><button class="cip" data-act="rastgele">Rastgele seç</button></div>` +
        Object.keys(gruplar).sort().map((s) => `
        <p class="soluk kucuk" style="margin:12px 0 8px">${SEVIYE[s] || 'Seviye ' + esc(s)}</p>
        ${gruplar[s].map((m) => `<button class="satir" data-metin="${esc(m.metinId)}">
          <span class="ana-metin"><b>${esc(m.baslik)}</b><small>${esc(m.icerik)}</small></span>
          <span class="sag">${kelimeSayisi(m.icerik)} kelime</span>
        </button>`).join('')}`).join('');
    };

    const kitapligiCiz = () => {
      const alan = kok.querySelector('#kitaplik');
      if (!alan || !sayfalar.length) return;
      alan.innerHTML = `<p class="soluk kucuk" style="margin:14px 0 8px">Kitaplığım · daha önce çektiğin bölümler</p>
        ${sayfalar.slice(0, 5).map((s) => `<button class="satir" data-sayfa="${esc(s.sayfaId)}">
          <span class="satir-ikon">${IKON.kitap}</span>
          <span class="ana-metin"><b>${esc(s.kitap || 'Kitap bölümü')}${s.sayfa ? ' · s. ' + esc(s.sayfa) : ''}</b><small>${esc(s.metin)}</small></span>
        </button>`).join('')}`;
    };

    const sesliBasla = (o) => {
      app.oturum.okuma = o;
      app.git('/okuma/seans');
    };

    kok.onclick = (e) => {
      const hizli = e.target.closest('[data-hizli]');
      if (hizli) {
        hizli.disabled = true;
        hizliEkle(app, 'OKUMA', Number(hizli.dataset.dk), ciz).finally(() => (hizli.disabled = false));
        return;
      }
      const sure = e.target.closest('[data-sure]');
      if (sure) {
        ayarYaz({ okumaSureDk: Number(sure.dataset.sure), kitapAdi: kok.querySelector('[data-kitap]').value.trim() });
        return ciz();
      }
      if (e.target.closest('[data-act="basla"]')) {
        const kitap = kok.querySelector('[data-kitap]').value.trim();
        ayarYaz({ kitapAdi: kitap });
        zamanlayiciBaslat(ayarlar().okumaSureDk, kitap);
        return app.git('/okuma/zamanlayici');
      }
      const m = e.target.closest('[data-metin]');
      const k = e.target.closest('[data-sayfa]');
      if (m) {
        const x = metinler.find((y) => y.metinId === m.dataset.metin);
        if (x) sesliBasla({ metinId: x.metinId, baslik: x.baslik, alt: SEVIYE[x.seviye] || '', metin: x.icerik });
      } else if (k) {
        const s = sayfalar.find((y) => y.sayfaId === k.dataset.sayfa);
        if (s) sesliBasla({ metinId: 'kitap-' + s.sayfaId, baslik: s.kitap || 'Kitap bölümü', alt: s.sayfa ? 'Sayfa ' + s.sayfa : 'Kitaplığım', metin: s.metin });
      } else if (e.target.closest('[data-act="rastgele"]') && metinler.length) {
        const x = metinler[Math.floor(Math.random() * metinler.length)];
        sesliBasla({ metinId: x.metinId, baslik: x.baslik, alt: SEVIYE[x.seviye] || '', metin: x.icerik });
      }
    };

    ciz();
    if (!app.durum) app.durumYenile().then(ciz).catch(() => {});
    api.kitaplik(app.profil).then((k) => { sayfalar = k || []; if (app.sayac === sayac) kitapligiCiz(); });
    try {
      metinler = await api.metinler();
      if (app.sayac === sayac) metinleriCiz();
    } catch (e) {
      const alan = kok.querySelector('#metinler');
      if (alan && app.sayac === sayac) alan.innerHTML = `<div class="hata-kutu">${esc(e.message)}</div>`;
    }
  },
};
