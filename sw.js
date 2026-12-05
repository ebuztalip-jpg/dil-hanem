// Dil Hanem service worker: uygulama dosyalarını telefonda saklar, internetsiz açılmayı sağlar.
// Dosyaları güncellediğinizde SURUM değerini artırın (ör. v2).
const SURUM = 'dilhanem-v2';

const KABUK = [
  './',
  './index.html',
  './manifest.webmanifest',
  './config.js',
  './css/app.css',
  './js/app.js',
  './js/api.js',
  './js/store.js',
  './js/ui.js',
  './js/lib/align.js',
  './js/lib/breath.js',
  './js/lib/duzen.js',
  './js/lib/grafik.js',
  './js/lib/hesap.js',
  './js/lib/hizli.js',
  './js/lib/ocr.js',
  './js/lib/ornek-metinler.js',
  './js/lib/speech.js',
  './js/lib/zamanlayici.js',
  './js/screens/ayarlar.js',
  './js/screens/basarilar.js',
  './js/screens/istatistik.js',
  './js/screens/kitap.js',
  './js/screens/nefes.js',
  './js/screens/nefes-seans.js',
  './js/screens/okuma.js',
  './js/screens/okuma-seans.js',
  './js/screens/okuma-zamanlayici.js',
  './js/screens/panel.js',
  './js/screens/profil.js',
  './js/screens/rapor.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SURUM).then((c) => c.addAll(KABUK)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((adlar) => Promise.all(adlar.filter((a) => a !== SURUM).map((a) => caches.delete(a))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

// Aynı sitedeki dosyalar: önce önbellekten hızlıca ver, arka planda güncelle.
// Apps Script ve diğer sitelere giden istekler hiç ellenmez.
self.addEventListener('fetch', (e) => {
  const istek = e.request;
  if (istek.method !== 'GET') return;
  const url = new URL(istek.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    caches.open(SURUM).then(async (onbellek) => {
      const kayitli = await onbellek.match(istek, { ignoreSearch: true });
      const ag = fetch(istek)
        .then((yanit) => {
          if (yanit && yanit.ok) onbellek.put(istek, yanit.clone());
          return yanit;
        })
        .catch(() => null);
      if (kayitli) {
        e.waitUntil(ag);
        return kayitli;
      }
      const yanit = await ag;
      if (yanit) return yanit;
      if (istek.mode === 'navigate') return onbellek.match('./index.html');
      return new Response('Çevrimdışı', { status: 503 });
    })
  );
});
