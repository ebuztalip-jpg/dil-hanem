// Telefonda saklanan küçük veriler (localStorage).
const ONEK = 'dh_';

export function oku(anahtar, varsayilan) {
  try {
    const v = localStorage.getItem(ONEK + anahtar);
    return v === null ? varsayilan : JSON.parse(v);
  } catch (e) {
    return varsayilan;
  }
}

export function yaz(anahtar, deger) {
  localStorage.setItem(ONEK + anahtar, JSON.stringify(deger));
}

export function sil(anahtar) {
  localStorage.removeItem(ONEK + anahtar);
}

const VARSAYILAN_AYAR = {
  desen: 'sakin',
  sureDk: 5,
  ozel: { al: 4, tut1: 2, ver: 6, tut2: 0 },
  ses: true,
  titresim: true,
  okumaSureDk: 15,
  kitapAdi: '',
};

export function ayarlar() {
  return { ...VARSAYILAN_AYAR, ...oku('ayar', {}) };
}

export function ayarYaz(degisiklik) {
  yaz('ayar', { ...ayarlar(), ...degisiklik });
}

export function profil() {
  return oku('profil', null);
}

export function profilYaz(userId) {
  yaz('profil', userId);
}
