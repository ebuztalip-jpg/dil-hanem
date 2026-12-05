// Uygulama dışında yapılan nefes ve okumayı tek dokunuşla ekleme (+1, +5, +15 dk).
import { api, bugunTarih, yeniId } from '../api.js';
import { toast, esc } from '../ui.js';

export const HIZLI_DAKIKALAR = [1, 5, 15];

export function hizliDugmeler(tur) {
  return `<div class="hizli">
    ${HIZLI_DAKIKALAR.map((dk) => `<button class="cip hizli-btn" data-hizli="${tur}" data-dk="${dk}">+${dk} dk</button>`).join('')}
  </div>`;
}

/** Bugünkü ilerleme satırı: "Bugün 12 / 15 dk" ve ilerleme çubuğu. */
export function bugunIlerleme(k, tur) {
  if (!k) return '';
  const yapilan = tur === 'NEFES' ? k.nefesDk : k.okumaDk;
  const hedef = tur === 'NEFES' ? k.nefesHedef : k.okumaHedef;
  const tamam = tur === 'NEFES' ? k.nefes : k.okuma;
  const oran = Math.min(1, (yapilan || 0) / (hedef || 1));
  return `<div class="gunluk ${tamam ? 'tamam' : ''}">
    <div class="gunluk-ust"><span>Bugün</span><b>${esc(String(yapilan || 0).replace('.', ','))} / ${esc(hedef)} dk</b>${tamam ? '<span class="l-iyi">✓ Hedef tamam</span>' : ''}</div>
    <div class="ilerleme"><i style="width:${Math.round(oran * 100)}%"></i></div>
  </div>`;
}

/** +dk düğmesine basıldığında oturumu kaydeder; "Geri al" ile silinebilir. */
export async function hizliEkle(app, tur, dk, yenile) {
  const oturum = {
    oturumId: yeniId(), userId: app.profil, tarih: bugunTarih(), tur,
    sureSn: dk * 60, skor: 100, kaynak: 'elle', metinId: '', detay: {},
  };
  const s = await api.oturumKaydet(oturum);
  if (s.durum) app.durum = s.durum;
  else app.durum = api.durumOnbellek();
  yenile();
  toast(`${tur === 'NEFES' ? 'Nefese' : 'Okumaya'} ${dk} dk eklendi`, '', {
    eylem: 'Geri al',
    fn: async () => {
      try {
        const d = await api.oturumGeriAl(oturum);
        app.durum = d || api.durumOnbellek();
        yenile();
        toast('Geri alındı');
      } catch (e) {
        toast(e.message, 'hata');
      }
    },
  });
}
