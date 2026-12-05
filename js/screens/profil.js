import { api, demoMod } from '../api.js';
import { profilYaz } from '../store.js';
import { esc, basHarfler } from '../ui.js';

export default {
  navGizle: true,

  async render(kok, app) {
    kok.innerHTML = `
      <div class="karsilama">
        <div class="logo"></div>
        <h1>Dil Hanem</h1>
        <p class="soluk">Bu telefonu kim kullanacak?</p>
      </div>
      <div id="liste"><div class="yukleniyor"><div><div class="donen"></div>Profiller yükleniyor…</div></div></div>
      ${demoMod ? '<p class="bekleyen">Demo modu: sunucu ayarlanmadı, veriler yalnızca bu telefonda tutulur.</p>' : ''}`;

    const liste = kok.querySelector('#liste');
    const goster = (kisiler) => {
      liste.innerHTML = kisiler.map((k) => `
        <button class="kart profil-kart satir" data-uid="${esc(k.userId)}" style="--renk:${esc(k.renk || 'var(--a1)')}">
          <span class="avatar">${esc(basHarfler(k.ad))}</span>
          <span class="ana-metin">${esc(k.ad)}</span>
        </button>`).join('');
    };

    try {
      const d = await api.durum('u1');
      goster(d.kullanicilar);
    } catch (e) {
      if (app.durum) {
        goster(app.durum.kullanicilar);
      } else {
        liste.innerHTML = `<div class="hata-kutu">${esc(e.message)}</div>
          <div class="btn-satir"><button class="btn" data-act="tekrar">Tekrar dene</button></div>`;
      }
    }

    kok.onclick = (e) => {
      if (e.target.closest('[data-act="tekrar"]')) return this.render(kok, app);
      const b = e.target.closest('[data-uid]');
      if (!b) return;
      profilYaz(b.dataset.uid);
      app.profil = b.dataset.uid;
      app.durum = null;
      app.git('/panel');
    };
  },
};
