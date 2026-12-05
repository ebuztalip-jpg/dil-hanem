// Uygulamanın giriş noktası: yönlendirme, alt menü, service worker.
import { api } from './api.js';
import { profil } from './store.js';
import { toast, IKON, esc } from './ui.js';
import profilEkrani from './screens/profil.js';
import panel from './screens/panel.js';
import nefes from './screens/nefes.js';
import nefesSeans from './screens/nefes-seans.js';
import okuma from './screens/okuma.js';
import okumaSeans from './screens/okuma-seans.js';
import okumaZamanlayici from './screens/okuma-zamanlayici.js';
import { suresiDolduysaKaydet } from './lib/zamanlayici.js';
import rapor from './screens/rapor.js';
import kitap from './screens/kitap.js';
import istatistik from './screens/istatistik.js';
import basarilar from './screens/basarilar.js';
import ayarlar from './screens/ayarlar.js';

const ROTALAR = {
  '/profil': profilEkrani,
  '/panel': panel,
  '/nefes': nefes,
  '/nefes/seans': nefesSeans,
  '/okuma': okuma,
  '/okuma/seans': okumaSeans,
  '/okuma/zamanlayici': okumaZamanlayici,
  '/okuma/rapor': rapor,
  '/kitap': kitap,
  '/istatistik': istatistik,
  '/basarilar': basarilar,
  '/ayarlar': ayarlar,
};

export const app = {
  profil: profil(),
  oturum: {}, // ekranlar arasında taşınan geçici veri (seçilen metin, okuma sonucu…)
  durum: api.durumOnbellek(),
  sayac: 0, // her ekran geçişinde artar; geç gelen yanıtlar eski ekranın yerine çizilmesin diye

  git(yol) {
    if (location.hash === '#' + yol) yonlendir();
    else location.hash = '#' + yol;
  },

  async durumYenile() {
    this.durum = await api.durum(this.profil);
    return this.durum;
  },

  ben(d = this.durum) {
    return d && d.kullanicilar.find((k) => k.userId === this.profil);
  },

  partner(d = this.durum) {
    return d && d.kullanicilar.find((k) => k.userId !== this.profil);
  },
};

let aktifEkran = null;

async function yonlendir() {
  const yol = location.hash.replace(/^#/, '') || '/panel';
  app.profil = profil();
  if (!app.profil && yol !== '/profil') {
    location.replace('#/profil');
    return;
  }
  const ekran = ROTALAR[yol] || panel;
  if (aktifEkran && aktifEkran.temizle) {
    try { aktifEkran.temizle(); } catch (e) { console.error(e); }
  }
  aktifEkran = ekran;
  app.sayac++;

  const kok = document.getElementById('ekran');
  kok.onclick = kok.oninput = kok.onchange = null;
  kok.innerHTML = '';
  kok.style.animation = 'none';
  void kok.offsetWidth;
  kok.style.animation = '';
  document.body.classList.toggle('nav-gizli', !!ekran.navGizle);
  for (const a of document.querySelectorAll('.nav a')) {
    a.classList.toggle('aktif', yol === a.dataset.yol || yol.startsWith(a.dataset.yol + '/'));
  }
  window.scrollTo(0, 0);
  try {
    await ekran.render(kok, app);
  } catch (e) {
    console.error(e);
    kok.innerHTML = `<div class="hata-kutu"><b>Bir sorun oluştu.</b><br>${esc(e.message)}</div>
      <div class="btn-satir"><button class="btn" data-git="/panel">Panele dön</button></div>`;
  }
}

// data-git="/yol" taşıyan her öğe o ekrana götürür.
document.addEventListener('click', (e) => {
  const hedef = e.target.closest('[data-git]');
  if (hedef) {
    e.preventDefault();
    app.git(hedef.dataset.git);
  }
});

for (const s of document.querySelectorAll('[data-ikon]')) s.innerHTML = IKON[s.dataset.ikon];

window.addEventListener('hashchange', yonlendir);

// İnternet geri geldiğinde bekleyen kayıtları gönder.
window.addEventListener('online', async () => {
  if (!app.profil || !api.kuyruk().length) return;
  const s = await api.kuyruguGonder(app.profil);
  if (s.gonderildi) {
    toast(`${s.gonderildi} kayıt gönderildi`);
    app.durum = s.durum;
  }
});

// Service worker ve sürüm güncellemesi
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then((kayit) => {
    const goster = (sw) => {
      const kutu = document.getElementById('guncelleme');
      kutu.classList.add('goster');
      document.getElementById('guncelle-btn').onclick = () => sw.postMessage('skipWaiting');
    };
    if (kayit.waiting && navigator.serviceWorker.controller) goster(kayit.waiting);
    kayit.addEventListener('updatefound', () => {
      const yeni = kayit.installing;
      yeni.addEventListener('statechange', () => {
        if (yeni.state === 'installed' && navigator.serviceWorker.controller) goster(yeni);
      });
    });
  }).catch((e) => console.warn('Service worker kaydedilemedi', e));
  let yenilendi = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (yenilendi) return;
    yenilendi = true;
    location.reload();
  });
}

// Uygulama arka plandayken süresi dolan süreli okumayı kaydet.
async function zamanlayiciKontrol() {
  if (!app.profil || location.hash === '#/okuma/zamanlayici') return;
  const s = await suresiDolduysaKaydet(app.profil);
  if (s && !s.kaydedilmedi) {
    if (s.durum) app.durum = s.durum;
    toast(`Süre doldu: ${Math.round(s.sn / 60)} dk okuma kaydedildi`);
    if (location.hash === '#/panel' || location.hash === '#/okuma' || location.hash === '') yonlendir();
  }
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && zamanlayiciKontrol());

yonlendir();
zamanlayiciKontrol();
if (app.profil && api.kuyruk().length) api.kuyruguGonder(app.profil);
