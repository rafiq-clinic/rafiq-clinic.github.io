// v22: إدارة القوالب المتدرّجة (الإقرارات، تتبع الحالة، الخدمات الموحّدة)
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const errOf = (e) => I18.err(e && e.message) || t('err_generic');
  const spec = (c) => (L.specialties || {})[c] || c;
  const ctx = () => { const A = window.RafiqApp || {}; return (A.org && A.org()) || (A.co && A.co()) || null; };

  const T = { kind: 'consent', lang: I18.lang, q: '', list: null, key: '', ed: null, view: null, del: null, err: '', msg: '', busy: false,
    types: null, typesMsg: '' };

  function scopeInfo(scope) {
    const o = ctx() || {}, co = o.company, roles = (o.me && o.me.roles) || [];
    const boss = !!(co && (co.roles || []).some(r => r === 'owner' || r === 'ceo'));
    if (scope === 'company') return { canEdit: boss, locked: false, specs: store.SPECIALTY_CODES, boss };
    const canRole = roles.includes('admin') || roles.includes('doctor');
    const locked = !!(co && co.branch_templates === 'locked' && !boss);
    return { canEdit: canRole && !locked, locked, specs: [...new Set((o.departments || []).map(d => d.specialty))], boss };
  }
  async function load(scope, force) {
    const k = scope + '|' + T.kind + '|' + ((ctx() || {}).id || '');
    if (!force && T.key === k) return;
    T.key = k; T.list = null; rr();
    try { T.list = await store.tplList(T.kind, scope); } catch (e) { T.list = []; T.err = errOf(e); }
    rr();
  }
  function invalidate() { T.key = ''; if (window.RafiqPatients) Object.assign(window.RafiqPatients.state, { cnTpls: null, csTpls: null }); }
  function open() { Object.assign(T, { ed: null, view: null, del: null, err: '', msg: '', key: '' }); }

  // ---------- الشاشة ----------
  function view(scope) {
    const si = scopeInfo(scope);
    const k = scope + '|' + T.kind + '|' + ((ctx() || {}).id || '');
    if (T.key !== k && T.kind !== 'types') setTimeout(() => load(scope), 0);
    const kinds = [['consent', 'tp_k_consent'], ['case', 'tp_k_case']].concat(scope === 'company' && si.boss ? [['types', 'tp_k_types']] : []);
    const head = `${scope === 'org' ? `<h1>${esc(t('tp_title'))}</h1>` : ''}
      <p class="small muted">${esc(t(scope === 'company' ? 'tp_hint_company' : 'tp_hint_org'))}</p>
      ${scope === 'company' && si.boss ? policyCard() : ''}
      ${si.locked ? `<div class="warn">${esc(t('tp_locked'))}</div>` : ''}
      <div class="bd-seg tp-kinds" role="group">${kinds.map(([v, l]) => `<button class="${T.kind === v ? 'on' : ''}" data-act="v-kind" data-v="${v}" aria-pressed="${T.kind === v}">${esc(t(l))}</button>`).join('')}</div>
      ${T.msg ? `<p class="okmsg" role="status">${esc(T.msg)}</p>` : ''}${T.err ? `<p class="err" role="alert">${esc(T.err)}</p>` : ''}`;
    if (T.kind === 'types') return head + typesView();
    if (T.ed) return head + editor(scope, si);
    if (T.view) return head + preview(scope, si);
    if (T.list === null) return head + `<div class="loading small"><span class="logo big"></span></div>`;
    const q = T.q.trim().toLowerCase();
    const rows = T.list.filter(x => (T.lang === 'all' || (x.lang || 'ar') === T.lang) && (!q || String(x.name).toLowerCase().includes(q)));
    const multiSpec = new Set(T.list.map(x => x.specialty)).size > 1;
    const own = (x) => (scope === 'org' && x.source === 'branch') || (scope === 'company' && x.source === 'company');
    return head + `
      <div class="tp-tools">
        <div class="chips">${[['ar', 'tp_lang_ar'], ['en', 'tp_lang_en'], ['all', 'tp_lang_all']].map(([v, l]) => `<button class="chip ${T.lang === v ? 'sel' : ''}" data-act="v-lang" data-v="${v}">${esc(t(l))}</button>`).join('')}</div>
        <input class="tp-q" data-act="v-q" value="${esc(T.q)}" placeholder="${esc(t('tp_search'))}" aria-label="${esc(t('tp_search'))}">
        ${si.canEdit ? `<button class="btn small ok" data-act="v-new">+ ${esc(t(T.kind === 'consent' ? 'tp_new_consent' : 'tp_new_case'))}</button>` : ''}
      </div>
      ${rows.length ? `<div class="card list">${rows.map(x => `<div class="kv tp-row${x.hidden ? ' off' : ''}">
        <span><b>${esc(x.name)}</b> <span class="tp-badge s-${esc(x.source)}">${esc(t('tp_src_' + x.source))}</span>${x.lang === 'en' && T.lang === 'all' ? ' <span class="tp-badge">EN</span>' : ''}${multiSpec ? ` <small class="muted">${esc(spec(x.specialty))}</small>` : ''}${x.hidden ? ` <small class="muted">· ${esc(t('tp_hidden'))}</small>` : ''}${T.kind === 'case' && x.steps ? ` <small class="muted">· ${esc(t('tp_steps_n', { n: x.steps.length }))}</small>` : ''}</span>
        <span class="btnrow">
          <button class="btn small ghost" data-act="v-view" data-id="${esc(x.id)}">${esc(t('tp_view'))}</button>
          ${si.canEdit ? (own(x)
            ? `<button class="btn small ghost" data-act="v-edit" data-id="${esc(x.id)}">${esc(t('cp_edit'))}</button>${T.del === x.id ? `<button class="btn small danger" data-act="v-delok" data-id="${esc(x.id)}">${esc(t('dp_del_confirm'))}</button>` : `<button class="btn small ghost" data-act="v-del" data-id="${esc(x.id)}">${esc(t('dp_delete'))}</button>`}`
            : `<button class="btn small ghost" data-act="v-copy" data-id="${esc(x.id)}">${esc(t('tp_copy_edit'))}</button><button class="btn small ghost" data-act="v-hide" data-id="${esc(x.id)}" data-h="${x.hidden ? '0' : '1'}">${esc(t(x.hidden ? 'tp_show' : 'tp_hide'))}</button>`) : ''}
        </span></div>`).join('')}</div>` : `<div class="card empty">${esc(t('tp_none'))}</div>`}
      <p class="small muted">${esc(t('tp_legend'))}</p>`;
  }

  function policyCard() {
    const co = (ctx() || {}).company || {}, v = co.branch_templates || 'free';
    return `<div class="card tp-policy"><b>${esc(t('tp_policy'))}</b>
      <div class="cp-scope">${['free', 'locked'].map(p => `<label class="radio ${v === p ? 'sel' : ''}"><input type="radio" name="tpp" value="${p}" data-act="v-policy" ${v === p ? 'checked' : ''}><span><b>${esc(t('tp_pol_' + p))}</b><small>${esc(t('tp_pol_' + p + '_d'))}</small></span></label>`).join('')}</div></div>`;
  }

  function preview(scope, si) {
    const x = (T.list || []).find(y => y.id === T.view); if (!x) { T.view = null; return ''; }
    return `<div class="card stack"><div class="shead"><h2>${esc(x.name)}</h2><button class="btn link small" data-act="v-back" aria-label="${esc(t('close_btn'))}">✕</button></div>
      <p class="small muted"><span class="tp-badge s-${esc(x.source)}">${esc(t('tp_src_' + x.source))}</span> · ${esc(spec(x.specialty))} · ${esc(x.lang === 'en' ? 'English' : 'العربية')}</p>
      ${T.kind === 'consent' ? `<div class="tp-body" dir="${x.lang === 'en' ? 'ltr' : 'rtl'}">${esc(x.body).replace(/\n/g, '<br>')}</div>`
        : `<ol class="tp-steps">${(x.steps || []).map(s => `<li>${esc(s.title)} <small class="muted">— ${esc(t('tp_day_n', { n: s.offset_days }))}</small></li>`).join('')}</ol>`}
      <div class="btnrow start">${si.canEdit && !((scope === 'org' && x.source === 'branch') || (scope === 'company' && x.source === 'company')) ? `<button class="btn small" data-act="v-copy" data-id="${esc(x.id)}">${esc(t('tp_copy_edit'))}</button>` : ''}<button class="btn small ghost" data-act="v-back">${esc(t('back'))}</button></div></div>`;
  }

  function editor(scope, si) {
    const e = T.ed;
    return `<form class="card stack k17" data-act="v-save" data-scope="${scope}" novalidate>
      <h2>${esc(t(e.id ? 'tp_edit' : e.replaces ? 'tp_copy_title' : (T.kind === 'consent' ? 'tp_new_consent' : 'tp_new_case')))}</h2>
      ${e.replaces ? `<p class="small muted">${esc(t('tp_copy_hint'))}</p>` : ''}
      <label><span>${esc(t(T.kind === 'consent' ? 'tp_f_proc' : 'tp_f_name'))} *</span><input name="name" maxlength="120" value="${esc(e.name)}"></label>
      <div class="row2"><label><span>${esc(t('dp_spec'))}</span><select name="specialty">${si.specs.map(c => `<option value="${c}" ${e.specialty === c ? 'selected' : ''}>${esc(spec(c))}</option>`).join('')}</select></label>
        <label><span>${esc(t('tp_f_lang'))}</span><select name="lang"><option value="ar" ${e.lang === 'ar' ? 'selected' : ''}>العربية</option><option value="en" ${e.lang === 'en' ? 'selected' : ''}>English</option></select></label></div>
      ${T.kind === 'consent' ? `<label><span>${esc(t('tp_f_body'))} *</span><textarea name="body" rows="14" dir="auto" maxlength="20000">${esc(e.body)}</textarea></label><p class="small muted">${esc(t('tp_body_note'))}</p>`
        : `<div class="stack"><span class="small muted">${esc(t('tp_f_steps'))}</span>${e.steps.map((s, i) => `<div class="tp-step"><input data-k="title" data-i="${i}" value="${esc(s.title)}" placeholder="${esc(t('tp_step_ph'))}" aria-label="${esc(t('tp_step_ph'))}"><input type="number" min="0" max="3650" data-k="offset_days" data-i="${i}" value="${esc(s.offset_days)}" aria-label="${esc(t('tp_days'))}"><small>${esc(t('tp_days'))}</small><button type="button" class="btn small ghost" data-act="v-step-del" data-i="${i}" aria-label="${esc(t('dp_delete'))}">✕</button></div>`).join('')}
          <button type="button" class="btn small" data-act="v-step-add">+ ${esc(t('tp_add_step'))}</button></div>`}
      ${e.err ? `<p class="err" role="alert">${esc(e.err)}</p>` : ''}
      <div class="btnrow start"><button class="btn primary" ${T.busy ? 'disabled' : ''}>${esc(T.busy ? t('saving') : t('save'))}</button><button type="button" class="btn ghost" data-act="v-back">${esc(t('dp_cancel'))}</button></div>
    </form>`;
  }

  function typesView() {
    if (!T.types) T.types = [{ name: '', minutes: 30 }];
    return `<form class="card stack k17" data-act="v-push" novalidate><h2>${esc(t('tp_types_title'))}</h2><p class="small muted">${esc(t('tp_types_hint'))}</p>
      ${T.types.map((x, i) => `<div class="tp-step"><input data-tk="name" data-i="${i}" value="${esc(x.name)}" placeholder="${esc(t('tp_type_ph'))}" aria-label="${esc(t('tp_type_ph'))}"><input type="number" min="5" max="480" data-tk="minutes" data-i="${i}" value="${esc(x.minutes)}" aria-label="${esc(t('tp_minutes'))}"><small>${esc(t('tp_minutes'))}</small><button type="button" class="btn small ghost" data-act="v-type-del" data-i="${i}" aria-label="${esc(t('remove'))}">✕</button></div>`).join('')}
      <button type="button" class="btn small" data-act="v-type-add">+ ${esc(t('tp_add_type'))}</button>
      ${T.typesErr ? `<p class="err">${esc(T.typesErr)}</p>` : ''}${T.typesMsg ? `<p class="okmsg">${esc(T.typesMsg)}</p>` : ''}
      <button class="btn primary" ${T.busy ? 'disabled' : ''}>${esc(T.busy ? t('saving') : t('tp_push'))}</button></form>`;
  }

  // ---------- الأحداث ----------
  function keepEd() {
    const f = document.querySelector('form[data-act=v-save]'); if (!f || !T.ed) return;
    ['name', 'specialty', 'lang', 'body'].forEach(k => { const i = f.querySelector(`[name=${k}]`); if (i) T.ed[k] = i.value; });
    f.querySelectorAll('.tp-step input').forEach(i => { const s = T.ed.steps[+i.dataset.i]; if (s) s[i.dataset.k] = i.dataset.k === 'offset_days' ? +i.value : i.value; });
  }
  function keepTypes() { document.querySelectorAll('form[data-act=v-push] .tp-step input').forEach(i => { const x = T.types[+i.dataset.i]; if (x) x[i.dataset.tk] = i.dataset.tk === 'minutes' ? +i.value : i.value; }); }
  const curScope = () => (window.RafiqApp && window.RafiqApp.view && window.RafiqApp.view() === 'company') ? 'company' : 'org';

  async function handle(el) {
    const a = el.dataset.act, id = el.dataset.id, scope = curScope(); T.msg = ''; T.err = '';
    const x = (T.list || []).find(y => y.id === id);
    if (a === 'v-kind') { T.kind = el.dataset.v; T.ed = null; T.view = null; T.del = null; T.typesMsg = ''; return rr(); }
    if (a === 'v-lang') { T.lang = el.dataset.v; return rr(); }
    if (a === 'v-view') { T.view = id; window.scrollTo(0, 0); return rr(); }
    if (a === 'v-back') { T.view = null; T.ed = null; return rr(); }
    if (a === 'v-new') { const si = scopeInfo(scope); T.ed = { name: '', specialty: si.specs[0] || 'dental', lang: T.lang === 'en' ? 'en' : 'ar', body: '', steps: [{ title: '', offset_days: 0 }], err: '' }; return rr(); }
    if (a === 'v-edit' && x) { T.ed = { id: x.id, name: x.name, specialty: x.specialty, lang: x.lang || 'ar', body: x.body || '', steps: (x.steps || []).map(s => ({ ...s })), err: '' }; window.scrollTo(0, 0); return rr(); }
    if (a === 'v-copy' && x) { T.view = null; T.ed = { replaces: x.id, name: x.name, specialty: x.specialty, lang: x.lang || 'ar', body: x.body || '', steps: (x.steps || []).map(s => ({ ...s })), err: '' }; window.scrollTo(0, 0); return rr(); }
    if (a === 'v-del') { T.del = id; return rr(); }
    if (a === 'v-delok') { try { await store.tplDelete(T.kind, scope, id); T.msg = t('tp_deleted'); invalidate(); T.del = null; await load(scope, true); } catch (e) { T.err = errOf(e); } return rr(); }
    if (a === 'v-hide') { el.disabled = true; try { await store.tplHide(T.kind, scope, id, el.dataset.h === '1'); invalidate(); await load(scope, true); T.msg = t(el.dataset.h === '1' ? 'tp_hidden_msg' : 'tp_shown_msg'); } catch (e) { T.err = errOf(e); } return rr(); }
    if (a === 'v-step-add') { keepEd(); T.ed.steps.push({ title: '', offset_days: (T.ed.steps.slice(-1)[0] || {}).offset_days || 0 }); return rr(); }
    if (a === 'v-step-del') { keepEd(); T.ed.steps.splice(+el.dataset.i, 1); if (!T.ed.steps.length) T.ed.steps.push({ title: '', offset_days: 0 }); return rr(); }
    if (a === 'v-type-add') { keepTypes(); T.types.push({ name: '', minutes: 30 }); return rr(); }
    if (a === 'v-type-del') { keepTypes(); T.types.splice(+el.dataset.i, 1); if (!T.types.length) T.types.push({ name: '', minutes: 30 }); return rr(); }
  }
  document.addEventListener('change', async (e) => {
    const el = e.target; if (!el || !el.dataset || el.dataset.act !== 'v-policy') return;
    try { await store.setTemplatePolicy(el.value); const o = ctx(); if (o && o.company) o.company.branch_templates = el.value; T.msg = t('saved'); } catch (x) { T.err = errOf(x); }
    rr();
  });
  document.addEventListener('input', (e) => {
    const el = e.target; if (!el || !el.dataset || el.dataset.act !== 'v-q') return;
    T.q = el.value; const pos = el.selectionStart; rr(); const n = document.querySelector('[data-act=v-q]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} }
  });

  async function submit(form) {
    const a = form.dataset.act, scope = curScope();
    if (a === 'v-save') {
      keepEd(); const e = T.ed; e.err = '';
      if (e.name.trim().length < 2) { e.err = t('tp_err_name'); return rr(); }
      if (T.kind === 'consent' && e.body.trim().length < 20) { e.err = t('tp_err_body'); return rr(); }
      if (T.kind === 'case') { e.steps = e.steps.filter(s => String(s.title).trim()); if (!e.steps.length || e.steps.some(s => !(s.offset_days >= 0 && s.offset_days <= 3650))) { if (!e.steps.length) e.steps = [{ title: '', offset_days: 0 }]; e.err = t('tp_err_steps'); return rr(); } }
      T.busy = true; rr();
      try {
        await store.tplSave(T.kind, scope, { id: e.id, name: e.name.trim(), specialty: e.specialty, lang: e.lang, body: e.body, replaces: e.replaces,
          steps: T.kind === 'case' ? e.steps.map(s => ({ title: String(s.title).trim(), offset_days: +s.offset_days || 0 })) : null });
        T.msg = t(e.replaces ? 'tp_copied' : 'saved'); T.ed = null; T.lang = e.lang; invalidate(); await load(scope, true);
      } catch (x) { e.err = errOf(x); }
      T.busy = false; return rr();
    }
    if (a === 'v-push') {
      keepTypes(); T.typesErr = ''; T.typesMsg = '';
      const list = T.types.filter(x => String(x.name).trim());
      if (!list.length || list.some(x => !(x.minutes >= 5 && x.minutes <= 480))) { T.typesErr = t('tp_err_types'); return rr(); }
      T.busy = true; rr();
      try { const n = await store.pushTypes(list.map(x => ({ name: String(x.name).trim(), minutes: +x.minutes }))); T.typesMsg = t('tp_pushed', { n }); } catch (x) { T.typesErr = errOf(x); }
      T.busy = false; return rr();
    }
  }

  window.RafiqTpl = { view, open, handle, submit, state: T };
})();
