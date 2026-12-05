import { api, bugunTarih, yeniId } from '../api.js';
import { esc, IKON, toast, ekranAcikTut } from '../ui.js';
import { metniBol, canliHizala, analizEt } from '../lib/align.js';
import { Dinleyici, konusmaDestekli } from '../lib/speech.js';

export default {
  navGizle: true,

  render(kok, app) {
    const o = app.oturum.okuma;
    if (!o) {
      app.git('/okuma');
      return;
    }
    const { paragraflar, parcalar, kelimeler, opsiyonel } = metniBol(o.metin);
    const zorunlu = opsiyonel.filter((x) => !x).length;
    const opsVar = opsiyonel.some(Boolean);

    kok.innerHTML = `
      <header class="ust">
        <button class="ikon-btn" data-act="geri" aria-label="Geri">${IKON.geri}</button>
        <div><h1 style="font-size:19px">${esc(o.baslik)}</h1><p>${esc(o.alt || '')} · ${zorunlu} kelime</p></div>
      </header>
      ${konusmaDestekli ? '' : '<div class="uyari-kutu">Bu tarayıcı konuşma tanımayı desteklemiyor.</div>'}
      ${opsVar ? '<p class="soluk kucuk" style="margin-bottom:8px">Soluk yazılan parantez içlerini okumak isteğe bağlıdır.</p>' : ''}
      <div class="okuma-metin">${paragraflar.map((pa) => `<p>${pa.map((pi) => `<span data-p="${pi}">${esc(parcalar[pi].ham)}</span>`).join(' ')}</p>`).join('')}</div>
      <div class="mikrofon" data-mik>${IKON.mikrofon}</div>
      <p class="soluk kucuk" style="text-align:center" data-durum>Hazır olduğunda Başla'ya bas ve metni yüksek sesle oku.</p>
      <div class="lejant"><span class="l-iyi">okundu</span><span class="l-kotu">atlandı</span><span class="l-a1">sıradaki</span></div>
      <div class="btn-satir"><button class="btn ana" data-act="basla" ${konusmaDestekli ? '' : 'disabled'}>Başla</button></div>`;

    const spanlar = [];
    for (const s of kok.querySelectorAll('[data-p]')) spanlar[Number(s.dataset.p)] = s;
    const mik = kok.querySelector('[data-mik]');
    const durumYazi = kok.querySelector('[data-durum]');
    const btn = kok.querySelector('[data-act="basla"]');
    let sonSiradaki = -1;
    let baslangic = 0;
    let calisiyor = false;

    const guncelle = (okunan) => {
      const { durum, siradaki } = canliHizala(kelimeler, okunan, opsiyonel);
      parcalar.forEach((p, pi) => {
        let s = p.ops ? 'ops' : '';
        if (p.idx.some((i) => durum[i] === 'atlandi')) s += ' atlandi';
        else if (p.idx.length && p.idx.every((i) => durum[i] === 'okundu')) s += ' okundu';
        if (p.idx.includes(siradaki)) s += ' siradaki';
        spanlar[pi].className = s.trim();
      });
      if (siradaki !== sonSiradaki) {
        sonSiradaki = siradaki;
        const hedef = kok.querySelector('.siradaki');
        if (hedef && calisiyor) hedef.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    };
    guncelle([]);

    const sifirla = (mesaj) => {
      calisiyor = false;
      mik.classList.remove('dinliyor');
      durumYazi.textContent = mesaj;
      btn.textContent = 'Başla';
      btn.classList.add('ana');
      btn.classList.remove('ikincil');
      btn.disabled = false;
    };

    const dinleyici = new Dinleyici({
      onKelimeler: guncelle,
      onDurum: (d) => {
        mik.classList.toggle('dinliyor', d === 'dinliyor' && calisiyor);
        if (d === 'dinliyor' && calisiyor) durumYazi.textContent = 'Dinliyorum…';
      },
      onHata: (m) => {
        toast(m, 'hata');
        sifirla(m);
      },
    });
    this.dinleyici = dinleyici;

    const bitir = async () => {
      btn.disabled = true;
      btn.textContent = 'Değerlendiriliyor…';
      calisiyor = false;
      const { kelimeler: okunan, zamanlar } = await dinleyici.durdur();
      mik.classList.remove('dinliyor');
      if (this.birak) { this.birak(); this.birak = null; }
      if (!okunan.length) {
        toast('Hiç ses algılanmadı. Mikrofona yakın ve net oku.', 'hata');
        sifirla('Tekrar denemek için Başla\'ya bas.');
        return;
      }
      const sureSn = Math.max(1, (Date.now() - baslangic) / 1000);
      const analiz = analizEt(kelimeler, okunan, zamanlar, opsiyonel);
      const s = analiz.sayilar;
      const wpm = Math.round((s.dogru + s.takilma) / (sureSn / 60));
      const hatalar = analiz.kelimeler
        .map((k, i) => ({ i, beklenen: kelimeler[i], okunan: k.okunan, tur: k.durum }))
        .filter((h) => h.tur !== 'dogru' && h.tur !== 'opsiyonel');
      const kayit = api.oturumKaydet({
        oturumId: yeniId(), userId: app.profil, tarih: bugunTarih(), tur: 'OKUMA', kaynak: 'sesli',
        sureSn: Math.round(sureSn), skor: analiz.skor, wpm, metinId: o.metinId,
        dogru: s.dogru, yanlis: s.yanlis, atlanan: s.atlanan, takilma: s.takilma,
        detay: { hatalar: hatalar.slice(0, 60), toplam: s.zorunlu, baslik: o.baslik },
      });
      app.oturum.sonuc = { okuma: o, paragraflar, parcalar, kelimeler, opsiyonel, analiz, sureSn, wpm, hatalar, kayit };
      app.git('/okuma/rapor');
    };

    kok.onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'geri') {
        dinleyici.iptal();
        app.git(o.kitap ? '/kitap' : '/okuma');
      } else if (b.dataset.act === 'basla') {
        if (!calisiyor) {
          calisiyor = true;
          baslangic = Date.now();
          sonSiradaki = -1;
          guncelle([]);
          this.birak = ekranAcikTut();
          dinleyici.baslat();
          b.textContent = 'Bitir';
          b.classList.remove('ana');
          b.classList.add('ikincil');
          durumYazi.textContent = 'Mikrofon açılıyor…';
        } else {
          bitir();
        }
      }
    };
  },

  temizle() {
    if (this.dinleyici) this.dinleyici.iptal();
    if (this.birak) { this.birak(); this.birak = null; }
  },
};
