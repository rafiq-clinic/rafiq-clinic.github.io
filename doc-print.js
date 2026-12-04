// طباعة الوصفة / التقرير / الإجازة المرضية بترويسة العيادة
(function () {
  const I = window.RAFIQ_I18N, store = window.RafiqStore, root = document.getElementById('app');
  const id = new URLSearchParams(location.search).get('id') || '';
  let L = I.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  (async () => {
    root.innerHTML = window.RafiqPub.loading();
    let d = null; try { d = await store.getDoc(id); } catch (e) { d = null; }
    if (!d) { root.innerHTML = window.RafiqPub.msg('', t('pr_need_login')); return; }
    if (d.lang && d.lang !== I.lang) { L = I.pack(d.lang); document.documentElement.lang = d.lang; document.documentElement.dir = L.dir; }
    const loc = d.lang === 'en' ? 'en-GB' : I.loc, fD = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' });
    const p = d.patient || {}, c = d.content || {}, o = d.org || {};
    const age = p.birth_year ? (new Date().getFullYear() - p.birth_year) : '';
    let body = '';
    if (d.kind === 'rx') body = `<div class="rxsym">℞</div><table class="cftable"><thead><tr><th>${esc(t('rx_drug'))}</th><th>${esc(t('rx_dose'))}</th><th>${esc(t('rx_days'))}</th></tr></thead><tbody>
        ${(c.items || []).map(i => `<tr><td dir="ltr">${esc(i.drug)}</td><td>${esc(i.dose)}</td><td>${esc(i.days)}</td></tr>`).join('')}</tbody></table>${c.notes ? `<p>${esc(c.notes)}</p>` : ''}`;
    else if (d.kind === 'leave') { const to = new Date(new Date(c.from + 'T12:00:00').getTime() + (c.days - 1) * 864e5); body = `<p class="lv">${esc(t('lv_text', { name: p.full_name || '', days: c.days, from: fD.format(new Date(c.from + 'T12:00:00')), to: fD.format(to) }))}</p>${c.reason ? `<p><b>${esc(t('lv_reason'))}:</b> ${esc(c.reason)}</p>` : ''}`; }
    else body = `<p class="rptext">${esc(c.text).replace(/\n/g, '<br>')}</p>`;
    document.title = t('dc_' + d.kind) + ' — ' + (p.full_name || '');
    root.innerHTML = `<div class="bar noprint"><button class="btn primary" onclick="window.print()">${esc(t('pr_print'))}</button></div>
    <main class="sheet casefile docsheet">
      <header class="cfhead"><div><h1>${esc(o.name || '')}</h1><p class="muted">${esc([o.city, o.address].filter(Boolean).join(' · '))}${o.public_phone ? ' · <span dir="ltr">' + esc(o.public_phone) + '</span>' : ''}</p></div>
        <p class="small muted">${esc(t('pr_doc'))}<br><b dir="ltr">${esc(d.doc_no)}</b></p></header>
      <h2 class="doctitle">${esc(t('dc_' + d.kind))}</h2>
      <table class="cftable"><tr><th>${esc(t('sg_patient'))}</th><td>${esc(p.full_name || '')}${age ? ' · ' + esc(t('age_years', { n: age }).replace(/[·\s]+$/, '')) : ''}</td><th>${esc(t('dc_date'))}</th><td>${esc(fD.format(new Date(d.created_at)))}</td></tr></table>
      <div class="docbody">${body}</div>
      <div class="sigline"><p>${esc(t('pr_doctor'))}: <b>${esc(window.RafiqPub.dr(d.doctor || ''))}</b></p><p>${esc(t('dc_sign'))}: ____________________</p><p>${esc(t('dc_stamp'))}:</p></div>
    </main>`;
  })();
})();
