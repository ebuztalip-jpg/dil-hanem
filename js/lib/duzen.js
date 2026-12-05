// Kitap sayfası fotoğraflarından çıkan satırları temiz bir düzyazıya çevirir.
// - Üst bilgi (kitap/bölüm adı), sayfa numarası ve dipnotları ayıklar
// - Konuşma çizgilerini (—) tanır, her konuşmayı ayrı paragraf yapar
// - Satır sonunda tireyle bölünmüş kelimeleri ve sayfa geçişlerini birleştirir
// Girdi: [{ genislik, yukseklik, satirlar: [{ bbox, kelimeler: [{ text, bbox, conf }] }] }]
// Çıktı: { paragraflar: [{ metin, kelimeler: [{ text, kutular: [{ s, x0, y0, x1, y1 }] }] }], metin }

const TIRE = /^[-–—―_~=]+$/;
const TIRE_BAS = /^[-–—―_~]+(?=[\p{L}"«“'])/u;
const NOKTALAMA_SON = /^[,.;:!?…»”"')\]]+$/;
const NOKTALAMA_BAS = /^[«“"'([]+$/;
const ANLAMLI = /[\p{L}\p{N}—…«»“”"'(),.;:!?[\]]/u;
const SAYFA_NO = /^[[(]?\s*(\d{1,4}|[ivxlcdm]{1,7})\s*[\])]?$/i;
const SON_NOKTA = /[.!?…:»”"')]$/;

function yuzdelik(dizi, p) {
  if (!dizi.length) return 0;
  const s = [...dizi].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))];
}
const harfSay = (t) => (t.match(/\p{L}/gu) || []).length;
function buyukMu(t) {
  const h = t.match(/\p{L}/gu) || [];
  return h.length >= 3 && h.every((c) => c === c.toLocaleUpperCase('tr-TR') && c !== c.toLocaleLowerCase('tr-TR'));
}

function kelimeleriTemizle(kelimeler, s) {
  const cikti = [];
  for (const w of kelimeler) {
    let t = String(w.text || '').trim();
    if (!t || !ANLAMLI.test(t)) continue; // |, ■, © gibi gürültü
    const kutu = { s, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 };
    if (TIRE.test(t)) {
      cikti.push({ text: '—', kutular: [kutu] });
      continue;
    }
    const bas = t.match(TIRE_BAS);
    if (bas) {
      cikti.push({ text: '—', kutular: [kutu] });
      t = t.slice(bas[0].length);
    }
    cikti.push({ text: t, kutular: [kutu] });
  }
  return cikti;
}

function satirEkle(hedef, kelimeler) {
  if (!kelimeler.length) return;
  const son = hedef[hedef.length - 1];
  const ilk = kelimeler[0];
  if (son && /\p{L}[-¬­]$/u.test(son.text) && /^\p{Ll}/u.test(ilk.text)) {
    son.text = son.text.slice(0, -1) + ilk.text;
    son.kutular.push(...ilk.kutular);
    hedef.push(...kelimeler.slice(1));
  } else {
    hedef.push(...kelimeler);
  }
}

function noktalamayiYapistir(kelimeler) {
  const cikti = [];
  let bekleyen = null;
  for (const k of kelimeler) {
    if (NOKTALAMA_SON.test(k.text) && cikti.length) {
      const son = cikti[cikti.length - 1];
      son.text += k.text;
      son.kutular.push(...k.kutular);
    } else if (NOKTALAMA_BAS.test(k.text)) {
      bekleyen = bekleyen ? { text: bekleyen.text + k.text, kutular: bekleyen.kutular.concat(k.kutular) } : { ...k, kutular: [...k.kutular] };
    } else if (bekleyen) {
      cikti.push({ text: bekleyen.text + k.text, kutular: bekleyen.kutular.concat(k.kutular) });
      bekleyen = null;
    } else {
      cikti.push(k);
    }
  }
  if (bekleyen) cikti.push(bekleyen);
  return cikti;
}

/** Tek bir sayfanın satırlarını temizler ve paragraflara ayırır. */
export function sayfaParagraflari(sayfa, s) {
  let satirlar = (sayfa.satirlar || [])
    .map((l) => {
      const kel = kelimeleriTemizle(l.kelimeler || [], s);
      if (!kel.length) return null;
      const guven = (l.kelimeler || []).reduce((a, w) => a + (Number(w.conf) || 0), 0) / Math.max(1, (l.kelimeler || []).length);
      return { kelimeler: kel, x0: l.bbox.x0, y0: l.bbox.y0, x1: l.bbox.x1, y1: l.bbox.y1, h: l.bbox.y1 - l.bbox.y0, guven, metin: kel.map((k) => k.text).join(' ') };
    })
    .filter((x) => x && (x.guven >= 40 || harfSay(x.metin) >= 15));
  if (!satirlar.length) return [];

  const govde = satirlar.filter((x) => harfSay(x.metin) >= 20);
  const ornek = govde.length >= 3 ? govde : satirlar;
  const h = yuzdelik(ornek.map((x) => x.h), 0.5) || 20;
  const sol = yuzdelik(ornek.map((x) => x.x0), 0.2);
  const sag = yuzdelik(ornek.map((x) => x.x1), 0.8);
  const W = Math.max(sag - sol, 1);

  // Aynı yükseklikteki satırlar soldan sağa, diğerleri yukarıdan aşağıya
  satirlar.sort((a, b) => {
    const ca = (a.y0 + a.y1) / 2, cb = (b.y0 + b.y1) / 2;
    return Math.abs(ca - cb) < h / 2 ? a.x0 - b.x0 : ca - cb;
  });

  // Ana metin sütunu dışında kalan kelimeleri (karşı sayfadan görünen parçalar) at
  satirlar = satirlar
    .map((x) => {
      const kel = x.kelimeler.filter((k) => {
        const c = (k.kutular[0].x0 + k.kutular[0].x1) / 2;
        return c > sol - 0.1 * W && c < sag + 0.1 * W;
      });
      return kel.length ? { ...x, kelimeler: kel, metin: kel.map((k) => k.text).join(' ') } : null;
    })
    .filter(Boolean);
  if (!satirlar.length) return [];

  const farklar = [];
  for (let i = 1; i < satirlar.length; i++) {
    const d = satirlar[i].y0 - satirlar[i - 1].y0;
    if (d > 0.5 * h && d < 3 * h) farklar.push(d);
  }
  const aralik = yuzdelik(farklar, 0.5) || 1.4 * h;

  // Üst bilgi: sayfa numarası ya da kısa ve ayrık/küçük/büyük harfli ilk satırlar
  for (let t = 0; t < 2 && satirlar.length > 1; t++) {
    const x = satirlar[0], alt = satirlar[1];
    const kisa = x.x1 - x.x0 < 0.75 * W;
    const ayrik = alt.y0 - x.y0 > 1.6 * aralik;
    const kucuk = x.h < 0.85 * h;
    const numarali = /^\d{1,4}\s|\s\d{1,4}$/.test(x.metin);
    if (SAYFA_NO.test(x.metin) || (kisa && (ayrik || kucuk || buyukMu(x.metin) || numarali))) satirlar.shift();
    else break;
  }

  // Dipnotlar: sayfanın alt kısmında büyük bir boşluktan sonra gelen küçük yazılı satırlar
  const altSinir = (sayfa.yukseklik || 0) * 0.55;
  for (let k = satirlar.length - 1; k > 0; k--) {
    if (satirlar[k].y0 < altSinir) break;
    if (satirlar[k].y0 - satirlar[k - 1].y0 > 1.6 * aralik) {
      if (satirlar.slice(k).every((x) => x.h < 0.9 * h)) satirlar = satirlar.slice(0, k);
      break;
    }
  }

  // Alt bilgi: sayfa numarası ya da ayrık duran kısa son satırlar
  for (let t = 0; t < 2 && satirlar.length > 1; t++) {
    const x = satirlar[satirlar.length - 1], ust = satirlar[satirlar.length - 2];
    const kisa = x.x1 - x.x0 < 0.75 * W;
    const ayrik = x.y0 - ust.y0 > 1.6 * aralik;
    if (SAYFA_NO.test(x.metin) || (ayrik && (kisa || x.h < 0.85 * h))) satirlar.pop();
    else break;
  }
  if (satirlar.length === 1 && SAYFA_NO.test(satirlar[0].metin)) return [];

  const yasli = satirlar.filter((x) => x.x1 > sag - 0.03 * W).length / satirlar.length > 0.55;
  const paragraflar = [];
  let p = null, onceki = null;
  for (const x of satirlar) {
    const diyalog = x.kelimeler[0].text === '—';
    const girinti = x.x0 - sol > Math.max(0.03 * W, 0.8 * h);
    const oncekiBitti = onceki && yasli && onceki.x1 < sag - 0.12 * W && SON_NOKTA.test(onceki.metin);
    const bosluk = onceki && x.y0 - onceki.y0 > 1.6 * aralik;
    if (!p || diyalog || girinti || oncekiBitti || bosluk) {
      p = { kelimeler: [], baslangic: !onceki && !diyalog && !girinti ? 'duz' : 'yeni' };
      paragraflar.push(p);
    }
    satirEkle(p.kelimeler, x.kelimeler);
    onceki = x;
  }
  return paragraflar;
}

/** Sayfaları sırayla birleştirir: yarım kalan cümle bir sonraki sayfada devam eder. */
export function sayfalariDuzenle(sayfalar) {
  const tum = [];
  sayfalar.forEach((sayfa, s) => {
    sayfaParagraflari(sayfa, s).forEach((p, k) => {
      const son = tum[tum.length - 1];
      const sonMetin = son ? son.kelimeler.map((x) => x.text).join(' ') : '';
      const ilk = p.kelimeler[0] ? p.kelimeler[0].text : '';
      const devam = k === 0 && son && p.baslangic === 'duz' && (!SON_NOKTA.test(sonMetin) || /^\p{Ll}/u.test(ilk) || /-$/.test(sonMetin));
      if (devam) satirEkle(son.kelimeler, p.kelimeler);
      else tum.push({ kelimeler: [...p.kelimeler] });
    });
  });
  const paragraflar = tum
    .map((p) => {
      const kelimeler = noktalamayiYapistir(p.kelimeler);
      return { kelimeler, metin: kelimeler.map((k) => k.text).join(' ') };
    })
    .filter((p) => harfSay(p.metin) >= 2);
  return { paragraflar, metin: paragraflar.map((p) => p.metin).join('\n\n') };
}
