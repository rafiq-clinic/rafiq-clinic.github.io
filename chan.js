// v50: الدخول بكلمة سر ورقم الجوال، وقناة الإرسال المفضلة للمريض (واتساب / SMS / تيليجرام)
(function () {
  const S = window.RafiqStore, I = S._int, I18 = window.RAFIQ_I18N, cfg = window.RAFIQ_CONFIG || {};
  const AR = {
    pw_title: 'الدخول بكلمة سر', pw_hint: 'ادخل لاحقاً بالبريد أو برقم الجوال مع كلمة السر، دون انتظار رمز. رمز البريد والبصمة يبقيان متاحين.',
    pw_phone: 'رقم الجوال للدخول (اختياري)', pw_phone_ph: '05xxxxxxxx', pw_new: 'كلمة السر الجديدة (8 أحرف على الأقل)',
    pw_save: 'حفظ', pw_saved: 'تم الحفظ ✓', pw_short: 'كلمة السر 8 أحرف على الأقل', pw_bad_phone: 'رقم الجوال غير صحيح', pw_taken: 'هذا الرقم مستخدم في حساب آخر',
    pw_err: 'تعذّر الحفظ، حاول مرة أخرى', pw_weak: 'كلمة السر ضعيفة أو شائعة، اختر كلمة أطول وأصعب', pw_same: 'كلمة السر الجديدة مطابقة للحالية', pw_reauth: 'لأمانك: اخرج ثم ادخل برمز البريد وأعد المحاولة مباشرة', pw_pw_ok: 'حُفظت كلمة السر ✓ لكن تعذّر حفظ الرقم', pw_code: 'رمز الخطأ:', pw_demo: 'غير متاح في النسخة التجريبية', pw_none: 'اكتب رقماً أو كلمة سر على الأقل',
    ch_label: 'قناة إرسال الرسائل لهذا المريض', ch_whatsapp: 'واتساب', ch_sms: 'رسالة SMS', ch_telegram: 'تيليجرام',
    ch_hint_sms: 'يفتح تطبيق الرسائل في جوالك والنص جاهز، وتُحسب الرسالة من باقة شريحتك.',
    ch_hint_wa: 'يفتح واتساب على رقم المريض والنص جاهز.',
    ch_hint_tg_on: 'مربوط بتيليجرام: يُرسل النص تلقائياً بضغطة واحدة ودون رسوم.',
    ch_hint_tg_off: 'غير مربوط بعد: عند أول إرسال يصله رابط واتساب ليربط حسابه بالبوت مرة واحدة.',
    ch_saved: 'تم حفظ القناة ✓', ch_err: 'تعذّر الحفظ', tg_sent: 'أُرسلت عبر تيليجرام ✓', tg_nobot: 'بوت تيليجرام غير مفعّل بعد',
    tg_invite: 'مرحباً، لتصلك مواعيدك وتقاريرك من {org} على تيليجرام دون رسوم افتح الرابط واضغط «ابدأ»:\n{link}',
    sh_wa: 'واتساب', sh_tg: 'تيليجرام', sh_sms: 'رسالة SMS', sh_mail: 'بريد', sh_more: 'تطبيقات أخرى', sh_copy: 'نسخ', sh_copied: 'تم النسخ ✓', sh_subj: 'رابط من العيادة الذكية', sh_via: 'أرسل الرابط عبر:',
    tg_invited: 'المريض غير مربوط بعد: فتحنا واتساب برابط الربط. بعد أن يضغط «ابدأ» أعد الإرسال.', tg_fail: 'تعذّر الإرسال عبر تيليجرام'
  };
  const EN = {
    pw_title: 'Password sign-in', pw_hint: 'Sign in later with your email or mobile number and a password, no code needed. The emailed code and fingerprint still work.',
    pw_phone: 'Mobile number for sign-in (optional)', pw_phone_ph: '05xxxxxxxx', pw_new: 'New password (at least 8 characters)',
    pw_save: 'Save', pw_saved: 'Saved ✓', pw_short: 'The password needs at least 8 characters', pw_bad_phone: 'The mobile number is not valid', pw_taken: 'This number is used by another account',
    pw_err: 'Could not save, please try again', pw_weak: 'The password is too weak or common, choose a longer one', pw_same: 'The new password is the same as the current one', pw_reauth: 'For your security: sign out, sign in with the emailed code and try again right away', pw_pw_ok: 'Password saved ✓ but the number could not be saved', pw_code: 'Error code:', pw_demo: 'Not available in the demo', pw_none: 'Enter a number or a password',
    ch_label: 'Messaging channel for this patient', ch_whatsapp: 'WhatsApp', ch_sms: 'SMS', ch_telegram: 'Telegram',
    ch_hint_sms: 'Opens your phone’s messages app with the text ready; the SMS is billed by your SIM plan.',
    ch_hint_wa: 'Opens WhatsApp on the patient’s number with the text ready.',
    ch_hint_tg_on: 'Linked to Telegram: the text is sent automatically in one tap, free of charge.',
    ch_hint_tg_off: 'Not linked yet: on the first send, a WhatsApp link lets the patient connect to the bot once.',
    ch_saved: 'Channel saved ✓', ch_err: 'Could not save', tg_sent: 'Sent on Telegram ✓', tg_nobot: 'The Telegram bot is not enabled yet',
    tg_invite: 'Hello, to get your appointments and reports from {org} on Telegram, free of charge, open this link and tap “Start”:\n{link}',
    sh_wa: 'WhatsApp', sh_tg: 'Telegram', sh_sms: 'SMS', sh_mail: 'Email', sh_more: 'Other apps', sh_copy: 'Copy', sh_copied: 'Copied ✓', sh_subj: 'A link from Smart Clinic', sh_via: 'Send the link via:',
    tg_invited: 'The patient is not linked yet: WhatsApp opened with the link. Send again after they tap “Start”.', tg_fail: 'Could not send on Telegram'
  };
  const L = I18.lang === 'en' ? EN : AR;
  const t = (k, v) => { let s = L[k] || k; if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FN = (cfg.SUPABASE_URL || '') + '/functions/v1/';
  const hasBot = () => !!cfg.TG_BOT;

  function norm(p) {
    return window.RafiqPhone ? window.RafiqPhone.norm(p) : String(p || '').replace(/\D/g, '');
  }

  // ---------- الدخول بكلمة سر ----------
  async function passwordSignIn(ident, pw) {
    if (I.isDemo) throw new Error('demo');
    const c = await I.client();
    if (ident.includes('@')) {
      const { data, error } = await c.auth.signInWithPassword({ email: ident.trim(), password: pw });
      if (error || !data.user) throw new Error('pw');
      return data.user;
    }
    const r = await fetch(FN + 'phone-login', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + cfg.SUPABASE_ANON_KEY }, body: JSON.stringify({ phone: ident, password: pw }) });
    if (r.status === 429) throw new Error('rate');
    if (!r.ok) throw new Error('pw');
    const s = await r.json();
    const { data, error } = await c.auth.setSession({ access_token: s.access_token, refresh_token: s.refresh_token });
    if (error || !data.user) throw new Error('pw');
    try { localStorage.setItem('sc_haspw', '1'); } catch (e) {}
    return data.user;
  }
  async function setPassword(pw) { const c = await I.client(); const { error } = await c.auth.updateUser({ password: pw }); if (error) { const e = new Error('pwx'); e.code = error.code || error.message || 'unknown'; throw e; } try { localStorage.setItem('sc_haspw', '1'); } catch (e) {} }
  async function getLoginPhone() { if (I.isDemo) return ''; const c = await I.client(); const { data } = await c.from('login_phones').select('phone').maybeSingle(); return data ? data.phone : ''; }
  async function setLoginPhone(ph) {
    const c = await I.client(); const { data: u } = await c.auth.getUser(); if (!u.user) throw new Error('auth');
    if (!ph) { await c.from('login_phones').delete().eq('user_id', u.user.id); return; }
    const { error } = await c.from('login_phones').upsert({ user_id: u.user.id, phone: ph }, { onConflict: 'user_id' });
    if (error) { const e = new Error(error.code === '23505' ? 'taken' : 'phx'); e.code = error.code || error.message || 'unknown'; throw e; }
  }
  Object.assign(S, { passwordSignIn, setPassword, getLoginPhone, setLoginPhone });

  function pwCard() {
    return `<div class="card stack acccard pwcard"><h2>${esc(t('pw_title'))}</h2><p class="small muted">${esc(t('pw_hint'))}</p>
      <form data-ch="pw-form" class="stack" novalidate>
        <label class="field"><span>${esc(t('pw_phone'))}</span><input name="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" placeholder="${esc(window.RafiqPhone ? window.RafiqPhone.ph() : t('pw_phone_ph'))}" id="chphone"></label>
        <label class="field"><span>${esc(t('pw_new'))}</span><input name="pw" type="password" dir="ltr" autocomplete="new-password" minlength="8"></label>
        <button class="btn primary">${esc(t('pw_save'))}</button>
        <p id="chmsg" class="small" role="status"></p>
      </form></div>`;
  }
  async function fillPhone() { const el = document.getElementById('chphone'); if (!el || el.dataset.ld) return; el.dataset.ld = '1'; try { const p = await getLoginPhone(); if (p && !el.value) el.value = '+' + p; } catch (e) {} }

  document.addEventListener('submit', async (e) => {
    const f = e.target.closest && e.target.closest('form[data-ch="pw-form"]'); if (!f) return;
    e.preventDefault(); e.stopPropagation();
    const msg = document.getElementById('chmsg'), say = (k) => { if (msg) msg.textContent = t(k); };
    if (I.isDemo) return say('pw_demo');
    const fd = new FormData(f), pw = String(fd.get('pw') || ''), rawPhone = String(fd.get('phone') || '').trim(), ph = norm(rawPhone);
    if (!pw && !rawPhone) return say('pw_none');
    if (pw && pw.length < 8) return say('pw_short');
    if (rawPhone && !/^[0-9]{8,15}$/.test(ph)) return say('pw_bad_phone');
    const btn = f.querySelector('button'); if (btn) btn.disabled = true; if (msg) msg.textContent = '';
    let pwDone = false;
    try {
      if (pw) { await setPassword(pw); pwDone = true; }
      if (rawPhone) await setLoginPhone(ph);
      f.querySelector('[name="pw"]').value = ''; say('pw_saved');
    } catch (err) {
      const c = String(err && err.code || '');
      if (err && err.message === 'taken') say(pwDone ? 'pw_pw_ok' : 'pw_taken');
      else if (err && err.message === 'pwx') {
        if (/weak_password|pwned/i.test(c)) say('pw_weak'); else if (/same_password/i.test(c)) say('pw_same'); else if (/reauth/i.test(c)) say('pw_reauth');
        else if (msg) msg.textContent = t('pw_err') + ' (' + t('pw_code') + ' ' + c.slice(0, 60) + ')';
      } else if (msg) msg.textContent = (pwDone ? t('pw_pw_ok') : t('pw_err')) + ' (' + t('pw_code') + ' ' + c.slice(0, 60) + ')';
    }
    if (btn) btn.disabled = false;
  }, true);

  // ---------- قناة الإرسال ----------
  const map = {}; // رقم دولي → { ch, linked }
  async function loadMap() {
    if (I.isDemo) return;
    try {
      const c = await I.client();
      const { data } = await c.from('patients').select('phone, contact_channel, telegram_chat_id').not('contact_channel', 'is', null).limit(5000);
      for (const k in map) delete map[k];
      (data || []).forEach(r => { map[norm(r.phone)] = { ch: r.contact_channel, linked: !!r.telegram_chat_id }; });
    } catch (e) {}
  }
  function chOf(n) { const m = map[n]; const c = m && m.ch; return (c === 'telegram' && !hasBot()) ? 'whatsapp' : (c || 'whatsapp'); }
  function url(phone, text) {
    const n = norm(phone), enc = encodeURIComponent(text || ''), ch = chOf(n);
    if (ch === 'sms') return 'sms:+' + n + '?&body=' + enc;
    if (ch === 'telegram') return 'https://tg.send/?p=' + n + '&t=' + enc;
    return 'https://wa.me/' + n + '?text=' + enc;
  }
  function toast(msg) {
    let el = document.getElementById('chtoast');
    if (!el) { el = document.createElement('div'); el.id = 'chtoast'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;inset-inline:16px;bottom:84px;z-index:9999;background:#0F4C47;color:#fff;padding:12px 14px;border-radius:12px;text-align:center;font-size:.95rem;box-shadow:0 6px 24px rgba(0,0,0,.25)'; document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 4200);
  }

  async function tgSend(n, text) {
    if (!hasBot()) return toast(t('tg_nobot'));
    try {
      const c = await I.client(); const { data } = await c.auth.getSession(); const tok = data.session && data.session.access_token;
      const r = await fetch(FN + 'telegram?a=send', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (tok || cfg.SUPABASE_ANON_KEY) }, body: JSON.stringify({ phone: n, text }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { if (map[n]) map[n].linked = true; return toast(t('tg_sent')); }
      if (j.error === 'not_linked') {
        let org = ''; try { const o = await S.myOrg(); org = (o && o.name) || ''; } catch (x) {}
        const link = 'https://t.me/' + cfg.TG_BOT + '?start=' + j.token;
        const inv = t('tg_invite', { org, link });
        window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(inv), '_blank', 'noopener');
        return toast(t('tg_invited'));
      }
      if (j.error === 'no_bot') return toast(t('tg_nobot'));
      toast(t('tg_fail'));
    } catch (e) { toast(t('tg_fail')); }
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="https://tg.send/"]'); if (!a) return;
    e.preventDefault(); e.stopPropagation();
    const q = new URL(a.href).searchParams; tgSend(q.get('p') || '', q.get('t') || '');
  }, true);

  function picker(p) {
    if (!p || !p.phone) return '';
    const n = norm(p.phone), cur = chOf(n), m = map[n] || {};
    const hint = cur === 'sms' ? t('ch_hint_sms') : cur === 'telegram' ? (m.linked ? t('ch_hint_tg_on') : t('ch_hint_tg_off')) : t('ch_hint_wa');
    return `<label class="field chpick"><span>${esc(t('ch_label'))}</span>
      <select data-ch="pick" data-id="${esc(p.id)}" data-n="${esc(n)}">
        <option value="whatsapp" ${cur === 'whatsapp' ? 'selected' : ''}>${esc(t('ch_whatsapp'))}</option>
        <option value="sms" ${cur === 'sms' ? 'selected' : ''}>${esc(t('ch_sms'))}</option>
        ${hasBot() ? `<option value="telegram" ${cur === 'telegram' ? 'selected' : ''}>${esc(t('ch_telegram'))}</option>` : ''}
      </select><small class="muted" id="chhint">${esc(hint)}</small></label>`;
  }
  // يعيد بناء روابط الرسائل المعروضة لرقم معيّن بعد تغيير قناته، دون إعادة رسم الشاشة
  function refreshLinks(n) {
    document.querySelectorAll('a[href]').forEach(a => {
      const h = a.getAttribute('href') || '', text = (/[?&](?:text|body|t)=([^&]*)/.exec(h) || [])[1];
      if (text == null) return;
      const mm = /^https:\/\/wa\.me\/(\d+)\?text=/.exec(h) || /^sms:\+(\d+)\?&body=/.exec(h) || /^https:\/\/tg\.send\/\?p=(\d+)&t=/.exec(h);
      if (mm && mm[1] === n) { a.setAttribute('href', url(n, decodeURIComponent(text))); if (h.startsWith('sms:') || h.includes('tg.send') || a.getAttribute('href').startsWith('sms:')) a.removeAttribute('target'); }
    });
  }
  document.addEventListener('change', async (e) => {
    const s = e.target.closest && e.target.closest('select[data-ch="pick"]'); if (!s) return;
    const n = s.dataset.n, ch = s.value, was = map[n];
    map[n] = { ch, linked: was ? was.linked : false };
    try {
      if (!I.isDemo) { const c = await I.client(); const { error } = await c.from('patients').update({ contact_channel: ch }).eq('id', s.dataset.id); if (error) throw error; }
      refreshLinks(n); toast(t('ch_saved'));
      const h = document.getElementById('chhint'); if (h) h.textContent = ch === 'sms' ? t('ch_hint_sms') : ch === 'telegram' ? (map[n].linked ? t('ch_hint_tg_on') : t('ch_hint_tg_off')) : t('ch_hint_wa');
    } catch (err) { if (was) map[n] = was; else delete map[n]; s.value = was ? was.ch : 'whatsapp'; toast(t('ch_err')); }
  });


  // ---------- v73: أزرار مشاركة موحّدة (واتساب، تيليجرام، SMS، بريد، مشاركة الجهاز، نسخ) ----------
  function share(text, link, o) {
    o = o || {};
    const full = String(text || ''), lk = String(link || ''), ph = o.phone ? norm(o.phone) : '';
    const rest = lk ? full.split(lk).join('').trim() : full;
    const enc = encodeURIComponent;
    const wa = 'https://wa.me/' + ph + '?text=' + enc(full);
    const tg = 'https://t.me/share/url?url=' + enc(lk || full) + (lk && rest ? '&text=' + enc(rest) : '');
    const sms = 'sms:' + (ph ? '+' + ph : '') + '?&body=' + enc(full);
    const mail = 'mailto:?subject=' + enc(o.subject || t('sh_subj')) + '&body=' + enc(full);
    const nat = typeof navigator !== 'undefined' && !!navigator.share;
    const b = (cls, href, lbl) => `<a class="btn small ${cls}" href="${esc(href)}" target="_blank" rel="noopener" data-sh="1">${esc(lbl)}</a>`;
    return `<div class="shrow">${o.label === false ? '' : `<span class="small muted">${esc(t('sh_via'))}</span>`}<div class="btnrow wrap start">
      ${b('wa', wa, t('sh_wa'))}${b('tg', tg, t('sh_tg'))}${b('sms', sms, t('sh_sms'))}${b('mail', mail, t('sh_mail'))}
      ${nat ? `<button type="button" class="btn small" data-sh-native="1" data-t="${esc(rest || full)}" data-u="${esc(lk)}">${esc(t('sh_more'))}</button>` : ''}
      ${o.copy === false ? '' : `<button type="button" class="btn small" data-sh-copy="${esc(lk || full)}">${esc(t('sh_copy'))}</button>`}
    </div></div>`;
  }
  document.addEventListener('click', async (e) => {
    const n = e.target.closest && e.target.closest('[data-sh-native]');
    if (n) { e.preventDefault(); e.stopPropagation(); try { const d = { text: n.dataset.t }; if (n.dataset.u) d.url = n.dataset.u; await navigator.share(d); } catch (x) {} return; }
    const c = e.target.closest && e.target.closest('[data-sh-copy]');
    if (c) {
      e.preventDefault(); e.stopPropagation(); const v = c.dataset.shCopy;
      try { await navigator.clipboard.writeText(v); } catch (x) { try { const i = document.createElement('textarea'); i.value = v; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); } catch (y) {} }
      const was = c.textContent; c.textContent = t('sh_copied'); setTimeout(() => { c.textContent = was; }, 1500);
    }
  }, true);

  // تحميل الخريطة بعد تسجيل الدخول، وتعبئة رقم الجوال عند فتح بطاقة كلمة السر
  let loaded = false;
  const obs = new MutationObserver(() => { fillPhone(); const inApp = !!document.querySelector('.shell'); if (inApp && !loaded) { loaded = true; loadMap(); } else if (!inApp) loaded = false; });
  const start = () => { const app = document.getElementById('app'); if (app) obs.observe(app, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.RafiqChan = { url, picker, pwCard, norm, reload: loadMap, share };
})();
