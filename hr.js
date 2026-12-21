// v25: الموارد البشرية — الموظفون، الوثائق، الحضور، الإجازات، الرواتب + الخدمة الذاتية للموظف
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  // v82: المسميات الافتراضية عند استيراد الفريق تُحفظ بالعربية — تظهر مترجمة في الواجهة الإنجليزية
  const JT_EN = { 'طبيب': 'Doctor', 'استقبال': 'Reception', 'فني مختبر': 'Lab technician', 'موارد بشرية': 'HR', 'إداري': 'Admin' };
  const jt = (x) => (window.RAFIQ_I18N.lang === 'en' && x && JT_EN[String(x).trim()]) || x;
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const errOf = (e) => I18.err(e && e.message) || t('err_generic');
  const org = () => (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || null;
  const roles = () => ((org() || {}).me || {}).roles || [];
  const nf = new Intl.NumberFormat(I18.loc, { maximumFractionDigits: 2 });
  const fD = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', year: 'numeric' });
  const fT = new Intl.DateTimeFormat(I18.loc, { hour: 'numeric', minute: '2-digit' });
  const fM = new Intl.DateTimeFormat(I18.loc, { month: 'long', year: 'numeric' });
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const todayIso = () => iso(new Date());
  const days = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  const hm = (ts) => { if (!ts) return ''; const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const money = (n) => nf.format(+n || 0);
  const DOCS = ['iqama', 'national_id', 'passport', 'scfhs', 'bls', 'work_permit', 'contract', 'insurance', 'health_card', 'other'];
  const LEAVES = ['annual', 'sick', 'emergency', 'unpaid', 'maternity', 'hajj', 'exam', 'other'];
  const WD = [0, 1, 2, 3, 4, 5, 6];
  const wdName = (d) => new Intl.DateTimeFormat(I18.loc, { weekday: 'short' }).format(new Date(2024, 0, 7 + d));

  const H = { tab: 'emps', data: null, key: '', edit: null, doc: null, q: '', attDay: todayIso(), att: null, attMonth: null, leaves: null, lvF: 'pending', lvNew: null,
    month: todayIso().slice(0, 7), pay: null, payKey: '', payConfirm: false, exp: null, msg: '', err: '', busy: false, orgId: null, orgName: '', my: undefined, myLv: null, myErr: '', myMsg: '' };

  function setOrg(id, name) { if (H.orgId !== id) { Object.assign(H, { data: null, key: '', att: null, attMonth: null, leaves: null, pay: null, payKey: '', exp: null, edit: null, doc: null }); } H.orgId = id || null; H.orgName = name || ''; store.hrSetOrg && store.hrSetOrg(id); }
  function open() { Object.assign(H, { msg: '', err: '', edit: null, doc: null, data: null, key: '' }); if (!H.orgId) store.hrSetOrg && store.hrSetOrg(null); }
  async function load(force) {
    H.my = undefined;
    const k = (H.orgId || (org() || {}).id || '');
    if (!force && H.key === k && H.data) return; H.key = k;
    if (force) { H.payKey = null; H.att = null; H.attMonth = null; } // v89: الموظف الجديد/المعدّل يظهر فورًا في الرواتب والحضور
    store.hrTracks && store.hrTracks().then(x => { H.tr = x; rr(); }).catch(() => { H.tr = null; });
    try { H.data = await store.hrList(); } catch (e) { H.err = errOf(e); H.data = { employees: [], unlinked_members: [], settings: {} }; }
    rr();
  }
  const emps = () => ((H.data || {}).employees || []);
  const active = () => emps().filter(e => e.status === 'active');
  const deps = () => ((org() || {}).departments || []);

  // ================= الصفحة =================
  function view() {
    if (!H.data) { if (H.key !== (H.orgId || (org() || {}).id || '')) setTimeout(() => load(), 0); }
    const d = H.data || {};
    const tabs = [['emps', 'hr_t_emps'], ['att', 'hr_t_att'], ['leaves', 'hr_t_leaves', d.pending_leaves], ['pay', 'hr_t_pay'], ['exp', 'hr_t_exp', d.expiring], ['set', 'hr_t_set']];
    const head = `${H.orgId ? '' : `<h1>${esc(t('hr_title'))}</h1>`}${H.orgName ? `<p class="muted small">${esc(H.orgName)}</p>` : ''}
      <div class="tabs" role="tablist">${tabs.map(([k, l, n]) => `<button role="tab" aria-selected="${H.tab === k}" class="${H.tab === k ? 'on' : ''}" data-act="h-tab" data-v="${k}">${esc(t(l))}${n ? ` <span class="hrbadge">${n}</span>` : ''}</button>`).join('')}</div>
      ${H.msg ? `<p class="okmsg" role="status">${esc(H.msg)}</p>` : ''}${H.err ? `<p class="err" role="alert">${esc(H.err)}</p>` : ''}`;
    if (!H.data) return head + `<div class="loading small"><span class="logo big"></span></div>`;
    if (H.tab === 'att') return head + attView();
    if (H.tab === 'leaves') return head + leavesView();
    if (H.tab === 'pay') return head + payView();
    if (H.tab === 'exp') return head + expView();
    if (H.tab === 'set') return head + setView();
    return head + (H.edit ? empForm() : empList());
  }

  // ---------- الموظفون ----------
  function docState(e) {
    const ds = (e.docs || []).filter(x => x.expiry_date), left = ds.map(x => days(todayIso(), x.expiry_date));
    if (left.some(n => n < 0)) return `<span class="hrdoc bad">${esc(t('hr_doc_expired'))}</span>`;
    if (left.some(n => n <= 60)) return `<span class="hrdoc warn">${esc(t('hr_doc_soon'))}</span>`;
    return '';
  }
  function empList() {
    const d = H.data, q = H.q.trim().toLowerCase();
    const list = emps().filter(e => !q || (e.full_name + ' ' + (e.job_title || '')).toLowerCase().includes(q));
    const depName = (id) => { const x = deps().find(y => y.id === id); return x ? store.depLabel(x) : ''; };
    const payroll = active().reduce((s, e) => s + (+e.basic_salary || 0) + (+e.housing || 0) + (+e.transport || 0) + (+e.other_allow || 0), 0);
    return `<div class="cp-tiles"><div class="cp-tile"><small>${esc(t('hr_k_active'))}</small><b>${nf.format(active().length)}</b></div>
        <div class="cp-tile"><small>${esc(t('hr_k_present'))}</small><b>${nf.format(active().filter(e => e.today && e.today.in).length)}</b></div>
        <div class="cp-tile"><small>${esc(t('hr_k_payroll'))}</small><b>${esc(money(payroll))}</b></div>
        <div class="cp-tile"><small>${esc(t('hr_k_saudi'))}</small><b>${active().length ? Math.round(active().filter(e => e.is_saudi).length / active().length * 100) : 0}%</b></div></div>
      <div class="tp-tools"><input class="tp-q" data-act="h-q" value="${esc(H.q)}" placeholder="${esc(t('hr_search'))}" aria-label="${esc(t('hr_search'))}">
        <button class="btn small ok" data-act="h-new">+ ${esc(t('hr_new'))}</button>
        ${d.unlinked_members && d.unlinked_members.length ? `<button class="btn small" data-act="h-import">${esc(t('hr_import', { n: d.unlinked_members.length }))}</button>` : ''}</div>
      ${list.length ? `<div class="card list">${list.map(e => `<button class="hrrow${e.status === 'terminated' ? ' off' : ''}" data-act="h-edit" data-id="${esc(e.id)}">
          <span class="hrdot ${e.today && e.today.in ? (e.today.out ? 'out' : 'in') : ''}" title="${esc(e.today && e.today.in ? t('hr_in_at', { t: fT.format(new Date(e.today.in)) }) : t('hr_not_in'))}"></span>
          <span class="hrmain"><b>${esc(e.full_name)}</b><small class="muted">${esc([jt(e.job_title), depName(e.department_id), e.status === 'terminated' ? t('hr_terminated') : ''].filter(Boolean).join(' · '))}</small></span>
          ${docState(e)}${e.user_id ? `<span class="tp-badge s-branch">${esc(t('hr_has_app'))}</span>` : ''}</button>`).join('')}</div>` : `<div class="card empty">${esc(t('hr_empty'))}</div>`}
      <p class="small muted">${esc(t('hr_privacy'))}</p>`;
  }
  function empForm() {
    const e = H.edit, d = H.data, linkOpts = (d.unlinked_members || []).concat(e.user_id && !(d.unlinked_members || []).some(m => m.user_id === e.user_id) ? [{ user_id: e.user_id, name: e.full_name }] : []);
    const f = (name, label, attrs) => `<label><span>${esc(t(label))}</span><input name="${name}" value="${esc(e[name] ?? '')}" ${attrs || ''}></label>`;
    return `<form class="card stack k17" data-act="h-save" novalidate>
      <div class="shead"><h2>${esc(e.id ? e.full_name : t('hr_new'))}</h2><button type="button" class="btn link small" data-act="h-x" aria-label="${esc(t('close_btn'))}">✕</button></div>
      <h3 class="dayh">${esc(t('hr_sec_basic'))}</h3>
      <div class="row2">${f('full_name', 'hr_f_name', 'maxlength="100" required')}${f('job_title', 'hr_f_title', 'maxlength="80"')}</div>
      <div class="row2"><label><span>${esc(t('dp_title'))}</span><select name="department_id"><option value="">—</option>${deps().map(x => `<option value="${esc(x.id)}" ${e.department_id === x.id ? 'selected' : ''}>${esc(store.depLabel(x))}</option>`).join('')}</select></label>
        <label><span>${esc(t('hr_f_user'))}</span><select name="user_id"><option value="">${esc(t('hr_no_app'))}</option>${linkOpts.map(m => `<option value="${esc(m.user_id)}" ${e.user_id === m.user_id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label></div>
      <div class="row2">${f('phone', 'b_phone', 'type="tel" dir="ltr"')}${f('email', 'hr_f_email', 'type="email" dir="ltr"')}</div>
      <div class="row2">${f('nationality', 'hr_f_nat', 'maxlength="40"')}${f('id_number', 'hr_f_idno', 'dir="ltr" maxlength="20"')}</div>
      <label class="chk"><input type="checkbox" name="is_saudi" ${e.is_saudi ? 'checked' : ''}> ${esc(t('hr_f_saudi'))}</label>
      ${H.tr && H.tr.rules ? `<label><span>${esc(t('hr_f_track'))}</span><select name="social_track">${[...new Set(['default'].concat(H.tr.options || []))].map(o => `<option value="${esc(o)}" ${((H.tr.tracks || {})[e.id] || 'default') === o ? 'selected' : ''}>${esc(o === 'default' ? t('hr_track_default') : o === 'new' ? t('hr_track_new') : o)}</option>`).join('')}</select><small class="muted">${esc(t('hr_track_hint'))}</small></label>` : ''}
      <h3 class="dayh">${esc(t('hr_sec_contract'))}</h3>
      <div class="row2">${f('hire_date', 'hr_f_hire', 'type="date"')}<label><span>${esc(t('hr_f_ctype'))}</span><select name="contract_type">${['full', 'part', 'locum', 'training'].map(c => `<option value="${c}" ${e.contract_type === c ? 'selected' : ''}>${esc(t('hr_ct_' + c))}</option>`).join('')}</select></label></div>
      <div class="row2">${f('contract_end', 'hr_f_cend', 'type="date"')}${f('annual_leave_days', 'hr_f_leave', 'type="number" min="0" max="60"')}</div>
      <div class="row2">${f('shift_start', 'hr_f_s1', 'type="time"')}${f('shift_end', 'hr_f_s2', 'type="time"')}</div>
      <div><span class="small muted">${esc(t('hr_f_off'))}</span><div class="cp-checks">${WD.map(x => `<label class="chk"><input type="checkbox" name="off" value="${x}" ${(e.weekly_off || []).includes(x) ? 'checked' : ''}> ${esc(wdName(x))}</label>`).join('')}</div></div>
      <h3 class="dayh">${esc(t('hr_sec_pay'))}</h3>
      <div class="row2">${f('basic_salary', 'hr_f_basic', 'type="number" min="0" step="0.01"')}${f('housing', 'hr_f_housing', 'type="number" min="0" step="0.01"')}</div>
      <div class="row2">${f('transport', 'hr_f_transport', 'type="number" min="0" step="0.01"')}${f('other_allow', 'hr_f_other', 'type="number" min="0" step="0.01"')}</div>
      <div class="row2">${f('bank_name', 'hr_f_bank', 'maxlength="60"')}${f('iban', 'hr_f_iban', 'dir="ltr" maxlength="40" placeholder="SA.."')}</div>
      <div class="row2"><label><span>${esc(t('hr_f_status'))}</span><select name="status"><option value="active" ${e.status !== 'terminated' ? 'selected' : ''}>${esc(t('hr_active'))}</option><option value="terminated" ${e.status === 'terminated' ? 'selected' : ''}>${esc(t('hr_terminated'))}</option></select></label>${f('terminated_at', 'hr_f_term', 'type="date"')}</div>
      <label><span>${esc(t('hr_f_notes'))}</span><textarea name="notes" rows="2" maxlength="1000">${esc(e.notes || '')}</textarea></label>
      ${e.err ? `<p class="err" role="alert">${esc(e.err)}</p>` : ''}
      <div class="btnrow start"><button class="btn primary" ${H.busy ? 'disabled' : ''}>${esc(H.busy ? t('saving') : t('save'))}</button><button type="button" class="btn ghost" data-act="h-x">${esc(t('dp_cancel'))}</button></div>
    </form>${e.id ? docsCard(e) : ''}`;
  }
  function docsCard(e) {
    const dd = H.doc;
    return `<section class="card stack k17"><div class="shead"><h2>${esc(t('hr_docs'))}</h2>${!dd ? `<button class="btn small" data-act="h-doc-new">+ ${esc(t('hr_doc_add'))}</button>` : ''}</div>
      ${(e.docs || []).length ? `<div class="list">${e.docs.map(x => { const n = x.expiry_date ? days(todayIso(), x.expiry_date) : null; return `<div class="kv"><span><b>${esc(t('hrd_' + x.kind))}</b>${x.number ? ` <small dir="ltr">${esc(x.number)}</small>` : ''}${x.note ? ` <small class="muted">· ${esc(x.note)}</small>` : ''}</span>
        <span class="btnrow">${x.expiry_date ? `<span class="hrdoc ${n < 0 ? 'bad' : n <= 60 ? 'warn' : 'ok'}">${esc(n < 0 ? t('hr_expired_on', { d: fD.format(new Date(x.expiry_date)) }) : t('hr_expires_on', { d: fD.format(new Date(x.expiry_date)) }))}</span>` : ''}
          <button class="btn small ghost" data-act="h-doc-edit" data-id="${esc(x.id)}">${esc(t('cp_edit'))}</button><button class="btn small ghost" data-act="h-doc-del" data-id="${esc(x.id)}" aria-label="${esc(t('remove'))}">✕</button></span></div>`; }).join('')}</div>` : `<p class="small muted">${esc(t('hr_no_docs'))}</p>`}
      ${dd ? `<form class="stack" data-act="h-doc-save" novalidate><div class="row2"><label><span>${esc(t('hr_doc_kind'))}</span><select name="kind">${DOCS.map(k => `<option value="${k}" ${dd.kind === k ? 'selected' : ''}>${esc(t('hrd_' + k))}</option>`).join('')}</select></label>
          <label><span>${esc(t('hr_doc_no'))}</span><input name="number" dir="ltr" maxlength="40" value="${esc(dd.number || '')}"></label></div>
        <div class="row2"><label><span>${esc(t('hr_doc_issue'))}</span><input type="date" name="issue_date" value="${esc(dd.issue_date || '')}"></label><label><span>${esc(t('hr_doc_exp'))}</span><input type="date" name="expiry_date" value="${esc(dd.expiry_date || '')}"></label></div>
        <label><span>${esc(t('hr_f_notes'))}</span><input name="note" maxlength="200" value="${esc(dd.note || '')}"></label>
        <div class="btnrow start"><button class="btn small primary">${esc(t('save'))}</button><button type="button" class="btn small ghost" data-act="h-doc-x">${esc(t('dp_cancel'))}</button></div></form>` : ''}
    </section>`;
  }

  // ---------- الحضور ----------
  function attView() {
    if (H.att === null) { H.att = undefined; store.hrAttendance(H.attDay, H.attDay).then(x => { H.att = x; rr(); }).catch(e => { H.att = []; H.err = errOf(e); rr(); }); }
    const rows = H.att || [], by = {}; rows.forEach(a => { by[a.employee_id] = a; });
    const off = (e) => (e.weekly_off || []).includes(new Date(H.attDay + 'T12:00:00').getDay());
    const ms = H.attMonth;
    return `<div class="tp-tools"><label class="field"><span>${esc(t('hr_day'))}</span><input type="date" data-act="h-attday" value="${esc(H.attDay)}" max="${todayIso()}"></label>
        <button class="btn small ghost" data-act="h-attmonth">${esc(t('hr_month_sum'))}</button></div>
      <p class="small muted">${esc(t('hr_att_hint'))}</p>
      ${H.att === undefined ? `<div class="loading small"><span class="logo big"></span></div>` : `<div class="card list">${active().map(e => { const a = by[e.employee_id || e.id] || by[e.id]; return `<div class="hratt" data-emp="${esc(e.id)}">
        <span class="hrmain"><b>${esc(e.full_name)}</b><small class="muted">${esc(jt(e.job_title) || '')}${e.shift_start ? ' · ' + esc(e.shift_start) + '–' + esc(e.shift_end || '') : ''}${off(e) ? ' · ' + esc(t('hr_dayoff')) : ''}</small></span>
        <span class="hrtimes"><input type="time" data-k="in" value="${esc(hm(a && a.in))}" aria-label="${esc(t('hr_in'))}"><input type="time" data-k="out" value="${esc(hm(a && a.out))}" aria-label="${esc(t('hr_out'))}">
          ${a && a.late_min ? `<span class="hrdoc warn">${esc(t('hr_late', { n: a.late_min }))}</span>` : ''}${a && a.source === 'manual' ? `<small class="muted">${esc(t('hr_manual'))}</small>` : ''}
          <button class="btn small ghost" data-act="h-attsave" data-id="${esc(e.id)}">${esc(t('save'))}</button></span></div>`; }).join('') || `<p class="small muted">${esc(t('hr_empty'))}</p>`}</div>`}
      ${ms ? `<section class="card"><h2>${esc(t('hr_month_sum'))} — ${esc(fM.format(new Date(H.attDay + 'T12:00:00')))}</h2><div class="list">${active().map(e => { const r = ms.filter(a => a.employee_id === e.id); return `<div class="kv"><span>${esc(e.full_name)}</span><span class="small">${esc(t('hr_present_n', { n: r.filter(a => a.in).length }))} · ${esc(t('hr_late_n', { n: r.filter(a => a.late_min > 0).length }))}</span></div>`; }).join('')}</div></section>` : ''}`;
  }

  // ---------- الإجازات ----------
  function leavesView() {
    if (H.leaves === null) { H.leaves = undefined; store.hrLeaves(H.lvF === 'all' ? null : H.lvF).then(x => { H.leaves = x; rr(); }).catch(e => { H.leaves = []; H.err = errOf(e); rr(); }); }
    const n = H.lvNew;
    return `<div class="tp-tools"><div class="chips">${['pending', 'approved', 'all'].map(s => `<button class="chip ${H.lvF === s ? 'sel' : ''}" data-act="h-lvf" data-v="${s}">${esc(t(s === 'all' ? 'tp_lang_all' : 'hrl_s_' + s))}</button>`).join('')}</div>
        ${!n ? `<button class="btn small ok" data-act="h-lvnew">+ ${esc(t('hr_lv_new'))}</button>` : ''}</div>
      ${n ? `<form class="card stack k17" data-act="h-lvsave" novalidate><h2>${esc(t('hr_lv_new'))}</h2>
        <div class="row2"><label><span>${esc(t('hr_emp'))}</span><select name="emp">${active().map(e => `<option value="${esc(e.id)}">${esc(e.full_name)}</option>`).join('')}</select></label>
          <label><span>${esc(t('hr_lv_type'))}</span><select name="type">${LEAVES.map(x => `<option value="${x}">${esc(t('hrl_' + x))}</option>`).join('')}</select></label></div>
        <div class="row2"><label><span>${esc(t('hr_from'))}</span><input type="date" name="from"></label><label><span>${esc(t('hr_to'))}</span><input type="date" name="to"></label></div>
        <label><span>${esc(t('hr_f_notes'))}</span><input name="note" maxlength="300"></label>
        ${n.err ? `<p class="err">${esc(n.err)}</p>` : ''}
        <div class="btnrow start"><button class="btn primary">${esc(t('save'))}</button><button type="button" class="btn ghost" data-act="h-lvx">${esc(t('dp_cancel'))}</button></div></form>` : ''}
      ${H.leaves === undefined ? `<div class="loading small"><span class="logo big"></span></div>` : (H.leaves || []).length ? `<div class="card list">${H.leaves.map(l => `<div class="hrlv"><div class="kv"><span><b>${esc(l.name)}</b> · ${esc(t('hrl_' + l.type))} · ${esc(t('hr_days_n', { n: l.days }))}</span><span class="lb-st st-${l.status === 'approved' ? 'completed' : l.status === 'pending' ? 'requested' : 'cancelled'}">${esc(t('hrl_s_' + l.status))}</span></div>
        <div class="small muted">${esc(fD.format(new Date(l.from + 'T12:00:00')))} → ${esc(fD.format(new Date(l.to + 'T12:00:00')))}${l.balance != null ? ' · ' + esc(t('hr_balance', { n: l.balance })) : ''}${l.note ? ' · ' + esc(l.note) : ''}${l.decision_note ? ' · ↩ ' + esc(l.decision_note) : ''}</div>
        ${l.status === 'pending' ? `<div class="pbgrant"><input data-act="h-lvnote" data-id="${esc(l.id)}" placeholder="${esc(t('hr_decision_note'))}" maxlength="300"><button class="btn small ok" data-act="h-lvok" data-id="${esc(l.id)}">${esc(t('hr_approve'))}</button><button class="btn small ghost" data-act="h-lvno" data-id="${esc(l.id)}">${esc(t('pb_reject'))}</button></div>` : l.status === 'approved' && l.to >= todayIso() ? `<button class="btn small ghost" data-act="h-lvcancel" data-id="${esc(l.id)}">${esc(t('hr_lv_cancel'))}</button>` : ''}
      </div>`).join('')}</div>` : `<div class="card empty">${esc(t('hr_lv_none'))}</div>`}`;
  }

  // ---------- الرواتب ----------
  function payView() {
    const k = H.month + '|' + (H.orgId || '');
    if (H.payKey !== k) { H.payKey = k; H.pay = undefined; H.payConfirm = false; store.hrPayrollGet(H.month + '-01').then(x => { H.pay = x; rr(); }).catch(e => { H.pay = null; H.err = errOf(e); rr(); }); }
    const p = H.pay;
    const top = `<div class="tp-tools"><label class="field"><span>${esc(t('hr_month'))}</span><input type="month" data-act="h-month" value="${esc(H.month)}"></label></div>`;
    if (p === undefined) return top + `<div class="loading small"><span class="logo big"></span></div>`;
    if (!p) return top;
    const dim = new Date(+H.month.slice(0, 4), +H.month.slice(5, 7), 0).getDate();
    const lines = p.lines.map(l => store.hrPayLine(l, dim)), lock = p.status === 'approved';
    const sum = (k2) => lines.reduce((s, l) => s + (+l[k2] || 0), 0);
    return top + `<p class="small muted">${esc(t('hr_pay_hint'))}</p>
      <div class="cp-tiles"><div class="cp-tile"><small>${esc(t('hr_gross'))}</small><b>${esc(money(sum('gross')))}</b></div><div class="cp-tile"><small>${esc(t('hr_deductions'))}</small><b>${esc(money(sum('total_deductions')))}</b></div><div class="cp-tile"><small>${esc(t('hr_net'))}</small><b>${esc(money(sum('net')))}</b></div>
        <div class="cp-tile"><small>${esc(t('hr_f_status'))}</small><b class="small">${esc(t('hrp_' + p.status))}</b></div></div>
      <div class="hrpay-wrap"><table class="hrpay"><thead><tr><th>${esc(t('hr_emp'))}</th><th>${esc(t('hr_f_basic'))}</th><th>${esc(t('hr_allowances'))}</th><th>${esc(t('hr_additions'))}</th><th>${esc(t('hr_unpaid'))}</th><th>${esc(t('hr_gosi'))}</th><th>${esc(t('hr_other_ded'))}</th><th>${esc(t('hr_net'))}</th></tr></thead><tbody>
        ${lines.map((l, i) => `<tr data-i="${i}"><td><b>${esc(l.name)}</b><small class="muted">${esc(jt(l.job_title) || '')}</small></td><td>${esc(money(l.basic))}</td><td>${esc(money((+l.housing || 0) + (+l.transport || 0) + (+l.other || 0)))}</td>
          <td><input type="number" min="0" step="0.01" data-pk="additions" value="${esc(l.additions || 0)}" ${lock ? 'disabled' : ''}></td>
          <td><input type="number" min="0" max="31" data-pk="unpaid_days" value="${esc(l.unpaid_days || 0)}" ${lock ? 'disabled' : ''}></td>
          <td><input type="number" min="0" max="30" step="0.01" data-pk="gosi_pct" value="${esc(l.gosi_pct || 0)}" ${lock ? 'disabled' : ''}>%</td>
          <td><input type="number" min="0" step="0.01" data-pk="deductions" value="${esc(l.deductions || 0)}" ${lock ? 'disabled' : ''}></td>
          <td><b>${esc(money(l.net))}</b></td></tr>`).join('')}
      </tbody></table></div>
      <div class="btnrow start">${!lock ? `<button class="btn" data-act="h-paysave">${esc(t('hr_save_draft'))}</button>${H.payConfirm ? `<button class="btn ok" data-act="h-payapprove">${esc(t('hr_confirm_approve'))}</button><button class="btn ghost" data-act="h-payx">${esc(t('dp_cancel'))}</button>` : `<button class="btn primary" data-act="h-payask">${esc(t('hr_approve_pay'))}</button>`}`
        : `${roles().includes('admin') ? `<button class="btn ghost" data-act="h-payreopen">${esc(t('hr_reopen'))}</button>` : ''}`}
        <button class="btn ghost" data-act="h-paycsv">⬇ CSV</button><button class="btn ghost" data-act="h-payprint">🖨 ${esc(t('lx_print'))}</button></div>
      <p class="small muted">${esc(t('hr_pay_disclaimer'))}</p>`;
  }
  function payLinesFromDom() {
    const p = H.pay; if (!p) return [];
    document.querySelectorAll('.hrpay tr[data-i]').forEach(tr => { const l = p.lines[+tr.dataset.i]; tr.querySelectorAll('[data-pk]').forEach(i => { l[i.dataset.pk] = +i.value || 0; }); });
    return p.lines;
  }
  function csv() {
    const dim = new Date(+H.month.slice(0, 4), +H.month.slice(5, 7), 0).getDate();
    const lines = payLinesFromDom().map(l => store.hrPayLine(l, dim));
    const head = ['name', 'job_title', 'bank', 'iban', 'basic', 'housing', 'transport', 'other', 'additions', 'unpaid_days', 'gosi_pct', 'deductions', 'gross', 'total_deductions', 'net'];
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const body = lines.map(l => [l.name, l.job_title, l.bank_name, l.iban, l.basic, l.housing, l.transport, l.other, l.additions, l.unpaid_days, l.gosi_pct, l.deductions, l.gross, l.total_deductions, l.net].map(q).join(',')).join('\n');
    const blob = new Blob(['﻿' + head.join(',') + '\n' + body], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'payroll-' + H.month + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ---------- الوثائق المنتهية + الإعدادات ----------
  function expView() {
    if (H.exp === null) { H.exp = undefined; store.hrExpiring(60).then(x => { H.exp = x; rr(); }).catch(e => { H.exp = []; H.err = errOf(e); rr(); }); }
    if (!H.exp) return `<div class="loading small"><span class="logo big"></span></div>`;
    return `<p class="small muted">${esc(t('hr_exp_hint'))}</p>` + (H.exp.length ? `<div class="card list">${H.exp.map(x => `<div class="kv"><span><b>${esc(x.name)}</b> · ${esc(t('hrd_' + x.kind))}</span><span class="hrdoc ${x.days_left < 0 ? 'bad' : 'warn'}">${esc(x.days_left < 0 ? t('hr_expired_ago', { n: -x.days_left }) : t('hr_days_left', { n: x.days_left }))} · ${esc(fD.format(new Date(x.expiry_date + 'T12:00:00')))}</span></div>`).join('')}</div>` : `<div class="card empty">✓ ${esc(t('hr_exp_none'))}</div>`);
  }
  function setView() {
    const s = (H.data || {}).settings || {};
    const rulesOn = H.tr ? H.tr.rules : true;
    return `<form class="card stack k17" data-act="h-setsave" novalidate><h2>${esc(t('hr_t_set'))}</h2>
      <label class="chk"><input type="checkbox" name="use_rules" ${rulesOn ? 'checked' : ''}> ${esc(t('hr_use_rules'))}</label>
      <p class="small muted">${esc(t('hr_use_rules_hint'))}</p>
      <div class="row2" ${rulesOn ? 'hidden' : ''}><label><span>${esc(t('hr_gosi_s'))}</span><input type="number" step="0.01" min="0" max="30" name="gosi_saudi_pct" value="${esc(s.gosi_saudi_pct ?? 0)}"></label>
        <label><span>${esc(t('hr_gosi_n'))}</span><input type="number" step="0.01" min="0" max="30" name="gosi_nonsaudi_pct" value="${esc(s.gosi_nonsaudi_pct ?? 0)}"></label></div>
      <label><span>${esc(t('hr_grace'))}</span><input type="number" min="0" max="180" name="checkin_grace_min" value="${esc(s.checkin_grace_min ?? 15)}"></label>
      <p class="small muted">${esc(t('hr_gosi_note'))}</p>
      <button class="btn primary">${esc(t('save'))}</button></form>`;
  }

  // ================= الخدمة الذاتية (الرئيسية) =================
  function myCard(o) {
    if (!o || !o.me) return '';
    if (H.my === undefined || (H.my === false && Date.now() - (H.myAt || 0) > 60000)) { H.my = null; H.myAt = Date.now(); store.myHr().then(x => { H.my = x || false; rr(); }).catch(() => { H.my = false; }); return ''; }
    const m = H.my; if (!m) return '';
    const td = m.today || {}, lv = H.myLv, bal = (m.annual_leave_days || 0) - (m.annual_used || 0);
    const pend = (m.leaves || []).filter(l => l.status === 'pending');
    return `<section class="card hrmy"><div class="shead"><h2>🕘 ${esc(t('hr_my_title'))}</h2><small class="muted">${esc(t('hr_balance', { n: bal }))}</small></div>
      <div class="hrmy-row">${td.in ? `<span>${esc(t('hr_in_at', { t: fT.format(new Date(td.in)) }))}${td.out ? ' · ' + esc(t('hr_out_at', { t: fT.format(new Date(td.out)) })) : ''}</span>` : `<span class="muted">${esc(t('hr_not_in'))}</span>`}
        <span class="btnrow">${!td.in ? `<button class="btn small primary" data-act="h-checkin">${esc(t('hr_checkin'))}</button>` : !td.out ? `<button class="btn small" data-act="h-checkout">${esc(t('hr_checkout'))}</button>` : ''}
        ${!lv ? `<button class="btn small ghost" data-act="h-mylv">${esc(t('hr_req_leave'))}</button>` : ''}</span></div>
      ${H.myMsg ? `<p class="okmsg">${esc(H.myMsg)}</p>` : ''}${H.myErr ? `<p class="err">${esc(H.myErr)}</p>` : ''}
      ${lv ? `<form class="stack k17" data-act="h-mylvsave" novalidate><div class="row2"><label><span>${esc(t('hr_lv_type'))}</span><select name="type">${LEAVES.map(x => `<option value="${x}">${esc(t('hrl_' + x))}</option>`).join('')}</select></label>
          <label><span>${esc(t('hr_f_notes'))}</span><input name="note" maxlength="300"></label></div>
        <div class="row2"><label><span>${esc(t('hr_from'))}</span><input type="date" name="from" min="${todayIso()}"></label><label><span>${esc(t('hr_to'))}</span><input type="date" name="to" min="${todayIso()}"></label></div>
        <div class="btnrow start"><button class="btn small primary">${esc(t('ax_send'))}</button><button type="button" class="btn small ghost" data-act="h-mylvx">${esc(t('dp_cancel'))}</button></div></form>` : ''}
      ${(m.leaves || []).slice(0, 3).map(l => `<div class="kv small"><span>${esc(t('hrl_' + l.type))} · ${esc(fD.format(new Date(l.from + 'T12:00:00')))} (${esc(t('hr_days_n', { n: l.days }))})${l.decision_note ? ' · ↩ ' + esc(l.decision_note) : ''}</span><span>${esc(t('hrl_s_' + l.status))}${l.status === 'pending' ? ` <button class="btn link small" data-act="h-mylvcancel" data-id="${esc(l.id)}">${esc(t('dp_cancel'))}</button>` : ''}</span></div>`).join('')}
      ${pend.length ? '' : ''}</section>`;
  }

  // ================= الأحداث =================
  async function run(fn, okKey) { H.busy = true; H.err = ''; rr(); try { await fn(); if (okKey) H.msg = t(okKey); } catch (e) { H.err = errOf(e); } H.busy = false; rr(); }
  async function handle(el) {
    const a = el.dataset.act, id = el.dataset.id; H.msg = '';
    if (a === 'h-tab') { H.tab = el.dataset.v; H.err = ''; H.edit = null; H.doc = null; if (H.tab === 'exp') H.exp = null; if (H.tab === 'leaves') H.leaves = null; if (H.tab === 'att') H.att = null; return rr(); }
    if (a === 'h-new') { H.edit = { status: 'active', contract_type: 'full', annual_leave_days: 21, weekly_off: [5], docs: [] }; H.doc = null; window.scrollTo(0, 0); return rr(); }
    if (a === 'h-edit') { const e = emps().find(x => x.id === id); if (e) { H.edit = JSON.parse(JSON.stringify(e)); H.doc = null; window.scrollTo(0, 0); } return rr(); }
    if (a === 'h-x') { H.edit = null; H.doc = null; return rr(); }
    if (a === 'h-import') return run(async () => { const n = await store.hrImportMembers(); H.msg = t('hr_imported', { n }); H.data = null; H.key = ''; await load(true); });
    if (a === 'h-doc-new') { H.doc = { kind: 'iqama' }; return rr(); }
    if (a === 'h-doc-edit') { H.doc = { ...(H.edit.docs || []).find(x => x.id === id) }; return rr(); }
    if (a === 'h-doc-x') { H.doc = null; return rr(); }
    if (a === 'h-doc-del') return run(async () => { await store.hrDocDelete(id); await refreshEdit(); }, 'hr_doc_deleted');
    if (a === 'h-attmonth') { const m0 = H.attDay.slice(0, 8) + '01'; const mEnd = H.attDay.slice(0, 7) === todayIso().slice(0, 7) ? todayIso() : iso(new Date(+H.attDay.slice(0, 4), +H.attDay.slice(5, 7), 0)); try { H.attMonth = await store.hrAttendance(m0, mEnd); } catch (e) { H.err = errOf(e); } return rr(); }
    if (a === 'h-attsave') {
      const row = el.closest('.hratt'), tin = row.querySelector('[data-k=in]').value, tout = row.querySelector('[data-k=out]').value;
      return run(async () => { await store.hrAttSet(id, H.attDay, tin || null, tout || null, null); H.att = await store.hrAttendance(H.attDay, H.attDay); }, 'saved');
    }
    if (a === 'h-lvf') { H.lvF = el.dataset.v; H.leaves = null; return rr(); }
    if (a === 'h-lvnew') { H.lvNew = {}; return rr(); }
    if (a === 'h-lvx') { H.lvNew = null; return rr(); }
    if (a === 'h-lvok' || a === 'h-lvno' || a === 'h-lvcancel') {
      const note = (document.querySelector(`[data-act=h-lvnote][data-id="${id}"]`) || {}).value || '';
      return run(async () => { await store.hrLeaveDecide(id, a === 'h-lvok' ? 'approved' : a === 'h-lvno' ? 'rejected' : 'cancelled', note); H.leaves = null; H.data = null; H.key = ''; load(true); }, 'saved');
    }
    if (a === 'h-paysave' || a === 'h-payapprove') {
      const lines = payLinesFromDom();
      return run(async () => { H.pay = await store.hrPayrollSave(H.month + '-01', lines, a === 'h-payapprove'); H.payConfirm = false; }, a === 'h-payapprove' ? 'hr_pay_approved' : 'saved');
    }
    if (a === 'h-payask') { payLinesFromDom(); H.payConfirm = true; return rr(); }
    if (a === 'h-payx') { H.payConfirm = false; return rr(); }
    if (a === 'h-payreopen') return run(async () => { await store.hrPayrollReopen(H.month + '-01'); H.payKey = ''; }, 'saved');
    if (a === 'h-paycsv') return csv();
    if (a === 'h-payprint') { document.body.classList.add('print-pay'); window.print(); setTimeout(() => document.body.classList.remove('print-pay'), 500); return; }
    // الخدمة الذاتية
    if (a === 'h-checkin' || a === 'h-checkout') { H.myErr = ''; try { const r = await store.hrCheck(a === 'h-checkin' ? 'in' : 'out'); H.my.today = r; H.myMsg = t(a === 'h-checkin' ? 'hr_checked_in' : 'hr_checked_out'); } catch (e) { H.myErr = errOf(e); } return rr(); }
    if (a === 'h-mylv') { H.myLv = {}; H.myMsg = ''; return rr(); }
    if (a === 'h-mylvx') { H.myLv = null; return rr(); }
    if (a === 'h-mylvcancel') { try { await store.hrLeaveDecide(id, 'cancelled', null, true); H.my = await store.myHr(); } catch (e) { H.myErr = errOf(e); } return rr(); }
  }
  async function refreshEdit() { await load(true); if (H.edit && H.edit.id) { const e = emps().find(x => x.id === H.edit.id); if (e) H.edit = JSON.parse(JSON.stringify(e)); } }
  document.addEventListener('input', (e) => {
    const el = e.target; if (!el || !el.dataset) return;
    if (el.dataset.act === 'h-q') { H.q = el.value; const pos = el.selectionStart; rr(); const n = document.querySelector('[data-act=h-q]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }
  });
  document.addEventListener('change', (e) => {
    const el = e.target; if (!el || !el.dataset) return;
    if (el.dataset.act === 'h-attday' && el.value) { H.attDay = el.value; H.att = null; H.attMonth = null; return rr(); }
    if (el.dataset.act === 'h-month' && el.value) { H.month = el.value; return rr(); }
    if (el.dataset.pk && H.pay) { payLinesFromDom(); return rr(); }
  });

  async function submit(form) {
    const a = form.dataset.act, fd = new FormData(form);
    if (a === 'h-save') {
      const e = H.edit; const p = {}; ['full_name', 'job_title', 'department_id', 'user_id', 'phone', 'email', 'nationality', 'id_number', 'hire_date', 'contract_type', 'contract_end', 'annual_leave_days', 'shift_start', 'shift_end', 'basic_salary', 'housing', 'transport', 'other_allow', 'bank_name', 'iban', 'status', 'terminated_at', 'notes'].forEach(k => { p[k] = fd.get(k) == null ? '' : String(fd.get(k)); });
      p.is_saudi = !!fd.get('is_saudi'); p.weekly_off = fd.getAll('off').map(Number);
      Object.assign(e, p); e.err = '';
      if (p.full_name.trim().length < 2) { e.err = t('hr_err_name'); return rr(); }
      H.busy = true; rr();
      try { const nid = await store.hrSaveEmployee(e.id || null, p); if (H.tr && H.tr.rules && fd.get('social_track') != null) { await store.hrSetTrack(e.id || nid, String(fd.get('social_track'))).catch(() => {}); H.tr = null; } H.msg = t('saved'); await load(true); const ne = emps().find(x => x.id === (e.id || nid)); H.edit = ne ? JSON.parse(JSON.stringify(ne)) : null; }
      catch (x) { e.err = errOf(x); }
      H.busy = false; return rr();
    }
    if (a === 'h-doc-save') {
      const d = H.doc, p = { kind: fd.get('kind'), number: fd.get('number'), issue_date: fd.get('issue_date'), expiry_date: fd.get('expiry_date'), note: fd.get('note') };
      return run(async () => { await store.hrDocSave(H.edit.id, d.id || null, p); H.doc = null; await refreshEdit(); }, 'saved');
    }
    if (a === 'h-lvsave') {
      const n = H.lvNew; n.err = '';
      if (!fd.get('from') || !fd.get('to') || fd.get('to') < fd.get('from')) { n.err = t('hr_err_dates'); return rr(); }
      return run(async () => { await store.hrLeaveRequest(fd.get('emp'), fd.get('type'), fd.get('from'), fd.get('to'), fd.get('note')); H.lvNew = null; H.leaves = null; await load(true); }, 'saved');
    }
    if (a === 'h-setsave') return run(async () => { const on = fd.get('use_rules') != null; if (!H.tr || H.tr.rules !== on) { await store.hrRulesMode(on); H.tr = null; } await store.hrSaveSettings({ gosi_saudi_pct: fd.get('gosi_saudi_pct'), gosi_nonsaudi_pct: fd.get('gosi_nonsaudi_pct'), checkin_grace_min: fd.get('checkin_grace_min') }); await load(true); }, 'saved');
    if (a === 'h-mylvsave') {
      H.myErr = '';
      if (!fd.get('from') || !fd.get('to') || fd.get('to') < fd.get('from')) { H.myErr = t('hr_err_dates'); return rr(); }
      try { await store.hrLeaveRequest(null, fd.get('type'), fd.get('from'), fd.get('to'), fd.get('note')); H.myLv = null; H.myMsg = t('hr_lv_sent'); H.my = await store.myHr(); } catch (e) { H.myErr = errOf(e); }
      return rr();
    }
  }

  // ---------- لوحة الشركة ----------
  const CH = { sum: null, exp: null, branch: null };
  function companyView() {
    if (CH.branch) return `<button class="btn small ghost" data-act="h-cback">${esc(t('back'))}</button>` + view();
    if (CH.sum === null) { CH.sum = undefined; Promise.all([store.hrCompanySummary(), store.hrCompanyExpiring(60)]).then(([s, e]) => { CH.sum = s; CH.exp = e; rr(); }).catch(e => { CH.sum = []; CH.exp = []; H.err = errOf(e); rr(); }); }
    if (!CH.sum) return `<div class="loading small"><span class="logo big"></span></div>`;
    const tot = (k) => CH.sum.reduce((s, b) => s + (+b[k] || 0), 0);
    return `<div class="cp-tiles"><div class="cp-tile"><small>${esc(t('hr_k_active'))}</small><b>${nf.format(tot('employees'))}</b></div><div class="cp-tile"><small>${esc(t('hr_k_present'))}</small><b>${nf.format(tot('present_today'))}</b></div>
        <div class="cp-tile"><small>${esc(t('hr_on_leave'))}</small><b>${nf.format(tot('on_leave'))}</b></div><div class="cp-tile"><small>${esc(t('hr_k_payroll'))}</small><b>${esc(money(tot('payroll')))}</b></div></div>
      <div class="card list">${CH.sum.map(b => `<div class="kv"><span><b>${esc(b.name)}</b> <small class="muted">${esc(b.city || '')}</small><div class="small muted">${esc(t('hr_sum_line', { e: b.employees, p: b.present_today, l: b.on_leave }))}${b.pending_leaves ? ' · ' + esc(t('hr_pending_n', { n: b.pending_leaves })) : ''}${b.expiring ? ' · ' + esc(t('hr_exp_n', { n: b.expiring })) : ''}</div></span>
        <button class="btn small" data-act="h-cbranch" data-id="${esc(b.org_id)}" data-name="${esc(b.name)}">${esc(t('hr_open_branch'))}</button></div>`).join('')}</div>
      ${(CH.exp || []).length ? `<h2 class="cp-h2">${esc(t('hr_t_exp'))}</h2><div class="card list">${CH.exp.map(x => `<div class="kv"><span><b>${esc(x.name)}</b> · ${esc(t('hrd_' + x.kind))} <small class="muted">${esc(x.branch)}</small></span><span class="hrdoc ${x.days_left < 0 ? 'bad' : 'warn'}">${esc(x.days_left < 0 ? t('hr_expired_ago', { n: -x.days_left }) : t('hr_days_left', { n: x.days_left }))}</span></div>`).join('')}</div>` : ''}`;
  }
  async function companyHandle(el) {
    const a = el.dataset.act;
    if (a === 'h-cbranch') { CH.branch = el.dataset.id; setOrg(el.dataset.id, el.dataset.name); H.tab = 'emps'; return rr(); }
    if (a === 'h-cback') { CH.branch = null; setOrg(null, ''); CH.sum = null; return rr(); }
    return handle(el);
  }

  window.RafiqHR = { view, open, handle: (el) => (el.dataset.act === 'h-cbranch' || el.dataset.act === 'h-cback') ? companyHandle(el) : handle(el), submit, myCard, companyView, setOrg, state: H };
})();
