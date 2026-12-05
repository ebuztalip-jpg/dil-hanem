import { api, yeniId } from '../api.js';
import { ayarlar, ayarYaz } from '../store.js';
import { esc, IKON, toast } from '../ui.js';
import { gorseliHazirla, sayfalariTani } from '../lib/ocr.js';
import { zamanlayici } from '../lib/zamanlayici.js';

const EN_FAZLA = 8;
const KOSELER = '<span class="kose k1"></span><span class="kose k2"></span><span class="kose k3"></span><span class="kose k4"></span>';

// Parantez içlerini soluk göster (okunması isteğe bağlı).
function paragrafHtml(metin) {
  return esc(metin).replace(/\([^)]*\)|\[[^\]]*\]/g, (m) => `<span class="ops">${m}</span>`);
}

function kelimeSay(t) {
  return String(t).split(/\s+/).filter(Boolean).length;
}

export default {
  render(kok, app) {
    const sayac = app.sayac;
    // Taslak, ekranlar arasında gidip gelirken kaybolmasın diye uygulama belleğinde tutulur.
    const d = app.oturum.kitapTaslak || (app.oturum.kitapTaslak = { asama: 'sayfalar', gorseller: [], sonuc: null, secili: [], ilerleme: 0, yazi: '' });
    if (d.asama === 'isleniyor') d.asama = 'sayfalar';

    const baslik = (alt) => `
      <header class="ust">
        <button class="ikon-btn" data-geri aria-label="Geri">${IKON.geri}</button>
        <div><h1>Kitaptan oku</h1><p>${alt}</p></div>
      </header>`;

    const dosyaDugmeleri = (ana) => `
      <div class="btn-satir">
        <label class="btn">${IKON.galeri}Galeri<input type="file" accept="image/*" multiple data-dosya hidden></label>
        <label class="btn ${ana ? 'ana' : 'ikincil'}">${IKON.kamera}${ana ? 'Fotoğraf çek' : 'Sayfa çek'}<input type="file" accept="image/*" capture="environment" data-dosya hidden></label>
      </div>`;

    const ciz = () => {
      if (app.sayac !== sayac) return;
      if (d.asama === 'sayfalar' && !d.gorseller.length) {
        kok.innerHTML = `${baslik('Okuyacağın sayfaların fotoğrafını ekle')}
          <div class="vizor">${KOSELER}<div>
            <div style="width:54px;height:54px;margin:0 auto 12px;color:#8fb4ff">${IKON.kamera.replace('<svg', '<svg style="width:54px;height:54px;fill:none;stroke:currentColor;stroke-width:1.5"')}</div>
            Sayfayı düz tut, gölge düşürmeden aydınlık bir yerde çek. Birden fazla sayfa ekleyebilirsin; sayfa geçişleri birleştirilir.
          </div></div>
          ${dosyaDugmeleri(true)}
          <p class="bekleyen">Fotoğraflar yalnızca telefonunda işlenir; sunucuya gönderilmez.</p>`;
      } else if (d.asama === 'sayfalar') {
        kok.innerHTML = `${baslik(`${d.gorseller.length} sayfa · okuma sırasına göre diz`)}
          <div class="sayfa-izgara">
            ${d.gorseller.map((g, i) => `<div class="sayfa-kucuk">
              <img src="${g.kucuk}" alt="Sayfa ${i + 1}"><span class="no">${i + 1}</span>
              <div class="kucuk-dugmeler">
                <button data-sola="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Öne al">‹</button>
                <button data-sil="${i}" aria-label="Sil">×</button>
                <button data-saga="${i}" ${i === d.gorseller.length - 1 ? 'disabled' : ''} aria-label="Sona al">›</button>
              </div></div>`).join('')}
          </div>
          ${d.gorseller.length < EN_FAZLA ? dosyaDugmeleri(false) : `<p class="bekleyen">En fazla ${EN_FAZLA} sayfa eklenebilir.</p>`}
          <div class="btn-satir"><button class="btn ana" data-act="tani">Metne çevir (${d.gorseller.length} sayfa)</button></div>
          <p class="bekleyen">İlk kullanımda Türkçe dil verisi bir kez indirilir (birkaç MB).</p>`;
      } else if (d.asama === 'isleniyor') {
        kok.innerHTML = `${baslik('Sayfalar okunuyor')}
          <div class="kart" style="text-align:center;padding:30px 16px">
            <div class="donen"></div><b>${esc(d.yazi || 'Hazırlanıyor')}</b>
            <div class="ilerleme" style="max-width:240px;margin:14px auto"><i style="width:${Math.round(d.ilerleme * 100)}%"></i></div>
            <span class="soluk kucuk">Üst bilgiler, sayfa numaraları ve dipnotlar ayıklanıyor.</span>
          </div>`;
      } else if (d.asama === 'sec') {
        const ps = d.sonuc.paragraflar;
        const secKelime = d.secili.reduce((a, i) => a + kelimeSay(ps[i].metin), 0);
        kok.innerHTML = `${baslik('Sesli kontrol edilecek bölümü seç')}
          <p class="soluk kucuk" style="margin-bottom:10px">Bir ya da birkaç paragraf yeterli. Soluk yazılan parantez içlerini okumak isteğe bağlıdır.</p>
          <div class="cip-satir" style="margin-bottom:10px">
            <button class="cip" data-act="tumu">Tümünü seç</button>
            <button class="cip" data-act="temizle">Seçimi temizle</button>
          </div>
          <div class="duzyazi">
            ${ps.map((p, i) => `<button class="paragraf ${d.secili.includes(i) ? 'secili' : ''}" data-par="${i}">${paragrafHtml(p.metin)}</button>`).join('')}
          </div>
          <div class="yapiskan">
            <button class="btn" data-act="sayfalar">Sayfalar</button>
            <button class="btn ana" data-act="devam" ${d.secili.length ? '' : 'disabled'}>Devam${d.secili.length ? ` (${secKelime} kelime)` : ''}</button>
          </div>`;
      } else if (d.asama === 'onay') {
        const metin = secilenler().map((p) => p.metin).join('\n\n');
        const z = zamanlayici();
        kok.innerHTML = `${baslik('Metni kontrol et')}
          <p class="soluk kucuk" style="margin-bottom:8px">Yanlış tanınan bir kelime varsa burada düzelt. Paragraflar boş satırla ayrılır.</p>
          <textarea class="metin-alan" data-metin>${esc(metin)}</textarea>
          <div class="alan-satir">
            <input class="alan" data-kitap placeholder="Kitap adı (isteğe bağlı)" value="${esc((z && z.kitap) || ayarlar().kitapAdi)}">
            <input class="alan" data-sayfa inputmode="numeric" placeholder="Sayfa">
          </div>
          <div class="btn-satir">
            <button class="btn" data-act="geri-sec">Geri</button>
            <button class="btn ana" data-act="oku">Sesli okumaya başla</button>
          </div>`;
      }
    };

    const secilenler = () => [...d.secili].sort((a, b) => a - b).map((i) => d.sonuc.paragraflar[i]);

    const ekle = async (dosyalar) => {
      let liste = [...dosyalar];
      if (liste.length > 1) liste.sort((a, b) => a.lastModified - b.lastModified); // çekim sırasına göre
      const yer = EN_FAZLA - d.gorseller.length;
      if (liste.length > yer) toast(`En fazla ${EN_FAZLA} sayfa eklenebilir; ilk ${yer} tanesi alındı.`);
      liste = liste.slice(0, yer);
      for (const f of liste) {
        try {
          d.gorseller.push(await gorseliHazirla(f));
        } catch (e) {
          toast(e.message, 'hata');
        }
      }
      d.sonuc = null;
      d.secili = [];
      d.asama = 'sayfalar';
      ciz();
    };

    const tani = async () => {
      d.asama = 'isleniyor';
      d.ilerleme = 0;
      ciz();
      let son = 0;
      try {
        const sonuc = await sayfalariTani(d.gorseller, (oran, yazi) => {
          d.ilerleme = oran;
          d.yazi = yazi + (oran ? ` · %${Math.round(oran * 100)}` : '');
          if (Date.now() - son > 200 && d.asama === 'isleniyor') { son = Date.now(); ciz(); }
        });
        if (!sonuc.paragraflar.length) {
          toast('Sayfalarda okunabilir metin bulunamadı. Daha net fotoğraf deneyin.', 'hata');
          d.asama = 'sayfalar';
          return ciz();
        }
        d.sonuc = sonuc;
        d.secili = sonuc.paragraflar.length === 1 ? [0] : [];
        d.asama = 'sec';
        ciz();
      } catch (e) {
        toast(e.message, 'hata');
        d.asama = 'sayfalar';
        ciz();
      }
    };

    kok.onchange = (e) => {
      if (e.target.matches('[data-dosya]') && e.target.files.length) ekle(e.target.files);
    };

    kok.onclick = (e) => {
      if (e.target.closest('[data-geri]')) {
        if (d.asama === 'onay') { d.asama = 'sec'; return ciz(); }
        if (d.asama === 'sec') { d.asama = 'sayfalar'; return ciz(); }
        return app.git(zamanlayici() ? '/okuma/zamanlayici' : '/okuma');
      }
      const tus = e.target.closest('[data-sola],[data-saga],[data-sil]');
      if (tus) {
        const g = d.gorseller;
        if (tus.dataset.sil !== undefined) g.splice(Number(tus.dataset.sil), 1);
        else {
          const i = Number(tus.dataset.sola ?? tus.dataset.saga);
          const j = tus.dataset.sola !== undefined ? i - 1 : i + 1;
          [g[i], g[j]] = [g[j], g[i]];
        }
        d.sonuc = null;
        d.secili = [];
        return ciz();
      }
      const p = e.target.closest('[data-par]');
      if (p) {
        const i = Number(p.dataset.par);
        d.secili = d.secili.includes(i) ? d.secili.filter((x) => x !== i) : [...d.secili, i];
        return ciz();
      }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const is = b.dataset.act;
      if (is === 'tani') tani();
      else if (is === 'tumu') { d.secili = d.sonuc.paragraflar.map((_, i) => i); ciz(); }
      else if (is === 'temizle') { d.secili = []; ciz(); }
      else if (is === 'sayfalar') { d.asama = 'sayfalar'; ciz(); }
      else if (is === 'devam') { d.asama = 'onay'; ciz(); }
      else if (is === 'geri-sec') { d.asama = 'sec'; ciz(); }
      else if (is === 'oku') {
        const metin = kok.querySelector('[data-metin]').value.replace(/\r/g, '')
          .split(/\n\s*\n/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
        if (kelimeSay(metin) < 3) return toast('Okumak için en az birkaç kelime seç.', 'hata');
        const kitapAdi = kok.querySelector('[data-kitap]').value.trim();
        const sayfaNo = kok.querySelector('[data-sayfa]').value.trim();
        if (kitapAdi) ayarYaz({ kitapAdi });
        const id = yeniId();
        app.oturum.okuma = {
          metinId: 'kitap-' + id,
          baslik: kitapAdi || 'Kitap bölümü',
          alt: sayfaNo ? 'Sayfa ' + sayfaNo : 'Kitaptan',
          metin,
          kitap: {
            sayfalar: d.gorseller.map((g) => ({ veri: g.veri, genislik: g.genislik, yukseklik: g.yukseklik })),
            kelimeler: secilenler().flatMap((x) => x.kelimeler),
          },
        };
        api.kitapKaydet({ sayfaId: id, userId: app.profil, kitap: kitapAdi, sayfa: sayfaNo, metin }).catch(() => {});
        app.git('/okuma/seans');
      }
    };

    ciz();
  },
};
