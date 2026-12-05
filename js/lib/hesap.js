// Seri, istatistik ve rozet hesapları.
// Aynı fonksiyonlar gas/Code.gs içinde de vardır: değiştirdikten sonra "node araclar/gas-olustur.mjs" çalıştırın.
// Bir görev, o gün o türde yapılan sürelerin toplamı kişinin günlük hedefine ulaşınca tamamlanmış sayılır.

export const VARSAYILAN_HEDEF = { nefes: 5, okuma: 15 };

export const ROZETLER = [
  { id: 'ilk_gun', ad: 'İlk tam gün', simge: '★' },
  { id: 'seri_7', ad: '7 gün seri', simge: '7' },
  { id: 'seri_30', ad: '30 gün seri', simge: '30' },
  { id: 'seri_100', ad: '100 gün seri', simge: '100' },
  { id: 'ortak_7', ad: 'Birlikte 7 gün', simge: '2×7' },
  { id: 'okuma_600', ad: '10 saat okuma', simge: '10s' },
  { id: 'nefes_60', ad: '60 dk nefes', simge: '60' },
  { id: 'dogruluk_95', ad: '%95 doğruluk', simge: '95' },
  { id: 'kitap_10', ad: '10 sesli kontrol', simge: '10' },
];

export function gunEkle(tarih, n) {
  const d = new Date(tarih + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function detayCoz(d) {
  if (!d) return {};
  if (typeof d === 'object') return d;
  try { return JSON.parse(d); } catch (e) { return {}; }
}

export function hedefleri(k) {
  return {
    nefes: Number(k && k.nefesHedef) || VARSAYILAN_HEDEF.nefes,
    okuma: Number(k && k.okumaHedef) || VARSAYILAN_HEDEF.okuma,
  };
}

/** Sesli kontrol oturumu mu (doğruluk ve hız bilgisi taşıyan okuma)? */
function sesliMi(o) {
  return o.tur === 'OKUMA' && (o.kaynak === 'sesli' || Number(o.wpm) > 0);
}

function yuvarla(dk) {
  return Math.round(dk * 10) / 10;
}

// Hedefe 5 saniye kala tamamlanmış sayılır (yuvarlama payı).
function tamamMi(sn, hedefDk) {
  return sn >= hedefDk * 60 - 5;
}

function gunHaritasi(oturumlar, k) {
  const h = hedefleri(k);
  const m = {};
  for (const o of oturumlar) {
    if (o.userId !== k.userId) continue;
    const g = m[o.tarih] || (m[o.tarih] = { nefesSn: 0, okumaSn: 0 });
    if (o.tur === 'NEFES') g.nefesSn += Number(o.sureSn) || 0;
    else if (o.tur === 'OKUMA') g.okumaSn += Number(o.sureSn) || 0;
  }
  for (const t in m) {
    m[t].nefes = tamamMi(m[t].nefesSn, h.nefes);
    m[t].okuma = tamamMi(m[t].okumaSn, h.okuma);
  }
  return m;
}

function tamGunKumesi(harita) {
  const s = {};
  for (const t in harita) if (harita[t].nefes && harita[t].okuma) s[t] = true;
  return s;
}

function seriHesapla(kume, bugun) {
  let d = kume[bugun] ? bugun : gunEkle(bugun, -1);
  let n = 0;
  while (kume[d]) { n++; d = gunEkle(d, -1); }
  return n;
}

function rekorHesapla(kume) {
  const gunler = Object.keys(kume).sort();
  let en = 0, n = 0, onceki = null;
  for (const t of gunler) {
    n = onceki && gunEkle(onceki, 1) === t ? n + 1 : 1;
    if (n > en) en = n;
    onceki = t;
  }
  return en;
}

function kesisim(a, b) {
  const s = {};
  for (const t in a) if (b && b[t]) s[t] = true;
  return s;
}

function ortalama(a) {
  return a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null;
}

function ortakKume(oturumlar, kullanicilar) {
  if (kullanicilar.length < 2) return {};
  return kesisim(
    tamGunKumesi(gunHaritasi(oturumlar, kullanicilar[0])),
    tamGunKumesi(gunHaritasi(oturumlar, kullanicilar[1]))
  );
}

export function zorKelimeler(oturumlar, userId, basTarih, limit) {
  const say = {};
  for (const o of oturumlar) {
    if (!sesliMi(o) || (userId && o.userId !== userId) || o.tarih < basTarih) continue;
    const hatalar = detayCoz(o.detay).hatalar || [];
    for (const h of hatalar) {
      const k = String(h.beklenen || '').toLocaleLowerCase('tr-TR');
      if (!k || h.tur === 'opsiyonel') continue;
      say[k] = (say[k] || 0) + 1;
    }
  }
  return Object.keys(say)
    .map((k) => ({ kelime: k, sayi: say[k] }))
    .sort((a, b) => b.sayi - a.sayi)
    .slice(0, limit || 10);
}

export function durumHesapla(oturumlar, kullanicilar, bugun, mesajlar) {
  const liste = kullanicilar.map((k) => {
    const h = gunHaritasi(oturumlar, k);
    const kume = tamGunKumesi(h);
    const bg = h[bugun] || { nefesSn: 0, okumaSn: 0, nefes: false, okuma: false };
    const hedef = hedefleri(k);
    let son = '';
    for (const o of oturumlar) if (o.userId === k.userId && o.zaman > son) son = o.zaman;
    return {
      userId: k.userId, ad: k.ad, renk: k.renk,
      nefes: bg.nefes, okuma: bg.okuma,
      nefesDk: yuvarla(bg.nefesSn / 60), okumaDk: yuvarla(bg.okumaSn / 60),
      nefesHedef: hedef.nefes, okumaHedef: hedef.okuma,
      seri: seriHesapla(kume, bugun), rekor: rekorHesapla(kume),
      sonAktivite: son,
    };
  });
  const ortak = ortakKume(oturumlar, kullanicilar);
  const hafta = [];
  for (let i = 6; i >= 0; i--) {
    const t = gunEkle(bugun, -i);
    hafta.push({ tarih: t, tam: !!ortak[t] });
  }
  return {
    tarih: bugun,
    kullanicilar: liste,
    ortakSeri: seriHesapla(ortak, bugun),
    ortakRekor: rekorHesapla(ortak),
    hafta,
    mesajlar: mesajlar || [],
  };
}

export function istatistikHesapla(oturumlar, kullanicilar, bugun, gun) {
  const bas = gunEkle(bugun, -(gun - 1));
  const tarihler = [];
  for (let i = 0; i < gun; i++) tarihler.push(gunEkle(bas, i));
  const takvimBas = gunEkle(bugun, -83);
  const kisiler = {};
  for (const k of kullanicilar) {
    const h = gunHaritasi(oturumlar, k);
    const kume = tamGunKumesi(h);
    const gunluk = {};
    for (const t of tarihler) gunluk[t] = { dogruluk: [], wpm: [], nefesSn: 0, okumaSn: 0 };
    const dog = [];
    let okumaSn = 0;
    for (const o of oturumlar) {
      if (o.userId !== k.userId) continue;
      const g = gunluk[o.tarih];
      if (!g) continue;
      if (o.tur === 'NEFES') {
        g.nefesSn += Number(o.sureSn) || 0;
      } else if (o.tur === 'OKUMA') {
        g.okumaSn += Number(o.sureSn) || 0;
        okumaSn += Number(o.sureSn) || 0;
        if (sesliMi(o)) {
          g.dogruluk.push(Number(o.skor) || 0);
          dog.push(Number(o.skor) || 0);
          if (Number(o.wpm)) g.wpm.push(Number(o.wpm));
        }
      }
    }
    const durumDizisi = (t) => {
      const x = h[t];
      if (!x) return 0;
      return x.nefes && x.okuma ? 2 : x.nefes || x.okuma || x.nefesSn || x.okumaSn ? 1 : 0;
    };
    const takvim = [];
    for (let i = 0; i < 84; i++) takvim.push(durumDizisi(gunEkle(takvimBas, i)));
    kisiler[k.userId] = {
      dogruluk: tarihler.map((t) => ortalama(gunluk[t].dogruluk)),
      wpm: tarihler.map((t) => ortalama(gunluk[t].wpm)),
      nefesDk: tarihler.map((t) => yuvarla(gunluk[t].nefesSn / 60)),
      okumaDk: tarihler.map((t) => yuvarla(gunluk[t].okumaSn / 60)),
      takvim,
      ozet: {
        seri: seriHesapla(kume, bugun),
        rekor: rekorHesapla(kume),
        okumaDk: Math.round(okumaSn / 60),
        ortDogruluk: dog.length ? Math.round(ortalama(dog)) : null,
      },
    };
  }
  const ortak = ortakKume(oturumlar, kullanicilar);
  const ortakTakvim = [];
  for (let i = 0; i < 84; i++) {
    const t = gunEkle(takvimBas, i);
    let v = 2;
    for (const k of kullanicilar) v = Math.min(v, kisiler[k.userId].takvim[i]);
    ortakTakvim.push(ortak[t] ? 2 : v);
  }
  return {
    tarihler,
    takvimBas,
    kisiler,
    ortak: { seri: seriHesapla(ortak, bugun), rekor: rekorHesapla(ortak), takvim: ortakTakvim },
    zorKelimeler: zorKelimeler(oturumlar, null, bas, 10),
  };
}

export function basariHesapla(oturumlar, kullanicilar, bugun, userId) {
  const ben = kullanicilar.find((k) => k.userId === userId) || { userId };
  const benim = oturumlar.filter((o) => o.userId === userId);
  const kume = tamGunKumesi(gunHaritasi(oturumlar, ben));
  const rekor = rekorHesapla(kume);
  const ortakRekor = rekorHesapla(ortakKume(oturumlar, kullanicilar));
  let dogruKelime = 0, nefesSn = 0, okumaSn = 0, sesliKontrol = 0, enIyi = 0;
  for (const o of benim) {
    if (o.tur === 'OKUMA') {
      okumaSn += Number(o.sureSn) || 0;
      if (sesliMi(o)) {
        sesliKontrol++;
        dogruKelime += Number(o.dogru) || 0;
        enIyi = Math.max(enIyi, Number(o.skor) || 0);
      }
    } else if (o.tur === 'NEFES') {
      nefesSn += Number(o.sureSn) || 0;
    }
  }
  const kazanilan = {
    ilk_gun: rekor >= 1, seri_7: rekor >= 7, seri_30: rekor >= 30, seri_100: rekor >= 100,
    ortak_7: ortakRekor >= 7, okuma_600: okumaSn >= 36000, nefes_60: nefesSn >= 3600,
    dogruluk_95: enIyi >= 95, kitap_10: sesliKontrol >= 10,
  };
  const buHaftaBas = gunEkle(bugun, -6);
  const gecenHaftaBas = gunEkle(bugun, -13);
  let tamGun = 0;
  for (let i = 0; i < 7; i++) if (kume[gunEkle(bugun, -i)]) tamGun++;
  const buDog = [], buWpm = [], gecenWpm = [];
  let haftaOkumaSn = 0;
  for (const o of benim) {
    if (o.tur !== 'OKUMA') continue;
    if (o.tarih >= buHaftaBas) {
      haftaOkumaSn += Number(o.sureSn) || 0;
      if (sesliMi(o)) {
        buDog.push(Number(o.skor) || 0);
        if (Number(o.wpm)) buWpm.push(Number(o.wpm));
      }
    } else if (o.tarih >= gecenHaftaBas && sesliMi(o) && Number(o.wpm)) {
      gecenWpm.push(Number(o.wpm));
    }
  }
  const a = ortalama(buWpm), b = ortalama(gecenWpm);
  return {
    rozetler: ROZETLER.map((r) => ({ id: r.id, ad: r.ad, simge: r.simge, kazanildi: !!kazanilan[r.id] })),
    hafta: {
      tamGun,
      okumaDk: Math.round(haftaOkumaSn / 60),
      dogruluk: buDog.length ? Math.round(ortalama(buDog)) : null,
      wpmFark: a !== null && b !== null ? Math.round(a - b) : null,
    },
    kelimeDefteri: zorKelimeler(oturumlar, userId, gunEkle(bugun, -60), 20),
    toplam: { dogruKelime, nefesDk: Math.round(nefesSn / 60), okumaDk: Math.round(okumaSn / 60), sesliKontrol },
  };
}
