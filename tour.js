// v70: جولة تعريفية قصيرة لكل أيقونة عند فتح الحساب أول مرة (تُعاد من زر «جولة تعريفية» في الرئيسية)
(function () {
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const key = (o) => 'sc_tour1:' + ((o && o.me && o.me.user_id) || 'x');
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return '1'; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const T = { on: false, i: 0, steps: [], org: null, el: null };

  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const find = (sel) => [...document.querySelectorAll(sel)].find(visible) || null;
  const app = () => window.RafiqApp;

  // ترتيب الخطوات حسب ما يظهر في القائمة (الجانبية على الكمبيوتر، والسفلية + «المزيد» على الهاتف)
  function collect() {
    const side = find('.sidenav');
    if (side) return [...side.querySelectorAll('[data-mod]')].filter(visible).map(e => e.dataset.mod);
    const out = [...document.querySelectorAll('.bnav [data-mod]')].filter(visible).map(e => e.dataset.mod);
    if (find('.bnav [data-act="more-menu"]')) out.push('__more');
    return out;
  }
  function moreKeys() { return [...document.querySelectorAll('.moresheet [data-mod]')].map(e => e.dataset.mod); }

  function close(done) {
    T.on = false; if (T.el) T.el.remove(); T.el = null;
    window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true);
    if (done !== false) ls.set(key(T.org), '1');
    if (document.querySelector('.moresheet') && app()) app().act('more-close');
  }
  function target() {
    const k = T.steps[T.i];
    if (!k || k === '__welcome' || k === '__end') return null;
    if (k === '__more') return find('.bnav [data-act="more-menu"]');
    return find(`[data-mod="${k}"]`);
  }
  function place() {
    if (!T.el) return;
    const ring = T.el.querySelector('.tourring'), bub = T.el.querySelector('.tourbub'), tg = target();
    if (!tg) { ring.style.display = 'none'; bub.classList.add('center'); bub.style.top = ''; bub.style.left = ''; return; }
    const r = tg.getBoundingClientRect(), pad = 4;
    ring.style.display = 'block';
    Object.assign(ring.style, { top: (r.top - pad) + 'px', left: (r.left - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
    bub.classList.remove('center');
    const bw = Math.min(320, window.innerWidth - 24), bh = bub.offsetHeight || 160;
    let top = r.bottom + 12; if (top + bh > window.innerHeight - 8) top = Math.max(8, r.top - bh - 12);
    let left = r.left + r.width / 2 - bw / 2; left = Math.max(12, Math.min(window.innerWidth - bw - 12, left));
    if (r.width > window.innerWidth * 0.5 || (r.left > window.innerWidth * 0.55 && window.innerWidth >= 1000)) { // القائمة الجانبية: الفقاعة بجانبها
      const rtl = document.dir === 'rtl' || document.documentElement.dir === 'rtl';
      if (window.innerWidth >= 1000) { left = rtl ? Math.max(12, r.left - bw - 14) : Math.min(window.innerWidth - bw - 12, r.right + 14); top = Math.max(8, Math.min(window.innerHeight - bh - 8, r.top - 10)); }
    }
    Object.assign(bub.style, { top: top + 'px', left: left + 'px', width: bw + 'px' });
  }
  function draw() {
    const k = T.steps[T.i], n = T.steps.filter(x => x[0] !== '_' || x === '__more').length;
    const idx = T.steps.slice(0, T.i + 1).filter(x => x[0] !== '_' || x === '__more').length;
    let title, body;
    if (k === '__welcome') { title = t('tour_welcome_t'); body = t('tour_welcome_b', { n }); }
    else if (k === '__end') { title = t('tour_end_t'); body = t('tour_end_b'); }
    else if (k === '__more') { title = t('nav_more'); body = t('tip_more'); }
    else { title = k === 'home' ? t('nav_home') : t(k); body = t('tip_' + k) !== 'tip_' + k ? t('tip_' + k) : ''; }
    const first = T.i === 0, last = T.i === T.steps.length - 1;
    T.el.innerHTML = `<div class="tourring" aria-hidden="true"></div>
      <div class="tourbub card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="shead"><b>${esc(title)}</b>${k[0] !== '_' || k === '__more' ? `<small class="muted">${idx} / ${n}</small>` : ''}</div>
        <p class="small">${esc(body)}</p>
        <div class="btnrow start">
          <button type="button" class="btn small primary" data-tour="next">${esc(last ? t('tour_done') : first ? t('tour_start') : t('tour_next'))}</button>
          ${!first && !last ? `<button type="button" class="btn small" data-tour="prev">${esc(t('tour_prev'))}</button>` : ''}
          ${!last ? `<button type="button" class="btn small link" data-tour="skip">${esc(t('tour_skip'))}</button>` : ''}
        </div></div>`;
    const tg = target(); if (tg && tg.scrollIntoView) tg.scrollIntoView({ block: 'nearest' });
    requestAnimationFrame(place);
    const b = T.el.querySelector('[data-tour="next"]'); if (b) b.focus();
  }
  function go(d) {
    let i = T.i + d;
    // عند الوصول إلى «المزيد» نفتح القائمة ونضيف أدواتها خطوات
    if (d > 0 && T.steps[T.i] === '__more' && !document.querySelector('.moresheet') && app()) {
      app().act('more-menu');
      const extra = moreKeys(); T.steps.splice(T.i + 1, 0, ...extra);
    }
    if (d < 0 && T.steps[i] === '__more' && document.querySelector('.moresheet') && app()) {
      const extra = moreKeys(); T.steps.splice(i + 1, extra.length); app().act('more-close');
    }
    if (i < 0) i = 0;
    if (i >= T.steps.length) return close();
    T.i = i; draw();
  }
  function start(o) {
    o = o || (app() && app().org && app().org()); if (!o) return;
    if (T.on) close(false);
    const keys = collect(); if (!keys.length) return;
    T.org = o; T.on = true; T.i = 0; T.steps = ['__welcome'].concat(keys, ['__end']);
    T.el = document.createElement('div'); T.el.className = 'tourov noprint';
    T.el.addEventListener('click', (e) => { const b = e.target.closest('[data-tour]'); if (!b) return; e.stopPropagation(); const a = b.dataset.tour; if (a === 'next') go(1); else if (a === 'prev') go(-1); else close(); });
    T.el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    document.body.appendChild(T.el);
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    draw();
  }
  function maybe(o) {
    if (T.on || !o || !o.me || navigator.webdriver || (window.RafiqSec && window.RafiqSec.active())) return;
    if (ls.get(key(o))) return;
    // v87: «شوهدت» محفوظة في الحساب أيضاً، فلا تتكرر عند الدخول من جهاز أو متصفح آخر
    const F = window.RafiqFlags;
    (F ? F.has(o, 'tour1') : Promise.resolve(false)).then(seen => {
      if (seen) { ls.set(key(o), '1'); return; }
      setTimeout(() => {
        if (T.on || (window.RafiqSec && window.RafiqSec.active()) || ls.get(key(o)) || !(app() && app().view && app().view() === 'dashboard')) return;
        ls.set(key(o), '1'); if (F) F.set(o, 'tour1'); // تُعدّ مشاهَدة بمجرد ظهورها (يمكن إعادتها من زر 🧭)
        start(o);
      }, 700);
    }).catch(() => {});
  }
  window.RafiqTour = { start, maybe, close, active: () => T.on };
})();
