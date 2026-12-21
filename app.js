// العيادة الذكية (Smart Clinic) — الواجهة: الدخول، اختيار نوع الحساب وتثبيته، واللوحة حسب النوع
(function () {
  const store = window.RafiqStore;
  const cfg = window.RAFIQ_CONFIG || {};
  const L = window.RAFIQ_I18N.cur;
  const root = document.getElementById('app');
  const BK = L.dir === 'rtl' ? '›' : '‹';

  document.documentElement.dir = L.dir;
  document.title = L.app_name;

  // ---------- أدوات ----------
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = (k, vars) => { let s = L[k] != null ? L[k] : k; if (vars && typeof s === 'string') for (const n in vars) s = s.split('{' + n + '}').join(vars[n]); return s; };
  const spec = (code) => (L.specialties && L.specialties[code]) || code;
  const otherList = () => { const v = String(S.other || '').trim(); if (!v) return []; const arr = S.kind === 'clinic' ? [v] : v.split(/[,،\n]+/); return [...new Set(arr.map(x => x.trim()).filter(Boolean))].slice(0, 20); };
  const icon = {
    box: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/></svg>',
    money: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>',
    bell: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>',
    lab: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/></svg>',
    star: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>',
    check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L19 7"/></svg>',
    lock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    clinic: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M5 21V8l7-5 7 5v13"/><path d="M12 10v6M9 13h6"/></svg>',
    complex: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M4 21V10h6v11M10 21V4h10v17"/><path d="M14 8h2M14 12h2M14 16h2M7 14h0"/></svg>',
    cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    track: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="12" r="2"/><path d="M6 8v8M8 6c6 0 10 2 10 4M8 18c6 0 10-2 10-4"/></svg>',
    scan: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="3.5"/></svg>',
    doc: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg>',
    team: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.8-3 3.2-5 6-5s5.2 2 6 5M15 15c2.5 0 4.5 1.5 5.5 4"/></svg>',
    home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',
    chart: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    wallet: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 7V6a2 2 0 0 1 2-2h10v3M16 13.500h1"/></svg>',
    idcard: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.500"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.500-1.500 1.700-2 3-2s2.500.500 3 2M15 10h3M15 14h3"/></svg>',
    more: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg>',
    gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>'
  };

  // ---------- الحالة ----------
  const S = {
    view: 'loading', email: '', codeSent: false, error: '', busy: false,
    step: 0, kind: null, specs: [], f: { name: '', display: '', country: '', city: '', license: '' }, agree: false,
    org: null, user: null, copied: false
  };
  // ---------- التنقل: مكدس شاشات مرتبط بزر الرجوع في المتصفح/الهاتف ----------
  const NAV = { stack: [], ignore: 0, restoring: false };
  const NO_PUSH = new Set(['loading', 'login', 'onboarding', 'join', 'cjoin', 'inactive']);
  const RESET_TO = new Set(['dashboard', 'login', 'loading', 'onboarding', 'join', 'cjoin', 'inactive', 'platform']);
  const snapView = () => ({ view: S.view, pid: S.pid, backTo: S.backTo });
  // يعيد الشاشة المحفوظة مع تحميل بياناتها، دون أن يضيف مدخلاً جديداً للمكدس
  const LOADERS = {
    patients: () => window.RafiqPatients.loadList(render),
    schedule: () => window.RafiqSched.load(S.org, render),
    patient: () => window.RafiqPatients.loadFile(S.pid, render),
    hr: () => { window.RafiqHR.setOrg(null); window.RafiqHR.open(); },
    acc: () => window.RafiqAcc && window.RafiqAcc.open(null, ''),
    lab: () => window.RafiqLab.open(),
    radup: () => window.RafiqRadUp && window.RafiqRadUp.open(),
    nurse: () => window.RafiqNurse && window.RafiqNurse.open(),
    tpl: () => window.RafiqTpl.open(),
    company: () => window.RafiqCompany.open(),
    team: () => window.RafiqTeam.load(S.org, render),
  };
  function restoreView(s) {
    NAV.restoring = true;
    try { Object.assign(S, { pid: s.pid, backTo: s.backTo }); set({ view: s.view }); window.scrollTo(0, 0); }
    finally { NAV.restoring = false; }
    const load = LOADERS[s.view]; if (load) { try { load(); } catch (e) {} }
  }
  // حماية التغييرات غير المحفوظة: أي كتابة داخل نموذج تجعل الشاشة "متسخة" حتى الحفظ أو الإلغاء
  const DIRTY = { on: false };
  const TEXTY = 'input:not([type]),input[type=text],input[type=number],input[type=tel],input[type=email],input[type=date],input[type=time],input[type=url],textarea';
  const guardable = (el) => el && el.closest && el.closest('main') && !el.closest('[data-noguard],[role="search"]') && el.type !== 'search' && el.type !== 'file'
    && (el.form ? true : el.matches(TEXTY));
  const markDirty = (e) => { if (guardable(e.target)) DIRTY.on = true; };
  root.addEventListener('input', markDirty, true);
  root.addEventListener('change', markDirty, true);
  root.addEventListener('submit', () => { DIRTY.on = false; }, true);
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && /(-close|-x|-cancel|-save)$/.test(b.dataset.act)) DIRTY.on = false; else if (e.target.closest('main .btn.primary')) DIRTY.on = false; }, true);
  window.addEventListener('beforeunload', (e) => { if (DIRTY.on) { e.preventDefault(); e.returnValue = ''; } });
  function okToLeave() { if (!DIRTY.on) return true; if (window.confirm(t('unsaved_leave'))) { DIRTY.on = false; return true; } return false; }
  window.RafiqDirty = { clear() { DIRTY.on = false; }, get on() { return DIRTY.on; }, okToLeave };

  const set = (patch) => {
    const prev = S.view;
    if (patch.view && patch.view !== prev && !NAV.restoring && !okToLeave()) return;
    if (patch.view && patch.view !== prev && !NAV.restoring) {
      if (RESET_TO.has(patch.view)) {
        // الوصول إلى شاشة رئيسية يُفرغ المكدس ويعود المتصفح إلى أصله
        const n = NAV.stack.length; NAV.stack = [];
        if (n) { NAV.ignore++; history.go(-n); }
      } else if (!NO_PUSH.has(prev)) {
        NAV.stack.push({ kind: 'view', s: { view: prev, pid: S.pid, backTo: S.backTo } });
        history.pushState({ rafiqNav: NAV.stack.length }, '');
      }
    }
    Object.assign(S, patch); render();
  };
  // رجوع داخل التطبيق: يمر عبر حدث popstate ليبقى المكدس والمتصفح متطابقين
  function navBack() { if (NAV.stack.length) history.back(); else if (S.view !== 'dashboard') set({ view: 'dashboard' }); }
  window.addEventListener('popstate', () => {
    if (NAV.ignore > 0) { NAV.ignore--; return; }
    const top = NAV.stack.pop(); if (!top) return;
    if (top.kind === 'view' && DIRTY.on && !okToLeave()) { NAV.stack.push(top); history.pushState({ rafiqNav: NAV.stack.length }, ''); return; }
    if (top.kind === 'overlay') { if (!top.done) { top.done = true; top.close(); } return; }
    restoreView(top.s);
  });
  // نافذة منبثقة تُغلق بزر الرجوع. يُرجع دالة إغلاق تستدعيها عند الإغلاق من الواجهة
  window.RafiqNav = {
    overlay(close) {
      const entry = { kind: 'overlay', close, done: false };
      NAV.stack.push(entry); history.pushState({ rafiqNav: NAV.stack.length }, '');
      return function dismiss() {
        if (entry.done) return; entry.done = true;
        if (NAV.stack[NAV.stack.length - 1] === entry) { NAV.stack.pop(); NAV.ignore++; history.back(); }
      };
    },
  };

  // رابط الدعوة: index.html?invite=TOKEN — يُحفظ حتى بعد تسجيل الدخول
  const INV_KEY = 'sc_invite';
  (function captureInvite() {
    const q = new URLSearchParams(location.search), tok = q.get('invite');
    if (tok && /^[\w-]{8,64}$/.test(tok)) { try { localStorage.setItem(INV_KEY, tok); } catch (e) {} }
  })();
  const CINV_KEY = 'sc_cinvite';
  (function captureCInvite() { const tok = new URLSearchParams(location.search).get('cinvite'); if (tok && /^[\w-]{8,64}$/.test(tok)) { try { localStorage.setItem(CINV_KEY, tok); } catch (e) {} } })();
  const cInviteToken = () => { try { return localStorage.getItem(CINV_KEY) || ''; } catch (e) { return ''; } };
  const clearCInvite = () => { try { localStorage.removeItem(CINV_KEY); } catch (e) {} S.cinfo = null; };
  const inviteToken = () => { try { return localStorage.getItem(INV_KEY) || ''; } catch (e) { return ''; } };
  const clearInvite = () => { try { localStorage.removeItem(INV_KEY); } catch (e) {} S.invite = null; };
  const roles = () => (S.org && S.org.me && S.org.me.roles) || [];
  const isRole = (r) => roles().includes(r);

  // ---------- الشاشات ----------
  function header(extra) {
    const inner = `<span class="logo" aria-hidden="true"></span><span class="bname">${esc(t('app_name'))}${t('app_name') !== t('app_name_en') ? `<small dir="ltr">${esc(t('app_name_en'))}</small>` : ''}</span>`;
    const canHome = !!S.org && !NO_PUSH.has(S.view);
    return `<header class="top">
      ${canHome ? `<button type="button" class="brand brandbtn" data-act="home" title="${esc(t('nav_home'))}" aria-label="${esc(t('app_name'))} — ${esc(t('nav_home'))}">${inner}</button>` : `<div class="brand">${inner}</div>`}
      ${extra || ''}
    </header>${store.isDemo ? `<div class="demo">${esc(t('demo_badge'))}</div>` : ''}`;
  }

  const lmode = () => S.lmode || (function () { try { return localStorage.getItem('sc_haspw') ? 'pw' : 'code'; } catch (e) { return 'code'; } })();
  // بصمة: رسم أصلي بخطوط منحنية (يرث لون النص)
  const FP_SVG = '<svg viewBox="0 0 64 64" width="62" height="62" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true">'
    + '<path d="M14 24c4-8 11-12 18-12s14 4 18 12"/><path d="M10 34c0-3 .4-5 1.2-7"/><path d="M53 27c.7 2 1 4.4 1 7"/>'
    + '<path d="M19 44c-1.4-3-2-6-2-10 0-8.5 6.7-15 15-15s15 6.5 15 15c0 2.6-.3 5-.8 7"/>'
    + '<path d="M25 51c-1.8-3.5-3-8-3-13 0-6 4.5-10.5 10-10.5S42 32 42 38c0 4.6-.8 8.4-2.3 11.6"/>'
    + '<path d="M32 36v4c0 6-1.4 11-4 15"/><path d="M37 41c0 6.2-1.3 11-3.4 15"/><path d="M46.5 47.5c-.9 3-2.2 5.8-3.8 8.3"/></svg>';
  function viewLogin() {
    const pk = !!(store.passkeySupported && store.passkeySupported());
    const mode = lmode();
    const tabs = !S.codeSent ? `<div class="authseg" role="tablist" aria-label="${esc(t('lg_how'))}">
        <button type="button" role="tab" aria-selected="${mode !== 'pw'}" class="${mode !== 'pw' ? 'on' : ''}" data-act="login-mode" data-v="code">${esc(t('lg_tab_code'))}</button>
        <button type="button" role="tab" aria-selected="${mode === 'pw'}" class="${mode === 'pw' ? 'on' : ''}" data-act="login-mode" data-v="pw">${esc(t('lg_tab_pw'))}</button>
      </div>` : '';
    return `${header()}
    <main class="wrap narrow authwrap">
      ${S.invite && S.invite.valid ? `<div class="invbanner">${esc(t('jn_banner', { org: S.invite.org, role: t('role_' + S.invite.role) }))}</div>` : ''}
      <section class="authcard">
        <div class="authhead"><span class="logo big" aria-hidden="true"></span>
          <h1>${esc(t('login_title'))}</h1>
          <p class="muted">${esc(S.codeSent ? t('lg_sub_code') : (pk ? t('lg_sub_pk') : t('lg_sub')))}</p></div>
        ${pk && !S.codeSent ? `<button type="button" class="fpbtn" data-act="pk-login" ${S.busy ? 'disabled' : ''}>
            <span class="fpring">${FP_SVG}</span>
            <b>${esc(t('pk_login'))}</b><small>${esc(t('pk_sub'))}</small></button>
          <div class="author" role="separator"><span>${esc(t('lg_or_other'))}</span></div>` : ''}
        ${tabs}
        ${!S.codeSent && mode === 'pw' ? `
        <form data-act="pwlogin" class="stack" novalidate>
          <label class="field"><span>${esc(t('lg_id'))}</span>
            <input name="id" type="text" inputmode="email" autocomplete="username" dir="ltr" value="${esc(S.email)}" required></label>
          <label class="field"><span>${esc(t('lg_pass'))}</span>
            <input name="pw" type="password" autocomplete="current-password" dir="ltr" required></label>
          ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
          <button class="btn primary big" ${S.busy ? 'disabled' : ''}>${esc(t('lg_enter'))}</button>
          <button type="button" class="btn link small" data-act="login-mode" data-v="code" data-f="1">${esc(t('lg_forgot'))}</button>
        </form>` : ''}
        ${S.codeSent ? `
        <form data-act="verify" class="stack" novalidate>
          <p class="note">${esc(t('code_sent', { email: S.email }))}<br><b>${esc(store.isDemo ? t('demo_code_hint') : t('link_sent_hint'))}</b></p>
          <label class="field"><span>${esc(t('code'))}</span>
            <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr" class="code" required></label>
          ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
          <button class="btn primary big" ${S.busy ? 'disabled' : ''}>${esc(t('verify'))}</button>
          <button type="button" class="btn link small" data-act="change-email">${esc(t('change_email'))}</button>
        </form>` : ''}
        ${!S.codeSent && mode !== 'pw' ? `
        ${S.forgot ? `<p class="note">${esc(t('lg_forgot_hint'))}</p>` : ''}
        <form data-act="send" class="stack" novalidate>
          <label class="field"><span>${esc(t('email'))}</span>
            <input name="email" type="email" inputmode="email" autocomplete="email" dir="ltr" value="${esc(S.email)}" required></label>
          ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
          <button class="btn primary big" ${S.busy ? 'disabled' : ''}>${esc(t('send_code'))}</button>
        </form>` : ''}
        ${pk && !S.codeSent ? `<p class="authtip small muted">${esc(t('pk_first'))}</p>` : ''}
      </section>
      <p class="authfoot small muted"><span class="lock" aria-hidden="true"></span>${esc(t('lg_secure'))}</p>
      <p class="legallinks"><a href="privacy.html">${esc(t('lg_privacy'))}</a> · <a href="terms.html">${esc(t('lg_terms'))}</a></p>
    </main>`;
  }

  function progress() {
    const steps = L.steps;
    return `<div class="progress" aria-label="${esc(t('step_of', { n: S.step + 1, total: steps.length }))}">
      ${steps.map((_, i) => `<span class="${i <= S.step ? 'on' : ''}"></span>`).join('')}
    </div>
    <p class="steplabel">${esc(t('step_of', { n: S.step + 1, total: steps.length }))} · ${esc(steps[S.step])}</p>`;
  }

  function viewOnboarding() {
    const clinic = S.kind === 'clinic';
    let body = '';
    if (S.step === 0) {
      body = `<h1>${esc(t('kind_title'))}</h1>
      <div class="stack">
        ${['clinic', 'complex'].map(k => `
          <button class="choice ${S.kind === k ? 'sel' : ''}" data-act="kind" data-v="${k}" aria-pressed="${S.kind === k}">
            <span class="ic">${icon[k]}</span>
            <span class="txt"><b>${esc(t('kind_' + k))}</b><small>${esc(t('kind_' + k + '_desc'))}</small></span>
            <span class="tick">${icon.check}</span>
          </button>`).join('')}
      </div>
      <button class="btn primary" data-act="next" ${S.kind ? '' : 'disabled'}>${esc(t('next'))}</button>`;
    } else if (S.step === 1) {
      body = `<h1>${esc(t(clinic ? 'spec_title_clinic' : 'spec_title_complex'))}</h1>
      <p class="muted">${esc(t(clinic ? 'spec_hint_clinic' : 'spec_hint_complex'))}</p>
      <div class="grid2">
        ${store.SPECIALTY_CODES.map(c => `<button class="chip ${S.specs.includes(c) ? 'sel' : ''}" data-act="spec" data-v="${c}" aria-pressed="${S.specs.includes(c)}">${esc(spec(c))}</button>`).join('')}
      </div>
      ${S.specs.includes('other') ? `<label class="field other-in"><span>${esc(t(clinic ? 'ob_other_label' : 'ob_other_label_many'))} *</span><input data-act="other-name" value="${esc(S.other || '')}" maxlength="${clinic ? 60 : 400}" placeholder="${esc(t(clinic ? 'ob_other_ph' : 'ob_other_ph_many'))}" autocomplete="off"></label>` : ''}
      ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
      <button class="btn primary" data-act="next" ${S.specs.length ? '' : 'disabled'}>${esc(t('next'))}</button>`;
    } else if (S.step === 2) {
      const f = S.f;
      body = `<h1>${esc(t(clinic ? 'details_title_clinic' : 'details_title_complex'))}</h1>
      <form data-act="details" class="stack" novalidate>
        <label class="field"><span>${esc(t('f_name'))} *</span><input name="name" value="${esc(f.name)}" required></label>
        <label class="field"><span>${esc(t('f_display'))} *</span><input name="display" value="${esc(f.display)}" placeholder="${esc(t('f_display_ph'))}" required></label>
        <div class="row2">
          <label class="field"><span>${esc(t('f_country'))}</span><select name="country">${Object.keys(L.countries || {}).map(c => `<option value="${c}" ${(f.country || (window.RafiqPhone ? window.RafiqPhone.guess() : 'SA')) === c ? 'selected' : ''}>${esc(L.countries[c][0])}</option>`).join('')}</select></label>
          <label class="field"><span>${esc(t('f_city'))}</span><input name="city" value="${esc(f.city)}"></label>
        </div>
        <label class="field"><span>${esc(t('f_license'))}</span><input name="license" value="${esc(f.license)}" dir="ltr"></label>
        ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
        <button class="btn primary">${esc(t('next'))}</button>
      </form>`;
    } else {
      body = `<h1>${esc(t('review_title'))}</h1>
      <div class="card">
        <div class="kv"><span>${esc(t('r_kind'))}</span><b>${esc(t('kind_' + S.kind))}</b></div>
        <div class="kv"><span>${esc(t(clinic ? 'r_spec_clinic' : 'r_spec_complex'))}</span><b>${esc(S.specs.filter(x => x !== 'other').map(spec).concat(otherList()).join(L.sep))}</b></div>
        <div class="kv"><span>${esc(t('r_name'))}</span><b>${esc(S.f.name)}</b></div>
      </div>
      <div class="warn">${icon.lock} ${esc(t('lock_warning'))}</div>
      <label class="check"><input type="checkbox" data-act="agree" ${S.agree ? 'checked' : ''}><span>${esc(t('agree'))}</span></label>
      <p class="small muted">${esc(t('lg_signup'))} <a href="terms.html" target="_blank" rel="noopener">${esc(t('lg_terms'))}</a> ${esc(t('lg_and'))}<a href="privacy.html" target="_blank" rel="noopener">${esc(t('lg_privacy'))}</a>.</p>
      ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
      <button class="btn primary" data-act="create" ${S.agree && !S.busy ? '' : 'disabled'}>${esc(S.busy ? t('creating') : t('confirm_lock'))}</button>`;
    }
    const back = S.step > 0 ? `<button class="btn ghost small" data-act="back">${BK} ${esc(t('back'))}</button>` : `<button class="btn ghost small" data-act="logout">${esc(t('logout'))}</button>`;
    return `${header(back)}<main class="wrap narrow">${progress()}${body}</main>`;
  }

  // عناصر التنقل (تستخدم في الرئيسية والقائمة الجانبية على الكمبيوتر)
  const LIVE_ACT = { m_accounting: 'f-open', m_hr: 'h-open', m_company: 'c-open', m_templates: 'v-open', m_labtests: 'l-open', m_platform: 'open-platform', m_schedule: 'open-sched', m_patients: 'open-patients', m_team: 'open-team', m_team_clinic: 'open-team', m_finance: 'g-open', m_recall: 'g-open', m_lab: 'g-open', m_reviews: 'g-open', m_settings: 'g-open', m_inventory: 'x-open', m_kpi: 'x-open', m_radup: 'ru-open', m_nurse: 'nu-open', m_dlab: 'dl-open', m_portfolio: 'pf-open' };
  const GV = { m_finance: 'finance', m_recall: 'recall', m_lab: 'lab', m_reviews: 'reviews', m_settings: 'settings', m_inventory: 'inventory', m_kpi: 'kpi' };
  // v65: التمريض وفني الأشعة — قائمة مختصرة
  // v76: المختبر والموارد البشرية أيضاً لا يرون المواعيد ولا المرضى، فقائمتهم مختصرة على صفحاتهم
  const pureStaff = () => { const r = roles(); return r.length > 0 && r.every(x => x === 'nurse' || x === 'radtech' || x === 'lab' || x === 'hr' || x === 'dlab'); };
  const labOk = (o) => !!(window.RafiqLab && window.RafiqLab.isOn(o));
  const staffItems = (o) => (isRole('nurse') ? [['cal', 'm_nurse']] : []).concat((isRole('nurse') || isRole('radtech')) && radOk(o) ? [['scan', 'm_radup']] : []).concat(isRole('lab') && labOk(o) ? [['lab', 'm_labtests']] : []).concat(isRole('dlab') ? [['lab', 'm_dlab']] : []).concat(isRole('hr') ? [['team', 'm_hr']] : []).concat(isRole('nurse') ? [['box', 'm_inventory']] : []);
  const radOk = (o) => !window.RafiqMods || window.RafiqMods.radOn(o);
  function navItems(o) {
    if (pureStaff()) return staffItems(o);
    const clinic = o.kind === 'clinic', admin = isRole('admin');
    const mods = (o.platform_admin ? [['chart', 'm_platform']] : []).concat(o.company && (o.company.roles || []).length ? [['complex', 'm_company']] : []).concat([['cal', 'm_schedule'], ['user', 'm_patients']]).concat(admin ? [['team', clinic ? 'm_team_clinic' : 'm_team']] : []).concat(admin || isRole('hr') ? [['team', 'm_hr']] : []).concat(window.RafiqAcc && window.RafiqAcc.canAcc(o) ? [['money', 'm_accounting']] : []).concat(admin || isRole('doctor') ? [['doc', 'm_templates']] : []).concat(admin || isRole('doctor') ? [['star', 'm_portfolio']] : []).concat(window.RafiqLab && window.RafiqLab.isOn(o) && (admin || isRole('doctor') || isRole('lab') || isRole('reception')) ? [['lab', 'm_labtests']] : []);
    const gm = window.RafiqGrowth ? window.RafiqGrowth.modules(o) : [];
    gm.forEach(m => { if (!mods.some(x => x[1] === m[1])) mods.push([m[0], m[1]]); });
    const xm = window.RafiqMore ? window.RafiqMore.modules(o) : [];
    xm.forEach(m => { if (!mods.some(x => x[1] === m[1])) mods.push([m[0], m[1]]); });
    if (isRole('nurse')) mods.push(['cal', 'm_nurse']);
    if ((isRole('nurse') || isRole('radtech')) && radOk(o)) mods.push(['scan', 'm_radup']);
    return mods;
  }
  const isDesk = () => window.matchMedia && window.matchMedia('(min-width: 1000px)').matches;
  function activeKey() {
    const v = S.view;
    if (v === 'schedule') return 'm_schedule';
    if (v === 'patients' || v === 'patient') return 'm_patients';
    if (v === 'team') return S.org && S.org.kind === 'clinic' ? 'm_team_clinic' : 'm_team';
    if (v === 'platform') return 'm_platform';
    if (v === 'company') return 'm_company';
    if (v === 'tpl') return 'm_templates';
    if (v === 'lab') return 'm_labtests';
    if (v === 'hr') return 'm_hr';
    if (v === 'radup') return 'm_radup';
    if (v === 'nurse') return 'm_nurse';
    if (v === 'dlab') return 'm_dlab';
    if (v === 'portfolio') return 'm_portfolio';
    if (v === 'acc') return 'm_accounting';
    if (v === 'growth') { const g = window.RafiqGrowth && window.RafiqGrowth.state.view; return Object.keys(GV).find(k => GV[k] === g) || ''; }
    if (v === 'more') { const x = window.RafiqMore && window.RafiqMore.state.view; return Object.keys(GV).find(k => GV[k] === x) || ''; }
    return 'home';
  }
  // v45: القائمة مجمّعة، ولكل قسم أيقونته
  const NAV_GROUP = { m_nurse: 'clinic', m_radup: 'clinic', m_schedule: 'clinic', m_patients: 'clinic', m_recall: 'clinic', m_templates: 'medical', m_lab: 'medical', m_labtests: 'medical', m_reviews: 'medical', m_settings: 'foot' };
  const NAV_ICON = { m_finance: 'wallet', m_hr: 'idcard' };
  function navGroups(o) {
    const g = { clinic: [], medical: [], admin: [], foot: [] };
    navItems(o).filter(([, k]) => LIVE_ACT[k]).forEach(([ic, k]) => g[NAV_GROUP[k] || 'admin'].push([NAV_ICON[k] || ic, k]));
    return g;
  }
  function sidebar(o) {
    const act = activeKey();
    const item = (ic, k, a, v, label) => `<button class="sn${act === k ? ' on' : ''}" data-act="${a}" data-mod="${k}"${v ? ` data-v="${v}"` : ''}${act === k ? ' aria-current="page"' : ''}><span class="ic">${icon[ic] || ''}</span><span>${esc(label || t(k))}</span></button>`;
    const g = navGroups(o), items = (list) => list.map(([ic, k]) => item(ic, k, LIVE_ACT[k], GV[k])).join('');
    const grp = (key, list) => list.length ? `<div class="sgrp">${esc(t('grp_' + key))}</div>${items(list)}` : '';
    return `<nav class="sidenav" aria-label="${esc(t('nav_main'))}">
      <button type="button" class="sbrand" data-act="home" title="${esc(t('nav_home'))}" aria-label="${esc(t('app_name'))} — ${esc(t('nav_home'))}"><span class="logo" aria-hidden="true"></span><span><b>${esc(t('app_name'))}</b><small>${esc(o.company ? o.company.name : o.name)}</small></span></button>
      ${window.RafiqCompany ? window.RafiqCompany.branchSwitch(o, 'side') : ''}
      <div class="snav">
        ${item('home', 'home', 'home', '', t('nav_home'))}
        ${items(g.clinic)}${grp('medical', g.medical)}${grp('admin', g.admin)}
      </div>
      <div class="sfoot">${items(g.foot)}
        <button type="button" class="sn suser" data-acc="open"><span class="ic av">${esc((o.me.display_name || '?').trim().charAt(0))}</span><span class="tx"><b>${esc(o.me.display_name)}</b><small>${esc(t('nav_account'))}</small></span></button>
      </div>
    </nav>`;
  }
  // شريط التنقل السفلي على الهاتف + قائمة «المزيد»
  function bottomNav(o) {
    const act = activeKey(), on = (k) => act === k ? ' on' : '';
    const b = (k, a, ic, label, extra) => `<button type="button" class="bn${on(k)}${extra || ''}" data-act="${a}" data-mod="${k}"${act === k ? ' aria-current="page"' : ''}><span class="ic">${icon[ic]}</span><span>${esc(label)}</span></button>`;
    const main = ['home', 'm_schedule', 'm_patients'];
    if (pureStaff()) return `<nav class="bnav noprint" aria-label="${esc(t('nav_main'))}">${b('home', 'home', 'home', t('nav_home'))}${staffItems(o).slice(0, 4).map(([ic, k]) => `<button type="button" class="bn${on(k)}" data-act="${LIVE_ACT[k]}" data-mod="${k}"${GV[k] ? ` data-v="${GV[k]}"` : ''}${act === k ? ' aria-current="page"' : ''}><span class="ic">${icon[ic] || ''}</span><span>${esc(k === 'm_nurse' ? t('nu_short') : t(k))}</span></button>`).join('')}</nav>`;
    return `<nav class="bnav noprint" aria-label="${esc(t('nav_main'))}">
      ${b('home', 'home', 'home', t('nav_home'))}${b('m_schedule', 'open-sched', 'cal', t('nav_sched'))}${b('m_patients', 'open-patients', 'user', t('m_patients'))}
      <button type="button" class="bn${S.moreOpen || !main.includes(act) ? ' on' : ''}" data-act="more-menu" aria-expanded="${S.moreOpen ? 'true' : 'false'}"><span class="ic">${icon.more}</span><span>${esc(t('nav_more'))}</span></button>
    </nav>${S.moreOpen ? moreSheet(o) : ''}`;
  }
  function moreSheet(o) {
    const act = activeKey(), g = navGroups(o);
    const it = ([ic, k]) => `<button type="button" class="mi${act === k ? ' on' : ''}" data-act="${LIVE_ACT[k]}" data-mod="${k}"${GV[k] ? ` data-v="${GV[k]}"` : ''}><span class="ic">${icon[ic] || ''}</span><b>${esc(t(k))}</b></button>`;
    const sec = (key, list) => list.length ? `<h3>${esc(t('grp_' + key))}</h3><div class="migrid">${list.map(it).join('')}</div>` : '';
    return `<div class="moresheet noprint" data-act="more-close" role="dialog" aria-modal="true" aria-label="${esc(t('nav_more'))}"><div class="morepanel">
      <div class="shead"><h2>${esc(t('nav_more'))}</h2><button type="button" class="btn link small" data-act="more-close" aria-label="${esc(t('back'))}">✕</button></div>
      ${sec('clinic', g.clinic.filter(([, k]) => k !== 'm_schedule' && k !== 'm_patients'))}${sec('medical', g.medical)}${sec('admin', g.admin)}${sec('foot', g.foot)}
      <button type="button" class="mi wide" data-acc="open" data-act="more-close"><span class="ic">${icon.user}</span><b>${esc(t('nav_account'))}</b></button>
    </div></div>`;
  }

  function viewDashboard() {
    const o = S.org, clinic = o.kind === 'clinic';
    const deps = o.departments || [];
    const daysLeft = Math.max(0, Math.ceil((new Date(o.trial_ends_at) - Date.now()) / 864e5));
    const feats = clinic
      ? (deps[0] && deps[0].specialty === 'dental' ? L.feat_dental : L.feat_generic.map(x => x.replace('{spec}', store.depLabel ? store.depLabel(deps[0]) : spec(deps[0] && deps[0].specialty))))
      : L.feat_complex.map(x => x.replace('{n}', deps.length));
    const link = location.origin + location.pathname.replace(/[^/]*$/, '') + 'book.html?s=' + o.booking_slug;
    const admin = isRole('admin'), staffOnly = !admin;
    const mods = navItems(o), liveAct = LIVE_ACT, gv = GV;
    const myLink = isRole('doctor') && !clinic && o.me.booking_slug ? location.origin + location.pathname.replace(/[^/]*$/, '') + 'book.html?s=' + o.me.booking_slug : '';
    return `${header(`<button class="btn ghost small" data-act="logout">${esc(t('logout'))}</button>`)}
    <section class="hero">
      <div class="wrap">
        <p class="muted-inv">${esc(t('welcome', { name: o.me.display_name }))}</p>
        <h1>${o.logo_path && store.logoUrl ? `<img class="herologo" src="${esc(store.logoUrl(o.logo_path))}" alt="">` : ''}${esc(o.name)}</h1>
        <div class="tags">
          <span class="tag">${icon.lock} ${esc(t('kind_' + o.kind))} · ${esc(t('locked_badge'))}</span>
          ${deps.map(d => `<span class="tag soft">${esc(store.depLabel ? store.depLabel(d) : spec(d.specialty))}</span>`).join('')}
        </div>
        ${o.plan === 'trial' && admin && daysLeft > 0 ? `<p class="trial">${esc(t('trial_left', { n: daysLeft }))}</p>` : ''}
        ${staffOnly ? `<p class="trial">${esc(roles().map(r => t('role_' + r)).join(' · '))}</p>` : ''}
        ${window.RafiqCompany ? window.RafiqCompany.branchSwitch(o, 'hero') : ''}
      </div>
    </section>
    <main class="wrap dash">
      ${window.RafiqMods && !pureStaff() ? window.RafiqMods.setupCard(o) : ''}
      ${window.RafiqTour ? `<button type="button" class="btn link small tourbtn" data-act="tour-start">🧭 ${esc(t('tour_replay'))}</button>` : ''}
      ${window.RafiqExtra && !pureStaff() ? window.RafiqExtra.dashTop(o) : ''}
      ${admin ? `<div class="card">
        <h2>${esc(t('ready_for_you'))}</h2>
        <ul class="feats">${feats.map(f => `<li><span>${icon.check}</span>${esc(f)}</li>`).join('')}</ul>
      </div>` : ''}
      ${pureStaff() ? '' : `<div class="card">
        <h2>${esc(t(clinic ? 'booking_link' : 'booking_link_complex'))}</h2>
        <div class="linkrow"><code dir="ltr">${esc(link)}</code>
          <button class="btn small" data-act="copy" data-v="${esc(link)}">${esc(S.copied === link ? t('copied') : t('copy'))}</button></div>
        ${window.RafiqChan && window.RafiqChan.share ? window.RafiqChan.share(o.name + '\n' + link, link, { copy: false }) : ''}
        ${myLink ? `<h2 class="sub">${esc(t('booking_link_mine'))}</h2><div class="linkrow"><code dir="ltr">${esc(myLink)}</code>
          <button class="btn small" data-act="copy" data-v="${esc(myLink)}">${esc(S.copied === myLink ? t('copied') : t('copy'))}</button></div>` : ''}
      </div>`}
      ${window.RafiqMore && !pureStaff() ? window.RafiqMore.dashExtras(o) : ''}
      <h2 class="sec">${esc(t('modules'))}</h2>
      <div class="mods">
        ${mods.map(([ic, k]) => liveAct[k]
          ? `<button class="mod live" data-act="${liveAct[k]}"${gv[k] ? ` data-v="${gv[k]}"` : ''}><span class="ic">${icon[ic]}</span><b>${esc(t(k))}</b><small>${esc(t('open'))} ›</small></button>`
          : `<div class="mod"><span class="ic">${icon[ic]}</span><b>${esc(t(k))}</b><small>${esc(t('soon'))}</small></div>`).join('')}
      </div>
      ${store.isDemo ? `<button class="btn link danger" data-act="reset">${esc(t('reset_demo'))}</button>` : ''}
    </main>`;
  }

  function viewJoin() {
    const i = S.invite;
    if (!i) return `${header()}<main class="wrap narrow"><div class="loading small" aria-busy="true"><span class="logo big"></span></div></main>`;
    const out = `<button class="btn ghost small" data-act="logout">${esc(t('logout'))}</button>`;
    if (!i.valid) return `${header(out)}<main class="wrap narrow"><div class="card empty">${esc(t('jn_invalid'))}</div>
      <button class="btn link" data-act="jn-skip">${esc(t('jn_skip'))}</button></main>`;
    return `${header(out)}<main class="wrap narrow">
      <h1>${esc(t('jn_title'))}</h1>
      <div class="card">
        <div class="kv"><span>${esc(t('jn_org'))}</span><b>${esc(i.org)}</b></div>
        <div class="kv"><span>${esc(t('tm_role'))}</span><b>${esc(t('role_' + i.role))}</b></div>
        ${i.department ? `<div class="kv"><span>${esc(t('tm_dep'))}</span><b>${esc(spec(i.department))}</b></div>` : ''}
      </div>
      <form data-act="join" class="stack" novalidate>
        <label class="field"><span>${esc(t(i.role === 'doctor' ? 'f_display' : 'jn_name'))} *</span><input name="display" value="${esc(S.f.display)}" placeholder="${esc(t(i.role === 'doctor' ? 'f_display_ph' : 'jn_name_ph'))}" required></label>
        ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
        <button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('jn_accept'))}</button>
      </form>
      <button class="btn link" data-act="jn-skip">${esc(t('jn_skip'))}</button>
    </main>`;
  }

  function viewCompany() {
    const back = S.org ? `<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>` : `<button class="btn ghost small" data-act="logout">${esc(t('logout'))}</button>`;
    return `${header(back)}<main class="wrap cp">${window.RafiqCompany.view()}</main>`;
  }
  function viewCJoin() {
    return `${header(`<button class="btn ghost small" data-act="logout">${esc(t('logout'))}</button>`)}<main class="wrap narrow">${window.RafiqCompany.joinView(S.cinfo, S)}</main>`;
  }
  function viewInactive() {
    return `${header(`<button class="btn ghost small" data-act="logout">${esc(t('logout'))}</button>`)}
    <main class="wrap narrow"><div class="card empty">${esc(t('inactive_msg'))}</div></main>`;
  }

  function viewPlatform() {
    const x = S.org ? `<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>` : `<button class="btn ghost small" data-act="logout">${esc(t('logout'))}</button>`;
    return `${header(x)}
    <main class="wrap pa-wide">${window.RafiqAdmin.view()}</main>`;
  }

  function viewGrowth() {
    return `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}
    <main class="wrap">${window.RafiqGrowth.view(S.org)}</main>`;
  }

  function viewMore() {
    return `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}
    <main class="wrap">${window.RafiqMore.view(S.org)}</main>`;
  }

  function viewTeam() {
    return `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}
    <main class="wrap">${window.RafiqTeam.view(S.org)}</main>`;
  }

  function viewSchedule() {
    return `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}
    <main class="wrap">${window.RafiqSched.view(S.org)}</main>`;
  }

  function viewPatients() {
    const R = window.RafiqPatients;
    const back = S.view === 'patient' ? (S.backTo || 'patients') : 'dashboard';
    if (isDesk()) {
      // على الكمبيوتر: القائمة بجانب الملف
      if (R.state.list === null && !R.state._ld) { R.state._ld = true; R.loadList(() => { R.state._ld = false; render(); }); }
      return `${header()}
      <main class="wrap split"><aside class="plist">${R.viewList()}</aside>
        <section class="pfile">${S.view === 'patient' ? R.viewFile(S.org) : `<div class="card empty pick">${icon.user}<p>${esc(t('pick_patient'))}</p></div>`}</section></main>`;
    }
    return `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}
    <main class="wrap">${S.view === 'patient' ? R.viewFile(S.org) : R.viewList()}</main>`;
  }
  function openPatient(id, from) {
    S.backTo = from || (S.view === 'patient' ? S.backTo : S.view);
    set({ view: 'patient', pid: id }); window.scrollTo(0, 0);
    window.RafiqPatients.loadFile(id, render);
  }
  window.RafiqApp = { openPatient: (id) => openPatient(id), rerender: () => render(), org: () => S.org, co: () => S.co,
    refresh: async () => { const o = await store.myOrg(); if (o && o.company_only) S.co = o; else if (o && !o.inactive) S.org = o; render(); },
    cInviteToken: () => cInviteToken(), skipCInvite: () => { clearCInvite(); return route(); }, view: () => S.view, logout: (m) => doLogout(m),
    act: (a, v) => { const b = document.createElement('button'); b.dataset.act = a; if (v) b.dataset.v = v; b.hidden = true; root.appendChild(b); b.click(); b.remove(); } };

  if (window.matchMedia) { const mq = window.matchMedia('(min-width: 1000px)'); (mq.addEventListener ? mq.addEventListener('change', () => render()) : mq.addListener(() => render())); }
  function render() {
    let html = '';
    if (S.view === 'loading') html = `<div class="loading" aria-busy="true"><span class="logo big"></span></div>`;
    else if (S.view === 'login') html = viewLogin();
    else if (S.view === 'onboarding') html = viewOnboarding();
    else if (S.view === 'join') html = viewJoin();
    else if (S.view === 'inactive') html = viewInactive();
    else if (S.view === 'company') html = viewCompany();
    else if (S.view === 'hr') html = `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}<main class="wrap hrw">${window.RafiqHR.view()}</main>`;
    else if (S.view === 'acc') html = `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}<main class="wrap accw-main">${window.RafiqAcc.view()}</main>`;
    else if (S.view === 'nurse') html = `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}<main class="wrap nuw">${window.RafiqNurse.view()}</main>`;
    else if (S.view === 'dlab') html = `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}<main class="wrap dlw">${window.RafiqDLab.view()}</main>`;
    else if (S.view === 'portfolio') html = `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}<main class="wrap pfw">${window.RafiqPhotos.view()}</main>`;
    else if (S.view === 'radup') html = `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}<main class="wrap ruw">${window.RafiqRadUp.view()}</main>`;
    else if (S.view === 'lab') html = `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}<main class="wrap lbw">${window.RafiqLab.view()}</main>`;
    else if (S.view === 'tpl') html = `${header(`<button class="btn ghost small" data-act="nav-back">${BK} ${esc(t('back'))}</button>`)}<main class="wrap">${window.RafiqTpl.view('org')}</main>`;
    else if (S.view === 'cjoin') html = viewCJoin();
    else if (S.view === 'team') html = viewTeam();
    else if (S.view === 'growth') html = viewGrowth();
    else if (S.view === 'more') html = viewMore();
    else if (S.view === 'platform') html = viewPlatform();
    else if (S.view === 'schedule') html = viewSchedule();
    else if (S.view === 'patients' || S.view === 'patient') html = viewPatients();
    else html = viewDashboard();
    if (S.org && ['dashboard', 'schedule', 'patients', 'patient', 'team', 'growth', 'more', 'platform', 'company', 'tpl', 'lab', 'hr', 'acc', 'radup', 'nurse', 'dlab', 'portfolio'].includes(S.view)) html = `<div class="shell">${sidebar(S.org)}<div class="shellmain">${html}</div>${bottomNav(S.org)}</div>`;
    if ((S.org || S.co) && window.RafiqAddons && !['login', 'onboarding', 'join', 'cjoin', 'loading'].includes(S.view)) html += window.RafiqAddons.feedback();
    if (window.RafiqAddons && window.RafiqAddons.adminAlert && ((S.org && S.org.platform_admin) || S.view === 'platform')) html += window.RafiqAddons.adminAlert();
    if (S.org && window.RafiqAddons && window.RafiqAddons.annSheet && ['dashboard', 'schedule', 'patients', 'team', 'growth', 'more'].includes(S.view)) html += window.RafiqAddons.annSheet();
    root.innerHTML = html;
    rtSync();
    const first = root.querySelector('input:not([type=checkbox])');
    if (first && (S.view === 'login' || S.step === 2) && !S._focused) { first.focus(); S._focused = true; }
    // يظهر التبويب المختار دائماً حتى في الشريط القابل للتمرير
    showActiveTabs();
    // v81: أول فتح — اقتراح البصمة وكلمة السر أولاً، ثم الجولة التعريفية بعد إغلاقه
    const tourNext = () => { if (S.view === 'dashboard' && S.org && window.RafiqTour) window.RafiqTour.maybe(S.org); };
    // v87: أول جلسة = ترحيب بخطوة واحدة فقط؛ البصمة والجولة تظهران في الدخول التالي
    if (S.org && window.RafiqOnboard && window.RafiqOnboard.quiet && !['login', 'onboarding', 'join', 'cjoin', 'loading'].includes(S.view) && window.RafiqOnboard.quiet(S.org, S.view)) return;
    if (S.org && window.RafiqSec && !['login', 'onboarding', 'join', 'cjoin', 'loading'].includes(S.view)) {
      if (window.RafiqSec.active()) return;
      window.RafiqSec.maybe(S.org, tourNext).then(shown => { if (!shown) tourNext(); }, tourNext);
    } else tourNext();
  }
  // v46: تحديث لحظي — عند أي تغيير في مواعيد المنشأة يُحدَّث «يومك» أو قائمة المواعيد، ما لم يكن المستخدم يكتب
  const RT = { org: null, ch: null, timer: 0, pending: false };
  function rtSync() {
    const id = S.org && S.org.id ? S.org.id : null;
    if (id === RT.org || !store.rtAppointments) return;
    RT.org = id; const old = RT.ch; RT.ch = null;
    if (old && store.rtOff) store.rtOff(old);
    if (id) store.rtAppointments(id, rtPing).then(ch => { if (RT.org === id) RT.ch = ch; else if (ch && store.rtOff) store.rtOff(ch); }).catch(() => {});
  }
  function rtPing() { clearTimeout(RT.timer); RT.timer = setTimeout(rtApply, 900); }
  function rtApply() {
    if (!S.org) return;
    const ae = document.activeElement, typing = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
    if (document.hidden || DIRTY.on || typing || document.querySelector('#accsheet, .fbsheet, .moresheet, .tourov')) { RT.pending = true; return; }
    RT.pending = false;
    if (S.view === 'dashboard' && window.RafiqExtra && window.RafiqExtra.refreshToday) { window.RafiqExtra.refreshToday(); render(); }
    else if (S.view === 'schedule' && window.RafiqSched && window.RafiqSched.refreshAppts && ['upcoming', 'waiting'].includes(window.RafiqSched.state.tab)) window.RafiqSched.refreshAppts(S.org, render);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && RT.pending) rtPing(); });
  function showActiveTabs() {
    root.querySelectorAll('.tabs').forEach(tb => { const on = tb.querySelector('.on'); if (!on || tb.scrollWidth <= tb.clientWidth) return;
      const a = tb.getBoundingClientRect(), r = on.getBoundingClientRect();
      if (r.left < a.left + 8) tb.scrollLeft -= (a.left + 24 - r.left); else if (r.right > a.right - 8) tb.scrollLeft += (r.right - a.right + 24); });
  }
  // الوحدات الأخرى ترسم بنفسها أحياناً، فنراقب التغييرات لإظهار التبويب المختار
  let tabRaf = 0;
  new MutationObserver(() => { if (!tabRaf) tabRaf = requestAnimationFrame(() => { tabRaf = 0; showActiveTabs(); }); }).observe(root, { childList: true, subtree: true });

  // ---------- الأحداث ----------
  root.addEventListener('input', (e) => { if (e.target && e.target.dataset && e.target.dataset.act === 'other-name') { S.other = e.target.value; if (S.error) { S.error = ''; const er = root.querySelector('main .err'); if (er) er.remove(); } } });
  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    if ((e.target.dataset.act || '').startsWith('p-')) return window.RafiqPatients.submit(e.target, { rerender: render, openPatient: (id) => openPatient(id) });
    if ((e.target.dataset.act || '').startsWith('t-')) return window.RafiqTeam.submit(e.target, S.org, teamCtx);
    if ((e.target.dataset.act || '').startsWith('g-')) return window.RafiqGrowth.submit(e.target, gCtx());
    if ((e.target.dataset.act || '').startsWith('x-')) return window.RafiqMore.submit(e.target, xCtx());
    if ((e.target.dataset.act || '').startsWith('k-')) return window.RafiqLink.submit(e.target, { org: S.org });
    if ((e.target.dataset.act || '').startsWith('e-')) return window.RafiqExtra.submit(e.target, { org: S.org });
    if ((e.target.dataset.act || '').startsWith('b-')) return window.RafiqBoard.submit(e.target, S.org);
    if ((e.target.dataset.act || '').startsWith('h-')) return window.RafiqHR.submit(e.target);
    if (/^(f|fp)-/.test(e.target.dataset.act || '') && window.RafiqAcc) return window.RafiqAcc.submit(e.target);
    if ((e.target.dataset.act || '').startsWith('q-')) return window.RafiqAddons.submit(e.target);
    if ((e.target.dataset.act || '').startsWith('md-')) return window.RafiqMods.submit(e.target);
    if ((e.target.dataset.act || '').startsWith('nu-')) return window.RafiqNurse.submit(e.target);
    if ((e.target.dataset.act || '').startsWith('ru-')) return window.RafiqRadUp.submit(e.target);
    if ((e.target.dataset.act || '').startsWith('l-')) return window.RafiqLab.submit(e.target);
    if ((e.target.dataset.act || '').startsWith('v-')) return window.RafiqTpl.submit(e.target);
    if ((e.target.dataset.act || '').startsWith('c-')) return window.RafiqCompany.submit(e.target, S);
    if ((e.target.dataset.act || '').startsWith('s-')) return window.RafiqSched.submit && window.RafiqSched.submit(e.target, S.org, render);
    if (e.target.dataset.act === 'join') {
      const name = String(new FormData(e.target).get('display') || '').trim();
      if (name.length < 2) return set({ error: t('err_required') });
      set({ busy: true, error: '', f: { ...S.f, display: name } });
      try { await store.acceptInvite(inviteToken(), name); clearInvite(); S.busy = false; return route(); }
      catch (err) { return set({ busy: false, error: window.RAFIQ_I18N.err(err.message) || t('err_generic') }); }
    }
    const act = e.target.dataset.act, fd = new FormData(e.target);
    if (act === 'send') {
      const email = String(fd.get('email') || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return set({ error: t('err_email') });
      set({ busy: true, error: '' });
      try { await store.sendCode(email); set({ email, codeSent: true, busy: false, _focused: false }); }
      catch (err) { set({ busy: false, error: /rate|seconds/i.test(err && err.message || '') ? t('err_rate') : t('err_generic') }); }
    } else if (act === 'pwlogin') {
      const ident = String(fd.get('id') || '').trim(), pw = String(fd.get('pw') || '');
      if (!ident || !pw) return set({ error: t('err_required') });
      set({ busy: true, error: '', email: ident.includes('@') ? ident : S.email });
      try { S.user = await store.passwordSignIn(ident, pw); try { localStorage.setItem('sc_haspw', '1'); } catch (x) {} S.busy = false; await route(); }
      catch (err) { set({ busy: false, error: err && err.message === 'rate' ? t('err_rate') : t('pw_err') }); }
    } else if (act === 'verify') {
      set({ busy: true, error: '' });
      try { S.user = await store.verifyCode(S.email, fd.get('code')); S.busy = false; await route(); }
      catch (err) { set({ busy: false, error: t('err_code') }); }
    } else if (act === 'details') {
      const f = { name: String(fd.get('name') || '').trim(), display: String(fd.get('display') || '').trim(),
        country: String(fd.get('country') || '').trim(), city: String(fd.get('city') || '').trim(), license: String(fd.get('license') || '').trim() };
      if (f.name.length < 2 || f.display.length < 2) return set({ f, error: t('err_required') });
      set({ f, error: '', step: 3 });
    }
  });

  root.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'FORM') return;
    const act = el.dataset.act, v = el.dataset.v;
    // v45: قائمة «المزيد» على الهاتف — تُغلق عند اختيار أي قسم أو الضغط خارجها
    if (act === 'tour-start') { if (window.RafiqTour) window.RafiqTour.start(S.org); return; }
    if (act === 'more-menu') { S.moreOpen = !S.moreOpen; return render(); }
    if (act === 'more-close') { if (el.classList.contains('moresheet') && e.target.closest('.morepanel')) return; S.moreOpen = false; return render(); }
    if (S.moreOpen) S.moreOpen = false;
    if (act === 'login-mode') { return set({ lmode: v, forgot: !!el.dataset.f, error: '' }); }
    if (act === 'pk-login') {
      set({ busy: true, error: '' });
      try { S.user = await store.passkeySignIn(); S.busy = false; await route(); }
      catch (err) { set({ busy: false, error: t('pk_err') }); }
      return;
    }
    if (act.startsWith('p-')) { if (el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.tagName === 'FORM') return; return window.RafiqPatients.handle(el, e, { rerender: render, openPatient: (id) => openPatient(id) }); }
    if (act.startsWith('t-')) { if (el.tagName === 'SELECT') return; return window.RafiqTeam.handle(el, e, S.org, teamCtx); }
    if (act.startsWith('g-')) return window.RafiqGrowth.handle(el, e, gCtx());
    if (act.startsWith('x-')) return window.RafiqMore.handle(el, e, xCtx());
    if (act.startsWith('k-')) { if (el.tagName === 'SELECT' || el.tagName === 'INPUT') return; return window.RafiqLink.handle(el, e, { org: S.org }); }
    if (act.startsWith('e-')) { if (el.tagName === 'SELECT' || el.tagName === 'INPUT') return; return window.RafiqExtra.handle(el, e, { org: S.org }); }
    if (act === 'h-open') { window.RafiqHR.setOrg(null); window.RafiqHR.open(); set({ view: 'hr' }); return window.scrollTo(0, 0); }
    if (act === 'f-open') { window.RafiqAcc.open(null, ''); set({ view: 'acc' }); return window.scrollTo(0, 0); }
    if (/^(f|fp)-/.test(act) && window.RafiqAcc) { if (['SELECT', 'INPUT', 'FORM', 'TEXTAREA'].includes(el.tagName)) return; return window.RafiqAcc.handle(el, e); }
    if (act.startsWith('h-')) { if (['SELECT', 'INPUT', 'FORM', 'TEXTAREA'].includes(el.tagName)) return; return window.RafiqHR.handle(el, e); }
    if (act.startsWith('q-')) { if (['SELECT', 'INPUT', 'FORM', 'TEXTAREA'].includes(el.tagName)) return; return window.RafiqAddons.handle(el, e); }
    if (act.startsWith('pk-')) { if (['INPUT', 'SELECT'].includes(el.tagName)) return; return window.RafiqPacks && window.RafiqPacks.handle(el, e); }
    if (act.startsWith('tc-')) { if (el.tagName === 'INPUT') return; return window.RafiqChart && window.RafiqChart.handle(el, e); }
    if (act.startsWith('md-')) { if (['SELECT', 'FORM', 'TEXTAREA'].includes(el.tagName) || (el.tagName === 'INPUT' && el.type !== 'checkbox')) return; return window.RafiqMods.handle(el, e); }
    if (act === 'nu-open') { window.RafiqNurse.open(); set({ view: 'nurse' }); return window.scrollTo(0, 0); }
    if (act.startsWith('nu-')) { if (['SELECT', 'INPUT', 'FORM', 'TEXTAREA'].includes(el.tagName)) return; return window.RafiqNurse.handle(el, e); }
    if (act === 'dl-open') { window.RafiqDLab.open(); set({ view: 'dlab' }); return window.scrollTo(0, 0); }
    if (act === 'pf-open') { window.RafiqPhotos.open(); set({ view: 'portfolio' }); return window.scrollTo(0, 0); }
    if (act === 'ru-open') { window.RafiqRadUp.open(); set({ view: 'radup' }); return window.scrollTo(0, 0); }
    if (act.startsWith('ru-')) { if (['SELECT', 'INPUT', 'FORM', 'TEXTAREA'].includes(el.tagName)) return; return window.RafiqRadUp.handle(el, e); }
    if (act === 'l-open') { window.RafiqLab.open(); set({ view: 'lab' }); return window.scrollTo(0, 0); }
    if (act.startsWith('l-')) { if (['SELECT', 'INPUT', 'FORM', 'TEXTAREA'].includes(el.tagName)) return; return window.RafiqLab.handle(el, e); }
    if (act === 'v-open') { window.RafiqTpl.open(); set({ view: 'tpl' }); return window.scrollTo(0, 0); }
    if (act.startsWith('v-')) { if (['SELECT', 'INPUT', 'FORM', 'TEXTAREA'].includes(el.tagName)) return; return window.RafiqTpl.handle(el, e); }
    if (act === 'c-open') { set({ view: 'company' }); window.scrollTo(0, 0); return window.RafiqCompany.open(); }
    if (act.startsWith('c-')) { if (el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.tagName === 'FORM') return; return window.RafiqCompany.handle(el, e); }
    if (act.startsWith('b-')) { if (el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.tagName === 'FORM') return; return window.RafiqBoard.handle(el, e, S.org); }
    if (act.startsWith('a-')) { if (el.tagName === 'SELECT' || el.tagName === 'INPUT') return; return window.RafiqAdmin.handle(el, e, render); }
    if (act === 'open-platform') { set({ view: 'platform' }); window.scrollTo(0, 0); return window.RafiqAdmin.load(render); }
    if (act === 'open-team') { set({ view: 'team' }); window.scrollTo(0, 0); return window.RafiqTeam.load(S.org, render); }
    if (act === 'jn-skip') { clearInvite(); return route(); }
    if (act === 'open-patients') { set({ view: 'patients' }); window.scrollTo(0, 0); window.RafiqPatients.state.list = null; return window.RafiqPatients.loadList(render); }
    if (act === 'go') {
      if (v === 'schedule') { set({ view: 'schedule' }); window.scrollTo(0, 0); return window.RafiqSched.load(S.org, render); }
      if (v === 'patients') { set({ view: 'patients' }); window.scrollTo(0, 0); return window.RafiqPatients.loadList(render); }
      set({ view: 'dashboard' }); return window.scrollTo(0, 0);
    }
    if (act.startsWith('s-')) { if (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'checkbox')) return; return window.RafiqSched.handle(el, e, S.org, render); }
    if (act === 'open-sched') { set({ view: 'schedule' }); window.scrollTo(0, 0); return window.RafiqSched.load(S.org, render); }
    if (act === 'home') { set({ view: 'dashboard' }); return window.scrollTo(0, 0); }
    if (act === 'nav-back') return navBack();
    if (act === 'kind') set({ kind: v, specs: S.kind === v ? S.specs : [] });
    else if (act === 'spec') {
      if (S.kind === 'clinic') set({ specs: [v], error: '' });
      else set({ specs: S.specs.includes(v) ? S.specs.filter(x => x !== v) : [...S.specs, v], error: '' });
    }
    else if (act === 'next') {
      if (S.step === 1 && S.specs.includes('other')) { const ol = otherList(); if (!ol.length || ol.some(n => n.length < 2)) return set({ error: t('ob_other_need') }); }
      set({ step: S.step + 1, error: '', _focused: false });
    }
    else if (act === 'back') set({ step: S.step - 1, error: '', agree: false });
    else if (act === 'agree') set({ agree: el.checked });
    else if (act === 'change-email') set({ codeSent: false, error: '' });
    else if (act === 'create') {
      set({ busy: true, error: '' });
      try {
        const org = await store.createOrganization({ kind: S.kind, name: S.f.name, specialties: S.specs.filter(x => x !== 'other').concat(S.specs.includes('other') ? otherList().map(n => 'other:' + n) : []), displayName: S.f.display, country: S.f.country, city: S.f.city, license: S.f.license });
        set({ busy: false, org, view: 'dashboard' });
        try { const rc = localStorage.getItem('rafiq_ref'); if (rc) { await store.setReferral(rc).catch(() => {}); localStorage.removeItem('rafiq_ref'); } } catch (x) {}
      } catch (err) { set({ busy: false, error: window.RAFIQ_I18N.err(err.message) || t('err_generic') }); }
    }
    else if (act === 'copy') {
      try { await navigator.clipboard.writeText(v); } catch (x) {}
      set({ copied: v }); setTimeout(() => set({ copied: false }), 1500);
    }
    else if (act === 'logout') await doLogout();
    else if (act === 'reset') { await store.resetAll(); location.reload(); }
  });

  root.addEventListener('change', (e) => { const el = e.target.closest('[data-act^="f-"]'); if (el && (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && (el.type === 'file' || el.type === 'checkbox'))) && window.RafiqAcc) window.RafiqAcc.change(el); });
  root.addEventListener('change', (e) => { const el = e.target.closest('[data-act^="a-"]'); if (el && (el.tagName === 'SELECT' || el.tagName === 'INPUT')) window.RafiqAdmin.handle(el, e, render); });
  root.addEventListener('input', (e) => { const el = e.target.closest('[data-act^="a-"]'); if (el && el.tagName === 'INPUT' && el.type !== 'checkbox') window.RafiqAdmin.handle(el, e, render); });
  root.addEventListener('change', (e) => { const el = e.target.closest('[data-act^="t-"]'); if (el && el.tagName === 'SELECT') window.RafiqTeam.handle(el, e, S.org, teamCtx); });
  root.addEventListener('change', (e) => { const el = e.target.closest('[data-act^="p-"]'); if (el && (el.tagName === 'SELECT' || el.tagName === 'INPUT')) window.RafiqPatients.handle(el, e, { rerender: render, openPatient: (id) => openPatient(id) }); });
  const onField = (e) => { const el = e.target.closest('[data-act^="s-"]'); if (el && (el.tagName === 'SELECT' || el.tagName === 'INPUT') && el.type !== 'checkbox') window.RafiqSched.handle(el, e, S.org, render); };
  root.addEventListener('change', onField);
  root.addEventListener('input', (e) => { if (e.target.dataset && (e.target.dataset.act === 's-tname' || e.target.dataset.act === 's-nb-q')) onField(e); });

  // سياق ميزات النمو
  const gCtx = () => ({ org: S.org, rerender: render, inModule: S.view === 'growth', go: (v) => { set({ view: 'growth' }); window.scrollTo(0, 0); return window.RafiqGrowth.load(v, S.org, render); } });
  root.addEventListener('change', (e) => { const el = e.target.closest('[data-act^="g-"]'); if (el && (el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) window.RafiqGrowth.handle(el, e, gCtx()); });
  root.addEventListener('input', (e) => { const el = e.target.closest('[data-act="g-pe"]'); if (el) window.RafiqGrowth.handle(el, e, gCtx()); });
  const xCtx = () => ({ org: S.org, go: (v) => { set({ view: 'more' }); window.scrollTo(0, 0); return window.RafiqMore.load(v, S.org); } });
  root.addEventListener('change', (e) => { const el = e.target.closest('[data-act^="x-"]'); if (el && (el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) window.RafiqMore.handle(el, e, xCtx()); });
  root.addEventListener('input', (e) => { const el = e.target.closest('[data-act="x-rx"],[data-act="x-pflimit"]'); if (el) window.RafiqMore.handle(el, e, xCtx()); });

  const teamCtx = { rerender: () => render(), refreshOrg: async () => { const org = await store.myOrg(); if (org && !org.inactive) S.org = org; } };

  async function doLogout(msg) {
    await store.signOut(); Object.assign(window.RafiqPatients.state, { list: null, data: null, cnTpls: null, csTpls: null, portal: null });
    if (window.RafiqSched) window.RafiqSched.state.loaded = false; if (window.RafiqMore) window.RafiqMore.state.dash.loaded = false;
    if (window.RafiqExtra) window.RafiqExtra.reset();
    if (store.dropOrgCache) store.dropOrgCache();
    set({ view: 'login', codeSent: false, step: 0, kind: null, specs: [], org: null, co: null, error: msg || '' });
  }
  async function route() {
    try {
      const user = await store.session();
      if (!user) { set({ view: 'login' }); if (inviteToken() && !S.invite) { const info = await store.inviteInfo(inviteToken()).catch(() => null); if (info) set({ invite: info }); } return; }
      if (cInviteToken()) { set({ view: 'cjoin', cinfo: null, error: '' }); const ci = await store.companyInviteInfo(cInviteToken()).catch(() => null); return set({ cinfo: ci || { valid: false } }); }
      const org = await store.myOrg();
      if (org && org.inactive) return set({ view: 'inactive' });
      if (org && org.company_only) { set({ view: 'company', co: org, org: null }); return window.RafiqCompany.open(); }
      if (org) { if (inviteToken()) clearInvite(); return set({ view: 'dashboard', org }); }
      if (inviteToken()) { set({ view: 'join', invite: null, error: '' }); const info = await store.inviteInfo(inviteToken()); return set({ invite: info || { valid: false } }); }
      if (!inviteToken() && await store.amIPlatformAdmin().catch(() => false)) { set({ view: 'platform', org: null, co: null }); return window.RafiqAdmin.load(render); }
      set({ view: 'onboarding', step: 0 });
    } catch (e) { set({ view: 'login', error: t('err_generic') }); }
  }

  // كود الإحالة من رابط الدعوة يُحفظ حتى إنشاء الحساب
  try { const rf = new URLSearchParams(location.search).get('ref'); if (rf && /^[a-z0-9]{6,12}$/i.test(rf)) localStorage.setItem('rafiq_ref', rf.toLowerCase()); } catch (x) {}
  render(); route(); store.onAuth(() => { if (!S.org && S.view !== 'platform' && S.view !== 'company') route(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !store.isDemo) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
