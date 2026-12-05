// Ortak arayüz yardımcıları: kaçış, bildirim, simgeler, ses ve titreşim.

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let toastZamani;
/** Kısa bildirim. secenek.eylem + secenek.fn verilirse yanında bir düğme gösterir (ör. "Geri al"). */
export function toast(mesaj, tur = '', secenek = null) {
  const el = document.getElementById('toast');
  el.textContent = mesaj;
  if (secenek && secenek.eylem) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = secenek.eylem;
    b.onclick = () => {
      el.className = 'toast';
      secenek.fn();
    };
    el.appendChild(b);
  }
  el.className = 'toast goster ' + tur + (secenek ? ' eylemli' : '');
  clearTimeout(toastZamani);
  toastZamani = setTimeout(() => (el.className = 'toast'), secenek ? 6000 : 3200);
}

/** Dakikayı Türkçe biçimde yazar: 12.5 → "12,5". */
export function dkMetni(dk) {
  return String(Math.round((Number(dk) || 0) * 10) / 10).replace('.', ',');
}

export function saatMetni(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  const bugun = new Date();
  const ayniGun = d.toDateString() === bugun.toDateString();
  const saat = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  return ayniGun ? saat : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

export function sureMetni(sn) {
  sn = Math.max(0, Math.round(sn));
  return Math.floor(sn / 60) + ':' + String(sn % 60).padStart(2, '0');
}

export function basHarfler(ad) {
  return String(ad || '?').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toLocaleUpperCase('tr-TR');
}

export function selamla() {
  const s = new Date().getHours();
  if (s < 6) return 'İyi geceler';
  if (s < 12) return 'Günaydın';
  if (s < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

/* ---------- Simgeler (SVG) ---------- */

export const IKON = {
  panel: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9H4z"/></svg>',
  nefes: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/></svg>',
  okuma: '<svg viewBox="0 0 24 24"><path d="M3 5q4.5-2 9 1q4.5-3 9-1v14q-4.5-2-9 1q-4.5-3-9-1z"/><path d="M12 6v14"/></svg>',
  istatistik: '<svg viewBox="0 0 24 24" class="dolu"><rect x="4" y="13" width="4" height="7" rx="1"/><rect x="10" y="8" width="4" height="12" rx="1"/><rect x="16" y="4" width="4" height="16" rx="1"/></svg>',
  basari: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="6"/><path d="M8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7"/></svg>',
  geri: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  hoparlor: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5q2.5 3.5 0 7"/></svg>',
  kamera: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  galeri: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M5 17l5-5 4 4 2-2 3 3"/></svg>',
  mikrofon: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  alev: '<svg viewBox="0 0 24 24" class="dolu"><path d="M12 2c3 3.5 5 6.5 5 9.5a5 5 0 0 1-10 0c0-2 1-3.8 2.5-5c0 1.8.7 3 1.8 3c0-2.4 0-4.6.7-7.5z"/></svg>',
  ayar: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  kitap: '<svg viewBox="0 0 24 24"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/></svg>',
  oynat: '<svg viewBox="0 0 24 24" class="dolu"><path d="M8 5l11 7-11 7z"/></svg>',
  saat: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
};

export function halka(oran, renk, metin, boyut = 64) {
  const r = 26, c = 2 * Math.PI * r;
  const dolu = Math.max(0, Math.min(1, oran)) * c;
  return `<svg class="halka" viewBox="0 0 64 64" width="${boyut}" height="${boyut}">
    <circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--cizgi)" stroke-width="6"/>
    ${dolu > 0 ? `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${renk}" stroke-width="6" stroke-linecap="round"
      stroke-dasharray="${dolu} ${c}" transform="rotate(-90 32 32)"/>` : ''}
    <text x="32" y="37" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">${esc(metin)}</text></svg>`;
}

/* ---------- Ses, konuşma, titreşim ---------- */

let sesBaglami;
export function ton(frekans = 440, sure = 0.18) {
  try {
    sesBaglami = sesBaglami || new (window.AudioContext || window.webkitAudioContext)();
    const o = sesBaglami.createOscillator();
    const g = sesBaglami.createGain();
    o.type = 'sine';
    o.frequency.value = frekans;
    const t = sesBaglami.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
    o.connect(g).connect(sesBaglami.destination);
    o.start(t);
    o.stop(t + sure + 0.02);
  } catch (e) { /* ses desteklenmiyor */ }
}

export function titret(ms = 30) {
  if (navigator.vibrate) navigator.vibrate(ms);
}

export function konus(metin) {
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(metin);
  u.lang = 'tr-TR';
  u.rate = 0.95;
  const ses = speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith('tr'));
  if (ses) u.voice = ses;
  speechSynthesis.speak(u);
  return true;
}

export function ekranAcikTut() {
  let kilit = null;
  const iste = async () => {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') kilit = await navigator.wakeLock.request('screen');
    } catch (e) { /* izin yok */ }
  };
  iste();
  const gorunum = () => document.visibilityState === 'visible' && iste();
  document.addEventListener('visibilitychange', gorunum);
  return () => {
    document.removeEventListener('visibilitychange', gorunum);
    if (kilit) kilit.release().catch(() => {});
  };
}
