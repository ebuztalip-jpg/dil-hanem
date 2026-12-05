// Tarayıcının konuşma tanıma özelliği (Web Speech API) için sarmalayıcı.
import { metniBol } from './align.js';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const konusmaDestekli = !!SR;
const android = /Android/i.test(navigator.userAgent);

export class Dinleyici {
  constructor({ onKelimeler, onDurum, onHata }) {
    this.onKelimeler = onKelimeler || (() => {});
    this.onDurum = onDurum || (() => {});
    this.onHata = onHata || (() => {});
    this.aktif = false;
    this.onceki = '';
    this.oturumMetni = '';
    this.zamanlar = [];
    this.kelimeler = [];
  }

  baslat() {
    if (!SR) {
      this.onHata('Bu tarayıcı konuşma tanımayı desteklemiyor. Android\'de Chrome, iPhone\'da Safari kullanın.');
      return;
    }
    this.aktif = true;
    this.onceki = '';
    this.oturumMetni = '';
    this.zamanlar = [];
    this.kelimeler = [];
    this._yeni();
  }

  _yeni() {
    const r = new SR();
    r.lang = 'tr-TR';
    // Android Chrome sürekli modda sonuçları tekrarlayabildiği için orada her cümleden sonra yeniden başlatıyoruz.
    r.continuous = !android;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onstart = () => this.onDurum('dinliyor');
    r.onresult = (e) => {
      let s = '';
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript + ' ';
      this.oturumMetni = s;
      this._bildir();
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.aktif = false;
        this.onHata('Mikrofon izni verilmedi. Tarayıcı ayarlarından bu siteye mikrofon izni verin.');
      } else if (e.error === 'network') {
        this.aktif = false;
        this.onHata('Konuşma tanıma için internet bağlantısı gerekiyor.');
      } else if (e.error === 'audio-capture') {
        this.aktif = false;
        this.onHata('Mikrofon bulunamadı.');
      }
    };
    r.onend = () => {
      this.onceki += ' ' + this.oturumMetni;
      this.oturumMetni = '';
      if (this.aktif) {
        setTimeout(() => this.aktif && this._yeni(), 120);
      } else {
        this.onDurum('durdu');
        if (this._bitti) this._bitti();
      }
    };
    this.r = r;
    try {
      r.start();
    } catch (e) {
      setTimeout(() => this.aktif && this._yeni(), 300);
    }
  }

  _bildir() {
    const k = metniBol(this.onceki + ' ' + this.oturumMetni).kelimeler;
    const simdi = performance.now();
    for (let i = this.zamanlar.length; i < k.length; i++) this.zamanlar[i] = simdi;
    this.kelimeler = k;
    this.onKelimeler(k);
  }

  /** Dinlemeyi durdurur; son sonuçların gelmesi için kısa süre bekler. */
  durdur() {
    this.aktif = false;
    return new Promise((coz) => {
      const zaman = setTimeout(coz, 1200);
      this._bitti = () => { clearTimeout(zaman); coz(); };
      try { this.r && this.r.stop(); } catch (e) { coz(); }
    }).then(() => ({
      kelimeler: metniBol(this.onceki + ' ' + this.oturumMetni).kelimeler,
      zamanlar: this.zamanlar.slice(),
    }));
  }

  iptal() {
    this.aktif = false;
    try { this.r && this.r.abort(); } catch (e) { /* yok say */ }
  }
}
