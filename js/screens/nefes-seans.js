import { api, bugunTarih, yeniId } from '../api.js';
import { ayarlar } from '../store.js';
import { esc, IKON, sureMetni, ton, titret, ekranAcikTut, dkMetni } from '../ui.js';
import { NefesMotoru, desenBul } from '../lib/breath.js';

const TONLAR = { al: 523, tut: 440, ver: 392, tut2: 440 };

export default {
  navGizle: true,

  render(kok, app) {
    const ekranNo = app.sayac;
    const a = ayarlar();
    const ayar = app.oturum.nefes || { desen: desenBul(a.desen, a.ozel), sureDk: a.sureDk };
    const desen = ayar.desen;
    const toplam = ayar.sureDk * 60;
    const evreAdlari = [['al', 'Al', desen.al], ['tut', 'Tut', desen.tut1], ['ver', 'Ver', desen.ver], ['tut2', 'Tut', desen.tut2]].filter((x) => x[2] > 0);

    kok.innerHTML = `
      <header class="ust">
        <button class="ikon-btn" data-act="kapat" aria-label="Kapat">${IKON.geri}</button>
        <div style="flex:1;text-align:center"><h1 style="font-size:18px">${esc(desen.ad)}</h1><p>Toplam ${ayar.sureDk} dk</p></div>
        <span style="width:42px"></span>
      </header>
      <div class="nefes-alan">
        <div class="nefes-iz"></div>
        <div class="nefes-hale"></div>
        <div class="nefes-cember"></div>
        <div class="nefes-yazi"><div class="evre">Hazır ol</div><div class="sayac">3</div></div>
      </div>
      <div class="ilerleme"><i></i></div>
      <p class="soluk kucuk" style="text-align:center" data-kalan>${sureMetni(toplam)} kaldı</p>
      <div class="evreler">${evreAdlari.map(([id, ad, sn]) => `<span class="cip" data-evre="${id}">${ad} ${sn} sn</span>`).join('')}</div>
      <div class="btn-satir">
        <button class="btn" data-act="duraklat" disabled>Duraklat</button>
        <button class="btn ikincil" data-act="bitir" disabled>Bitir</button>
      </div>`;

    const $ = (s) => kok.querySelector(s);
    const cember = $('.nefes-cember'), hale = $('.nefes-hale');
    const evreYazi = $('.evre'), sayac = $('.sayac'), cubuk = $('.ilerleme i'), kalan = $('[data-kalan]');
    const btnDuraklat = $('[data-act="duraklat"]'), btnBitir = $('[data-act="bitir"]');

    this.birak = ekranAcikTut();
    let bitti = false;

    const motor = new NefesMotoru(desen, toplam, {
      onKare: ({ evre, kalanEvre, olcek, gecen }) => {
        cember.style.transform = `scale(${olcek})`;
        hale.style.transform = `scale(${olcek * 1.12})`;
        evreYazi.textContent = evre.ad;
        sayac.textContent = kalanEvre;
        cubuk.style.width = (gecen / toplam) * 100 + '%';
        kalan.textContent = sureMetni(toplam - gecen) + ' kaldı';
      },
      onEvre: (evre) => {
        for (const c of kok.querySelectorAll('[data-evre]')) c.classList.toggle('secili', c.dataset.evre === evre.id);
        if (a.ses) ton(TONLAR[evre.id]);
        if (a.titresim) titret(evre.id === 'al' ? 40 : 20);
      },
      onBitti: (s) => bitir(s),
    });
    this.motor = motor;

    // 3 saniyelik geri sayım
    let geri = 3;
    this.geriSayim = setInterval(() => {
      geri--;
      if (geri > 0) { sayac.textContent = geri; return; }
      clearInterval(this.geriSayim);
      btnDuraklat.disabled = btnBitir.disabled = false;
      motor.baslat();
    }, 1000);

    const bitir = async (s) => {
      if (bitti) return;
      bitti = true;
      clearInterval(this.geriSayim);
      if (s.gecenSn < 10) {
        app.git('/nefes');
        return;
      }
      const skor = Math.round((s.gecenSn / toplam) * 100);
      const sonuc = await api.oturumKaydet({
        oturumId: yeniId(), userId: app.profil, tarih: bugunTarih(), tur: 'NEFES',
        sureSn: Math.round(s.gecenSn), skor, kaynak: 'uygulama', detay: { desen: desen.id, ad: desen.ad, dongu: s.dongu },
      });
      app.durum = sonuc.durum || api.durumOnbellek();
      if (app.sayac !== ekranNo) return;
      const ben = app.ben();
      const tamam = ben && ben.nefes;
      kok.innerHTML = `
        <header class="ust"><div><h1>Seans bitti</h1><p>${esc(desen.ad)}</p></div></header>
        <div class="kart" style="text-align:center;padding:26px 16px">
          <div class="sonuc-rozet ${tamam ? '' : 'eksik'}">${tamam ? '✓ Günlük nefes hedefi tamam' : ben ? `Bugün ${dkMetni(ben.nefesDk)} / ${ben.nefesHedef} dk` : 'Kaydedildi'}</div>
          <div class="skorlar" style="margin-top:20px">
            <div><b>${sureMetni(s.gecenSn)}</b><span>bu seans</span></div>
            <div><b>${s.dongu}</b><span>döngü</span></div>
            <div><b>${ben ? dkMetni(ben.nefesDk) : '—'}</b><span>bugün (dk)</span></div>
          </div>
        </div>
        <p class="bekleyen">${sonuc.gonderildi ? 'Kaydedildi.' : sonuc.cevrimdisi ? 'İnternet yok: kayıt telefonda bekliyor, bağlantı gelince gönderilecek.' : 'Kayıt telefonda bekliyor: ' + esc(sonuc.hata || '')}</p>
        <div class="btn-satir"><button class="btn" data-git="/nefes">Tekrar</button><button class="btn ana" data-git="/panel">Panele dön</button></div>`;
    };

    this.gorunum = () => {
      if (document.visibilityState === 'hidden' && motor.calisiyor) {
        motor.duraklat();
        btnDuraklat.textContent = 'Devam et';
      }
    };
    document.addEventListener('visibilitychange', this.gorunum);

    kok.onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'duraklat') {
        if (motor.calisiyor) { motor.duraklat(); b.textContent = 'Devam et'; }
        else { motor.devam(); b.textContent = 'Duraklat'; }
      } else if (b.dataset.act === 'bitir') {
        bitir(motor.bitir());
      } else if (b.dataset.act === 'kapat') {
        if (!motor.calisiyor || confirm('Seansı bitirmek istiyor musun?')) {
          if (motor.gecen() >= 10) bitir(motor.bitir());
          else { bitti = true; motor.bitir(); app.git('/nefes'); }
        }
      }
    };
  },

  temizle() {
    clearInterval(this.geriSayim);
    if (this.motor) this.motor.bitir();
    if (this.birak) this.birak();
    document.removeEventListener('visibilitychange', this.gorunum);
  },
};
