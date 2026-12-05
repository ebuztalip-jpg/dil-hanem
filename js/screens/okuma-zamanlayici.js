import { api } from '../api.js';
import { ayarlar } from '../store.js';
import { esc, IKON, sureMetni, dkMetni, ton, titret, toast } from '../ui.js';
import { zamanlayici, gecenSn, duraklat, devamEt, zamanlayiciBitir, zamanlayiciBaslat } from '../lib/zamanlayici.js';

const R = 104;
const CEVRE = 2 * Math.PI * R;

export default {
  navGizle: true,

  render(kok, app) {
    const sayac = app.sayac;
    this.bitiyor = false;
    const z0 = zamanlayici();
    if (!z0) {
      app.git('/okuma');
      return;
    }

    kok.innerHTML = `
      <header class="ust">
        <button class="ikon-btn" data-git="/okuma" aria-label="Geri">${IKON.geri}</button>
        <div style="flex:1;text-align:center"><h1 style="font-size:18px">${esc(z0.kitap || 'Kitap okuma')}</h1><p>Hedef ${Math.round(z0.hedefSn / 60)} dk</p></div>
        <span style="width:42px"></span>
      </header>
      <div class="sayac-alan">
        <svg viewBox="0 0 240 240" class="sayac-halka">
          <circle cx="120" cy="120" r="${R}" class="iz"/>
          <circle cx="120" cy="120" r="${R}" class="dolu" stroke-dasharray="0 ${CEVRE}" transform="rotate(-90 120 120)"/>
        </svg>
        <div class="sayac-yazi"><div class="kalan">--:--</div><div class="soluk">kaldı</div><div class="okunan soluk kucuk"></div></div>
      </div>
      <p class="soluk kucuk" style="text-align:center;min-height:20px" data-durum></p>
      <div class="btn-satir">
        <button class="btn" data-act="duraklat">Duraklat</button>
        <button class="btn ikincil" data-act="bitir">Bitir</button>
      </div>
      <div class="bolum">
        <button class="satir" data-act="sesli">
          <span class="satir-ikon">${IKON.mikrofon}</span>
          <span class="ana-metin"><b>Bir bölümü sesli kontrol et</b><small>Süre duraklar; sayfanın fotoğrafını çekip yüksek sesle oku</small></span>
          <span class="sag">›</span>
        </button>
      </div>
      <p class="bekleyen">Okurken telefonu kilitleyebilirsin; süre işlemeye devam eder ve dolunca kaydedilir.</p>`;

    const $ = (s) => kok.querySelector(s);
    const dolu = $('.dolu'), kalan = $('.kalan'), okunan = $('.okunan'), durum = $('[data-durum]'), btn = $('[data-act="duraklat"]');

    const bitir = async () => {
      if (this.bitiyor) return;
      this.bitiyor = true;
      clearInterval(this.t);
      const z = zamanlayici();
      const tamamlandi = z && gecenSn(z) >= z.hedefSn;
      const a = ayarlar();
      if (tamamlandi && a.ses) { ton(523, 0.3); setTimeout(() => ton(659, 0.4), 280); }
      if (tamamlandi && a.titresim) titret(250);
      const s = await zamanlayiciBitir(app.profil);
      if (!s) return app.sayac === sayac && app.git('/okuma');
      if (s.kaydedilmedi) {
        toast('30 saniyeden kısa okumalar kaydedilmez');
        return app.sayac === sayac && app.git('/okuma');
      }
      app.durum = s.durum || api.durumOnbellek();
      if (app.sayac !== sayac) return;
      const ben = app.ben();
      kok.innerHTML = `
        <header class="ust"><div><h1>${s.tamam ? 'Okuma tamamlandı' : 'Okuma kaydedildi'}</h1><p>${esc(s.kitap || 'Kitap okuma')}</p></div></header>
        <div class="kart" style="text-align:center;padding:26px 16px">
          <div class="sonuc-rozet ${ben && ben.okuma ? '' : 'eksik'}">${ben && ben.okuma ? '✓ Günlük okuma hedefi tamam' : ben ? `Bugün ${dkMetni(ben.okumaDk)} / ${ben.okumaHedef} dk` : 'Kaydedildi'}</div>
          <div class="skorlar" style="margin-top:20px">
            <div><b>${sureMetni(s.sn)}</b><span>bu okuma</span></div>
            <div><b>${ben ? dkMetni(ben.okumaDk) : '—'}</b><span>bugün (dk)</span></div>
            <div><b>${ben ? ben.okumaHedef : '—'}</b><span>hedef (dk)</span></div>
          </div>
        </div>
        <p class="bekleyen">${s.gonderildi ? 'Kaydedildi.' : 'Kayıt telefonda bekliyor, internet gelince gönderilecek.'}</p>
        <div class="btn-satir"><button class="btn" data-act="tekrar" data-kitap="${esc(s.kitap || '')}">5 dk daha oku</button><button class="btn ana" data-git="/panel">Panele dön</button></div>`;
    };

    const guncelle = () => {
      const z = zamanlayici();
      if (!z) return;
      const g = gecenSn(z);
      dolu.setAttribute('stroke-dasharray', `${(g / z.hedefSn) * CEVRE} ${CEVRE}`);
      kalan.textContent = sureMetni(z.hedefSn - g);
      okunan.textContent = 'Okunan ' + sureMetni(g);
      btn.textContent = z.calisiyor ? 'Duraklat' : 'Devam et';
      durum.textContent = z.calisiyor ? '' : 'Duraklatıldı';
      if (g >= z.hedefSn) bitir();
    };
    this.t = setInterval(guncelle, 500);
    guncelle();

    kok.onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const is = b.dataset.act;
      if (is === 'duraklat') {
        const z = zamanlayici();
        if (z && z.calisiyor) duraklat(); else devamEt();
        guncelle();
      } else if (is === 'bitir') {
        const z = zamanlayici();
        if (z && gecenSn(z) < z.hedefSn && !confirm('Okumayı şimdi bitirip okuduğun süreyi kaydedeyim mi?')) return;
        bitir();
      } else if (is === 'sesli') {
        duraklat();
        app.git('/kitap');
      } else if (is === 'tekrar') {
        zamanlayiciBaslat(5, b.dataset.kitap);
        app.git('/okuma/zamanlayici');
      }
    };
  },

  temizle() {
    clearInterval(this.t);
  },
};
