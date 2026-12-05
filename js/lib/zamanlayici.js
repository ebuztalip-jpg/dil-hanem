// Süreli kitap okuma zamanlayıcısı. Durum telefonda saklanır: telefon kilitlense ya da
// uygulama kapansa bile süre gerçek saate göre işlemeye devam eder.
import { oku, yaz, sil } from '../store.js';
import { api, bugunTarih, yeniId } from '../api.js';

export function zamanlayici() {
  return oku('zamanlayici', null);
}

export function gecenSn(z) {
  if (!z) return 0;
  const g = z.birikmis + (z.calisiyor ? (Date.now() - z.baslangic) / 1000 : 0);
  return Math.min(g, z.hedefSn);
}

export function zamanlayiciBaslat(dk, kitap) {
  const z = { id: yeniId(), hedefSn: dk * 60, birikmis: 0, baslangic: Date.now(), calisiyor: true, kitap: kitap || '', tarih: bugunTarih() };
  yaz('zamanlayici', z);
  return z;
}

export function duraklat() {
  const z = zamanlayici();
  if (!z || !z.calisiyor) return z;
  z.birikmis = gecenSn(z);
  z.calisiyor = false;
  yaz('zamanlayici', z);
  return z;
}

export function devamEt() {
  const z = zamanlayici();
  if (!z || z.calisiyor) return z;
  z.baslangic = Date.now();
  z.calisiyor = true;
  yaz('zamanlayici', z);
  return z;
}

/** Zamanlayıcıyı kapatır ve okunan süreyi kaydeder. 30 saniyeden kısa okumalar kaydedilmez. */
export async function zamanlayiciBitir(userId) {
  const z = zamanlayici();
  if (!z) return null;
  const sn = Math.round(gecenSn(z));
  sil('zamanlayici');
  if (sn < 30) return { kaydedilmedi: true, sn };
  const sonuc = await api.oturumKaydet({
    oturumId: z.id, userId, tarih: z.tarih || bugunTarih(), tur: 'OKUMA', sureSn: sn, skor: 100,
    kaynak: 'zamanlayici', metinId: '', detay: { kitap: z.kitap, hedefSn: z.hedefSn },
  });
  return { ...sonuc, sn, tamam: sn >= z.hedefSn, kitap: z.kitap };
}

/** Uygulama arka plandayken süresi dolan okumayı açılışta kaydeder. */
export async function suresiDolduysaKaydet(userId) {
  const z = zamanlayici();
  if (!z || !userId || gecenSn(z) < z.hedefSn) return null;
  return zamanlayiciBitir(userId);
}
