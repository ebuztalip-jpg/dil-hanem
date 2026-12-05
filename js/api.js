// Sunucu (Google Apps Script) ile konuşan katman.
// config.js boşsa aynı işlemler telefonda, "demo modunda" yapılır.
import { CONFIG } from '../config.js';
import * as H from './lib/hesap.js';
import { ORNEK_METINLER } from './lib/ornek-metinler.js';
import { oku, yaz, sil } from './store.js';

export const demoMod = !CONFIG.API_URL;

export function bugunTarih() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function yeniId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/* ---------- Gerçek sunucu ---------- */

async function istek(url, secenek) {
  let yanit;
  try {
    yanit = await fetch(url, { redirect: 'follow', ...secenek });
  } catch (e) {
    const h = new Error('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.');
    h.cevrimdisi = true;
    throw h;
  }
  let j;
  try {
    j = await yanit.json();
  } catch (e) {
    throw new Error('Sunucudan beklenmeyen yanıt geldi. Apps Script dağıtımının "Herkes" erişimine açık olduğunu kontrol edin.');
  }
  if (!j.ok) {
    throw new Error(j.hata === 'yetkisiz' ? 'APP_KEY eşleşmiyor: config.js içindeki anahtarı kontrol edin.' : j.hata);
  }
  return j.data;
}

const sunucu = {
  get(action, parametreler = {}) {
    const u = new URL(CONFIG.API_URL);
    const tum = { action, key: CONFIG.APP_KEY, ...parametreler };
    for (const k of Object.keys(tum)) u.searchParams.set(k, tum[k]);
    return istek(u.toString());
  },
  post(action, govde) {
    return istek(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, key: CONFIG.APP_KEY, ...govde }),
    });
  },
};

/* ---------- Demo modu (telefonda) ---------- */

const DEMO_KULLANICILAR = [
  { userId: 'u1', ad: 'Ebutalip', renk: '#2f6fde', nefesHedef: 5, okumaHedef: 15 },
  { userId: 'u2', ad: 'Muhammet', renk: '#e8662f', nefesHedef: 5, okumaHedef: 15 },
];

function demoKullanicilar() {
  const ozel = oku('demo_hedefler', {});
  return DEMO_KULLANICILAR.map((k) => ({ ...k, ...(ozel[k.userId] || {}) }));
}

function demoTohum() {
  const bugun = bugunTarih();
  const liste = [];
  let s = 7;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const zor = ['bahçeye', 'sessizce', 'yürümeye', 'rengârenk', 'sakinleştiriyordu', 'karşılaştırır', 'gerginliği', 'alışkanlıklar'];
  const iki = (n) => String(n).padStart(2, '0');
  const ekle = (o) => liste.push({ oturumId: yeniId(), skor: 100, metinId: '', detay: {}, ...o });
  for (let i = 21; i >= 1; i--) {
    const tarih = H.gunEkle(bugun, -i);
    for (const u of ['u1', 'u2']) {
      if (rnd() < (u === 'u1' ? 0.06 : 0.14)) continue;
      const ilerleme = (21 - i) / 21;
      ekle({ userId: u, tarih, zaman: `${tarih}T0${5 + Math.floor(rnd() * 3)}:${iki(Math.floor(rnd() * 59))}:00.000Z`, tur: 'NEFES', sureSn: 300, kaynak: 'uygulama', detay: { desen: 'sakin' } });
      if (rnd() < 0.08) continue;
      if (rnd() < 0.3) {
        ekle({ userId: u, tarih, zaman: `${tarih}T18:00:00.000Z`, tur: 'OKUMA', sureSn: 900, kaynak: 'elle' });
      } else {
        ekle({ userId: u, tarih, zaman: `${tarih}T17:${iki(Math.floor(rnd() * 59))}:00.000Z`, tur: 'OKUMA', sureSn: 900 + Math.floor(rnd() * 8) * 60, kaynak: 'zamanlayici', detay: {} });
      }
      if (rnd() < 0.6) {
        const skor = Math.min(100, Math.round(70 + ilerleme * 20 + rnd() * 8));
        ekle({
          userId: u, tarih, zaman: `${tarih}T17:50:00.000Z`, tur: 'OKUMA', sureSn: 70, skor,
          wpm: Math.round(45 + ilerleme * 12 + rnd() * 6), kaynak: 'sesli', metinId: 'm00' + (1 + Math.floor(rnd() * 8)),
          dogru: Math.round(skor * 0.3), yanlis: 1, atlanan: 1, takilma: 0,
          detay: { hatalar: [{ beklenen: zor[Math.floor(rnd() * zor.length)], tur: 'yanlis' }] },
        });
      }
    }
  }
  ekle({ userId: 'u2', tarih: bugun, zaman: new Date(Date.now() - 2 * 3600e3).toISOString(), tur: 'NEFES', sureSn: 300, kaynak: 'uygulama', detay: { desen: 'derin' } });
  ekle({ userId: 'u2', tarih: bugun, zaman: new Date(Date.now() - 3600e3).toISOString(), tur: 'OKUMA', sureSn: 480, kaynak: 'zamanlayici' });
  return liste;
}

function demoOturumlar() {
  let l = oku('demo_oturumlar', null);
  if (!l) {
    l = demoTohum();
    yaz('demo_oturumlar', l);
  }
  return l;
}

const demo = {
  durum(userId) {
    const mesajlar = oku('demo_mesajlar', []).filter((m) => m.kime === userId).slice(-3);
    return H.durumHesapla(demoOturumlar(), demoKullanicilar(), bugunTarih(), mesajlar);
  },
  kaydet(oturumlar) {
    const l = demoOturumlar();
    for (const o of oturumlar) {
      if (l.some((x) => x.oturumId === o.oturumId)) continue;
      l.push({ ...o, zaman: new Date().toISOString() });
    }
    yaz('demo_oturumlar', l);
  },
};

export function demoSifirla() {
  for (const k of ['demo_oturumlar', 'demo_mesajlar', 'demo_kitaplik', 'demo_hedefler', 'durum', 'kuyruk', 'zamanlayici']) sil(k);
}

/* ---------- Uygulamanın kullandığı arayüz ---------- */

// Henüz gönderilmemiş kayıtları ekranda hemen göstermek için durumun üzerine ekler.
function kuyrukluDurum(d) {
  if (!d) return d;
  const kopya = JSON.parse(JSON.stringify(d));
  for (const o of oku('kuyruk', [])) {
    if (o.tarih !== kopya.tarih) continue;
    const k = kopya.kullanicilar.find((x) => x.userId === o.userId);
    if (!k) continue;
    const dk = (Number(o.sureSn) || 0) / 60;
    if (o.tur === 'NEFES') k.nefesDk = Math.round((k.nefesDk + dk) * 10) / 10;
    if (o.tur === 'OKUMA') k.okumaDk = Math.round((k.okumaDk + dk) * 10) / 10;
    k.nefes = k.nefesDk * 60 >= k.nefesHedef * 60 - 5;
    k.okuma = k.okumaDk * 60 >= k.okumaHedef * 60 - 5;
  }
  return kopya;
}

export const api = {
  async durum(userId) {
    const d = demoMod ? demo.durum(userId) : await sunucu.get('durum', { userId });
    yaz('durum', d);
    return kuyrukluDurum(d);
  },

  durumOnbellek() {
    return kuyrukluDurum(oku('durum', null));
  },

  async metinler() {
    try {
      const m = demoMod ? ORNEK_METINLER : await sunucu.get('metinler');
      yaz('metinler', m);
      return m;
    } catch (e) {
      const m = oku('metinler', null);
      if (m) return m;
      throw e;
    }
  },

  async istatistik(gun) {
    return demoMod
      ? H.istatistikHesapla(demoOturumlar(), demoKullanicilar(), bugunTarih(), gun)
      : sunucu.get('istatistik', { gun });
  },

  async basarilar(userId) {
    if (!demoMod) return sunucu.get('basarilar', { userId });
    const b = H.basariHesapla(demoOturumlar(), demoKullanicilar(), bugunTarih(), userId);
    b.bildirim = { konu: '', sunucu: 'https://ntfy.sh', nefesSaat: '9', okumaSaat: '20', sonSaat: '22' };
    return b;
  },

  async kitaplik(userId) {
    try {
      const k = demoMod
        ? oku('demo_kitaplik', []).filter((s) => s.userId === userId).reverse()
        : await sunucu.get('kitaplik', { userId });
      yaz('kitaplik', k);
      return k;
    } catch (e) {
      return oku('kitaplik', []);
    }
  },

  kuyruk() {
    return oku('kuyruk', []);
  },

  /** Oturumu önce telefona yazar, sonra göndermeyi dener. İnternet yoksa sonra gönderilir. */
  async oturumKaydet(oturum) {
    const k = oku('kuyruk', []);
    k.push(oturum);
    yaz('kuyruk', k);
    return this.kuyruguGonder(oturum.userId);
  },

  async kuyruguGonder(userId) {
    const gonderilecek = oku('kuyruk', []);
    if (!gonderilecek.length) return { gonderildi: 0, durum: null };
    try {
      let d;
      if (demoMod) {
        demo.kaydet(gonderilecek);
        d = demo.durum(userId);
      } else {
        d = await sunucu.post('topluKaydet', { oturumlar: gonderilecek, userId });
      }
      const kalan = oku('kuyruk', []).filter((x) => !gonderilecek.some((y) => y.oturumId === x.oturumId));
      yaz('kuyruk', kalan);
      yaz('durum', d);
      return { gonderildi: gonderilecek.length, durum: kuyrukluDurum(d) };
    } catch (e) {
      return { gonderildi: 0, durum: null, hata: e.message, cevrimdisi: !!e.cevrimdisi };
    }
  },

  /** Az önce eklenen bir kaydı siler (gönderilmediyse telefondan, gönderildiyse sunucudan). */
  async oturumGeriAl(oturum) {
    const k = oku('kuyruk', []);
    if (k.some((x) => x.oturumId === oturum.oturumId)) {
      yaz('kuyruk', k.filter((x) => x.oturumId !== oturum.oturumId));
      return this.durumOnbellek();
    }
    let d;
    if (demoMod) {
      yaz('demo_oturumlar', demoOturumlar().filter((x) => x.oturumId !== oturum.oturumId));
      d = demo.durum(oturum.userId);
    } else {
      d = await sunucu.post('oturumSil', { oturumId: oturum.oturumId, userId: oturum.userId });
    }
    yaz('durum', d);
    return kuyrukluDurum(d);
  },

  /** Kişinin günlük hedeflerini (dakika) kaydeder. */
  async hedefKaydet(userId, hedef) {
    let d;
    if (demoMod) {
      const h = oku('demo_hedefler', {});
      h[userId] = { ...(h[userId] || {}), ...hedef };
      yaz('demo_hedefler', h);
      d = demo.durum(userId);
    } else {
      d = await sunucu.post('hedefKaydet', { userId, ...hedef });
    }
    yaz('durum', d);
    return kuyrukluDurum(d);
  },

  async tebrik(kimden, kime, tur) {
    if (demoMod) {
      const m = oku('demo_mesajlar', []);
      m.push({ zaman: new Date().toISOString(), kimden, kime, tur });
      yaz('demo_mesajlar', m);
      return true;
    }
    return sunucu.post('tebrik', { kimden, kime, tur });
  },

  async kitapKaydet(sayfa) {
    if (demoMod) {
      const k = oku('demo_kitaplik', []);
      k.push({ ...sayfa, tarih: bugunTarih() });
      yaz('demo_kitaplik', k.slice(-30));
      return true;
    }
    return sunucu.post('kitapKaydet', { sayfa });
  },
};
