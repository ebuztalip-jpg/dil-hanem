import { api } from '../api.js';
import { esc, IKON, konus, sureMetni, dkMetni } from '../ui.js';
import { kelimeParcala } from '../lib/align.js';
import { zamanlayici } from '../lib/zamanlayici.js';

const ONCELIK = { yanlis: 4, atlanan: 3, takilma: 2, dogru: 1, opsiyonel: 0 };
const RENK = {
  dogru: 'rgba(31,157,85,0.28)',
  yanlis: 'rgba(214,69,69,0.4)',
  atlanan: 'rgba(110,110,120,0.4)',
  takilma: 'rgba(217,146,0,0.4)',
};
const TUR_ADI = { yanlis: 'yanlış okundu', atlanan: 'atlandı', takilma: 'takılındı' };

function temizKelime(ham) {
  return ham.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

function tokenHam(s) {
  const ham = [];
  for (const p of s.parcalar) for (const i of p.idx) ham[i] = temizKelime(p.ham);
  return ham;
}

function ozetCumleleri(s, ham) {
  const d = s.analiz.sayilar;
  const c = [`${d.zorunlu} kelimeden ${d.dogru + d.takilma} tanesini doğru okudun.`];
  const y = s.hatalar.find((h) => h.tur === 'yanlis');
  const a = s.hatalar.find((h) => h.tur === 'atlanan');
  const t = s.hatalar.find((h) => h.tur === 'takilma');
  if (y) c.push(`"${ham[y.i]}" kelimesini "${y.okunan}" diye okudun.`);
  if (a) c.push(`"${ham[a.i]}" kelimesini atladın.`);
  if (t) c.push(`"${ham[t.i]}" kelimesinde takıldın.`);
  if (!y && !a && !t) c.push('Harika, hiç hata yok!');
  return c;
}

/** Kitap fotoğrafı/fotoğrafları üzerinde okunan kelimeleri renkle işaretler. */
function sayfaUstuIsaretler(s) {
  const k = s.okuma.kitap;
  if (!k || !k.kelimeler || !k.kelimeler.length || !k.sayfalar) return '';
  const jetonlar = [];
  for (const w of k.kelimeler) for (const parca of kelimeParcala(w.text)) jetonlar.push({ parca, kutular: w.kutular });
  if (jetonlar.length !== s.kelimeler.length || jetonlar.some((x, i) => x.parca !== s.kelimeler[i])) return '';
  const sayfaIsaret = k.sayfalar.map(() => []);
  jetonlar.forEach((x, i) => {
    const durum = s.analiz.kelimeler[i].durum;
    if (!RENK[durum]) return;
    for (const b of x.kutular) {
      const sy = k.sayfalar[b.s];
      if (!sy) continue;
      sayfaIsaret[b.s].push(`<span class="isaret" style="left:${(b.x0 / sy.genislik) * 100}%;top:${(b.y0 / sy.yukseklik) * 100}%;width:${((b.x1 - b.x0) / sy.genislik) * 100}%;height:${((b.y1 - b.y0) / sy.yukseklik) * 100}%;background:${RENK[durum]}"></span>`);
    }
  });
  const goster = sayfaIsaret.map((isaretler, i) => (isaretler.length
    ? `<div class="sayfa-gorsel">${k.sayfalar.length > 1 ? `<span class="sayfa-etiket">Sayfa ${i + 1}</span>` : ''}<img src="${k.sayfalar[i].veri}" alt="Kitap sayfası ${i + 1}">${isaretler.join('')}</div>`
    : '')).join('');
  return goster ? `<div class="bolum"><div class="bolum-baslik"><h2>Sayfa üzerinde</h2></div>${goster}</div>` : '';
}

export default {
  render(kok, app) {
    const s = app.oturum.sonuc;
    if (!s) {
      app.git('/okuma');
      return;
    }
    const sayac = app.sayac;
    const d = s.analiz.sayilar;
    const ham = tokenHam(s);
    const metin = s.paragraflar.map((pa) => '<p>' + pa.map((pi) => {
      const p = s.parcalar[pi];
      if (!p.idx.length) return esc(p.ham);
      const durum = p.idx.map((i) => s.analiz.kelimeler[i].durum).sort((a, b) => ONCELIK[b] - ONCELIK[a])[0];
      const ops = p.ops ? ' ops' : '';
      if (durum === 'yanlis') {
        const ok = p.idx.map((i) => s.analiz.kelimeler[i].okunan).filter(Boolean).join(' ');
        return `<span class="yanlis">${esc(p.ham)}<small>(${esc(ok)})</small></span>`;
      }
      if (durum === 'dogru') return p.ops ? `<span class="ops">${esc(p.ham)}</span>` : esc(p.ham);
      return `<span class="${durum}${ops}">${esc(p.ham)}</span>`;
    }).join(' ') + '</p>').join('');

    const benzersiz = [];
    for (const h of s.hatalar) if (!benzersiz.some((x) => x.beklenen === h.beklenen)) benzersiz.push(h);
    const cumleler = ozetCumleleri(s, ham);
    const z = zamanlayici();

    kok.innerHTML = `
      <header class="ust">
        <button class="ikon-btn" data-git="${s.okuma.kitap ? '/kitap' : '/okuma'}" aria-label="Geri">${IKON.geri}</button>
        <div><h1 style="font-size:19px">${esc(s.okuma.baslik)}</h1><p>Sesli kontrol sonucu</p></div>
      </header>
      <div class="geri-bildirim"><div>${cumleler.map((c, i) => (i ? esc(c) : `<b>${esc(c)}</b>`)).join('<br>')}</div></div>
      <div class="skorlar" style="margin-top:12px">
        <div class="kart"><b>%${s.analiz.skor}</b><span>Doğruluk</span></div>
        <div class="kart"><b>${s.wpm}</b><span>kelime/dk</span></div>
        <div class="kart"><b>${sureMetni(s.sureSn)}</b><span>süre</span></div>
      </div>
      ${sayfaUstuIsaretler(s)}
      <div class="bolum kart"><div class="rapor-metin">${metin}</div>
        <div class="lejant"><span class="l-kotu">Yanlış (${d.yanlis})</span><span class="l-soluk">Atlanan (${d.atlanan})</span><span class="l-uyari">Takılma (${d.takilma})</span></div>
      </div>
      ${benzersiz.length ? `<div class="bolum"><div class="bolum-baslik"><h2>Zorlandığın kelimeler</h2><span>▶ ile telaffuzu dinle</span></div>
        <div class="kart" style="padding:4px 14px">${benzersiz.slice(0, 8).map((h) => `
          <div class="kelime-satir"><span>${esc(ham[h.i])}</span>
            <span class="sag">${TUR_ADI[h.tur]}<button class="oynat" data-kelime="${esc(ham[h.i])}" aria-label="Dinle">${IKON.oynat}</button></span></div>`).join('')}
        </div></div>` : ''}
      <p class="bekleyen" data-kayit>Kaydediliyor…</p>
      <div class="btn-satir">
        <button class="btn" data-git="/okuma/seans">Tekrar oku</button>
        ${z ? '<button class="btn ana" data-git="/okuma/zamanlayici">Okumaya dön</button>' : '<button class="btn ana" data-git="/panel">Panele dön</button>'}
      </div>`;

    kok.onclick = (e) => {
      const k = e.target.closest('[data-kelime]');
      if (k) konus(k.dataset.kelime);
    };

    Promise.resolve(s.kayit).then((sonuc) => {
      app.durum = (sonuc && sonuc.durum) || api.durumOnbellek();
      const yazi = app.sayac === sayac && kok.querySelector('[data-kayit]');
      if (!yazi || !sonuc) return;
      const ben = app.ben();
      const bugun = ben ? ` Bugünkü okuma: ${dkMetni(ben.okumaDk)} / ${ben.okumaHedef} dk.` : '';
      yazi.textContent = (sonuc.gonderildi ? 'Kaydedildi.' : 'Kayıt telefonda bekliyor, internet gelince gönderilecek.') + bugun;
    });
  },
};
