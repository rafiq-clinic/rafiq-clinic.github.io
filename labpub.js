// صفحة نتائج التحاليل للمريض (رابط خاص + آخر ٤ أرقام من الجوال)
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = document.getElementById('app');
  const token = new URLSearchParams(location.search).get('t') || '';
  const S = { state: 'ask', org: '', err: '', busy: false, data: null };
  document.documentElement.dir = L.dir; document.documentElement.lang = window.RAFIQ_I18N.lang;
  const head = () => `<header class="top no-print"><div class="brand"><span class="logo"></span>${esc(t('app_name'))}</div></header>`;

  function view() {
    if (!/^[0-9a-f-]{20,}$/i.test(token) || S.state === 'invalid') return head() + `<main class="wrap"><div class="card empty">${esc(t('lp_invalid'))}</div></main>`;
    if (S.state === 'locked') return head() + `<main class="wrap"><div class="card empty">${esc(t('lp_locked'))}</div></main>`;
    if (S.state === 'demo') return head() + `<main class="wrap"><div class="card empty">${esc(t('lp_demo'))}</div></main>`;
    if (S.state === 'ok') return head() + `<main class="wrap"><div class="btnrow start no-print"><button class="btn small primary" id="pr">🖨 ${esc(t('lx_print'))}</button></div>${window.RafiqLabView.report(S.data.report, S.data.org)}
      <p class="small muted no-print">${esc(t('lp_disclaimer'))}</p></main>`;
    return head() + `<main class="wrap narrow"><h1>${esc(t('lp_title'))}</h1>${S.org ? `<p class="muted">${esc(S.org)}</p>` : ''}
      <form id="f" class="card stack" novalidate><label class="field"><span>${esc(t('lp_last4'))}</span><input id="l4" inputmode="numeric" maxlength="4" dir="ltr" autocomplete="off"></label>
      ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}<button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('b_loading') : t('lp_show'))}</button></form></main>`;
  }
  function render() {
    root.innerHTML = view();
    const f = document.getElementById('f'); if (f) { const i = document.getElementById('l4'); if (i) i.focus(); f.addEventListener('submit', submit); }
    const p = document.getElementById('pr'); if (p) p.addEventListener('click', () => window.print());
  }
  async function submit(e) {
    e.preventDefault(); const v = (document.getElementById('l4').value || '').replace(/\D/g, '');
    if (v.length !== 4) { S.err = t('lp_need4'); return render(); }
    S.busy = true; S.err = ''; render();
    try {
      const r = await store.publicLabReport(token, v);
      if (r && r.ok) { S.state = 'ok'; S.data = r; }
      else if (r && r.reason === 'wrong') { S.err = t('lp_wrong'); S.org = r.org || S.org; }
      else if (r && r.reason === 'locked') S.state = 'locked';
      else if (r && r.reason === 'demo') S.state = 'demo';
      else S.state = 'invalid';
    } catch (x) { S.err = t('err_generic'); }
    S.busy = false; render();
  }
  render();
})();
