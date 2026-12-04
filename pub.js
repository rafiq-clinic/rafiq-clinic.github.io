// أدوات مشتركة لصفحات المريض العامة (بدون تسجيل دخول)
(function () {
  const I = window.RAFIQ_I18N, L = I.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const head = (org) => `<header class="top"><div class="brand"><span class="logo"></span>${esc(org || t('app_name'))}</div></header>`;
  const page = (org, body) => head(org) + `<main class="wrap narrow">${body}</main>`;
  const loading = () => head() + `<main class="wrap"><div class="loading small" aria-busy="true"><span class="logo big"></span></div></main>`;
  const msg = (org, text) => page(org, `<div class="card empty">${esc(text)}</div>`);
  const qs = (k) => new URLSearchParams(location.search).get(k) || '';
  window.RafiqPub = { L, t, esc, head, page, loading, msg, qs, dr: I.dr, err: I.err };
})();
