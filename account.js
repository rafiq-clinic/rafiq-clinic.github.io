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
    pk_err: 'تعذّر تفعيل البصمة. تأكد أن جهازك يدعمها وأنك تفتح الموقع من smartclinichq.com ثم حاول مرة أخرى.', pk_rm: 'إزالة هذا الجهاز من الدخول بالبصمة؟'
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
    pk_err: 'Could not enable it. Make sure your device supports it and that you opened the site from smartclinichq.com, then try again.', pk_rm: 'Remove this device from fingerprint sign-in?'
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
  const A = { st: null, open: false, busy: false, err: '', word: '', reason: '', flash: '' };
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
  function sheetHtml() {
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
    return `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="acc-h">
      <h2 id="acc-h">${esc(st.pending ? t('acc_title') : t('acc_delete'))}</h2>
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
  async function openSheet() { A.open = true; A.err = ''; A.word = ''; drawSheet(); await refresh(); }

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
  function settingsCard() {
    return pkCard() + `<div class="card stack acccard"><h2>${esc(t('acc_delete'))}</h2><p class="small muted">${esc(t('acc_card_hint'))}</p>
      <button type="button" class="btn danger" data-acc="open">${esc(t('acc_delete'))}</button></div>`;
  }

  // زر «حسابي» بجانب كل زر «تسجيل الخروج» (يظهر في كل الشاشات للطبيب والاستقبال والمالك)
  function addLinks() {
    document.querySelectorAll('#app [data-act="logout"]').forEach(b => {
      const p = b.previousElementSibling;
      if (p && p.dataset && p.dataset.acc === 'open') return;
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'btn ghost small accbtn'; x.dataset.acc = 'open'; x.textContent = t('acc_btn');
      b.parentNode.insertBefore(x, b);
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
    if (a === 'open') { e.preventDefault(); return openSheet(); }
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
