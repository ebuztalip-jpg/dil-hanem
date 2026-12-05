// Nefes desenleri ve zamanlayıcı.

export const DESENLER = [
  { id: 'sakin', ad: 'Sakin', al: 4, tut1: 2, ver: 6, tut2: 0, not: 'Günlük gevşeme' },
  { id: 'derin', ad: 'Derin (5-2-7)', al: 5, tut1: 2, ver: 7, tut2: 0, not: 'Stres anları', yeni: true },
  { id: 'kutu', ad: 'Kutu nefesi', al: 4, tut1: 4, ver: 4, tut2: 4, not: 'Odaklanma' },
  { id: '478', ad: '4-7-8', al: 4, tut1: 7, ver: 8, tut2: 0, not: 'Uyku öncesi' },
  { id: 'ozel', ad: 'Özel', not: 'Kendi ritmin' },
];

export function desenBul(id, ozel) {
  const d = DESENLER.find((x) => x.id === id) || DESENLER[0];
  return d.id === 'ozel' ? { ...d, ...ozel } : d;
}

export function desenOzeti(d) {
  const p = [`Al ${d.al}`];
  if (d.tut1) p.push(`Tut ${d.tut1}`);
  p.push(`Ver ${d.ver}`);
  if (d.tut2) p.push(`Tut ${d.tut2}`);
  return p.join(' · ');
}

export function donguSuresi(d) {
  return d.al + d.tut1 + d.ver + d.tut2;
}

const KUCUK = 0.55;
const yumusak = (p) => (1 - Math.cos(Math.PI * p)) / 2;

export class NefesMotoru {
  constructor(desen, toplamSn, { onKare, onEvre, onBitti }) {
    this.evreler = [
      { id: 'al', ad: 'Nefes Al', sn: desen.al },
      { id: 'tut', ad: 'Tut', sn: desen.tut1 },
      { id: 'ver', ad: 'Nefes Ver', sn: desen.ver },
      { id: 'tut2', ad: 'Tut', sn: desen.tut2 },
    ].filter((e) => e.sn > 0);
    this.dongu = this.evreler.reduce((a, e) => a + e.sn, 0);
    this.toplam = toplamSn;
    this.onKare = onKare;
    this.onEvre = onEvre;
    this.onBitti = onBitti;
    this.birikmis = 0;
    this.calisiyor = false;
    this.sonEvre = null;
    this._kare = this._kare.bind(this);
  }

  baslat() {
    this.calisiyor = true;
    this.baslangic = performance.now();
    this.raf = requestAnimationFrame(this._kare);
  }

  gecen() {
    return this.birikmis + (this.calisiyor ? (performance.now() - this.baslangic) / 1000 : 0);
  }

  duraklat() {
    if (!this.calisiyor) return;
    this.birikmis = this.gecen();
    this.calisiyor = false;
    cancelAnimationFrame(this.raf);
  }

  devam() {
    if (this.calisiyor) return;
    this.baslat();
  }

  bitir() {
    const g = this.gecen();
    this.calisiyor = false;
    cancelAnimationFrame(this.raf);
    return { gecenSn: Math.min(g, this.toplam), dongu: Math.floor(Math.min(g, this.toplam) / this.dongu) };
  }

  _kare() {
    if (!this.calisiyor) return;
    const g = this.gecen();
    if (g >= this.toplam) {
      this.onBitti(this.bitir());
      return;
    }
    let t = g % this.dongu;
    let evre = this.evreler[0];
    for (const e of this.evreler) {
      if (t < e.sn) { evre = e; break; }
      t -= e.sn;
    }
    const p = t / evre.sn;
    let olcek;
    if (evre.id === 'al') olcek = KUCUK + (1 - KUCUK) * yumusak(p);
    else if (evre.id === 'tut') olcek = 1;
    else if (evre.id === 'ver') olcek = 1 - (1 - KUCUK) * yumusak(p);
    else olcek = KUCUK;
    if (this.sonEvre !== evre.id + Math.floor(g / this.dongu)) {
      this.sonEvre = evre.id + Math.floor(g / this.dongu);
      this.onEvre(evre);
    }
    this.onKare({ evre, kalanEvre: Math.ceil(evre.sn - t), olcek, gecen: g, toplam: this.toplam });
    this.raf = requestAnimationFrame(this._kare);
  }
}
