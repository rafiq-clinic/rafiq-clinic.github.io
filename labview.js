// v23: عرض تقرير التحاليل (داخل التطبيق وفي صفحة المريض العامة)
(function () {
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ar = I18.lang === 'ar';
  const nf = (n) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(n);

  function range(c, sex) {
    const pick = (a, b) => (c[a] != null ? c[a] : c[b]);
    const lo = sex === 'f' ? pick('lo_f', 'lo') : sex === 'm' ? pick('lo_m', 'lo') : c.lo;
    const hi = sex === 'f' ? pick('hi_f', 'hi') : sex === 'm' ? pick('hi_m', 'hi') : c.hi;
    return { lo: lo == null ? null : +lo, hi: hi == null ? null : +hi };
  }
  function refText(c, sex) {
    const tp = c.t || 'num';
    if (tp === 'choice') return c.ref || '';
    if (tp !== 'num') return '';
    const r = range(c, sex);
    if (r.lo != null && r.hi != null) return nf(r.lo) + ' – ' + nf(r.hi);
    if (r.hi != null) return '< ' + nf(r.hi);
    if (r.lo != null) return '> ' + nf(r.lo);
    return '';
  }
  const FLAG = { L: '↓', H: '↑', LL: '↓↓', HH: '↑↑', A: '!' };
  const age = (y) => y ? Math.max(0, new Date().getFullYear() - y) : null;
  const cname = (c) => ar ? (c.na || c.n) : c.n;
  const tname = (i) => ar ? i.name_ar : i.name_en;

  function resultsTable(item, sex) {
    const res = item.results || {};
    return `<table class="lr-t"><thead><tr><th>${esc(t('lx_c_test'))}</th><th>${esc(t('lx_c_result'))}</th><th>${esc(t('lx_c_unit'))}</th><th>${esc(t('lx_c_ref'))}</th></tr></thead><tbody>
      ${item.components.map(c => { const r = res[c.k] || {}; const f = r.f; return `<tr class="${f && f !== 'N' ? 'ab f-' + esc(f) : ''}">
        <td>${esc(cname(c))}${ar && c.na && c.n !== c.na ? `<small><bdi dir="ltr">${esc(c.n)}</bdi></small>` : ''}</td>
        <td dir="ltr" class="lr-v">${r.v != null ? esc(r.v) : '—'}${f && FLAG[f] ? ` <b class="lr-f">${FLAG[f]}</b>` : ''}</td>
        <td dir="ltr">${esc(c.u || '')}</td><td dir="ltr">${esc(refText(c, sex))}</td></tr>`; }).join('')}
      </tbody></table>${item.note ? `<p class="small lr-note">${esc(t('lx_note'))}: ${esc(item.note)}</p>` : ''}`;
  }

  function report(r, org) {
    const p = r.patient || {}, fD = new Intl.DateTimeFormat(I18.loc, { dateStyle: 'medium', timeStyle: 'short' });
    const a = age(p.birth_year);
    return `<article class="lab-report">
      <header class="lr-h"><div><b class="lr-org">${esc((org && org.name) || '')}</b>${org && org.city ? `<small>${esc(org.city)}</small>` : ''}</div>
        <div class="lr-title"><b>${esc(t('lx_report'))}</b><small dir="ltr">${esc(r.request_no)}</small></div></header>
      <div class="lr-meta">
        <span>${esc(t('lx_patient'))}: <b>${esc(p.name)}</b></span>
        ${p.file_no ? `<span>${esc(t('file_no', { n: p.file_no }))}</span>` : ''}
        ${p.sex ? `<span>${esc(t(p.sex === 'f' ? 'lx_female' : 'lx_male'))}${a != null ? ' · ' + esc(t('lx_age', { n: a })) : ''}</span>` : a != null ? `<span>${esc(t('lx_age', { n: a }))}</span>` : ''}
        ${r.doctor ? `<span>${esc(t('lx_doctor'))}: ${esc(r.doctor)}</span>` : ''}
        ${r.collected_at ? `<span>${esc(t('lx_collected_at'))}: ${esc(fD.format(new Date(r.collected_at)))}</span>` : ''}
        ${r.completed_at ? `<span>${esc(t('lx_verified_at'))}: ${esc(fD.format(new Date(r.completed_at)))}</span>` : ''}
      </div>
      ${(r.items || []).map(i => `<section class="lr-item"><h3>${esc(tname(i))} <small dir="ltr">${esc(i.code)}</small>${i.critical ? ` <span class="lb-crit">${esc(t('lx_critical'))}</span>` : ''}</h3>${resultsTable(i, p.sex)}</section>`).join('')}
      <footer class="lr-f2"><small>${esc(t('lx_legend'))}</small>${r.verified_by ? `<small>${esc(t('lx_verified_by'))}: ${esc(r.verified_by)}</small>` : ''}<small>${esc(t('lx_ref_note'))}</small></footer>
    </article>`;
  }

  window.RafiqLabView = { report, resultsTable, refText, range, FLAG, age };
})();
