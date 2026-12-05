import { ayarlar, ayarYaz } from '../store.js';
import { esc } from '../ui.js';
import { DESENLER, desenBul, desenOzeti, donguSuresi } from '../lib/breath.js';
import { bugunIlerleme, hizliDugmeler, hizliEkle } from '../lib/hizli.js';

const SURELER = [1, 3, 5, 10, 15];
const ALANLAR = [
  ['al', 'Al', 2, 10],
  ['tut1', 'Tut', 0, 10],
  ['ver', 'Ver', 2, 12],
  ['tut2', 'Tut', 0, 10],
];

export default {
  render(kok, app) {
    const sayac = app.sayac;
    const ciz = () => {
      if (app.sayac !== sayac) return; // kullanıcı başka ekrana geçtiyse çizme
      const a = ayarlar();
      const ozelSecili = a.desen === 'ozel';
      kok.innerHTML = `
        <header class="ust"><div><h1>Nefes egzersizi</h1><p>Bir desen seç</p></div></header>
        ${bugunIlerleme(app.ben(), 'NEFES')}

        ${DESENLER.map((d) => {
          const dd = d.id === 'ozel' ? { ...d, ...a.ozel } : d;
          const secili = a.desen === d.id;
          return `<button class="satir ${secili ? 'secili' : ''}" data-desen="${d.id}">
            <span class="ana-metin">
              <b>${esc(d.ad)}${d.yeni ? '<span class="etiket-yeni">Yeni</span>' : ''}</b>
              <small>${d.id === 'ozel' && !secili ? 'Kendi ritmini ayarla' : esc(desenOzeti(dd)) + ' · ' + esc(d.not)}</small>
            </span>
            ${secili ? '<span class="tik">✓</span>' : `<span class="sag">${donguSuresi(dd)} sn</span>`}
          </button>`;
        }).join('')}

        ${ozelSecili ? `<div class="kart" style="margin-top:10px">
          ${ALANLAR.map(([k, ad, min, max]) => `
            <label class="kaydirici"><span>${ad}</span>
              <input type="range" min="${min}" max="${max}" value="${a.ozel[k]}" data-ozel="${k}">
              <b data-deger="${k}">${a.ozel[k]} sn</b></label>`).join('')}
        </div>` : ''}

        <div class="bolum">
          <div class="bolum-baslik"><h2>Süre</h2></div>
          <div class="cip-satir">
            ${SURELER.map((s) => `<button class="cip ${a.sureDk === s ? 'secili' : ''}" data-sure="${s}">${s} dk</button>`).join('')}
          </div>
        </div>

        <div class="bolum"><button class="btn ana" data-act="basla">Başla</button></div>

        <div class="bolum kart">
          <b>Uygulama dışında mı yaptın?</b>
          <p class="soluk kucuk" style="margin:2px 0 10px">Yaptığın süreyi doğrudan bugüne ekle.</p>
          ${hizliDugmeler('NEFES')}
        </div>`;
    };
    ciz();
    if (!app.durum) app.durumYenile().then(ciz).catch(() => {});

    kok.onclick = (e) => {
      const hizli = e.target.closest('[data-hizli]');
      if (hizli) {
        hizli.disabled = true;
        hizliEkle(app, 'NEFES', Number(hizli.dataset.dk), ciz).finally(() => (hizli.disabled = false));
        return;
      }
      const desen = e.target.closest('[data-desen]');
      const sure = e.target.closest('[data-sure]');
      if (desen) { ayarYaz({ desen: desen.dataset.desen }); ciz(); }
      else if (sure) { ayarYaz({ sureDk: Number(sure.dataset.sure) }); ciz(); }
      else if (e.target.closest('[data-act="basla"]')) {
        const a = ayarlar();
        app.oturum.nefes = { desen: desenBul(a.desen, a.ozel), sureDk: a.sureDk };
        app.git('/nefes/seans');
      }
    };

    kok.oninput = (e) => {
      const k = e.target.dataset.ozel;
      if (!k) return;
      const a = ayarlar();
      const ozel = { ...a.ozel, [k]: Number(e.target.value) };
      ayarYaz({ ozel });
      kok.querySelector(`[data-deger="${k}"]`).textContent = ozel[k] + ' sn';
      const secili = kok.querySelector('.satir.secili small');
      if (secili) secili.textContent = desenOzeti({ ...DESENLER[4], ...ozel }) + ' · Kendi ritmin';
    };
  },
};
