// v26: حذف الحساب — زر في الإعدادات وبجانب «تسجيل الخروج»، تأكيد بكتابة كلمة، وشريط إلغاء خلال مهلة 30 يوماً
(function () {
  const S = window.RafiqStore, I = S._int, I18 = window.RAFIQ_I18N;
  const AR = {
    acc_btn: 'حسابي', acc_title: 'حسابي', acc_delete: 'حذف الحساب',
    acc_card_hint: 'يمكنك طلب حذف حسابك نهائياً. يبقى الطلب قابلاً للإلغاء 30 يوماً.',
    acc_what: 'ماذا يحدث عند الحذف؟',
    acc_w1: 'يبقى حسابك يعمل 30 يوماً، ويمكنك إلغاء الطلب في أي وقت خلالها من الشريط الذي يظهر عند الدخول.',
    acc_w2: 'بعد 30 يوماً تُحذف نهائياً العيادات أو المجمعات أو الشركات التي تملكها بكل بياناتها: المرضى والمواعيد والملفات والأشعة والمدفوعات والموظفين.',
    acc_w3: 'سجلاتك الطبية في منشأة لا تملكها تبقى لدى تلك المنشأة حفاظاً على ملفات المرضى، ويُمسح بريدك وهاتفك وبيانات دخولك.',
    acc_w4: 'لا يمكن استرجاع أي شيء بعد الحذف النهائي. صدّر بياناتك أولاً إن احتجت إليها.',
    acc_blocked: 'لا يمكن حذف الحساب الآن لأنك تملك منشأة فيها أعضاء آخرون: {names}. أخرج الأعضاء من الفريق أو انقل الملكية أولاً.',
    acc_reason: 'سبب الحذف (اختياري)', acc_type: 'للتأكيد اكتب كلمة «{w}»', acc_word: 'حذف',
    acc_confirm: 'اطلب حذف الحساب', acc_close: 'إغلاق', acc_sending: 'جارٍ الإرسال…',
    acc_pending: 'حسابك مجدول للحذف النهائي في {date} — الأيام المتبقية: {d}.', acc_pending0: 'حسابك مجدول للحذف النهائي اليوم.',
    acc_cancel: 'إلغاء الحذف', acc_cancelled: 'تم إلغاء طلب الحذف ✓',
    acc_confirm_word: 'كلمة التأكيد غير صحيحة', acc_has_members: 'تملك منشأة فيها أعضاء آخرون؛ أخرجهم أو انقل الملكية أولاً',
    acc_platform_admin: 'حساب مدير المنصة لا يُحذف من هنا', acc_err: 'تعذّر تنفيذ الطلب، حاول مرة أخرى',
    pk_title: 'الدخول بالبصمة أو Face ID', pk_hint: 'فعّل البصمة على هذا الجهاز لتدخل بلمسة واحدة دون انتظار رمز البريد. رمز البريد يبقى طريقة احتياطية دائماً.',
    pk_add: 'تفعيل البصمة على هذا الجهاز', pk_none: 'لا توجد أجهزة مفعّلة بعد', pk_added: 'تم تفعيل الدخول بالبصمة ✓', pk_del: 'إزالة', pk_dev: 'جهاز',
    pk_err: 'تعذّر تفعيل البصمة. تأكد أن جهازك يدعمها وأنك تفتح الموقع من smartclinichq.com ثم حاول مرة أخرى.', pk_rm: 'إزالة هذا الجهاز من الدخول بالبصمة؟',
    // v45: صفحة «حسابي»
    am_back: 'رجوع', am_plan: 'الاشتراك والباقة', am_plan_sub: 'الباقة الحالية والمدة المتبقية والإضافات', am_support: 'الدعم والمساعدة', am_support_sub: 'بلاغ أو اقتراح، بلاغاتي، وأسئلة شائعة',
    am_security: 'الأمان', am_security_sub: 'الدخول بالبصمة والخروج التلقائي', am_lang: 'اللغة', am_lang_sub: 'العربية — اضغط للتبديل إلى English',
    am_data: 'بياناتي', am_data_sub: 'تصدير نسخة من بياناتك أو استيراد مرضى', am_legal: 'الشروط والخصوصية', am_logout: 'تسجيل الخروج', am_danger: 'منطقة الخطر',
    am_delete_sub: 'حذف نهائي بعد مهلة 30 يوماً قابلة للإلغاء', am_role_admin: 'مدير', am_role_doctor: 'طبيب', am_role_reception: 'استقبال', am_role_hr: 'موارد بشرية', am_role_lab: 'مختبر', am_role_accountant: 'محاسب',
    ap_current: 'باقتك الحالية', ap_trial: 'تجربة مجانية', ap_free: 'مجانية', ap_solo: 'عيادة (مدفوعة)', ap_complex: 'مجمّع (مدفوعة)', ap_suspended: 'موقوفة',
    ap_days: 'متبقٍ {n} يوماً — تنتهي في {date}', ap_ended: 'انتهت الفترة التجريبية', ap_addons: 'الإضافات الذكية', ap_addons_sub: 'التسجيل الصوتي وقراءة الأشعة', ap_addons_open: 'عرض الإضافات',
    ap_upgrade: 'طلب ترقية أو استفسار عن الاشتراك', ap_upgrade_hint: 'يصل طلبك إلى فريق العيادة الذكية ونرد عليك في «بلاغاتي».', ap_upgrade_msg: 'أرغب في ترقية اشتراكي. ',
    ap_staff: 'الاشتراك يديره مدير المنشأة.',
    as_report: 'أرسل بلاغاً أو اقتراحاً', as_report_sub: 'مشكلة، اقتراح، أو سؤال — ونرد عليك هنا', as_mine: 'بلاغاتي السابقة والردود', as_email: 'راسلنا بالبريد', as_faq: 'أسئلة شائعة',
    as_q1: 'كيف أضيف مريضاً جديداً؟', as_a1: 'من «المرضى» اضغط «إضافة مريض»، أو أرسل له رابط الحجز فيُضاف تلقائياً عند حجزه.',
    as_q2: 'كيف أشارك رابط الحجز؟', as_a2: 'من «الرئيسية» تجد «رابط الحجز الخاص بك» وبجانبه زر النسخ، ومن «المواعيد» تجد الباركود للطباعة.',
    as_q3: 'كيف أحدد أوقات عملي؟', as_a3: 'من «المواعيد» افتح تبويب «أوقاتي» وحدد الأيام والساعات ثم احفظ.',
    as_q4: 'كيف أضيف موظف الاستقبال؟', as_a4: 'من «فريق العمل» أنشئ رابط دعوة بدور «استقبال» وأرسله للموظف.',
    ax_idle: 'الخروج التلقائي عند عدم الاستخدام', ax_idle_sub: 'يُضبط من الإعدادات، تبويب «الأمان»', ax_open_settings: 'فتح الإعدادات',
    ad_export: 'التصدير والاستيراد', ad_export_sub: 'من الإعدادات، تبويب «البيانات»',
    am_theme: 'المظهر', am_theme_light: 'فاتح — اضغط للتبديل إلى الداكن', am_theme_dark: 'داكن — اضغط للتبديل إلى «حسب الجهاز»', am_theme_auto: 'حسب إعداد الجهاز — اضغط للتبديل إلى الفاتح',
    am_voice: 'الإملاء الصوتي', am_voice_on: 'مفعّل — زر الميكروفون يظهر عند الكتابة في حقول الملاحظات. اضغط للإيقاف', am_voice_off: 'متوقف — اضغط للتفعيل'
  };
  const EN = {
    acc_btn: 'Account', acc_title: 'My account', acc_delete: 'Delete account',
    acc_card_hint: 'You can request permanent deletion of your account. The request can be cancelled for 30 days.',
    acc_what: 'What happens when you delete?',
    acc_w1: 'Your account keeps working for 30 days, and you can cancel any time from the bar shown when you sign in.',
    acc_w2: 'After 30 days, the clinics, complexes or companies you own are permanently deleted with all their data: patients, appointments, files, X-rays, payments and staff.',
    acc_w3: 'Your medical records in a facility you do not own stay with that facility to preserve patient files; your email, phone and sign-in details are erased.',
    acc_w4: 'Nothing can be recovered after permanent deletion. Export your data first if you need it.',
    acc_blocked: 'You cannot delete your account yet because you own a facility with other members: {names}. Remove the members or transfer ownership first.',
    acc_reason: 'Reason (optional)', acc_type: 'To confirm, type “{w}”', acc_word: 'DELETE',
    acc_confirm: 'Request account deletion', acc_close: 'Close', acc_sending: 'Sending…',
    acc_pending: 'Your account is scheduled for permanent deletion in {d} days ({date}).', acc_pending0: 'Your account is scheduled for permanent deletion today.',
    acc_cancel: 'Cancel deletion', acc_cancelled: 'Deletion request cancelled ✓',
    acc_confirm_word: 'The confirmation word is not correct', acc_has_members: 'You own a facility with other members; remove them or transfer ownership first',
    acc_platform_admin: 'The platform admin account cannot be deleted here', acc_err: 'Could not complete the request, please try again',
    pk_title: 'Sign in with fingerprint or Face ID', pk_hint: 'Enable it on this device to sign in with one touch, without waiting for an email code. The email code always stays as a backup.',
    pk_add: 'Enable on this device', pk_none: 'No devices enabled yet', pk_added: 'Fingerprint sign-in enabled ✓', pk_del: 'Remove', pk_dev: 'Device',
    pk_err: 'Could not enable it. Make sure your device supports it and that you opened the site from smartclinichq.com, then try again.', pk_rm: 'Remove this device from fingerprint sign-in?',
    am_back: 'Back', am_plan: 'Subscription & plan', am_plan_sub: 'Current plan, time left and add-ons', am_support: 'Help & support', am_support_sub: 'Report, suggest, my reports and FAQs',
    am_security: 'Security', am_security_sub: 'Fingerprint sign-in and auto sign-out', am_lang: 'Language', am_lang_sub: 'English — tap to switch to العربية',
    am_data: 'My data', am_data_sub: 'Export a copy of your data or import patients', am_legal: 'Terms & privacy', am_logout: 'Sign out', am_danger: 'Danger zone',
    am_delete_sub: 'Permanent after a 30-day period you can cancel', am_role_admin: 'Admin', am_role_doctor: 'Doctor', am_role_reception: 'Reception', am_role_hr: 'HR', am_role_lab: 'Lab', am_role_accountant: 'Accountant',
    ap_current: 'Your current plan', ap_trial: 'Free trial', ap_free: 'Free', ap_solo: 'Clinic (paid)', ap_complex: 'Complex (paid)', ap_suspended: 'Suspended',
    ap_days: '{n} days left — ends on {date}', ap_ended: 'The trial period has ended', ap_addons: 'Smart add-ons', ap_addons_sub: 'Voice scribe and X-ray reading', ap_addons_open: 'View add-ons',
    ap_upgrade: 'Request an upgrade or ask about billing', ap_upgrade_hint: 'Your request reaches the Smart Clinic team and we reply under “My reports”.', ap_upgrade_msg: 'I would like to upgrade my subscription. ',
    ap_staff: 'The subscription is managed by the facility admin.',
    as_report: 'Send a report or suggestion', as_report_sub: 'A problem, an idea or a question — we reply here', as_mine: 'My previous reports and replies', as_email: 'Email us', as_faq: 'Common questions',
    as_q1: 'How do I add a new patient?', as_a1: 'In “Patients” press “Add patient”, or send them the booking link and they are added when they book.',
    as_q2: 'How do I share my booking link?', as_a2: 'On “Home” you will find your booking link with a copy button, and in “Appointments” the QR code to print.',
    as_q3: 'How do I set my working hours?', as_a3: 'In “Appointments” open the “My hours” tab, choose days and hours, then save.',
    as_q4: 'How do I add a receptionist?', as_a4: 'In “Team” create an invite link with the “Reception” role and send it to them.',
    ax_idle: 'Auto sign-out when idle', ax_idle_sub: 'Set it in Settings, “Security” tab', ax_open_settings: 'Open settings',
    ad_export: 'Export and import', ad_export_sub: 'In Settings, “Data” tab',
    am_theme: 'Appearance', am_theme_light: 'Light — tap to switch to dark', am_theme_dark: 'Dark — tap to follow the device', am_theme_auto: 'Following the device — tap to switch to light',
    am_voice: 'Voice dictation', am_voice_on: 'On — a microphone button appears when you type in note fields. Tap to turn off', am_voice_off: 'Off — tap to turn on'
  };
  const L = I18.lang === 'en' ? EN : AR;
  const t = (k, v) => { let s = L[k] || k; if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fDate = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const errMsg = (e) => { const m = String((e && e.message) || ''); return L[m] || (I18.err(m) !== m ? I18.err(m) : t('acc_err')); };

  // ---------- الخادم / الوضع التجريبي ----------
  const DAY = 864e5;
  const demo = {
    _m() { const m = I.mem(); return m; },
    async status() { const r = this._m().accDel; if (!r) return { pending: false, blocked_by: [] };
      return { pending: true, requested_at: r.requested_at, purge_after: r.purge_after, days_left: Math.max(0, Math.ceil((new Date(r.purge_after) - Date.now()) / DAY)) }; },
    async request(word, reason) { if (!['حذف', 'DELETE'].includes(String(word || '').trim())) throw new Error('acc_confirm_word');
      const now = new Date(); this._m().accDel = { requested_at: now.toISOString(), purge_after: new Date(now.getTime() + 30 * DAY).toISOString(), reason: reason || null }; I.save(); return this.status(); },
    async cancel() { const m = this._m(); const had = !!m.accDel; delete m.accDel; I.save(); return had; }
  };
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const live = {
    async status() { const c = await I.client(); return ok(await c.rpc('account_delete_status')); },
    async request(word, reason) { const c = await I.client(); return ok(await c.rpc('account_delete_request', { p_confirm: String(word || '').trim(), p_reason: reason || null })); },
    async cancel() { const c = await I.client(); return ok(await c.rpc('account_delete_cancel')); }
  };
  const api = I.isDemo ? demo : live;
  S.accountDeleteStatus = () => api.status();
  S.accountDeleteRequest = (w, r) => api.request(w, r);
  S.accountDeleteCancel = () => api.cancel();

  // ---------- الحالة ----------
  const A = { st: null, open: false, busy: false, err: '', word: '', reason: '', flash: '', view: 'menu', email: '' };
  async function refresh() {
    try { A.st = (await S.session()) ? await api.status() : null; } catch (e) { A.st = null; }
    drawBar(); if (A.open) drawSheet();
  }

  // ---------- شريط الإلغاء أعلى الصفحة ----------
  function drawBar() {
    let bar = document.getElementById('accbar');
    const show = A.st && A.st.pending;
    if (!show && !A.flash) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'accbar'; bar.className = 'accbar noprint'; bar.setAttribute('role', 'alert'); document.body.insertBefore(bar, document.body.firstChild); }
    if (!show) { bar.className = 'accbar ok noprint'; bar.innerHTML = `<span>${esc(A.flash)}</span>`; return; }
    const d = A.st.days_left;
    const msg = d > 0 ? t('acc_pending', { d, date: fDate.format(new Date(A.st.purge_after)) }) : t('acc_pending0');
    bar.className = 'accbar noprint';
    bar.innerHTML = `<span>⚠ ${esc(msg)}</span><button class="btn small" data-acc="cancel" ${A.busy ? 'disabled' : ''}>${esc(t('acc_cancel'))}</button>`;
  }

  // ---------- نافذة الحساب ----------
  const IC = {
    plan: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/></svg>',
    support: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M9 10h6"/></svg>',
    security: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.500-7-4.500-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    lang: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.500 3 14.500 0 18M12 3c-3 3.500-3 14.500 0 18"/></svg>',
    data: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M8 11l4 4 4-4M5 20h14"/></svg>',
    legal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg>',
    theme: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/></svg>',
    voice: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    out: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/></svg>',
    del: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>'
  };
  const app = () => window.RafiqApp || null;
  const org = () => { const a = app(); return (a && a.org && a.org()) || (a && a.co && a.co()) || null; };
  const isAdminO = (o) => !!(o && o.me && (o.me.roles || []).includes('admin'));
  const row = (ic, title, sub, v, cls) => `<button type="button" class="accrow ${cls || ''}" data-acc="go" data-v="${v}"><span class="ic">${IC[ic]}</span><span class="tx"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="chev" aria-hidden="true">${I18.cur.dir === 'rtl' ? '‹' : '›'}</span></button>`;
  const head = (title) => `<div class="acchead"><button type="button" class="btn ghost small" data-acc="go" data-v="menu">${I18.cur.dir === 'rtl' ? '›' : '‹'} ${esc(t('am_back'))}</button><h2 id="acc-h">${esc(title)}</h2></div>`;
  function menuHtml() {
    const o = org(), me = (o && o.me) || {};
    const roles = (me.roles || []).map(r => L['am_role_' + r] || r).join(' · ');
    const name = me.display_name || A.email || '';
    return `<div class="accme"><span class="av">${esc((name || '?').trim().charAt(0))}</span><span class="tx"><b>${esc(name)}</b><small dir="ltr">${esc(A.email)}</small>${roles ? `<small>${esc(roles)}${o && o.name ? ' — ' + esc(o.name) : ''}</small>` : ''}</span></div>
      <h2 id="acc-h" class="sr">${esc(t('acc_title'))}</h2>
      <div class="acclist">
        ${o ? row('plan', t('am_plan'), t('am_plan_sub'), 'plan') : ''}
        ${row('support', t('am_support'), t('am_support_sub'), 'support')}
        ${row('security', t('am_security'), t('am_security_sub'), 'security')}
        ${row('lang', t('am_lang'), t('am_lang_sub'), 'lang')}
        ${window.RafiqTheme ? row('theme', t('am_theme'), t('am_theme_' + window.RafiqTheme.get()), 'theme') : ''}
        ${window.RafiqVoice && window.RafiqVoice.supported ? row('voice', t('am_voice'), t(window.RafiqVoice.enabled() ? 'am_voice_on' : 'am_voice_off'), 'voice') : ''}
        ${o && isAdminO(o) && !o.company_only ? row('data', t('am_data'), t('am_data_sub'), 'data') : ''}
        ${row('legal', t('am_legal'), '', 'legal')}
        ${row('out', t('am_logout'), '', 'logout')}
      </div>
      <p class="accdz">${esc(t('am_danger'))}</p>
      <div class="acclist">${row('del', t('acc_delete'), A.st && A.st.pending ? t(A.st.days_left > 0 ? 'acc_pending' : 'acc_pending0', { d: A.st.days_left, date: fDate.format(new Date(A.st.purge_after)) }) : t('am_delete_sub'), 'delete', 'danger')}</div>`;
  }
  function planHtml() {
    const o = org() || {}, plan = o.plan || 'trial', admin = isAdminO(o);
    const end = o.trial_ends_at ? new Date(o.trial_ends_at) : null, d = end ? Math.ceil((end - Date.now()) / 864e5) : 0;
    return `${head(t('am_plan'))}
      <div class="card planbox"><small class="muted">${esc(t('ap_current'))}</small><b class="planname">${esc(L['ap_' + plan] || plan)}</b>
        ${plan === 'trial' && end ? `<p class="small">${esc(d > 0 ? t('ap_days', { n: d, date: fDate.format(end) }) : t('ap_ended'))}</p>` : ''}</div>
      ${admin ? `<div class="acclist">${row('security', t('ap_addons'), t('ap_addons_sub'), 'addons')}</div>
        <button type="button" class="btn primary" data-acc="upgrade">${esc(t('ap_upgrade'))}</button><p class="small muted">${esc(t('ap_upgrade_hint'))}</p>` : `<p class="note small">${esc(t('ap_staff'))}</p>`}`;
  }
  function supportHtml() {
    return `${head(t('am_support'))}
      <div class="acclist">${row('support', t('as_report'), t('as_report_sub'), 'report')}${row('legal', t('as_mine'), '', 'report')}</div>
      <a class="btn" href="mailto:admin@smartclinichq.com" dir="ltr">${esc(t('as_email'))} · admin@smartclinichq.com</a>
      <h3 class="accsub">${esc(t('as_faq'))}</h3>
      ${[1, 2, 3, 4].map(n => `<details class="accfaq"><summary>${esc(t('as_q' + n))}</summary><p>${esc(t('as_a' + n))}</p></details>`).join('')}`;
  }
  function securityHtml() {
    const o = org();
    return `${head(t('am_security'))}${window.RafiqChan ? window.RafiqChan.pwCard() : ''}${pkCard()}
      ${o && isAdminO(o) && !o.company_only ? `<div class="acclist">${row('security', t('ax_idle'), t('ax_idle_sub'), 'set-security')}</div>` : ''}
      <button type="button" class="btn" data-acc="go" data-v="logout">${esc(t('am_logout'))}</button>`;
  }
  function deleteHtml() {
    const st = A.st || { pending: false, blocked_by: [] };
    const blocked = (st.blocked_by || []).length > 0;
    const word = t('acc_word'), match = A.word.trim() === word || A.word.trim() === 'حذف' || A.word.trim() === 'DELETE';
    let body;
    if (st.pending) {
      body = `<p class="note">${esc(st.days_left > 0 ? t('acc_pending', { d: st.days_left, date: fDate.format(new Date(st.purge_after)) }) : t('acc_pending0'))}</p>
        <button class="btn primary" data-acc="cancel" ${A.busy ? 'disabled' : ''}>${esc(t('acc_cancel'))}</button>`;
    } else {
      body = `<div class="accwhat"><b>${esc(t('acc_what'))}</b><ul>${['acc_w1', 'acc_w2', 'acc_w3', 'acc_w4'].map(k => `<li>${esc(t(k))}</li>`).join('')}</ul></div>
        ${blocked ? `<p class="err" role="alert">${esc(t('acc_blocked', { names: st.blocked_by.join('، ') }))}</p>` : `
        <label class="field"><span>${esc(t('acc_reason'))}</span><textarea id="acc-reason" rows="2" maxlength="500">${esc(A.reason)}</textarea></label>
        <label class="field"><span>${esc(t('acc_type', { w: word }))}</span><input id="acc-word" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(A.word)}"></label>
        <button class="btn primary accdanger" data-acc="confirm" ${match && !A.busy ? '' : 'disabled'}>${esc(A.busy ? t('acc_sending') : t('acc_confirm'))}</button>`}`;
    }
    return `${head(t('acc_delete'))}${body}`;
  }
  function legalHtml() {
    return `${head(t('am_legal'))}<a class="btn" href="terms.html" target="_blank" rel="noopener">${esc(I18.cur.lg_terms || 'Terms')}</a><a class="btn" href="privacy.html" target="_blank" rel="noopener">${esc(I18.cur.lg_privacy || 'Privacy')}</a>`;
  }
  function sheetHtml() {
    const v = A.view;
    const body = v === 'plan' ? planHtml() : v === 'support' ? supportHtml() : v === 'security' ? securityHtml() : v === 'legal' ? legalHtml() : v === 'delete' ? deleteHtml() : menuHtml();
    return `<div class="sheet accpage" role="dialog" aria-modal="true" aria-labelledby="acc-h">
      ${body}
      ${A.err ? `<p class="err" role="alert">${esc(A.err)}</p>` : ''}
      <button class="btn ghost" data-acc="close">${esc(t('acc_close'))}</button></div>`;
  }
  function drawSheet() {
    let el = document.getElementById('accsheet');
    if (!A.open) { if (el) el.remove(); if (A.navDismiss) { const d = A.navDismiss; A.navDismiss = null; d(); } return; }
    if (!A.navDismiss && window.RafiqNav) A.navDismiss = window.RafiqNav.overlay(() => { A.open = false; drawSheet(); });
    if (!el) { el = document.createElement('div'); el.id = 'accsheet'; el.className = 'accsheet noprint'; document.body.appendChild(el); }
    const f = document.activeElement && document.activeElement.id, pos = f && document.activeElement.selectionStart;
    el.innerHTML = sheetHtml();
    if (f && document.getElementById(f)) { const x = document.getElementById(f); x.focus(); try { x.setSelectionRange(pos, pos); } catch (e) {} }
  }
  async function openSheet(view) { A.open = true; A.err = ''; A.word = ''; A.view = typeof view === 'string' ? view : 'menu'; drawSheet(); try { const u = await S.session(); A.email = (u && u.email) || ''; } catch (e) {} await refresh(); if (A.view === 'security') fillPk(true); }

  // ---------- بطاقة في الإعدادات ----------
  function pkCard() {
    if (!(S.passkeySupported && S.passkeySupported())) return '';
    return `<div class="card stack acccard pkcard"><h2>${esc(t('pk_title'))}</h2><p class="small muted">${esc(t('pk_hint'))}</p>
      <div id="pklist" class="small"></div>
      <button type="button" class="btn primary" data-acc="pk-add">${esc(t('pk_add'))}</button>
      <p id="pkmsg" class="small" role="status"></p></div>`;
  }
  async function fillPk(force) {
    const box = document.getElementById('pklist'); if (!box) return;
    if (box.dataset.ld && !force) return; box.dataset.ld = '1';
    let list = []; try { list = await S.passkeyList(); } catch (e) {}
    const b2 = document.getElementById('pklist'); if (!b2) return;
    b2.innerHTML = list.length ? list.map(p => `<div class="pkrow"><span>${esc(p.friendly_name || t('pk_dev'))} · ${esc(p.created_at ? fDate.format(new Date(p.created_at)) : '')}</span><button type="button" class="btn ghost small" data-acc="pk-del" data-id="${esc(p.id)}">${esc(t('pk_del'))}</button></div>`).join('') : `<p class="muted">${esc(t('pk_none'))}</p>`;
  }
  function settingsCard() { return (window.RafiqChan ? window.RafiqChan.pwCard() : '') + pkCard(); }

  // زر «حسابي» بجانب كل زر «تسجيل الخروج» (يظهر في كل الشاشات للطبيب والاستقبال والمالك)
  const USER_IC = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.500-4 4.500-6 8-6s6.500 2 8 6"/></svg>';
  function addLinks() {
    const inApp = !!org();
    document.querySelectorAll('#app [data-act="logout"]').forEach(b => {
      const p = b.previousElementSibling;
      if (p && p.dataset && p.dataset.acc === 'open') return;
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'btn ghost small accbtn'; x.dataset.acc = 'open';
      x.innerHTML = USER_IC + '<span>' + esc(t('acc_btn')) + '</span>';
      b.parentNode.insertBefore(x, b);
      // داخل التطبيق: «تسجيل الخروج» ينتقل إلى صفحة حسابي؛ قبل إنشاء العيادة يبقى ظاهراً
      if (inApp) b.classList.add('in-acc');
    });
    // الشاشات الداخلية على الهاتف: زر الحساب يظهر بجانب «رجوع» أيضاً
    if (inApp) document.querySelectorAll('#app .shell .top').forEach(h => {
      if (h.querySelector('[data-acc="open"]')) return;
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'btn ghost small accbtn'; x.dataset.acc = 'open';
      x.innerHTML = USER_IC + '<span>' + esc(t('acc_btn')) + '</span>';
      h.appendChild(x);
    });
  }

  // ---------- الأحداث ----------
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-acc]'); if (!el) return;
    const a = el.dataset.acc;
    if (a === 'pk-add') {
      const m = document.getElementById('pkmsg'); el.disabled = true; if (m) m.textContent = '';
      try { await S.passkeyRegister(); if (m) m.textContent = t('pk_added'); await fillPk(true); }
      catch (x) { if (m) m.textContent = t('pk_err'); }
      el.disabled = false; return;
    }
    if (a === 'pk-del') {
      if (!window.confirm(t('pk_rm'))) return;
      try { await S.passkeyDelete(el.dataset.id); } catch (x) {}
      return fillPk(true);
    }
    if (a === 'open') { e.preventDefault(); return openSheet(el.dataset.v); }
    if (a === 'go') {
      const v = el.dataset.v, ap = app();
      const leave = () => { A.open = false; A.err = ''; drawSheet(); };
      if (v === 'lang') return I18.setLang(I18.other);
      if (v === 'theme') { if (window.RafiqTheme) { const c = window.RafiqTheme.get(); window.RafiqTheme.set(c === 'light' ? 'dark' : c === 'dark' ? 'auto' : 'light'); } return drawSheet(); }
      if (v === 'voice') { if (window.RafiqVoice) window.RafiqVoice.setEnabled(!window.RafiqVoice.enabled()); return drawSheet(); }
      if (v === 'logout') { leave(); return ap && ap.act ? ap.act('logout') : null; }
      if (v === 'report') { leave(); return ap && ap.act ? ap.act('q-fb-open') : null; }
      if (v === 'addons' || v === 'data' || v === 'set-security') { leave(); if (window.RafiqGrowth) window.RafiqGrowth.state.stab = v === 'addons' ? 'addons' : v === 'data' ? 'data' : 'security'; return ap && ap.act ? ap.act('g-open', 'settings') : null; }
      A.view = v; A.err = ''; drawSheet(); if (v === 'security') fillPk(true);
      const sh = document.querySelector('#accsheet .sheet'); if (sh) sh.scrollTop = 0;
      return;
    }
    if (a === 'upgrade') {
      const ap = app(); A.open = false; drawSheet(); if (!ap || !ap.act) return;
      ap.act('q-fb-open'); const ta = document.querySelector('.fbsheet textarea'); if (ta) { ta.value = t('ap_upgrade_msg'); ap.act('q-fb-kind', 'question'); const t2 = document.querySelector('.fbsheet textarea'); if (t2) { t2.focus(); try { t2.setSelectionRange(t2.value.length, t2.value.length); } catch (x) {} } }
      return;
    }
    if (a === 'close') { A.open = false; A.err = ''; return drawSheet(); }
    if (a === 'confirm') {
      A.busy = true; A.err = ''; drawSheet();
      try { A.st = await api.request(A.word, A.reason.trim()); A.word = ''; A.reason = ''; A.open = false; }
      catch (x) { A.err = errMsg(x); }
      A.busy = false; drawSheet(); drawBar(); return;
    }
    if (a === 'cancel') {
      A.busy = true; A.err = ''; drawBar(); if (A.open) drawSheet();
      try { await api.cancel(); A.st = await api.status(); A.flash = t('acc_cancelled'); setTimeout(() => { A.flash = ''; drawBar(); }, 3000); }
      catch (x) { A.err = errMsg(x); if (!A.open) A.flash = A.err; }
      A.busy = false; drawBar(); if (A.open) drawSheet(); return;
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'acc-word') { A.word = e.target.value; const b = document.querySelector('[data-acc="confirm"]'); const w = A.word.trim(); if (b) b.disabled = A.busy || !(w === t('acc_word') || w === 'حذف' || w === 'DELETE'); }
    if (e.target.id === 'acc-reason') A.reason = e.target.value;
  });
  document.addEventListener('click', (e) => { if (e.target.id === 'accsheet') { A.open = false; drawSheet(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && A.open) { A.open = false; drawSheet(); } });

  // ---------- الربط بالتطبيق ----------
  // يتحقق من الطلب عند الدخول، ويُخفي الشريط عند الخروج
  let lastUser = undefined;
  async function onChange() {
    addLinks(); fillPk();
    let u = null; try { u = await S.session(); } catch (e) {}
    const id = u ? (u.id || u.email || 'demo') : null;
    if (id !== lastUser) { lastUser = id; if (id) refresh(); else { A.st = null; A.open = false; drawBar(); drawSheet(); } }
  }
  let pend = false;
  const obs = new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; onChange(); }); });
  const start = () => { const app = document.getElementById('app'); if (app) obs.observe(app, { childList: true, subtree: true }); onChange(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.RafiqAccount = { settingsCard, open: openSheet, refresh };
})();
