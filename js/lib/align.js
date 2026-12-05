// Metin normalizasyonu ve okunan kelimelerle metnin hizalanması.
// Parantez ( ) ve köşeli parantez [ ] içindeki kelimeler isteğe bağlıdır: okunmasa da hata sayılmaz.

const BIRLER = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const ONLAR = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
const UST_RAKAM = /[⁰¹²³⁴⁵⁶⁷⁸⁹]/g;

function yuzler(n) {
  const y = Math.floor(n / 100), o = Math.floor((n % 100) / 10), b = n % 10;
  const p = [];
  if (y) p.push((y > 1 ? BIRLER[y] + ' ' : '') + 'yüz');
  if (o) p.push(ONLAR[o]);
  if (b) p.push(BIRLER[b]);
  return p.join(' ');
}

export function sayiYazi(n) {
  if (n === 0) return 'sıfır';
  if (n >= 1e6) return String(n);
  const bin = Math.floor(n / 1000), kalan = n % 1000;
  const p = [];
  if (bin) p.push((bin > 1 ? yuzler(bin) + ' ' : '') + 'bin');
  if (kalan) p.push(yuzler(kalan));
  return p.join(' ');
}

/** Bir kelimeyi karşılaştırmaya uygun parçalara çevirir ("Ankara'ya" → ["ankaraya"], "25" → ["yirmi","beş"]). */
export function kelimeParcala(w) {
  const s = String(w)
    .toLocaleLowerCase('tr-TR')
    .replace(UST_RAKAM, '')
    .replace(/[âàá]/g, 'a').replace(/[îíì]/g, 'i').replace(/[ûúù]/g, 'u')
    .replace(/['’`´‘]/g, '')
    .replace(/([a-zçğıöşü])\d+/g, '$1'); // kelimeye yapışık dipnot numarası: "kitap3" → "kitap"
  const cikti = [];
  for (const m of s.matchAll(/[a-zçğıöşü]+|\d+/g)) {
    if (/^\d+$/.test(m[0])) cikti.push(...sayiYazi(parseInt(m[0], 10)).split(' '));
    else cikti.push(m[0]);
  }
  return cikti;
}

/**
 * Metni paragraflara, gösterim parçalarına ve karşılaştırma kelimelerine ayırır.
 * Döner: { paragraflar: [[parçaNo]], parcalar: [{ham, idx, ops}], kelimeler: [], opsiyonel: [] }
 */
export function metniBol(metin) {
  const parcalar = [], kelimeler = [], opsiyonel = [], paragraflar = [];
  for (const satir of String(metin).split(/\n+/)) {
    const hamlar = satir.split(/\s+/).filter(Boolean);
    if (!hamlar.length) continue;
    const para = [];
    let derinlik = 0;
    for (const ham of hamlar) {
      const acilis = (ham.match(/[([]/g) || []).length;
      const kapanis = (ham.match(/[)\]]/g) || []).length;
      const ops = derinlik > 0 || acilis > 0;
      derinlik = Math.max(0, derinlik + acilis - kapanis);
      const idx = [];
      for (const x of kelimeParcala(ham)) {
        idx.push(kelimeler.length);
        kelimeler.push(x);
        opsiyonel.push(ops);
      }
      para.push(parcalar.length);
      parcalar.push({ ham, idx, ops });
    }
    paragraflar.push(para);
  }
  return { paragraflar, parcalar, kelimeler, opsiyonel };
}

function mesafe(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let onceki = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const simdi = [i];
    for (let j = 1; j <= n; j++) {
      simdi[j] = Math.min(onceki[j] + 1, simdi[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    onceki = simdi;
  }
  return onceki[n];
}

export function benzer(a, b) {
  if (a === b) return true;
  const uz = Math.max(a.length, b.length);
  if (uz <= 3) return false;
  return 1 - mesafe(a, b) / uz >= 0.8;
}

/**
 * Okurken hızlı, yaklaşık hizalama: her okunan kelime, sıradaki 6 zorunlu kelime içinde aranır.
 * durum: bekliyor | okundu | atlandi | gecildi (isteğe bağlı kelime okunmadan geçildi)
 */
export function canliHizala(ref, okunan, ops = []) {
  const durum = new Array(ref.length).fill('bekliyor');
  let i = 0;
  for (const w of okunan) {
    let zorunlu = 0;
    for (let a = i; a < ref.length && zorunlu <= 5; a++) {
      if (benzer(ref[a], w)) {
        for (let b = i; b < a; b++) durum[b] = ops[b] ? 'gecildi' : 'atlandi';
        durum[a] = 'okundu';
        i = a + 1;
        break;
      }
      if (!ops[a]) zorunlu++;
    }
  }
  return { durum, siradaki: i };
}

/**
 * Okuma bitince tam analiz (kelime düzeyinde düzenleme mesafesi).
 * durum: dogru | yanlis | atlanan | takilma | opsiyonel (isteğe bağlı ve okunmadı)
 * Skor yalnızca zorunlu kelimeler üzerinden hesaplanır.
 */
export function analizEt(ref, okunan, zamanlar = [], ops = []) {
  const n = ref.length, m = okunan.length;
  const sil = (i) => (ops[i] ? 0 : 1);
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = 1; i <= n; i++) dp[i][0] = dp[i - 1][0] + sil(i - 1);
  for (let j = 0; j <= m; j++) dp[0][j] = j;
  const esit = [];
  for (let i = 0; i < n; i++) {
    esit.push(new Uint8Array(m));
    for (let j = 0; j < m; j++) esit[i][j] = benzer(ref[i], okunan[j]) ? 1 : 0;
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + sil(i - 1), dp[i][j - 1] + 1, dp[i - 1][j - 1] + (esit[i - 1][j - 1] ? 0 : 1));
    }
  }
  const sonuc = ref.map(() => ({ durum: 'atlanan', okunan: '', j: -1 }));
  const fazlalar = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (esit[i - 1][j - 1] ? 0 : 1)) {
      sonuc[i - 1] = esit[i - 1][j - 1]
        ? { durum: 'dogru', okunan: okunan[j - 1], j: j - 1 }
        : { durum: 'yanlis', okunan: okunan[j - 1], j: j - 1 };
      i--; j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + sil(i - 1)) {
      sonuc[i - 1] = { durum: 'atlanan', okunan: '', j: -1 };
      i--;
    } else {
      fazlalar.push({ once: i, kelime: okunan[j - 1] });
      j--;
    }
  }
  // Takılma 1: fazladan okunan kelime komşu kelimenin tekrarı ya da yarım hali.
  for (const f of fazlalar) {
    const hedef = f.once < n ? f.once : n - 1;
    const sonraki = ref[f.once], onceki = ref[f.once - 1];
    const tekrar = (sonraki && (benzer(f.kelime, sonraki) || (f.kelime.length >= 2 && sonraki.startsWith(f.kelime)))) ||
      (onceki && benzer(f.kelime, onceki));
    if (tekrar && hedef >= 0 && sonuc[hedef].durum === 'dogru') sonuc[hedef].durum = 'takilma';
  }
  // Takılma 2: iki doğru kelime arasında 2,5 saniyeden uzun duraklama.
  for (let a = 1; a < n; a++) {
    const x = sonuc[a - 1], y = sonuc[a];
    if (y.durum !== 'dogru' || x.j < 0 || y.j < 0) continue;
    const t1 = zamanlar[x.j], t2 = zamanlar[y.j];
    if (t1 && t2 && t2 - t1 > 2500) y.durum = 'takilma';
  }
  // İsteğe bağlı kelimeler: okunduysa doğru, okunmadıysa ya da farklı okunduysa ceza yok.
  for (let a = 0; a < n; a++) {
    if (!ops[a]) continue;
    sonuc[a].durum = sonuc[a].durum === 'dogru' || sonuc[a].durum === 'takilma' ? 'dogru' : 'opsiyonel';
  }
  const sayilar = { dogru: 0, yanlis: 0, atlanan: 0, takilma: 0, fazla: fazlalar.length, zorunlu: 0 };
  sonuc.forEach((s, a) => {
    if (ops[a]) return;
    sayilar.zorunlu++;
    sayilar[s.durum]++;
  });
  const skor = sayilar.zorunlu ? Math.round(((sayilar.dogru + sayilar.takilma) / sayilar.zorunlu) * 1000) / 10 : 100;
  return { kelimeler: sonuc.map(({ durum, okunan: o }) => ({ durum, okunan: o })), sayilar, skor };
}
