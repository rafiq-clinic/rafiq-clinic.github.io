// صفحة شرح الإجراء للمريض
(function () {
  const { t, esc, page, msg, qs } = window.RafiqPub;
  const X = window.RAFIQ_EXPLAIN || {}, root = document.getElementById('app');
  const e = X[qs('p')], lang = window.RAFIQ_I18N.lang;
  if (!e) { root.innerHTML = msg('', t('ex_unknown')); return; }
  const c = e[lang] || e.ar;
  document.title = c.t + ' — ' + t('app_name');
  root.innerHTML = page('', `<article class="explain">
    <h1>${esc(c.t)}</h1>
    <section class="card"><h2>${esc(t('ex_what'))}</h2><p>${esc(c.what)}</p></section>
    <section class="card"><h2>${esc(t('ex_steps'))}</h2><ol class="exsteps">${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>
    <section class="card"><h2>${esc(t('ex_after'))}</h2><ul class="exafter">${c.after.map(s => `<li>${esc(s)}</li>`).join('')}</ul></section>
    <p class="small muted">${esc(t('ex_disclaimer'))}</p></article>`);
})();
