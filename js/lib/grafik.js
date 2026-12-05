// Basit SVG grafikler (harici kütüphane gerektirmez).
import { esc } from '../ui.js';

const G = 320, Y = 150, SOL = 30, SAG = 10, UST = 12, ALT = 22;

function kisaTarih(t) {
  const [, a, g] = t.split('-');
  return `${Number(g)}.${a}`;
}

function eksen(min, max, birim) {
  const satirlar = [];
  for (let i = 0; i <= 2; i++) {
    const v = min + ((max - min) * i) / 2;
    const y = Y - ALT - ((Y - ALT - UST) * i) / 2;
    satirlar.push(`<line x1="${SOL}" x2="${G - SAG}" y1="${y}" y2="${y}" class="g-izgara"/>`);
    satirlar.push(`<text x="${SOL - 6}" y="${y + 4}" text-anchor="end" class="g-etiket">${Math.round(v)}${birim}</text>`);
  }
  return satirlar.join('');
}

function xKonum(i, adet) {
  return adet <= 1 ? (SOL + G - SAG) / 2 : SOL + ((G - SOL - SAG) * i) / (adet - 1);
}

export function cizgiGrafik({ tarihler, seriler, birim = '', min, max }) {
  const tum = seriler.flatMap((s) => s.degerler).filter((v) => v !== null);
  if (!tum.length) return '<p class="bos">Bu dönemde veri yok.</p>';
  const alt = min ?? Math.max(0, Math.floor(Math.min(...tum) / 10) * 10 - 10);
  const ust = max ?? Math.ceil(Math.max(...tum) / 10) * 10 + 5;
  const yKonum = (v) => Y - ALT - ((v - alt) / (ust - alt || 1)) * (Y - ALT - UST);
  const cizgiler = seriler.map((s) => {
    let d = '', acik = false;
    const noktalar = [];
    s.degerler.forEach((v, i) => {
      if (v === null) { acik = false; return; }
      const x = xKonum(i, tarihler.length).toFixed(1), y = yKonum(v).toFixed(1);
      d += (acik ? 'L' : 'M') + x + ' ' + y;
      acik = true;
      noktalar.push(`<circle cx="${x}" cy="${y}" r="2.4" fill="${s.renk}"/>`);
    });
    return `<path d="${d}" fill="none" stroke="${s.renk}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${tarihler.length <= 31 ? noktalar.join('') : ''}`;
  });
  return `<svg class="grafik" viewBox="0 0 ${G} ${Y}" role="img">
    ${eksen(alt, ust, birim)}
    ${cizgiler.join('')}
    <text x="${SOL}" y="${Y - 4}" class="g-etiket">${esc(kisaTarih(tarihler[0]))}</text>
    <text x="${G - SAG}" y="${Y - 4}" text-anchor="end" class="g-etiket">${esc(kisaTarih(tarihler[tarihler.length - 1]))}</text>
  </svg>`;
}

export function cubukGrafik({ tarihler, seriler, birim = '' }) {
  const tum = seriler.flatMap((s) => s.degerler);
  const ust = Math.max(5, Math.ceil(Math.max(...tum, 0) / 5) * 5);
  const yKonum = (v) => Y - ALT - (v / ust) * (Y - ALT - UST);
  const adet = tarihler.length;
  const genis = (G - SOL - SAG) / adet;
  const cubuk = Math.max(1.5, (genis * 0.75) / seriler.length);
  const cubuklar = [];
  seriler.forEach((s, si) => {
    s.degerler.forEach((v, i) => {
      if (!v) return;
      const x = SOL + genis * i + (genis - cubuk * seriler.length) / 2 + cubuk * si;
      cubuklar.push(`<rect x="${x.toFixed(1)}" y="${yKonum(v).toFixed(1)}" width="${cubuk.toFixed(1)}" height="${(Y - ALT - yKonum(v)).toFixed(1)}" rx="1.5" fill="${s.renk}"/>`);
    });
  });
  return `<svg class="grafik" viewBox="0 0 ${G} ${Y}" role="img">
    ${eksen(0, ust, birim)}${cubuklar.join('')}
    <text x="${SOL}" y="${Y - 4}" class="g-etiket">${esc(kisaTarih(tarihler[0]))}</text>
    <text x="${G - SAG}" y="${Y - 4}" text-anchor="end" class="g-etiket">${esc(kisaTarih(tarihler[adet - 1]))}</text>
  </svg>`;
}

/** 12 hafta × 7 gün tamamlama takvimi. degerler: 84 adet 0 (boş) / 1 (tek görev) / 2 (tam gün). */
export function takvim(degerler, renk) {
  const kareler = degerler.map((v, i) => {
    const s = Math.floor(i / 7), r = i % 7;
    const dolgu = v === 0 ? 'none' : renk;
    const opak = v === 1 ? 0.35 : 1;
    const cizgi = v === 0 ? 'stroke="var(--cizgi)"' : '';
    return `<rect x="${s * 15}" y="${r * 15}" width="12" height="12" rx="3" fill="${dolgu}" fill-opacity="${opak}" ${cizgi}/>`;
  });
  return `<svg class="takvim" viewBox="0 0 178 103" role="img">${kareler.join('')}</svg>`;
}
