// v18: قائمة البداية، تنبيه نهاية التجربة، الخروج التلقائي، سجل النشاط، أخطاء المستخدمين
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const roles = (o) => (o && o.me && o.me.roles) || [];
  const isAdmin = (o) => roles(o).includes('admin'), isDoc = (o) => roles(o).includes('doctor');
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const errOf = (e) => I18.err(e && e.message) || t('err_generic');
  const fWhen = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  const E = { setup: null, setupOrg: null, audit: null, auditOpen: false, auditF: {}, auditMore: true, members: null, idleMsg: '', errs: null, busy: false };
  function reset() { E.setup = null; E.setupOrg = null; E.audit = null; E.auditOpen = false; E.members = null; E.errs = null; }

  // ================= تنبيه نهاية التجربة + قائمة البداية =================
  function trialBanner(o) {
    if (!isAdmin(o) || o.plan !== 'trial' || !o.trial_ends_at) return '';
    const ms = new Date(o.trial_ends_at) - Date.now(), d = Math.ceil(ms / 864e5);
    if (d > 3) return '';
    const key = d <= 0 ? 'ex_trial_over' : d === 1 ? 'ex_trial_1' : d === 2 ? 'ex_trial_2' : 'ex_trial_n';
    return `<div class="card trialwarn" role="status"><b>⏳ ${esc(t(key, { n: d }))}</b><p class="small">${esc(t('ex_trial_body'))}</p></div>`;
  }
  const STEPS = [
    ['hours', 'ex_s_hours', 'sched:hours', (o) => isDoc(o)],
    ['types', 'ex_s_types', 'sched:types', (o) => isDoc(o) || isAdmin(o)],
    ['wa', 'ex_s_wa', (o) => isAdmin(o) ? 'settings' : 'sched:ext', (o) => isDoc(o) || isAdmin(o)],
    ['patients', 'ex_s_patient', 'patients', () => true],
    ['share', 'ex_s_share', 'sched:qr', () => true],
    ['members', 'ex_s_team', 'team', (o) => isAdmin(o) && o.kind === 'complex']
  ];
  function setupCard(o) {
    const dk = 'rafiq_setup_done_' + o.id;
    if (ls.get(dk) || !(isAdmin(o) || isDoc(o))) return '';
    if (E.setupOrg !== o.id) { E.setupOrg = o.id; E.setup = null; store.setupStatus().then(s => { E.setup = s; rr(); }).catch(() => { E.setup = {}; rr(); }); }
    if (!E.setup) return '';
    const st = { ...E.setup, share: !!ls.get('rafiq_shared_' + o.id) };
    const items = STEPS.filter(s => s[3](o));
    const done = items.filter(s => st[s[0]]).length;
    if (done === items.length) { ls.set(dk, '1'); return `<div class="card setup alldone"><b>🎉 ${esc(t('ex_s_all'))}</b></div>`; }
    return `<section class="card setup" aria-labelledby="setup-h"><div class="setuphead"><h2 id="setup-h">🚀 ${esc(t('ex_s_title'))}</h2><span class="pill ok">${done}/${items.length}</span></div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${done}"><span style="width:${Math.round(done / items.length * 100)}%"></span></div>
      <ol class="steps">${items.map(s => { const go = typeof s[2] === 'function' ? s[2](o) : s[2]; return `<li class="${st[s[0]] ? 'ok' : ''}">
        <span class="tick" aria-hidden="true">${st[s[0]] ? '✓' : ''}</span><span class="stx">${esc(t(s[1]))}</span>
        ${st[s[0]] ? `<small class="muted">${esc(t('ex_s_done'))}</small>` : `<button class="btn small" data-act="e-go" data-v="${esc(go)}" data-k="${s[0]}">${esc(t('ex_s_go'))}</button>`}</li>`; }).join('')}</ol>
      <button class="btn link small" data-act="e-setup-hide">${esc(t('ex_s_hide'))}</button></section>`;
  }
  // ================= v36: بطاقة «يومك» في اللوحة =================
  const TD = { key: '', list: null, busy: false, at: 0 };
  const fTime = new Intl.DateTimeFormat(I18.loc, { hour: 'numeric', minute: '2-digit' });
  function todayCard(o) {
    const r = roles(o); if (!(r.includes('admin') || r.includes('doctor') || r.includes('reception'))) return '';
    const d0 = new Date(); d0.setHours(0, 0, 0, 0); const key = o.id + d0.toDateString();
    if ((TD.key !== key || Date.now() - TD.at > 60000) && !TD.busy) {
      TD.busy = true; TD.at = Date.now(); if (TD.key !== key) TD.list = null; TD.key = key;
      store.listAppointments(d0.toISOString(), new Date(d0.getTime() + 864e5).toISOString())
        .then(l => { TD.list = Array.isArray(l) ? l : []; }).catch(() => { TD.list = false; }).finally(() => { TD.busy = false; rr(); });
    }
    if (TD.list === false) return '';
    if (!TD.list) return `<section class="card today" aria-busy="true"><h2>${esc(t('td_title'))}</h2><p class="small muted">…</p></section>`;
    const live = TD.list.filter(a => a.status !== 'cancelled');
    const pend = live.filter(a => a.status === 'pending').length;
    const waiting = live.filter(a => a.status === 'arrived' || a.status === 'ready').length;
    const done = live.filter(a => a.status === 'done').length;
    const now = Date.now();
    const next = live.filter(a => a.status !== 'done' && a.status !== 'pending' && new Date(a.ends_at || a.starts_at).getTime() >= now).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)).slice(0, 3);
    const stat = (n, k, cls) => `<div class="tdstat ${cls || ''}"><b>${n}</b><small>${esc(t(k))}</small></div>`;
    return `<section class="card today"><div class="shead"><h2>${esc(t('td_title'))}</h2><button class="btn link small" data-act="open-sched">${esc(t('td_open'))}</button></div>
      <div class="tdstats">${stat(live.length, 'td_total')}${stat(waiting, 'td_waiting', waiting ? 'hot' : '')}${stat(done, 'td_done')}${pend ? stat(pend, 'td_pending', 'warn') : ''}</div>
      ${next.length ? `<h3 class="dayh">${esc(t('td_next'))}</h3><ul class="tdnext">${next.map(a => { const p = a.patients || {}, ty = a.appointment_types;
        return `<li><span class="tdtime">${esc(fTime.format(new Date(a.starts_at)))}</span><button class="linkname" data-act="e-tp" data-id="${esc(a.patient_id)}">${esc(p.full_name || a.booked_name || '')}</button>${ty && ty.name ? `<small class="muted">${esc(ty.name)}</small>` : ''}<span class="pill">${esc(t('st_' + a.status))}</span></li>`; }).join('')}</ul>`
        : `<p class="small muted">${esc(t(live.length ? 'td_none_left' : 'td_empty'))}</p>`}
    </section>`;
  }

  function dashTop(o) { return (window.RafiqOnboard ? window.RafiqOnboard.qrCard(o) : '') + todayCard(o) + (window.RafiqAddons && o.me && o.me.roles.includes('admin') ? window.RafiqAddons.betaBanner(o) : '') + trialBanner(o) + (window.RafiqHR ? window.RafiqHR.myCard(o) : '') + setupCard(o); }

  // ================= الإعدادات: الخروج التلقائي + سجل النشاط =================
  const ACTS = ['view', 'insert', 'update', 'delete'];
  function entityName(e) { return t('ex_ent_' + e) !== 'ex_ent_' + e ? t('ex_ent_' + e) : e; }
  function auditRow(r) {
    const who = r.user_id ? ((E.members || []).find(m => m.user_id === r.user_id) || {}).display_name || t('ex_a_unknown') : t('ex_a_public');
    const f = (r.fields || []).filter(x => !/^(id|org_id|created_at|public_token|token)$/.test(x)).slice(0, 6).map(x => t('ex_f_' + x) !== 'ex_f_' + x ? t('ex_f_' + x) : x);
    return `<li class="arow a-${esc(r.action)}"><span class="aw">${esc(fWhen.format(new Date(r.at)))}</span>
      <span class="ab"><b>${esc(who)}</b> ${esc(t('ex_a_' + r.action))} ${esc(entityName(r.entity))}${r.patient_name ? ` — ${r.patient_id ? `<button class="linkname" data-act="e-apat" data-id="${esc(r.patient_id)}" data-n="${esc(r.patient_name)}">${esc(r.patient_name)}</button>` : esc(r.patient_name)}` : ''}
      ${f.length ? `<small class="muted">${esc(t('ex_a_fields'))}: ${esc(f.join('، '))}</small>` : ''}</span></li>`;
  }
  function settingsBlock(o) {
    if (!isAdmin(o)) return '';
    const v = o.idle_minutes == null ? '' : String(o.idle_minutes);
    const F = E.auditF;
    return `<section class="card" id="idle-card"><h2>🔒 ${esc(t('ex_idle_t'))}</h2><p class="small muted">${esc(t('ex_idle_hint'))}</p>
        <label class="k17"><select data-act="e-idle" aria-label="${esc(t('ex_idle_t'))}">${[['', 'ex_idle_off'], ['15'], ['30'], ['60'], ['120'], ['240']].map(([m, k]) => `<option value="${m}" ${v === m ? 'selected' : ''}>${esc(k ? t(k) : t('ex_idle_n', { n: m }))}</option>`).join('')}</select></label>
        ${E.idleSaved ? `<p class="okmsg">${esc(t('xl_saved'))}</p>` : ''}</section>
      <section class="card" id="audit-card"><div class="setuphead"><h2>🧾 ${esc(t('ex_audit_t'))}</h2>
        <button class="btn small" data-act="e-audit" aria-expanded="${E.auditOpen}">${esc(t(E.auditOpen ? 'ex_hide' : 'ex_show'))}</button></div>
        <p class="small muted">${esc(t('ex_audit_hint'))}</p>
        ${E.auditOpen ? `<div class="afilt k17">
            <select data-act="e-af" data-k="user"><option value="">${esc(t('ex_a_all_users'))}</option>${(E.members || []).map(m => `<option value="${esc(m.user_id)}" ${F.user === m.user_id ? 'selected' : ''}>${esc(m.display_name)}</option>`).join('')}<option value="public" ${F.user === 'public' ? 'selected' : ''}>${esc(t('ex_a_public'))}</option></select>
            <select data-act="e-af" data-k="action"><option value="">${esc(t('ex_a_all_acts'))}</option>${ACTS.map(a => `<option value="${a}" ${F.action === a ? 'selected' : ''}>${esc(t('ex_a_' + a + '_n'))}</option>`).join('')}</select></div>
          ${F.patient ? `<p class="small">${esc(t('ex_a_for', { name: F.patientName || '' }))} <button class="btn link small" data-act="e-apat-clear">${esc(t('ex_a_clear'))}</button></p>` : ''}
          ${E.audit === null ? `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>`
            : E.audit.length ? `<ul class="alist">${E.audit.map(auditRow).join('')}</ul>${E.auditMore ? `<button class="btn block" data-act="e-amore" ${E.busy ? 'disabled' : ''}>${esc(t('ex_more'))}</button>` : ''}`
            : `<div class="empty">${esc(t('ex_a_empty'))}</div>`}` : ''}
      </section>`;
  }
  async function loadAudit(more) {
    E.busy = true;
    try {
      if (!E.members) E.members = await store.listMembers().catch(() => []);
      const F = E.auditF, before = more && E.audit && E.audit.length ? E.audit[E.audit.length - 1].at : null;
      const rows = await store.auditList({ before, user: F.user, action: F.action, patient: F.patient });
      E.audit = more ? (E.audit || []).concat(rows) : rows; E.auditMore = rows.length === 50;
    } catch (e) { E.audit = E.audit || []; }
    E.busy = false; rr();
  }

  // ================= مدير المنصة: أخطاء المستخدمين =================
  function platformErrors() {
    if (E.errs === null) { E.errs = undefined; store.listErrors().then(x => { E.errs = x; rr(); }).catch(() => { E.errs = []; rr(); }); }
    const l = E.errs || [];
    return `<section class="card"><h2>🐞 ${esc(t('ex_err_t'))} <small class="muted">(${l.length})</small></h2><p class="small muted">${esc(t('ex_err_hint'))}</p>
      ${l.length ? `<ul class="alist">${l.map(e => `<li class="arow"><span class="aw">${esc(fWhen.format(new Date(e.last_at)))}<small>×${e.count}</small></span>
        <span class="ab"><code dir="ltr">${esc(e.msg)}</code><small class="muted" dir="ltr">${esc(e.page || '')} · ${esc(e.src || '')}${e.line ? ':' + e.line : ''}</small></span>
        <button class="btn small" data-act="e-err-ok" data-id="${esc(e.id)}">${esc(t('ex_err_ok'))}</button></li>`).join('')}</ul>` : `<div class="empty">${esc(t('ex_err_none'))}</div>`}</section>`;
  }

  // ================= الخروج التلقائي عند الخمول =================
  const LAST = 'rafiq_last_active';
  let warnEl = null, lastWrite = 0;
  function mark() { const n = Date.now(); if (warnEl || n - lastWrite > 15000) { lastWrite = n; ls.set(LAST, String(n)); } if (warnEl) setTimeout(hideWarn, 0); }
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => window.addEventListener(ev, mark, { passive: true, capture: true }));
  function hideWarn() { if (warnEl) { warnEl.remove(); warnEl = null; } }
  function showWarn() {
    if (warnEl) return;
    warnEl = document.createElement('div'); warnEl.className = 'idlewarn'; warnEl.setAttribute('role', 'alertdialog');
    warnEl.innerHTML = `<div class="sheet"><b>${esc(t('ex_idle_warn'))}</b><button class="btn primary block" data-stay="1">${esc(t('ex_idle_stay'))}</button></div>`;
    warnEl.addEventListener('click', (e) => { if (e.target.closest('[data-stay]')) { lastWrite = 0; mark(); } });
    document.body.appendChild(warnEl);
  }
  function tick() {
    const A = window.RafiqApp; if (!A || !A.org) return;
    const o = A.org(), v = A.view();
    if (!o || !o.idle_minutes || ['login', 'onboarding', 'join'].includes(v)) { hideWarn(); return; }
    const last = +ls.get(LAST) || Date.now(), idle = Date.now() - last, lim = o.idle_minutes * 6e4;
    if (idle >= lim) { hideWarn(); ls.set(LAST, String(Date.now())); A.logout(t('ex_idle_out')); }
    else if (idle >= lim - 6e4) showWarn();
    else hideWarn();
  }
  if (!ls.get(LAST)) ls.set(LAST, String(Date.now()));
  // عند فتح التطبيق بعد مدة طويلة (الجهاز كان مغلقاً) نتحقق فوراً
  setInterval(tick, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(tick, 300); });
  setTimeout(tick, 1500);

  // نعرف أن الطبيب شارك رابط الحجز (نسخ الرابط أو فتح الباركود)
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-act="copy"],[data-v="qr"],[download]');
    const o = window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org();
    if (b && o) { if (!ls.get('rafiq_shared_' + o.id)) { ls.set('rafiq_shared_' + o.id, '1'); } }
  }, true);

  // ================= الأحداث =================
  async function handle(el, ev, ctx) {
    const a = el.dataset.act, o = ctx.org;
    if (a === 'e-tp') { const id = el.dataset.id; return id && window.RafiqApp ? window.RafiqApp.openPatient(id) : undefined; }
    if (a === 'e-setup-hide') { ls.set('rafiq_setup_done_' + o.id, '1'); return rr(); }
    if (a === 'e-go') {
      const v = el.dataset.v, A = window.RafiqApp;
      if (el.dataset.k === 'share') ls.set('rafiq_shared_' + o.id, '1');
      E.setupOrg = null; // يُعاد الفحص عند الرجوع للوحة
      if (v.startsWith('sched:')) { if (window.RafiqSched) window.RafiqSched.state.tab = v.slice(6); return A.act('open-sched'); }
      if (v === 'patients') return A.act('open-patients');
      if (v === 'team') return A.act('open-team');
      if (v === 'settings') { if (window.RafiqGrowth) window.RafiqGrowth.state.stab = 'comm'; return A.act('g-open', 'settings'); }
      return;
    }
    if (a === 'e-audit') { E.auditOpen = !E.auditOpen; rr(); if (E.auditOpen && E.audit === null) loadAudit(); return; }
    if (a === 'e-amore') return loadAudit(true);
    if (a === 'e-apat') { E.auditF.patient = el.dataset.id; E.auditF.patientName = el.dataset.n; E.audit = null; rr(); return loadAudit(); }
    if (a === 'e-apat-clear') { delete E.auditF.patient; E.audit = null; rr(); return loadAudit(); }
    if (a === 'e-err-ok') { el.disabled = true; try { await store.resolveError(el.dataset.id); E.errs = (E.errs || []).filter(x => String(x.id) !== el.dataset.id); } catch (e) {} return rr(); }
  }
  async function onChange(el, o) {
    const a = el.dataset.act;
    if (a === 'e-idle') {
      const v = el.value ? +el.value : null; E.idleSaved = false;
      try { await store.saveOrgSettings({ idle_minutes: v }); o.idle_minutes = v; E.idleSaved = true; ls.set(LAST, String(Date.now())); } catch (e) { E.idleSaved = false; }
      return rr();
    }
    if (a === 'e-af') { E.auditF[el.dataset.k] = el.value || undefined; E.audit = null; rr(); return loadAudit(); }
  }
  document.addEventListener('change', (e) => {
    const el = e.target.closest && e.target.closest('[data-act^="e-"]'); if (!el) return;
    const o = window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org(); if (o) onChange(el, o);
  });
  async function submit() {}

  window.RafiqExtra = { dashTop, settingsBlock, platformErrors, handle, submit, reset, state: E, refreshToday: () => { TD.at = 0; } };
})();
