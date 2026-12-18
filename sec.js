// v81: عند فتح التطبيق أول مرة — اقتراح تفعيل البصمة وتعيين كلمة سر (مرة واحدة لكل مستخدم، ويمكن تأجيله)
(function () {
  const S = window.RafiqStore, I = S._int, I18 = window.RAFIQ_I18N;
  const AR = {
    sc_title: 'أمّن دخولك في ثوانٍ', sc_sub: 'فعّل طريقة دخول سريعة حتى لا تنتظر رمز البريد في كل مرة.',
    sc_pk_t: 'الدخول بالبصمة أو Face ID', sc_pk_d: 'لمسة واحدة من هذا الجهاز — الأسرع والأكثر أماناً.', sc_pk_b: 'تفعيل البصمة',
    sc_pk_ok: 'تم تفعيل البصمة ✓', sc_pk_err: 'لم يكتمل التفعيل. حاول مرة أخرى أو فعّلها لاحقاً من «حسابي ← الأمان».',
    sc_pw_t: 'كلمة سر', sc_pw_d: 'للدخول من أي جهاز بالبريد وكلمة السر.', sc_pw_ph: '8 أحرف على الأقل', sc_pw_b: 'حفظ كلمة السر', sc_show: 'إظهار',
    sc_pw_ok: 'حُفظت كلمة السر ✓', sc_pw_short: 'كلمة السر 8 أحرف على الأقل', sc_pw_weak: 'كلمة السر ضعيفة أو شائعة، اختر كلمة أطول وأصعب',
    sc_pw_err: 'تعذّر الحفظ، حاول مرة أخرى أو من «حسابي ← الأمان».',
    sc_later: 'لاحقاً', sc_done: 'تم', sc_note: 'يمكنك التغيير في أي وقت من «حسابي ← الأمان».'
  };
  const EN = {
    sc_title: 'Secure your sign-in in seconds', sc_sub: 'Set up a quick way in so you don’t wait for an email code every time.',
    sc_pk_t: 'Fingerprint or Face ID', sc_pk_d: 'One touch on this device — fastest and most secure.', sc_pk_b: 'Enable fingerprint',
    sc_pk_ok: 'Fingerprint enabled ✓', sc_pk_err: 'Setup didn’t finish. Try again, or later from “My account → Security”.',
    sc_pw_t: 'Password', sc_pw_d: 'Sign in from any device with your email and password.', sc_pw_ph: 'At least 8 characters', sc_pw_b: 'Save password', sc_show: 'Show',
    sc_pw_ok: 'Password saved ✓', sc_pw_short: 'Password must be at least 8 characters', sc_pw_weak: 'Password is weak or common — choose a longer, harder one',
    sc_pw_err: 'Couldn’t save. Try again, or from “My account → Security”.',
    sc_later: 'Later', sc_done: 'Done', sc_note: 'You can change this anytime in “My account → Security”.'
  };
  const L = I18.lang === 'en' ? EN : AR;
  const t = (k) => L[k] || k;
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return '1'; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const uid = (o) => (o && o.me && o.me.user_id) || '';
  const key = (o) => 'sc_sec1:' + uid(o);
  const FP = '<svg viewBox="0 0 64 64" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true">'
    + '<path d="M14 24c4-8 11-12 18-12s14 4 18 12"/><path d="M10 34c0-3 .4-5 1.2-7"/><path d="M53 27c.7 2 1 4.4 1 7"/>'
    + '<path d="M19 44c-1.4-3-2-6-2-10 0-8.5 6.7-15 15-15s15 6.5 15 15c0 2.6-.3 5-.8 7"/>'
    + '<path d="M25 51c-1.8-3.5-3-8-3-13 0-6 4.5-10.5 10-10.5S42 32 42 38c0 4.6-.8 8.4-2.3 11.6"/>'
    + '<path d="M32 36v4c0 6-1.4 11-4 15"/><path d="M37 41c0 6.2-1.3 11-3.4 15"/><path d="M46.5 47.5c-.9 3-2.2 5.8-3.8 8.3"/></svg>';
  const LOCK = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3"/></svg>';

  const X = { on: false, busy: false, org: null, el: null, needPk: false, needPw: false, pkOk: false, pwOk: false, pkMsg: '', pwMsg: '', after: null };
  const testMode = () => ls.get('sc_sec_test') === '1';

  function html() {
    const anyOk = X.pkOk || X.pwOk;
    const pk = X.needPk ? `<div class="secopt ${X.pkOk ? 'ok' : ''}">
        <div class="secic">${FP}</div>
        <div class="secbody"><b>${esc(t('sc_pk_t'))}</b><small>${esc(t('sc_pk_d'))}</small>
          ${X.pkOk ? `<p class="secok" role="status">${esc(t('sc_pk_ok'))}</p>` : `<button type="button" class="btn primary" data-sec="pk">${esc(t('sc_pk_b'))}</button>`}
          ${X.pkMsg && !X.pkOk ? `<p class="err small" role="alert">${esc(X.pkMsg)}</p>` : ''}</div></div>` : '';
    const pw = X.needPw ? `<div class="secopt ${X.pwOk ? 'ok' : ''}">
        <div class="secic">${LOCK}</div>
        <div class="secbody"><b>${esc(t('sc_pw_t'))}</b><small>${esc(t('sc_pw_d'))}</small>
          ${X.pwOk ? `<p class="secok" role="status">${esc(t('sc_pw_ok'))}</p>` : `<form data-sec="pwf" class="secpw" novalidate>
            <div class="secpwrow"><input id="secpw" name="pw" type="password" dir="ltr" autocomplete="new-password" minlength="8" placeholder="${esc(t('sc_pw_ph'))}" aria-label="${esc(t('sc_pw_t'))}">
            <button type="button" class="btn ghost small" data-sec="show">${esc(t('sc_show'))}</button></div>
            <button class="btn ${X.needPk && !X.pkOk ? 'secalt' : 'primary'}">${esc(t('sc_pw_b'))}</button></form>`}
          ${X.pwMsg && !X.pwOk ? `<p class="err small" role="alert">${esc(X.pwMsg)}</p>` : ''}</div></div>` : '';
    return `<div class="sheet secsheet" role="dialog" aria-modal="true" aria-labelledby="sec-h">
      <div class="sechead"><span class="secbadge">${FP}</span><h2 id="sec-h">${esc(t('sc_title'))}</h2><p class="muted small">${esc(t('sc_sub'))}</p></div>
      ${pk}${pw}
      <button type="button" class="btn ${anyOk ? 'primary' : 'ghost'}" data-sec="close">${esc(anyOk ? t('sc_done') : t('sc_later'))}</button>
      <p class="muted small secnote">${esc(t('sc_note'))}</p></div>`;
  }
  function draw() {
    if (!X.on) return;
    if (!X.el) {
      X.el = document.createElement('div'); X.el.id = 'secsheet'; X.el.className = 'accsheet noprint';
      X.el.addEventListener('click', onClick); X.el.addEventListener('submit', onSubmit);
      X.el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
      document.body.appendChild(X.el);
    }
    const v = document.getElementById('secpw'), val = v ? v.value : '', typ = v ? v.type : 'password', foc = document.activeElement === v;
    X.el.innerHTML = html();
    const n = document.getElementById('secpw'); if (n) { n.value = val; n.type = typ; if (foc) n.focus(); }
  }
  function close() {
    X.on = false; ls.set(key(X.org), '1'); if (X.el) X.el.remove(); X.el = null;
    const a = X.after; X.after = null; if (a) setTimeout(a, 300);
  }
  async function onClick(e) {
    const b = e.target.closest('[data-sec]'); if (!b || X.busy) return;
    const a = b.dataset.sec;
    if (a === 'close') return close();
    if (a === 'show') { const i = document.getElementById('secpw'); if (i) { i.type = i.type === 'password' ? 'text' : 'password'; i.focus(); } return; }
    if (a === 'pk') {
      X.busy = true; b.disabled = true; X.pkMsg = '';
      try { await S.passkeyRegister(); X.pkOk = true; } catch (x) { X.pkMsg = t('sc_pk_err'); }
      X.busy = false; draw();
    }
  }
  async function onSubmit(e) {
    const f = e.target.closest('form[data-sec="pwf"]'); if (!f) return;
    e.preventDefault(); e.stopPropagation(); if (X.busy) return;
    const pw = String((document.getElementById('secpw') || {}).value || '');
    if (pw.length < 8) { X.pwMsg = t('sc_pw_short'); draw(); const i = document.getElementById('secpw'); if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } return; }
    X.busy = true; X.pwMsg = ''; const btn = f.querySelector('button:not([type=button])'); if (btn) btn.disabled = true;
    try {
      if (I.isDemo) { if (!testMode()) throw new Error('demo'); }
      else await S.setPassword(pw);
      X.pwOk = true; ls.set('sc_haspw', '1');
    } catch (x) {
      const c = String((x && x.code) || '');
      X.pwMsg = /weak_password|pwned/i.test(c) ? t('sc_pw_weak') : t('sc_pw_err');
    }
    X.busy = false; draw();
  }

  // يرجع true إذا ظهرت النافذة (أو ستظهر)، فتؤجَّل الجولة التعريفية حتى تُغلق
  async function maybe(o, after) {
    if (X.on || X.checking || !uid(o)) return false;
    if (ls.get(key(o))) return false;
    if ((I.isDemo || navigator.webdriver) && !testMode()) return false;
    X.checking = true;
    try {
      // v87: لا تتكرر عبر الأجهزة بعد ظهورها مرة
      if (window.RafiqFlags && !testMode() && await window.RafiqFlags.has(o, 'sec1')) { ls.set(key(o), '1'); return false; }
      let needPk = !!(S.passkeySupported && S.passkeySupported()) || (testMode() && ls.get('sc_sec_pk') === '1');
      if (needPk && !I.isDemo) { try { const l = await S.passkeyList(); if (l && l.length) needPk = false; } catch (e) {} }
      const needPw = ls.get('sc_haspw') !== '1';
      if (!needPk && !needPw) { ls.set(key(o), '1'); return false; }
      if (ls.get(key(o))) return false;
      if (window.RafiqFlags && !testMode()) window.RafiqFlags.set(o, 'sec1');
      Object.assign(X, { on: true, org: o, needPk, needPw, pkOk: false, pwOk: false, pkMsg: '', pwMsg: '', after: after || null });
      draw();
      const first = X.el && X.el.querySelector('[data-sec="pk"], #secpw'); if (first && first.id !== 'secpw') first.focus();
      return true;
    } finally { X.checking = false; }
  }
  window.RafiqSec = { maybe, active: () => X.on || !!X.checking, close };
})();
