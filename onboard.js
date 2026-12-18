// العيادة الذكية — v87: أعلام «شوهد مرة» محفوظة في الحساب (لا تتكرر بتغيير الجهاز) + بطاقة طباعة باركود الاستقبال عند أول فتح
(function () {
  'use strict';
  const store = window.RafiqStore, I = store._int || {};
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const uid = (o) => (o && o.me && o.me.user_id) || '';
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();

  // ---------- الأعلام: محلياً + في بيانات المستخدم (user_metadata) لتبقى عبر الأجهزة ----------
  const F = { uid: '', meta: null, loading: null };
  function meta(o) {
    const u = uid(o);
    if (F.uid !== u) { F.uid = u; F.meta = null; F.loading = null; }
    if (I.isDemo || !u) return Promise.resolve({});
    if (F.meta) return Promise.resolve(F.meta);
    if (!F.loading) F.loading = I.client().then(c => c.auth.getUser()).then(r => (F.meta = (r && r.data && r.data.user && r.data.user.user_metadata) || {})).catch(() => (F.meta = {}));
    return F.loading;
  }
  const lk = (o, k) => 'scf_' + k + ':' + uid(o);
  const hasLocal = (o, k) => !!ls.get(lk(o, k));
  async function has(o, k) {
    if (!uid(o)) return false;
    if (hasLocal(o, k)) return true;
    const m = await meta(o);
    if (m && m['scf_' + k]) { ls.set(lk(o, k), '1'); return true; }
    return false;
  }
  function set(o, k) {
    if (!uid(o)) return;
    ls.set(lk(o, k), '1');
    if (F.uid === uid(o) && F.meta) F.meta['scf_' + k] = 1;
    if (!I.isDemo) I.client().then(c => c.auth.updateUser({ data: { ['scf_' + k]: 1 } })).catch(() => {});
  }
  window.RafiqFlags = { has, set, hasLocal };

  // ---------- بطاقة «اطبع باركود الاستقبال» عند أول فتح ----------
  const Q = { key: '', ok: null };
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  function target(o) {
    const r = (o.me && o.me.roles) || [];
    // طبيب غير مدير داخل مجمع: باركوده الخاص؛ غير ذلك: باركود الجهة
    if (o.kind === 'complex' && !r.includes('admin') && r.includes('doctor') && o.me.booking_slug) return { s: o.me.booking_slug, n: o.name + ' — ' + (o.me.display_name || '') };
    return o.booking_slug ? { s: o.booking_slug, n: o.name } : null;
  }
  function qrCard(o) {
    const r = (o && o.me && o.me.roles) || [];
    if (!o || !(r.includes('admin') || r.includes('doctor') || r.includes('reception'))) return '';
    const tg = target(o); if (!tg) return '';
    const key = uid(o) + ':' + o.id;
    if (Q.key !== key) { Q.key = key; Q.ok = hasLocal(o, 'qr1') ? false : null; if (Q.ok === null) has(o, 'qr1').then(seen => { if (Q.key === key) { Q.ok = !seen; rr(); } }); }
    if (!Q.ok) return '';
    const href = base() + 'print.html?s=' + encodeURIComponent(tg.s) + '&n=' + encodeURIComponent(tg.n);
    return `<section class="card qrfirst noprint" aria-labelledby="qrf-h">
      <div class="qrfi" aria-hidden="true">🖨️</div>
      <div class="qrfb"><h2 id="qrf-h">${esc(t('ob_qr_t'))}</h2><p class="small">${esc(t('ob_qr_b'))}</p>
        <div class="btnrow start"><a class="btn primary" href="${esc(href)}" target="_blank" rel="noopener" data-ob="printed">${esc(t('ob_qr_print'))}</a><button type="button" class="btn ghost small" data-ob="qr-x">${esc(t('ob_qr_later'))}</button></div>
        <p class="small muted">${esc(t('ob_qr_where'))}</p></div></section>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ob]'); if (!b) return;
    const o = window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org(); if (!o) return;
    if (b.dataset.ob === 'printed' || b.dataset.ob === 'qr-x') {
      set(o, 'qr1'); Q.ok = false;
      if (b.dataset.ob === 'printed') ls.set('rafiq_shared_' + o.id, '1'); // يُحتسب في قائمة البداية
      setTimeout(rr, 0);
    }
  });

  const css = document.createElement('style');
  css.textContent = '.qrfirst{display:flex;gap:14px;align-items:flex-start;border:2px solid var(--brand,#0f766e)}.qrfirst h2{margin:0 0 4px;font-size:17px}.qrfirst p{margin:4px 0}.qrfi{font-size:34px;line-height:1;flex:none}.qrfb{flex:1;min-width:0}';
  document.head.appendChild(css);

  window.RafiqOnboard = { qrCard };
})();
