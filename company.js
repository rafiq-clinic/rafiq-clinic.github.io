// v21: الشركة والفروع — لوحة المجموعة، الفروع، الإدارة العليا، الموظفون، الملف المشترك
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const errOf = (e) => I18.err(e && e.message) || t('err_generic');
  const nf = new Intl.NumberFormat(I18.loc);
  const fDate = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', year: 'numeric' });
  const BOSS = ['owner', 'ceo'];
  const ROLE_LIST = ['ceo', 'cfo', 'supervisor', 'finance', 'accounting', 'hr'];

  const C = { tab: 'overview', period: '30', ov: null, ovKey: '', loading: false, err: '', msg: '',
    add: null, staff: null, staffQ: '', invites: null, inv: null, invLink: '', edit: null, busy: false,
    conv: { name: '', scope: '', ok: false, err: '', busy: false }, hist: {} };

  const ctx = () => { const A = window.RafiqApp || {}; return (A.org && A.org()) || (A.co && A.co()) || null; };
  const co = () => { const o = ctx(); return o && o.company; };
  const myRoles = () => (co() && co().roles) || [];
  const has = (...r) => myRoles().some(x => r.includes(x));
  const isBoss = () => has(...BOSS);
  const money = (n) => window.RafiqGrowth ? window.RafiqGrowth.money(n, window.RafiqGrowth.orgCur(ctx() && ctx().country ? ctx() : { country: 'SA' })) : nf.format(n || 0);
  const roleName = (r) => t('cr_' + r);
  const spec = (c) => (L.specialties || {})[c] || c;

  function range() {
    const now = new Date(), end = new Date(now); end.setHours(24, 0, 0, 0);
    const s = new Date(now); s.setHours(0, 0, 0, 0);
    if (C.period === 'month') s.setDate(1); else s.setDate(s.getDate() - (+C.period - 1));
    return [s, end];
  }
  async function loadOverview(force) {
    const [f, e] = range(), k = C.period + '|' + (co() || {}).id;
    if (!force && (C.ovKey === k || C.loading)) return;
    C.loading = true; C.err = '';
    try { C.ov = await store.companyOverview(f.toISOString(), e.toISOString()); C.ovKey = k; }
    catch (x) { C.err = errOf(x); C.ovKey = k; C.ov = null; }
    C.loading = false; rr();
  }
  async function loadStaff() { try { C.staff = await store.companyStaff(); } catch (x) { C.staff = { err: errOf(x) }; } rr(); }
  async function loadInvites() { try { C.invites = await store.companyInvites(); } catch (x) { C.invites = []; } rr(); }
  function open() { C.msg = ''; C.err = ''; C.ovKey = ''; C.staff = null; C.invites = null; loadOverview(true); }

  // ================= الشاشة =================
  function tabs() {
    const list = [['overview', 'cp_tab_overview'], ['branches', 'cp_tab_branches']]
      .concat(isBoss() ? [['mgmt', 'cp_tab_mgmt']] : [])
      .concat(has('owner', 'ceo', 'hr', 'supervisor') ? [['staff', 'cp_tab_staff']] : [])
      .concat(has('owner', 'ceo', 'hr') && window.RafiqHR ? [['hr', 'cp_tab_hr']] : [])
      .concat(has('owner', 'ceo', 'cfo', 'finance', 'accounting') && window.RafiqAcc ? [['acc', 'cp_tab_acc']] : [])
      .concat(isBoss() && window.RafiqTpl ? [['tpl', 'cp_tab_tpl']] : []);
    if (!list.some(x => x[0] === C.tab)) C.tab = 'overview';
    return `<div class="tabs" role="tablist">${list.map(([k, l]) => `<button role="tab" aria-selected="${C.tab === k}" class="${C.tab === k ? 'on' : ''}" data-act="c-tab" data-v="${k}">${esc(t(l))}</button>`).join('')}</div>`;
  }
  function view() {
    const c = co(); if (!c) return `<div class="card empty">${esc(t('cp_none'))}</div>`;
    let body = '';
    if (C.tab === 'branches') body = viewBranches();
    else if (C.tab === 'mgmt') body = viewMgmt();
    else if (C.tab === 'staff') body = viewStaff();
    else if (C.tab === 'tpl') body = window.RafiqTpl.view('company');
    else if (C.tab === 'hr') body = window.RafiqHR.companyView();
    else if (C.tab === 'acc') body = window.RafiqAcc.companyView(c);
    else body = viewOverview();
    return `<div class="cp-head"><h1>${esc(c.name)}</h1>
      <p class="muted small">${esc(myRoles().map(roleName).join(' · '))} · ${esc(t(c.patient_scope === 'shared' ? 'cp_scope_shared_s' : 'cp_scope_separate_s'))}</p></div>
      ${tabs()}${C.msg ? `<p class="okmsg" role="status">${esc(C.msg)}</p>` : ''}${body}`;
  }

  function viewOverview() {
    if (C.ovKey !== C.period + '|' + (co() || {}).id && !C.loading) setTimeout(() => loadOverview(), 0);
    const per = `<div class="chips filt">${[['1', 'cp_p_today'], ['7', 'cp_p_7'], ['30', 'cp_p_30'], ['month', 'cp_p_month']].map(([v, l]) => `<button class="chip ${C.period === v ? 'sel' : ''}" data-act="c-period" data-v="${v}">${esc(t(l))}</button>`).join('')}</div>`;
    if (C.err) return per + `<p class="err">${esc(C.err)}</p>`;
    const ov = C.ov; if (!ov || C.loading) return per + `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;
    const B = ov.branches || [], sum = (k) => B.reduce((s, b) => s + (+b[k] || 0), 0);
    const tiles = [['cp_k_branches', nf.format(B.length)], ['cp_k_doctors', nf.format(sum('doctors'))]]
      .concat(ov.ops ? [['cp_k_appts', nf.format(sum('appts'))], ['cp_k_done', nf.format(sum('done'))], ['cp_k_noshow', pct(sum('no_show'), sum('appts'))], ['cp_k_newp', nf.format(sum('new_patients'))]] : [['cp_k_staff', nf.format(sum('staff'))]])
      .concat(ov.money ? [['cp_k_rev', money(sum('revenue'))]] : []);
    const sorted = B.slice().sort((a, b) => ov.money ? (+b.revenue || 0) - (+a.revenue || 0) : (+b.appts || 0) - (+a.appts || 0));
    const mine = new Set(((ctx() || {}).branches || []).map(x => x.org_id)), cur = (ctx() || {}).id;
    const maxV = Math.max(1, ...sorted.map(b => ov.money ? +b.revenue || 0 : +b.appts || +b.staff || 0));
    return per + `<div class="cp-tiles">${tiles.map(([k, v]) => `<div class="cp-tile"><small>${esc(t(k))}</small><b>${esc(v)}</b></div>`).join('')}</div>
      <h2 class="cp-h2">${esc(t('cp_by_branch'))}</h2>
      ${!B.length ? `<div class="card empty">${esc(t('cp_no_branches'))}</div>` : `<div class="card cp-table" role="table">
        <div class="cp-tr cp-th" role="row"><span>${esc(t('cp_branch'))}</span><span>${esc(t('cp_k_doctors'))}</span>${ov.ops ? `<span>${esc(t('cp_k_appts'))}</span><span>${esc(t('cp_k_done'))}</span><span>${esc(t('cp_k_noshow'))}</span><span>${esc(t('cp_k_newp'))}</span>` : `<span>${esc(t('cp_k_staff'))}</span>`}${ov.money ? `<span>${esc(t('cp_k_rev'))}</span>` : ''}<span></span></div>
        ${sorted.map(b => { const v = ov.money ? +b.revenue || 0 : +b.appts || +b.staff || 0; return `<div class="cp-tr" role="row">
          <span class="cp-bn"><b>${esc(b.name)}</b><small class="muted">${esc([b.city, t('kind_' + b.kind)].filter(Boolean).join(' · '))}</small><i class="cp-bar" style="width:${Math.round(v / maxV * 100)}%"></i></span>
          <span data-l="${esc(t('cp_k_doctors'))}">${nf.format(b.doctors || 0)}</span>
          ${ov.ops ? `<span data-l="${esc(t('cp_k_appts'))}">${nf.format(b.appts || 0)}</span><span data-l="${esc(t('cp_k_done'))}">${nf.format(b.done || 0)}</span><span data-l="${esc(t('cp_k_noshow'))}">${esc(pct(b.no_show, b.appts))}</span><span data-l="${esc(t('cp_k_newp'))}">${nf.format(b.new_patients || 0)}</span>` : `<span data-l="${esc(t('cp_k_staff'))}">${nf.format(b.staff || 0)}</span>`}
          ${ov.money ? `<span data-l="${esc(t('cp_k_rev'))}"><b>${esc(money(b.revenue))}</b></span>` : ''}
          <span>${mine.has(b.id) && b.id !== cur ? `<button class="btn small ghost" data-act="c-enter" data-v="${esc(b.id)}">${esc(t('cp_enter'))}</button>` : b.id === cur ? `<small class="muted">${esc(t('cp_here'))}</small>` : ''}</span>
        </div>`; }).join('')}</div>`}
      <p class="small muted">${esc(t(ov.money ? 'cp_privacy_note' : 'cp_privacy_note2'))}</p>`;
  }
  const pct = (a, b) => (+b ? Math.round((+a || 0) / +b * 100) : 0) + '%';

  function viewBranches() {
    const o = ctx() || {}, mine = new Set((o.branches || []).map(x => x.org_id));
    const list = C.ov ? C.ov.branches : null;
    if (!list && !C.loading) setTimeout(() => loadOverview(true), 0);
    const add = C.add;
    const form = !isBoss() ? '' : add ? `<form class="card stack k17" data-act="c-add-branch" novalidate>
        <h2>${esc(t('cp_add_branch'))}</h2>
        <div class="bd-seg" role="group">${['complex', 'clinic'].map(k => `<button type="button" class="${add.kind === k ? 'on' : ''}" data-act="c-add-kind" data-v="${k}" aria-pressed="${add.kind === k}">${esc(t('kind_' + k))}</button>`).join('')}</div>
        <label><span>${esc(t('cp_branch_name'))} *</span><input name="name" maxlength="80" value="${esc(add.name || '')}" data-k="name" placeholder="${esc(t('cp_branch_name_ph'))}"></label>
        <label><span>${esc(t('f_city'))}</span><input name="city" maxlength="60" value="${esc(add.city || '')}" data-k="city"></label>
        <div><span class="small muted">${esc(t(add.kind === 'clinic' ? 'spec_title_clinic' : 'spec_title_complex'))}</span>
          <div class="grid2 cp-specs">${store.SPECIALTY_CODES.map(c => `<button type="button" class="chip ${add.specs.includes(c) ? 'sel' : ''}" data-act="c-add-spec" data-v="${c}" aria-pressed="${add.specs.includes(c)}">${esc(spec(c))}</button>`).join('')}</div></div>
        ${add.specs.includes('other') ? `<label><span>${esc(t(add.kind === 'clinic' ? 'ob_other_label' : 'ob_other_label_many'))} *</span><input name="other" data-k="other" value="${esc(add.other || '')}" placeholder="${esc(t(add.kind === 'clinic' ? 'ob_other_ph' : 'ob_other_ph_many'))}"></label>` : ''}
        ${add.err ? `<p class="err" role="alert">${esc(add.err)}</p>` : ''}
        <div class="btnrow start"><button class="btn primary" ${add.busy ? 'disabled' : ''}>${esc(add.busy ? t('saving') : t('cp_create_branch'))}</button><button type="button" class="btn ghost" data-act="c-add-cancel">${esc(t('dp_cancel'))}</button></div>
      </form>` : `<button class="btn ok block" data-act="c-add-open">+ ${esc(t('cp_add_branch'))}</button>`;
    return form + (list ? `<div class="card list">${list.map(b => `<div class="kv cp-brow"><span><b>${esc(b.name)}</b> <small class="muted">${esc([b.city, t('kind_' + b.kind)].filter(Boolean).join(' · '))}</small></span>
        <span>${b.id === o.id ? `<small class="muted">${esc(t('cp_here'))}</small>` : mine.has(b.id) ? `<button class="btn small ghost" data-act="c-enter" data-v="${esc(b.id)}">${esc(t('cp_enter'))}</button>` : ''}</span></div>`).join('')}</div>` : `<div class="loading small"><span class="logo big"></span></div>`)
      + (isBoss() ? `<p class="small muted">${esc(t('cp_branch_note'))}</p>` : '');
  }

  function branchChecks(sel, act) {
    const list = (C.ov && C.ov.branches) || [];
    if (!list.length) { if (!C.loading) setTimeout(() => loadOverview(true), 0); return `<p class="small muted">${esc(t('b_loading'))}</p>`; }
    return `<div class="cp-checks">${list.map(b => `<label class="chk"><input type="checkbox" data-act="${act}" value="${esc(b.id)}" ${sel.includes(b.id) ? 'checked' : ''}> ${esc(b.name)}</label>`).join('')}</div>`;
  }
  function viewMgmt() {
    if (!C.staff) { setTimeout(loadStaff, 0); }
    if (C.invites === null) { C.invites = undefined; setTimeout(loadInvites, 0); }
    const inv = C.inv || (C.inv = { role: '', branches: [], note: '', err: '' });
    const owner = has('owner');
    const roles = ROLE_LIST.filter(r => r !== 'ceo' || owner);
    const bmap = {}; ((C.ov && C.ov.branches) || []).forEach(b => { bmap[b.id] = b.name; });
    const mg = (C.staff && C.staff.management) || null;
    const members = mg === null ? `<div class="loading small"><span class="logo big"></span></div>` : `<div class="card list">${mg.map(m => C.edit && C.edit.user_id === m.user_id ? `
      <form class="stack k17 cp-edit" data-act="c-edit-save" novalidate>
        <b>${esc(m.name)}</b>
        <div class="cp-checks">${ROLE_LIST.filter(r => r !== 'ceo' || owner || m.roles.includes('ceo')).map(r => `<label class="chk"><input type="checkbox" data-act="c-edit-role" value="${r}" ${C.edit.roles.includes(r) ? 'checked' : ''}> ${esc(roleName(r))}</label>`).join('')}</div>
        ${C.edit.roles.includes('supervisor') ? `<span class="small muted">${esc(t('cp_sup_branches'))}</span>${branchChecks(C.edit.branches, 'c-edit-br')}` : ''}
        <label class="chk"><input type="checkbox" data-act="c-edit-active" ${C.edit.active ? 'checked' : ''}> ${esc(t('cp_active'))}</label>
        ${C.edit.err ? `<p class="err">${esc(C.edit.err)}</p>` : ''}
        <div class="btnrow start"><button class="btn small primary" ${C.busy ? 'disabled' : ''}>${esc(t('save'))}</button><button type="button" class="btn small ghost" data-act="c-edit-cancel">${esc(t('dp_cancel'))}</button></div>
      </form>` : `<div class="kv cp-mrow${m.active ? '' : ' off'}"><span><b>${esc(m.name)}</b> <small class="muted">${esc(m.roles.map(roleName).join('، '))}${m.roles.includes('supervisor') && m.branch_ids ? ' — ' + esc(m.branch_ids.map(id => bmap[id] || '').filter(Boolean).join('، ')) : ''}${m.active ? '' : ' · ' + esc(t('cp_inactive'))}</small></span>
        ${m.roles.includes('owner') ? `<small class="muted">${esc(roleName('owner'))}</small>` : (!owner && m.roles.includes('ceo')) ? '' : `<button class="btn small ghost" data-act="c-edit" data-v="${esc(m.user_id)}">${esc(t('cp_edit'))}</button>`}</div>`).join('')}</div>`;
    const invForm = `<form class="card stack k17" data-act="c-invite" novalidate>
      <h2>${esc(t('cp_invite_title'))}</h2><p class="small muted">${esc(t('cp_invite_hint'))}</p>
      <label><span>${esc(t('cp_role'))} *</span><select data-act="c-inv-role"><option value="">—</option>${roles.map(r => `<option value="${r}" ${inv.role === r ? 'selected' : ''}>${esc(roleName(r))}</option>`).join('')}</select></label>
      ${inv.role ? `<p class="small muted cp-rdesc">${esc(t('crd_' + inv.role))}</p>` : ''}
      ${inv.role === 'supervisor' ? `<span class="small muted">${esc(t('cp_sup_branches'))} *</span>${branchChecks(inv.branches, 'c-inv-br')}` : ''}
      <label><span>${esc(t('cp_inv_note'))}</span><input name="note" maxlength="80" value="${esc(inv.note || '')}" placeholder="${esc(t('cp_inv_note_ph'))}"></label>
      ${inv.err ? `<p class="err" role="alert">${esc(inv.err)}</p>` : ''}
      <button class="btn primary" ${C.busy ? 'disabled' : ''}>${esc(t('cp_inv_create'))}</button>
      ${C.invLink ? `<div class="cp-link"><input readonly dir="ltr" value="${esc(C.invLink)}" aria-label="${esc(t('cp_inv_link'))}"><div class="btnrow start"><button type="button" class="btn small" data-act="c-copy">${esc(t('cp_copy'))}</button>${window.RafiqChan && window.RafiqChan.share ? '' : `<a class="btn small wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t('cp_inv_msg', { co: co().name }) + '\n' + C.invLink)}">${esc(t('cp_share_wa'))}</a>`}</div>${window.RafiqChan && window.RafiqChan.share ? window.RafiqChan.share(t('cp_inv_msg', { co: co().name }) + '\n' + C.invLink, C.invLink, { copy: false }) : ''}<p class="small muted">${esc(t('cp_inv_valid'))}</p></div>` : ''}
    </form>`;
    const open = C.invites && C.invites.length ? `<h2 class="cp-h2">${esc(t('cp_open_invites'))}</h2><div class="card list">${C.invites.map(i => `<div class="kv"><span><b>${esc(roleName(i.role))}</b>${i.note ? ` · ${esc(i.note)}` : ''} <small class="muted">${esc(t('cp_until', { d: fDate.format(new Date(i.expires_at)) }))}</small></span><button class="btn small ghost" data-act="c-inv-revoke" data-v="${esc(i.id)}">${esc(t('cp_revoke'))}</button></div>`).join('')}</div>` : '';
    return `<h2 class="cp-h2">${esc(t('cp_mgmt_members'))}</h2>${members}${invForm}${open}
      <details class="card cp-roles"><summary>${esc(t('cp_roles_help'))}</summary>${['owner'].concat(ROLE_LIST).map(r => `<p><b>${esc(roleName(r))}:</b> ${esc(t('crd_' + r))}</p>`).join('')}</details>`;
  }

  function viewStaff() {
    if (!C.staff) { setTimeout(loadStaff, 0); return `<div class="loading small"><span class="logo big"></span></div>`; }
    if (C.staff.err) return `<p class="err">${esc(C.staff.err)}</p>`;
    const q = C.staffQ.trim().toLowerCase();
    const rows = (C.staff.branch_staff || []).filter(s => !q || (s.name + ' ' + s.branch).toLowerCase().includes(q));
    const groups = {}; rows.forEach(s => { (groups[s.branch] = groups[s.branch] || []).push(s); });
    const total = (C.staff.branch_staff || []).filter(s => s.active).length;
    return `<div class="cp-tiles"><div class="cp-tile"><small>${esc(t('cp_k_staff'))}</small><b>${nf.format(total)}</b></div>
      <div class="cp-tile"><small>${esc(t('cp_k_doctors'))}</small><b>${nf.format((C.staff.branch_staff || []).filter(s => s.active && s.roles.includes('doctor')).length)}</b></div>
      <div class="cp-tile"><small>${esc(t('cp_k_mgmt'))}</small><b>${nf.format((C.staff.management || []).filter(s => s.active).length)}</b></div></div>
      <label class="field"><span>${esc(t('cp_search'))}</span><input data-act="c-staff-q" value="${esc(C.staffQ)}" placeholder="${esc(t('cp_search_ph'))}"></label>
      ${Object.keys(groups).sort().map(g => `<h3 class="dayh">${esc(g)} <small class="muted">(${nf.format(groups[g].length)})</small></h3><div class="card list">${groups[g].map(s => `<div class="kv${s.active ? '' : ' off'}"><span><b>${esc(s.name)}</b> <small class="muted">${esc(s.roles.map(r => t('role_' + r)).join('، '))}${s.active ? '' : ' · ' + esc(t('cp_inactive'))}</small></span><small class="muted">${esc(t('cp_since', { d: fDate.format(new Date(s.since)) }))}</small></div>`).join('')}</div>`).join('') || `<div class="card empty">${esc(t('cp_no_staff'))}</div>`}
      <p class="small muted">${esc(t('cp_staff_note'))}</p>`;
  }

  // ---------- مبدّل الفروع ----------
  function branchSwitch(o, cls) {
    const b = (o && o.branches) || []; if (b.length < 2) return '';
    return `<label class="brsw ${cls || ''}"><span>${esc(t('cp_branch'))}</span><select data-act="c-branch" aria-label="${esc(t('cp_switch'))}">${b.map(x => `<option value="${esc(x.org_id)}" ${x.org_id === o.id ? 'selected' : ''}>${esc(x.name)}${x.city ? ' — ' + esc(x.city) : ''}</option>`).join('')}</select></label>`;
  }

  // ---------- تحويل الحساب إلى شركة (الإعدادات) ----------
  function convertCard(o) {
    if (!o || o.company || o.owner_id !== o.me.user_id) return '';
    const v = C.conv;
    return `<section class="card stack k17" id="tocompany">
      <h2>${esc(t('cv_title'))}</h2><p class="small muted">${esc(t('cv_hint'))}</p>
      ${v.open ? `<form class="stack" data-act="c-convert" novalidate>
        <label><span>${esc(t('cv_name'))} *</span><input name="name" maxlength="80" value="${esc(v.name)}" placeholder="${esc(t('cv_name_ph'))}"></label>
        <fieldset class="cp-scope"><legend>${esc(t('cv_scope'))} *</legend>
          ${['shared', 'separate'].map(s => `<label class="radio ${v.scope === s ? 'sel' : ''}"><input type="radio" name="scope" value="${s}" data-act="c-conv-scope" ${v.scope === s ? 'checked' : ''}><span><b>${esc(t('cv_' + s))}</b><small>${esc(t('cv_' + s + '_d'))}</small></span></label>`).join('')}
        </fieldset>
        <label class="chk"><input type="checkbox" data-act="c-conv-ok" ${v.ok ? 'checked' : ''}> ${esc(t('cv_confirm'))}</label>
        ${v.err ? `<p class="err" role="alert">${esc(v.err)}</p>` : ''}
        <div class="btnrow start"><button class="btn primary" ${v.ok && v.scope && !v.busy ? '' : 'disabled'}>${esc(v.busy ? t('saving') : t('cv_create'))}</button><button type="button" class="btn ghost" data-act="c-conv-cancel">${esc(t('dp_cancel'))}</button></div>
      </form>` : `<button class="btn" data-act="c-conv-open">${esc(t('cv_open'))}</button>`}
    </section>`;
  }

  // ---------- الملف المشترك: زيارات الفروع الأخرى ----------
  function historyCard(d) {
    const o = ctx(); const p = d && d.patient;
    if (!o || !o.company || o.company.patient_scope !== 'shared' || !p) return '';
    const h = C.hist[p.id];
    if (h === undefined) { C.hist[p.id] = null; store.patientHistory(p.phone).then(x => { C.hist[p.id] = x || []; rr(); }).catch(() => { C.hist[p.id] = []; rr(); }); return ''; }
    if (!h || !h.length) return '';
    const fW = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', year: 'numeric' });
    return `<section class="card cp-hist"><h2>🏥 ${esc(t('cp_hist_title'))}</h2><p class="small muted">${esc(t('cp_hist_hint'))}</p>
      <div class="list">${h.slice(0, 15).map(x => `<div class="kv"><span><b>${esc(x.branch)}</b> · ${esc(fW.format(new Date(x.starts_at)))}${x.doctor ? ' · ' + esc(x.doctor) : ''}${x.type ? ' · ' + esc(x.type) : ''}</span><small class="muted">${esc(t('st_' + x.status))}</small></div>`).join('')}</div></section>`;
  }

  // ---------- قبول دعوة الشركة ----------
  function joinView(info, S) {
    if (!info) return `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;
    if (!info.valid) return `<div class="card empty">${esc(t('jn_invalid'))}</div><button class="btn link" data-act="c-join-skip">${esc(t('jn_skip'))}</button>`;
    return `<h1>${esc(t('cj_title'))}</h1>
      <div class="card"><div class="kv"><span>${esc(t('cj_company'))}</span><b>${esc(info.company)}</b></div>
        <div class="kv"><span>${esc(t('cp_role'))}</span><b>${esc(roleName(info.role))}</b></div>
        ${info.branches && info.branches.length ? `<div class="kv"><span>${esc(t('cp_sup_branches'))}</span><b>${esc(info.branches.join('، '))}</b></div>` : ''}</div>
      <p class="small muted">${esc(t('crd_' + info.role))}</p>
      <form data-act="c-join" class="stack k17" novalidate><label><span>${esc(t('jn_name'))} *</span><input name="display" maxlength="60" required></label>
        ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
        <button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('jn_accept'))}</button></form>
      <button class="btn link" data-act="c-join-skip">${esc(t('jn_skip'))}</button>`;
  }

  // ================= الأحداث =================
  async function afterOrgChange() { const A = window.RafiqApp; if (A && A.refresh) await A.refresh(); }
  async function handle(el, ev) {
    const a = el.dataset.act, v = el.dataset.v; C.msg = '';
    if (a === 'c-tab') { C.tab = v; C.err = ''; if (v === 'tpl' && window.RafiqTpl) window.RafiqTpl.open(); if (v === 'staff' || v === 'mgmt') C.staff = null; if (v === 'mgmt') C.invites = null; return rr(); }
    if (a === 'c-period') { C.period = v; C.ovKey = ''; rr(); return loadOverview(true); }
    if (a === 'c-enter') { store.setBranch(v); return location.reload(); }
    if (a === 'c-add-open') { C.add = { kind: 'complex', name: '', city: '', specs: [], other: '', err: '' }; return rr(); }
    if (a === 'c-add-cancel') { C.add = null; return rr(); }
    if (a === 'c-add-kind') { keepAdd(); C.add.kind = v; if (v === 'clinic' && C.add.specs.length > 1) C.add.specs = C.add.specs.slice(0, 1); return rr(); }
    if (a === 'c-add-spec') { keepAdd(); const s = C.add.specs; C.add.specs = C.add.kind === 'clinic' ? [v] : (s.includes(v) ? s.filter(x => x !== v) : s.concat(v)); C.add.err = ''; return rr(); }
    if (a === 'c-edit') { const m = ((C.staff || {}).management || []).find(x => x.user_id === v); if (m) C.edit = { user_id: m.user_id, roles: m.roles.slice(), branches: (m.branch_ids || []).slice(), active: m.active, err: '' }; return rr(); }
    if (a === 'c-edit-cancel') { C.edit = null; return rr(); }
    if (a === 'c-inv-revoke') { el.disabled = true; try { await store.companyInviteRevoke(v); C.invites = (C.invites || []).filter(i => i.id !== v); C.msg = t('cp_revoked'); } catch (x) { C.err = errOf(x); } return rr(); }
    if (a === 'c-copy') { const i = document.querySelector('.cp-link input'); if (i) { i.select(); try { await navigator.clipboard.writeText(i.value); } catch (x) { try { document.execCommand('copy'); } catch (y) {} } el.textContent = t('cp_copied'); } return; }
    if (a === 'c-conv-open') { C.conv = { name: (ctx() || {}).name || '', scope: '', ok: false, err: '', busy: false, open: true }; return rr(); }
    if (a === 'c-conv-cancel') { C.conv.open = false; return rr(); }
    if (a === 'c-join-skip') { return window.RafiqApp.skipCInvite(); }
  }
  function keepAdd() { const f = document.querySelector('form[data-act=c-add-branch]'); if (!f || !C.add) return; ['name', 'city', 'other'].forEach(k => { const i = f.querySelector(`[name=${k}]`); if (i) C.add[k] = i.value; }); }
  function keepConv() { const f = document.querySelector('form[data-act=c-convert] input[name=name]'); if (f) C.conv.name = f.value; }
  function keepInv() { const f = document.querySelector('form[data-act=c-invite] input[name=note]'); if (f && C.inv) C.inv.note = f.value; }

  document.addEventListener('change', (e) => {
    const el = e.target.closest && e.target.closest('[data-act^="c-"]'); if (!el) return;
    const a = el.dataset.act;
    if (a === 'c-branch') { store.setBranch(el.value); return location.reload(); }
    if (a === 'c-inv-role') { keepInv(); C.inv.role = el.value; C.inv.err = ''; C.invLink = ''; return rr(); }
    if (a === 'c-inv-br') { keepInv(); const s = new Set(C.inv.branches); el.checked ? s.add(el.value) : s.delete(el.value); C.inv.branches = [...s]; return; }
    if (a === 'c-edit-role') { const s = new Set(C.edit.roles); el.checked ? s.add(el.value) : s.delete(el.value); C.edit.roles = ['owner'].concat(ROLE_LIST).filter(r => s.has(r)); return rr(); }
    if (a === 'c-edit-br') { const s = new Set(C.edit.branches); el.checked ? s.add(el.value) : s.delete(el.value); C.edit.branches = [...s]; return; }
    if (a === 'c-edit-active') { C.edit.active = el.checked; return; }
    if (a === 'c-conv-scope') { keepConv(); C.conv.scope = el.value; C.conv.err = ''; return rr(); }
    if (a === 'c-conv-ok') { keepConv(); C.conv.ok = el.checked; return rr(); }
  });
  document.addEventListener('input', (e) => {
    const el = e.target; if (!el || !el.dataset) return;
    if (el.dataset.act === 'c-staff-q') { C.staffQ = el.value; const pos = el.selectionStart; rr(); const n = document.querySelector('[data-act=c-staff-q]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }
  });

  async function submit(form, S) {
    const a = form.dataset.act, fd = new FormData(form);
    if (a === 'c-add-branch') {
      keepAdd(); const d = C.add; d.err = '';
      if (d.name.trim().length < 2) { d.err = t('cp_err_name'); return rr(); }
      if (!d.specs.length) { d.err = t('dp_pick'); return rr(); }
      let specs = d.specs.filter(x => x !== 'other');
      if (d.specs.includes('other')) {
        const names = [...new Set((d.kind === 'clinic' ? [d.other] : String(d.other || '').split(/[,،\n]+/)).map(x => String(x || '').trim()).filter(Boolean))];
        if (!names.length || names.some(n => n.length < 2)) { d.err = t('ob_other_need'); return rr(); }
        specs = specs.concat(names.map(n => 'other:' + n));
      }
      if (d.kind === 'clinic' && specs.length !== 1) { d.err = t('cp_err_clinic_one'); return rr(); }
      d.busy = true; rr();
      try { await store.createBranch({ kind: d.kind, name: d.name.trim(), specialties: specs, city: d.city }); C.add = null; C.msg = t('cp_branch_added'); await afterOrgChange(); await loadOverview(true); }
      catch (x) { d.err = errOf(x); d.busy = false; }
      return rr();
    }
    if (a === 'c-invite') {
      keepInv(); const v = C.inv; v.err = ''; C.invLink = '';
      if (!v.role) { v.err = t('cp_err_role'); return rr(); }
      if (v.role === 'supervisor' && !v.branches.length) { v.err = t('cp_err_branches'); return rr(); }
      C.busy = true; rr();
      try {
        const tok = await store.companyInviteCreate(v.role, v.role === 'supervisor' ? v.branches : null, v.note);
        C.invLink = location.origin + location.pathname.replace(/[^/]*$/, '') + 'index.html?cinvite=' + tok;
        C.inv = { role: v.role, branches: v.branches, note: '', err: '' }; C.invites = null; loadInvites();
      } catch (x) { v.err = errOf(x); }
      C.busy = false; return rr();
    }
    if (a === 'c-edit-save') {
      const e = C.edit; e.err = '';
      if (!e.roles.length) { e.err = t('cp_err_role'); return rr(); }
      if (e.roles.includes('supervisor') && !e.branches.length) { e.err = t('cp_err_branches'); return rr(); }
      C.busy = true; rr();
      try { await store.companyMemberUpdate(e.user_id, e.roles, e.roles.includes('supervisor') ? e.branches : null, e.active); C.edit = null; C.msg = t('saved'); C.staff = null; await afterOrgChange(); }
      catch (x) { e.err = errOf(x); }
      C.busy = false; return rr();
    }
    if (a === 'c-convert') {
      keepConv(); const v = C.conv; v.err = '';
      if (v.name.trim().length < 2) { v.err = t('cp_err_name'); return rr(); }
      if (!v.scope) { v.err = t('cv_scope_need'); return rr(); }
      v.busy = true; rr();
      try { await store.createCompany(v.name.trim(), v.scope); C.conv = { name: '', scope: '', ok: false, err: '', busy: false }; await afterOrgChange(); C.tab = 'branches'; window.RafiqApp.act('c-open'); C.msg = t('cv_done'); return rr(); }
      catch (x) { v.err = errOf(x); v.busy = false; return rr(); }
    }
    if (a === 'c-join') {
      const name = String(fd.get('display') || '').trim();
      if (name.length < 2) { S.error = t('err_required'); return rr(); }
      S.busy = true; S.error = ''; rr();
      try { await store.acceptCompanyInvite(window.RafiqApp.cInviteToken(), name); S.busy = false; return window.RafiqApp.skipCInvite(); }
      catch (x) { S.busy = false; S.error = errOf(x); return rr(); }
    }
  }

  window.RafiqCompany = { view, open, handle, submit, convertCard, branchSwitch, historyCard, joinView, state: C };
})();
