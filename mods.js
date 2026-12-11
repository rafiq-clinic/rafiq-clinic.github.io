// v69: أقسام العيادة (ثابتة واختيارية) + ملاحظات الفريق لكل مريض (الطبيب والتمريض والاستقبال)
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const app = () => (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || null;
  const roles = (o) => (o && o.me && o.me.roles) || [];
  const errOf = (e) => I18.err(e && e.message) || t('err_generic');
  const fWhen = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  const OPT = ['xray', 'ct', 'lab'];
  const CORE = ['booking', 'intake', 'exam', 'consents', 'voice', 'billing', 'team_notes'];
  const isDental = (o) => (o.departments || []).some(d => d.specialty === 'dental');
  const allDental = (o) => (o.departments || []).length > 0 && (o.departments || []).every(d => d.specialty === 'dental');
  const hasLabDep = (o) => (o.departments || []).some(d => d.specialty === 'lab');
  const list = (o) => (o && Array.isArray(o.modules) ? o.modules : null);
  // قبل الإعداد (null) يبقى كل شيء ظاهرًا كما كان
  const on = (o, k) => { const m = list(o); return m ? m.includes(k) : true; };
  const radOn = (o) => on(o, 'xray') || on(o, 'ct');
  const needsSetup = (o) => !!o && list(o) === null && !allDental(o) && roles(o).includes('admin');
  const defaults = (o) => OPT.filter(k => k === 'lab' ? hasLabDep(o) : isDental(o));

  const M = { sel: null, busy: false, err: '', msg: '' };
  const optLabel = (o, k) => t('md_opt_' + k + (isDental(o) && k !== 'lab' ? '_dental' : ''));

  function body(o, setup) {
    const cur = setup ? (M.sel || (M.sel = defaults(o))) : (list(o) || OPT.slice());
    return `<p class="muted small">${esc(t(setup ? 'md_setup_hint' : 'md_hint'))}</p>
      <h3 class="dayh">${esc(t('md_core'))}</h3>
      <ul class="mdlist">${CORE.map(k => `<li class="mdfix"><span>✓</span>${esc(t('md_core_' + k))}</li>`).join('')}</ul>
      <h3 class="dayh">${esc(t('md_optional'))}</h3>
      <div class="stack tight">${OPT.map(k => `<label class="switch"><input type="checkbox" data-act="md-opt" data-v="${k}" data-setup="${setup ? 1 : 0}" ${cur.includes(k) ? 'checked' : ''} ${M.busy ? 'disabled' : ''}><b>${esc(optLabel(o, k))}</b></label>`).join('')}</div>
      <p class="muted small">${esc(t('md_later'))}</p>
      ${M.err ? `<p class="err" role="alert">${esc(M.err)}</p>` : ''}${M.msg && !setup ? `<p class="okmsg small">${esc(M.msg)}</p>` : ''}`;
  }
  function setupCard(o) {
    if (!needsSetup(o)) return '';
    return `<section class="card mdsetup"><h2>${esc(t('md_setup_title'))}</h2>${body(o, true)}
      <button class="btn primary" data-act="md-setup-save" ${M.busy ? 'disabled' : ''}>${esc(M.busy ? t('saving') : t('md_setup_save'))}</button></section>`;
  }
  function settingsCard(o) {
    if (!o || !roles(o).includes('admin')) return '';
    return `<section class="card"><h2>${esc(t('md_title'))}</h2>${body(o, false)}</section>`;
  }
  async function save(o, mods) {
    M.busy = true; M.err = ''; M.msg = ''; rr();
    try { await store.setOrgModules(o.id, mods); o.modules = mods.slice(); M.sel = null; M.msg = t('saved') + ' ✓'; if (window.RafiqLab && window.RafiqLab.state) window.RafiqLab.state.pt = {}; }
    catch (e) { M.err = errOf(e); }
    M.busy = false; rr();
  }

  // ---------- ملاحظات الفريق ----------
  const N = { by: {}, open: {}, busy: null, err: {}, del: null };
  const ROLE_ORDER = ['doctor', 'nurse', 'reception', 'admin'];
  function load(pid) {
    if (!pid || N.by[pid] !== undefined) return;
    N.by[pid] = null;
    store.teamNotes(pid).then(x => { N.by[pid] = x || []; rr(); }).catch(e => { N.by[pid] = []; N.err[pid] = errOf(e); rr(); });
  }
  function notesBody(pid) {
    const o = app(); load(pid);
    const xs = N.by[pid], me = o && o.me && o.me.user_id, admin = roles(o).includes('admin');
    return `<form class="stack tnform" data-act="md-tn-add" data-pid="${esc(pid)}" novalidate>
        <textarea name="body" rows="2" maxlength="2000" placeholder="${esc(t('tn_ph'))}" aria-label="${esc(t('tn_title'))}"></textarea>
        ${N.err[pid] ? `<p class="err" role="alert">${esc(N.err[pid])}</p>` : ''}
        <div class="btnrow start"><button class="btn small primary" ${N.busy === pid ? 'disabled' : ''}>${esc(N.busy === pid ? t('saving') : t('tn_add'))}</button></div></form>
      ${xs === null ? `<p class="small muted">${esc(t('b_loading'))}</p>` : xs.length ? `<ul class="tnlist">${xs.map(n => `<li class="tnitem tn-${esc(n.author_role || 'other')}">
          <div class="kv"><span><span class="pill tnrole">${esc(t('tn_role_' + (ROLE_ORDER.includes(n.author_role) ? n.author_role : 'other')))}</span> <b>${esc(n.author_name || '')}</b> <small class="muted">${esc(fWhen.format(new Date(n.created_at)))}</small></span>
          ${n.author_id === me || admin ? (N.del === n.id ? `<span class="fdel"><button type="button" class="btn small danger" data-act="md-tn-del-yes" data-id="${esc(n.id)}" data-pid="${esc(pid)}">${esc(t('fdel_sure'))}</button><button type="button" class="btn small" data-act="md-tn-del-no">${esc(t('fdel_cancel'))}</button></span>`
            : `<button type="button" class="btn link small danger" data-act="md-tn-del" data-id="${esc(n.id)}" aria-label="${esc(t('fdel'))}">✕</button>`) : ''}</div>
          <p class="tnbody">${esc(n.body)}</p></li>`).join('')}</ul>` : `<p class="small muted">${esc(t('tn_none'))}</p>`}`;
  }
  function notesCard(d) {
    const pid = d && d.patient && d.patient.id; if (!pid) return '';
    return `<section class="card tncard" id="sec-teamnotes"><h2>📝 ${esc(t('tn_title'))}</h2><p class="muted small">${esc(t('tn_hint'))}</p>${notesBody(pid)}</section>`;
  }
  // للتمريض: زر وقائمة مختصرة داخل صف الموعد
  function notesToggle(pid) { return pid ? `<button type="button" class="btn small ghost" data-act="md-tn-toggle" data-pid="${esc(pid)}">📝 ${esc(t('tn_short'))}${N.by[pid] && N.by[pid].length ? ` (${N.by[pid].length})` : ''}</button>` : ''; }
  function notesInline(pid) { return pid && N.open[pid] ? `<div class="tninline">${notesBody(pid)}</div>` : ''; }

  async function handle(el) {
    const a = el.dataset.act, o = app();
    if (a === 'md-opt') {
      const k = el.dataset.v;
      if (el.dataset.setup === '1') { const s = new Set(M.sel || defaults(o)); el.checked ? s.add(k) : s.delete(k); M.sel = OPT.filter(x => s.has(x)); return rr(); }
      const s = new Set(list(o) || OPT); el.checked ? s.add(k) : s.delete(k);
      return save(o, OPT.filter(x => s.has(x)));
    }
    if (a === 'md-setup-save') return save(o, M.sel || defaults(o));
    if (a === 'md-tn-toggle') { const p = el.dataset.pid; N.open[p] = !N.open[p]; return rr(); }
    if (a === 'md-tn-del') { N.del = el.dataset.id; return rr(); }
    if (a === 'md-tn-del-no') { N.del = null; return rr(); }
    if (a === 'md-tn-del-yes') {
      const p = el.dataset.pid;
      try { await store.delTeamNote(el.dataset.id); N.by[p] = (N.by[p] || []).filter(x => x.id !== el.dataset.id); N.err[p] = ''; }
      catch (e) { N.err[p] = errOf(e); }
      N.del = null; return rr();
    }
  }
  async function submit(form) {
    if (form.dataset.act !== 'md-tn-add') return;
    const p = form.dataset.pid, body = String(new FormData(form).get('body') || '').trim(), o = app();
    if (!body) { N.err[p] = t('tn_empty'); return rr(); }
    N.busy = p; N.err[p] = ''; rr();
    try { const n = await store.addTeamNote(o.id, p, body); N.by[p] = [n].concat(N.by[p] || []); }
    catch (e) { N.err[p] = errOf(e); }
    N.busy = null; rr();
  }

  window.RafiqMods = { on, radOn, needsSetup, setupCard, settingsCard, notesCard, notesToggle, notesInline, handle, submit, OPT, state: M, notes: N };
})();
