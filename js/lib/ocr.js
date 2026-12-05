// Kitap sayfası fotoğraflarından metin tanıma (Tesseract.js, ücretsiz, telefonda çalışır).
import { sayfalariDuzenle } from './duzen.js';

const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let yukleme;

function kutuphaneYukle() {
  if (window.Tesseract) return Promise.resolve();
  if (!yukleme) {
    yukleme = new Promise((coz, reddet) => {
      const s = document.createElement('script');
      s.src = TESSERACT_URL;
      s.onload = coz;
      s.onerror = () => {
        yukleme = null;
        reddet(new Error('Metin tanıma kütüphanesi indirilemedi. İnternet bağlantınızı kontrol edin.'));
      };
      document.head.appendChild(s);
    });
  }
  return yukleme;
}

/**
 * Fotoğrafı en uzun kenarı en fazla `enFazla` piksel olacak şekilde küçültür.
 * (Siyah-beyaz dönüşümü Tesseract kendisi yapar; ek kontrast işlemi az yazılı sayfaları bozuyordu.)
 * Döner: { veri (jpeg dataURL), kucuk (önizleme), genislik, yukseklik }
 */
export function gorseliHazirla(dosya, enFazla = 2000) {
  return new Promise((coz, reddet) => {
    const url = URL.createObjectURL(dosya);
    const img = new Image();
    img.onload = () => {
      const oran = Math.min(1, enFazla / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * oran);
      c.height = Math.round(img.height * oran);
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const k = document.createElement('canvas');
      const ko = 240 / Math.max(c.width, c.height);
      k.width = Math.round(c.width * ko);
      k.height = Math.round(c.height * ko);
      k.getContext('2d').drawImage(c, 0, 0, k.width, k.height);
      coz({ veri: c.toDataURL('image/jpeg', 0.92), kucuk: k.toDataURL('image/jpeg', 0.8), genislik: c.width, yukseklik: c.height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reddet(new Error('Fotoğraf açılamadı.'));
    };
    img.src = url;
  });
}

/** Sayfaları sırayla tanır ve tek bir düzyazıya çevirir. */
export async function sayfalariTani(gorseller, ilerleme = () => {}) {
  await kutuphaneYukle();
  const n = gorseller.length;
  let aktif = 0;
  ilerleme(0, 'Türkçe dil verisi hazırlanıyor');
  const worker = await window.Tesseract.createWorker('tur', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') ilerleme((aktif + m.progress) / n, `Sayfa ${aktif + 1}/${n} okunuyor`);
    },
  });
  try {
    const sayfalar = [];
    for (aktif = 0; aktif < n; aktif++) {
      const g = gorseller[aktif];
      // Kelime konumları yalnızca "blocks" çıktısında gelir.
      const { data } = await worker.recognize(g.veri, {}, { text: true, blocks: true });
      const satirlar = (data.blocks || [])
        .flatMap((b) => (b.paragraphs || []).flatMap((p) => p.lines || []))
        .map((l) => ({
          bbox: l.bbox,
          kelimeler: (l.words || []).map((w) => ({ text: w.text, bbox: w.bbox, conf: w.confidence })),
        }));
      sayfalar.push({ genislik: g.genislik, yukseklik: g.yukseklik, satirlar });
    }
    return sayfalariDuzenle(sayfalar);
  } finally {
    await worker.terminate();
  }
}
