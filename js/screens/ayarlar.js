import { api, demoMod, demoSifirla } from '../api.js';
import { ayarlar, ayarYaz, profilYaz } from '../store.js';
import { esc, IKON, toast } from '../ui.js';

const ANAHTARLAR = [
  ['ses', 'Sesli uyarılar', 'Nefes evrelerinde ve okuma süresi dolunca yumuşak bir ton'],
  ['titresim', 'Titreşim', 'Evre değişiminde ve süre dolunca kısa titreşim (Android)'],
];
const NEFES_HEDEFLERI = [3, 5, 10, 15, 20];
const OKUMA_HEDEFLERI = [10, 15, 20, 30, 45, 60];

export default {
  render(kok, app) {
    const sayac = app.sayac;
    const ciz = () => {
      if (app.sayac !== sayac) return;
      const a = ayarlar();
      const ben = app.ben();
      const kuyruk = api.kuyruk().length;
      const hedefSatiri = (alan, liste, deger) => `<div class="cip-satir" style="margin-top:8px">
        ${liste.map((dk) => `<button class="cip ${deger === dk ? 'secili' : ''}" data-hedef="${alan}" data-dk="${dk}">${dk} dk</button>`).join('')}</div>`;
      kok.innerHTML = `
        <header class="ust">
          <button class="ikon-btn" data-git="/panel" aria-label="Geri">${IKON.geri}</button>
          <div><h1>Ayarlar</h1></div>
        </header>

        <div class="kart">
          <div class="anahtar"><div><b>Profil</b><div class="soluk kucuk">${esc(ben ? ben.ad : app.profil)}</div></div>
            <button class="cip" data-act="profil">Değiştir</button></div>
        </div>

        ${ben ? `<div class="bolum kart">
          <b>Günlük hedeflerim</b>
          <p class="soluk kucuk">Bir görev, o gün yapılan sürelerin toplamı hedefe ulaşınca tamamlanır.</p>
          <div style="margin-top:12px"><span class="kucuk">Nefes</span>${hedefSatiri('nefesHedef', NEFES_HEDEFLERI, ben.nefesHedef)}</div>
          <div style="margin-top:14px"><span class="kucuk">Kitap okuma</span>${hedefSatiri('okumaHedef', OKUMA_HEDEFLERI, ben.okumaHedef)}</div>
        </div>` : ''}

        <div class="bolum kart">
          ${ANAHTARLAR.map(([k, ad, acik]) => `<label class="anahtar"><div><b>${ad}</b><div class="soluk kucuk">${acik}</div></div>
            <input type="checkbox" data-ayar="${k}" ${a[k] ? 'checked' : ''}></label>`).join('')}
        </div>

        <div class="bolum kart">
          <div class="anahtar"><div><b>Bağlantı</b><div class="soluk kucuk">${demoMod ? 'Demo modu: veriler yalnızca bu telefonda' : 'Google E-Tablolar\'a bağlı'}</div></div></div>
          <div class="anahtar"><div><b>Bekleyen kayıt</b><div class="soluk kucuk">${kuyruk ? kuyruk + ' kayıt gönderilmeyi bekliyor' : 'Hepsi gönderildi'}</div></div>
            ${kuyruk ? '<button class="cip" data-act="gonder">Şimdi gönder</button>' : ''}</div>
          ${demoMod ? '<div class="anahtar"><div><b>Demo verileri</b><div class="soluk kucuk">Örnek geçmişi silip baştan başlar</div></div><button class="cip" data-act="sifirla">Sıfırla</button></div>' : ''}
          <div class="anahtar"><div><b>Güncelleme</b><div class="soluk kucuk">Dil Hanem 1.1</div></div><button class="cip" data-act="guncelle">Denetle</button></div>
        </div>`;
    };
    ciz();
    if (!app.durum) app.durumYenile().then(ciz).catch(() => {});

    kok.onchange = (e) => {
      const k = e.target.dataset.ayar;
      if (k) ayarYaz({ [k]: e.target.checked });
    };

    kok.onclick = async (e) => {
      const h = e.target.closest('[data-hedef]');
      if (h) {
        h.disabled = true;
        try {
          app.durum = await api.hedefKaydet(app.profil, { [h.dataset.hedef]: Number(h.dataset.dk) });
          toast('Hedef kaydedildi');
        } catch (err) {
          toast(err.message, 'hata');
        }
        return ciz();
      }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const is = b.dataset.act;
      if (is === 'profil') {
        profilYaz(null);
        app.profil = null;
        app.durum = null;
        app.git('/profil');
      } else if (is === 'gonder') {
        const s = await api.kuyruguGonder(app.profil);
        toast(s.gonderildi ? s.gonderildi + ' kayıt gönderildi' : s.hata || 'Gönderilemedi', s.gonderildi ? '' : 'hata');
        if (s.durum) app.durum = s.durum;
        ciz();
      } else if (is === 'sifirla') {
        if (!confirm('Demo verileri silinsin mi?')) return;
        demoSifirla();
        app.durum = null;
        toast('Demo verileri sıfırlandı');
        app.git('/panel');
      } else if (is === 'guncelle') {
        const kayit = 'serviceWorker' in navigator && (await navigator.serviceWorker.getRegistration());
        if (kayit) await kayit.update();
        toast('Güncellemeler denetlendi');
      }
    };
  },
};
