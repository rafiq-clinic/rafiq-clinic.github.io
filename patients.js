// المرضى وملف المريض: البحث، التنبيهات الطبية، الشكوى، التاريخ المرضي، الأشعة، ملاحظات الجلسات
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const showPhone = (p) => { const s = /^[1-9]\d{9,14}$/.test(String(p || '')) ? '+' + p : (p || ''); return s ? '\u2066' + s + '\u2069' : ''; }; // v64: عزل الرقم كي لا تنقلب علامة + في الواجهة العربية
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fDate = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const fDT = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  const P = { q: '', ai: false, aiSum: '', adding: false, addErr: '', addBusy: false, list: null, data: null, loading: false, err: '', upl: false, noteOpen: false, noteBusy: false, kind: 'xray',
    cnOpen: false, cnTpls: null, cnSel: 0, cnLang: window.RAFIQ_I18N.lang, cnBusy: false, csOpen: false, csTpls: null, csBusy: false, evFor: null, portal: null, resetAsk: false, scribe: false, scribeCat: null, scribeMsg: '' };
  const EVENTS = L.cs_events;
  const G = () => window.RafiqGrowth;

  const ALERT_LABEL = L.alert_label;

  // ---------- أدوات عامة (تُستخدم أيضاً من شاشة المواعيد) ----------
  function intlPhone(p) {
    return window.RafiqPhone.norm(p);
  }
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  function portalLink(token) { return base() + 'portal.html?k=' + encodeURIComponent(token); }
  // نص بلغة معيّنة (لرسائل المريض بلغة الإقرار)
  const tIn = (lang, k, v) => { const X = window.RAFIQ_I18N.pack(lang || 'ar'); let s = X[k] != null ? X[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  // قوالب الحالات بلغة الواجهة، وإن لم توجد فكل القوالب
  const csTp = () => { const all = P.csTpls || [], mine = all.filter(x => (x.lang || 'ar') === window.RAFIQ_I18N.lang); return mine.length ? mine : all; };
  function signLink(token, lang) { return base() + 'sign.html?t=' + encodeURIComponent(token) + '&lang=' + (lang || 'ar'); }
  const cnTp = () => (P.cnTpls || []).filter(x => (x.lang || 'ar') === P.cnLang);
  const LANGS = { ar: 'العربية', en: 'English' };
  function intakeLink(token) { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'intake.html?t=' + encodeURIComponent(token); }
  function waIntake(appt, org) {
    const p = appt.patients || {};
    const when = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(appt.starts_at));
    const msg = t('wa_msg', { name: (p.full_name || '').split(' ')[0], org: org.name, when, link: intakeLink(appt.public_token) });
    return window.RafiqChan.url(p.phone, msg);
  }

  // v46: الاستبيان الصحي برابط المريض نفسه (لمن أُضيف يدوياً أو لتحديث بياناته بلا موعد)
  function intakeLinkP(p, org) { return base() + 'intake.html?p=' + encodeURIComponent(p.intake_token) + (org.me && org.me.department_id ? '&d=' + encodeURIComponent(org.me.department_id) : ''); }
  function waIntakeP(p, org) { return window.RafiqChan.url(p.phone, t('wa_intake_p', { name: (p.full_name || '').split(' ')[0], org: org.name, link: intakeLinkP(p, org) })); }

  // رابط حجز العيادة للمريض عبر واتساب (حجز جديد، أو بديل بعد إلغاء الموعد)
  function waBook(patient, org, rebook) {
    const p = patient || {};
    const msg = t(rebook ? 'wa_rebook' : 'wa_book', { name: (p.full_name || '').split(' ')[0], org: org.name, link: base() + 'book.html?s=' + encodeURIComponent(org.booking_slug) });
    return window.RafiqChan.url(p.phone, msg);
  }

  function latest(intakes, key) { return (intakes || []).find(i => i.answers && i.answers[key]); }
  function alertsOf(intakes) {
    const h = latest(intakes, 'history'); if (!h) return null;
    const x = h.answers.history, out = [];
    Object.keys(ALERT_LABEL).forEach(k => { if (x[k]) out.push(k === 'allergy' && x.allergy_text ? ALERT_LABEL[k] + ': ' + x.allergy_text : ALERT_LABEL[k]); });
    return { list: out, meds: x.meds, at: h.created_at };
  }
  function complaintText(c) {
    if (!c) return '';
    if (c.text != null && c.has_pain == null) return [c.text, c.duration && t('cp_since', { d: L.durations[c.duration] })].filter(Boolean).join(' — ');
    if (c.has_pain) return [
      t('cp_pain') + (c.severity ? ' ' + t('cp_sev', { n: c.severity }) : ''),
      c.area && L.areas[c.area], c.duration && t('cp_since', { d: L.durations[c.duration] }),
      (c.triggers || []).length && t('cp_worse', { x: c.triggers.map(k => L.triggers[k]).join(L.sep) }),
      c.swelling === true ? t('cp_swell') : c.swelling === false ? t('cp_no_swell') : ''
    ].filter(Boolean).join(' — ');
    return c.reason ? t('cp_no_pain') + ' — ' + L.reasons[c.reason] : t('cp_no_pain');
  }

  // ضغط الصور الكبيرة قبل الرفع (أقصى ٢٤٠٠ بكسل)
  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 900 * 1024) return file;
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    const k = Math.min(1, 2400 / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(img.src);
    return await new Promise(res => cv.toBlob(b => res(b || file), 'image/jpeg', 0.88));
  }

  // ---------- المساعد الصوتي (إضافة مدفوعة؛ تُفتح تلقائياً عند تفعيلها من إدارة المنصة) ----------
  // v47: كاتب الجلسة الذكي — يستمع للحوار، ثم يرتّب النص في حقول ملاحظة الزيارة ليراجعها الطبيب قبل الحفظ
  const SCI = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  function scribeAllowed(c) {
    const V = window.RafiqVoice, o = (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || {};
    return !!(V && V.supported) && !!(o.me && (o.me.roles || []).includes('doctor')) && !!(c.active || o.platform_admin);
  }
  function scribeView() {
    const c = P.scribeCat || { active: false, plans: [], trial_sessions: 0 };
    const plans = Array.isArray(c.plans) ? c.plans : [];
    const per = (p) => t(p.period === 'year' ? 'sc_per_year' : 'sc_per_month');
    const can = scribeAllowed(c), sc = P.sc || (P.sc = { st: 'idle', text: '', err: '', consent: false, t0: 0 });
    const noSR = !(window.RafiqVoice && window.RafiqVoice.supported);
    let work = '';
    if (can) {
      if (sc.st === 'rec') work = `<div class="sclive" id="sc-live" aria-live="polite"><span id="sc-final">${esc(sc.text)}</span> <i id="sc-interim"></i></div>
          <p class="small muted"><span class="recdot" aria-hidden="true"></span> ${esc(t('sc_rec'))}</p>
          <div class="btnrow wrap start"><button type="button" class="btn ok" data-act="p-sc-stop">${esc(t('sc_stop'))}</button><button type="button" class="btn ghost" data-act="p-sc-cancel">${esc(t('sc_cancel'))}</button></div>`;
      else if (sc.st === 'busy') work = `<p class="note small" role="status">${esc(t('sc_working'))}</p>`;
      else work = `${sc.err ? `<p class="err" role="alert">${esc(sc.err)}</p>` : ''}
          <label class="check"><input type="checkbox" data-act="p-sc-consent" ${sc.consent ? 'checked' : ''}><span>${esc(t('sc_consent'))}</span></label>
          <button type="button" class="btn ok block" data-act="p-sc-start" ${sc.consent ? '' : 'disabled'}>${SCI} ${esc(t('sc_begin'))}</button>
          <p class="small muted">${esc(t('sc_privacy'))}</p>
          ${!c.active ? `<p class="small muted2">${esc(t('sc_admin_test'))}</p>` : (c.trial_sessions ? `<p class="small">${esc(t('sc_trial', { n: c.trial_sessions }))}</p>` : '')}`;
    }
    return `<button class="scribebtn ${can ? 'live' : ''}" data-act="p-scribe" aria-expanded="${P.scribe || sc.st !== 'idle' ? 'true' : 'false'}"><span class="mic" aria-hidden="true">${SCI}</span><span>${esc(t('sc_btn'))}</span>${can ? '' : `<span class="soon">${esc(t('sc_soon'))}</span>`}</button>
      ${P.scribe || sc.st !== 'idle' ? `<div class="scribeinfo">
        <b>${esc(t('sc_title'))}</b>
        ${can ? work : `<ul>${['sc_f1', 'sc_f2', 'sc_f3', 'sc_f4'].map(k => `<li>${esc(t(k))}</li>`).join('')}</ul>
        <h3 class="sc_h">${esc(t('sc_prices'))}</h3>
        ${plans.length ? `<div class="plans">${plans.map(p => `<div class="plan"><b>${esc(p.name)}</b><span class="pr">${esc(p.price)} ${esc(!p.currency || p.currency === 'SAR' ? t('cur_sar') : p.currency)}</span><small>${esc(per(p))}${p.sessions ? ' · ' + esc(t('sc_sessions', { n: p.sessions })) : ''}</small></div>`).join('')}</div>`
          : `<p class="small muted">${esc(t('sc_prices_soon'))}</p>`}
        ${c.trial_sessions ? `<p class="small">${esc(t('sc_trial', { n: c.trial_sessions }))}</p>` : ''}
        <p class="small muted">${esc(noSR && c.active ? t('sc_nosr') : t('sc_note'))}</p>`}
      </div>` : ''}`;
  }
  function scribeStop(silent) { if (P.scCtl) { const c = P.scCtl; P.scCtl = null; try { c.stop(); } catch (e) {} } if (!silent && P.sc) P.sc.st = 'idle'; }
  function scribeStart(ctx) {
    const sc = P.sc; if (!sc || !window.RafiqVoice) return;
    if (window.RafiqVoice.stopDictation) window.RafiqVoice.stopDictation();
    sc.st = 'rec'; sc.text = ''; sc.err = ''; sc.t0 = Date.now(); ctx.rerender();
    P.scCtl = window.RafiqVoice.listen({
      onFinal: (s) => { sc.text += (sc.text ? ' ' : '') + s; const f = document.getElementById('sc-final'), b = document.getElementById('sc-live'); if (f) f.textContent = sc.text; if (b) b.scrollTop = b.scrollHeight; },
      onInterim: (s) => { const el = document.getElementById('sc-interim'); if (el) el.textContent = s; },
      onState: (on) => { if (!on && sc.st === 'rec' && P.scCtl) { P.scCtl = null; scribeFinish(ctx); } },
      onError: (c) => { P.scCtl = null; sc.st = 'idle'; sc.err = t(c === 'denied' ? 'sc_e_mic' : c === 'nomic' ? 'sc_e_nomic' : c === 'net' ? 'sc_e_net' : 'sc_e_other'); ctx.rerender(); }
    });
  }
  async function scribeFinish(ctx) {
    const sc = P.sc; if (!sc) return;
    scribeStop(true);
    const text = sc.text.trim();
    if (text.length < 25) { sc.st = 'idle'; sc.err = t('sc_e_short'); return ctx.rerender(); }
    sc.st = 'busy'; ctx.rerender();
    try {
      const o = (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || {};
      const r = await store.aiScribe(text.slice(0, 12000), ((o.departments || [])[0] || {}).specialty || '');
      const d = {}; ['complaint', 'findings', 'plan', 'note_for_patient', 'next_session_note'].forEach(k => { if (r && typeof r[k] === 'string' && r[k].trim()) d[k] = r[k].trim(); });
      if (!Object.keys(d).length) throw new Error('empty');
      P.noteDraft = d; P.noteOpen = true; sc.st = 'idle'; sc.text = ''; P.scribe = false;
      if ((P.scribeCat || {}).active && store.addonConsume) store.addonConsume('scribe').catch(() => {});
      ctx.rerender();
      const f = document.querySelector('form.note-form'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (e) {
      sc.st = 'idle'; sc.err = t(e.message === 'ai_limit' ? 'sc_e_limit' : 'sc_e_ai'); ctx.rerender();
    }
  }

  // ---------- رابط بوابة المريض ----------
  function portalView(d, org) {
    if (!P.portal) return '';
    const first = (d.patient.full_name || '').split(' ')[0];
    const wa = window.RafiqChan.url(d.patient.phone, t('wa_portal', { name: first, org: org.name, link: portalLink(P.portal) }));
    return `<section class="card portalcard">
      <div class="shead"><h2>${esc(t('pt_title'))}</h2></div>
      <p class="small muted">${esc(t('pt_desc'))}</p>
      ${window.RafiqChan ? window.RafiqChan.picker(d.patient) : ''}
      <div class="btnrow wrap start">
        <a class="btn small wa" href="${esc(wa)}" target="_blank" rel="noopener">${esc(t('pt_send'))}</a>
        <button class="btn small ${P.resetAsk ? 'danger' : 'ghost'}" data-act="p-portal-reset">${esc(P.resetAsk ? t('pt_reset_confirm') : t('pt_reset'))}</button>
      </div>
      ${P.resetAsk ? `<p class="small muted2">${esc(t('pt_reset_hint'))}</p>` : ''}
    </section>`;
  }

  // ---------- الإقرارات ----------
  function consentsView(d, org) {
    const tp = cnTp(), cur = tp[P.cnSel] || {};
    const first = (d.patient.full_name || '').split(' ')[0];
    return `<section class="card" id="sec-consents">
      <div class="shead"><h2>${esc(t('cn_title'))}</h2>${!P.cnOpen ? `<button class="btn link small" data-act="p-cn-open">${esc(t('cn_new'))}</button>` : ''}</div>
      ${P.cnOpen ? (P.cnTpls === null ? `<p class="muted small">${esc(t('loading'))}</p>` : `<form data-act="p-cn" class="stack note-form">
        <label class="field"><span>${esc(t('cn_lang'))}</span><select name="lang" data-act="p-cn-lang">${Object.keys(LANGS).map(l => `<option value="${l}" ${P.cnLang === l ? 'selected' : ''}>${LANGS[l]}</option>`).join('')}</select></label>
        <label class="field"><span>${esc(t('cn_proc'))}</span><select name="tpl" data-act="p-cn-tpl">${tp.map((x, i) => `<option value="${i}" ${i === P.cnSel ? 'selected' : ''}>${esc(x.procedure_name)}</option>`).join('')}<option value="-1" ${P.cnSel === -1 ? 'selected' : ''}>${esc(t('cn_custom'))}</option></select></label>
        ${P.cnSel === -1 ? `<label class="field"><span>${esc(t('cn_proc_name'))}</span><input name="pname" required></label>` : ''}
        <label class="field"><span>${esc(t('cn_tooth'))}</span><input name="tooth" inputmode="numeric" placeholder="${esc(t('cn_tooth_ph'))}"></label>
        <label class="field"><span>${esc(t('cn_body'))}</span><textarea name="body" rows="7" required lang="${P.cnLang}" dir="${P.cnLang === 'ar' ? 'rtl' : 'ltr'}">${esc(P.cnSel === -1 ? '' : cur.body || '')}</textarea></label>
        <p class="small muted">${esc(t('cn_review'))}</p>
        <div class="btnrow"><button class="btn primary" ${P.cnBusy ? 'disabled' : ''}>${esc(P.cnBusy ? t('saving') : t('cn_create'))}</button><button type="button" class="btn" data-act="p-cn-close">${esc(t('back'))}</button></div>
      </form>`) : ''}
      ${d.consents.length ? d.consents.map(c => {
        const dead = !c.signed_at && ((c.sign_expires_at && new Date(c.sign_expires_at) < new Date()) || c.sign_attempts >= 5);
        const wa = window.RafiqChan.url(d.patient.phone, tIn(c.lang, 'wa_sign', { name: first, org: org.name, proc: c.procedure_name, link: signLink(c.sign_token, c.lang) }));
        return `<div class="cnitem">
          <div class="cnhead"><b>${esc(c.procedure_name)}${c.tooth ? ' · ' + esc(t('tooth_n', { n: c.tooth })) : ''}</b>
            <span class="pill ${c.signed_at ? 'ok' : dead ? 'dead' : 'pend'}">${esc(c.signed_at ? t('cn_signed') : dead ? t('cn_expired') : t('cn_pending'))}</span></div>
          <p class="small muted">${esc(c.doc_no || '')} · ${esc(fDT.format(new Date(c.signed_at || c.created_at)))}${c.signer_name ? ' · ' + esc(c.signer_name) : ''}</p>
          <div class="btnrow wrap">${c.signed_at
            ? `<a class="btn small" href="consent-print.html?id=${encodeURIComponent(c.id)}&lang=${esc(c.lang || 'ar')}" target="_blank" rel="noopener">${esc(t('cn_print'))}</a>`
            : dead ? `<button class="btn small" data-act="p-cn-renew" data-id="${esc(c.id)}">${esc(t('cn_renew'))}</button>`
            : `<a class="btn small wa" href="${esc(wa)}" target="_blank" rel="noopener">${esc(t('cn_send_wa'))}</a>
               <a class="btn small" href="${esc(signLink(c.sign_token, c.lang))}" target="_blank" rel="noopener">${esc(t('cn_sign_here'))}</a>`}</div>
        </div>`; }).join('') : (!P.cnOpen ? `<p class="muted small">${esc(t('cn_none'))}</p>` : '')}
    </section>`;
  }

  // ---------- تتبع الحالات ----------
  function casesView(d) {
    const tp = csTp();
    return `<section class="card" id="sec-cases">
      <div class="shead"><h2>${esc(t('cs_title'))}</h2>${!P.csOpen ? `<button class="btn link small" data-act="p-cs-open">${esc(t('cs_new'))}</button>` : ''}</div>
      ${P.csOpen ? (P.csTpls === null ? `<p class="muted small">${esc(t('loading'))}</p>` : `<form data-act="p-cs" class="stack note-form">
        <label class="field"><span>${esc(t('cs_type'))}</span><select name="tpl">${tp.map((x, i) => `<option value="${i}">${esc(x.name)} (${x.steps.length})</option>`).join('')}</select></label>
        <label class="field"><span>${esc(t('cn_tooth'))}</span><input name="tooth" inputmode="numeric" placeholder="${esc(t('cn_tooth_ph'))}"></label>
        <label class="check"><input type="checkbox" name="shared" checked><span>${esc(t('cs_share'))}</span></label>
        <div class="btnrow"><button class="btn primary" ${P.csBusy ? 'disabled' : ''}>${esc(P.csBusy ? t('saving') : t('cs_create'))}</button><button type="button" class="btn" data-act="p-cs-close">${esc(t('back'))}</button></div>
      </form>`) : ''}
      ${d.cases.length ? d.cases.map(cs => {
        const steps = cs.case_steps || [];
        const curId = (steps.find(x => x.kind === 'step' && x.status !== 'done') || {}).id;
        const done = steps.filter(x => x.kind === 'step' && x.status === 'done').length, total = steps.filter(x => x.kind === 'step').length;
        return `<div class="case">
          <div class="cnhead"><b>${esc(cs.title)}${cs.tooth ? ' · ' + esc(t('tooth_n', { n: cs.tooth })) : ''}</b><span class="small muted">${done}/${total}</span></div>
          <button class="sharebtn ${cs.shared_with_patient ? 'on' : ''}" data-act="p-cs-share" data-case="${esc(cs.id)}" aria-pressed="${cs.shared_with_patient}">${esc(cs.shared_with_patient ? t('cs_shared_on') : t('cs_shared_off'))}</button>
          <ol class="tl">${steps.map(st => {
            const cls = st.kind === 'event' ? 'ev' : st.status === 'done' ? 'done' : st.id === curId ? 'cur' : '';
            const when = st.done_at ? fDate.format(new Date(st.done_at)) : st.due_date ? t('cs_due', { d: fDate.format(new Date(st.due_date + 'T12:00')) }) : '';
            return `<li class="${cls}"><span class="dot" aria-hidden="true"></span><div class="tlb">
              <b>${esc(st.title)}</b>${when ? `<small>${esc(when)}</small>` : ''}${st.note ? `<small>${esc(st.note)}</small>` : ''}</div>
              ${st.kind === 'step' ? `<button class="btn small ${st.status === 'done' ? 'ghost' : st.id === curId ? 'ok' : ''}" data-act="p-step" data-case="${esc(cs.id)}" data-step="${esc(st.id)}" data-done="${st.status === 'done' ? '0' : '1'}">${esc(st.status === 'done' ? t('cs_undo') : t('cs_done'))}</button>` : ''}</li>`;
          }).join('')}</ol>
          ${P.evFor === cs.id ? `<form data-act="p-ev" data-case="${esc(cs.id)}" class="stack note-form evform">
            <label class="field"><span>${esc(t('cs_ev_type'))}</span><select name="title">${EVENTS.map(e => `<option>${esc(e)}</option>`).join('')}</select></label>
            <label class="field"><span>${esc(t('cs_ev_note'))}</span><textarea name="note" rows="2"></textarea></label>
            <label class="check"><input type="checkbox" name="asstep"><span>${esc(t('cs_ev_asstep'))}</span></label>
            <div class="btnrow"><button class="btn primary">${esc(t('save'))}</button><button type="button" class="btn" data-act="p-ev-close">${esc(t('back'))}</button></div>
          </form>` : `<button class="btn link small danger" data-act="p-ev-open" data-case="${esc(cs.id)}">${esc(t('cs_add_event'))}</button>`}
        </div>`; }).join('') : (!P.csOpen ? `<p class="muted small">${esc(t('cs_none'))}</p>` : '')}
    </section>`;
  }

  // ---------- العرض ----------
  function viewList() {
    let body;
    if (P.list === null) body = `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;
    else if (!P.list.length) body = `<div class="card empty">${esc(t('no_patients'))}</div>`;
    else body = `<div class="card list">${P.list.map(p => `
      <button class="prow${P.data && P.data.patient && P.data.patient.id === p.id ? ' on' : ''}" data-act="p-open" data-id="${esc(p.id)}">
        <span class="av">${esc((p.full_name || '?').trim().charAt(0))}</span>
        <span class="pw"><b>${esc(p.full_name)}${p.blocked_at ? ` <span class="pill bad">⛔ ${esc(t('bk_short'))}</span>` : ''}</b><small dir="ltr">${esc(showPhone(p.phone))}</small></span>
        <small class="fno">${esc(t('file_no', { n: p.file_no }))}${p.legacy_no ? ' · ' + esc(t('nbx_old', { n: p.legacy_no })) : ''}</small>
      </button>`).join('')}</div>`;
    return `<h1>${esc(t('m_patients_title'))}</h1>
      ${P.adding ? `<form data-act="p-add-save" class="card stack pm-add" data-noguard>
        <h2>${esc(t('pm_new'))}</h2>
        <label class="field"><span>${esc(t('pm_name'))}</span><input name="full_name" required maxlength="120" autocomplete="off" value="${esc((P.addForm || {}).full_name || '')}"></label>
        <label class="field"><span>${esc(t('pm_phone'))}</span><input name="phone" required inputmode="tel" dir="ltr" maxlength="20" autocomplete="off" value="${esc((P.addForm || {}).phone || '')}"></label>
        <div class="row2"><label class="field"><span>${esc(t('pm_sex'))}</span><select name="sex"><option value="">—</option><option value="m" ${(P.addForm || {}).sex === 'm' ? 'selected' : ''}>${esc(t('pm_male'))}</option><option value="f" ${(P.addForm || {}).sex === 'f' ? 'selected' : ''}>${esc(t('pm_female'))}</option></select></label>
        <label class="field"><span>${esc(t('pm_birth'))}</span><input name="birth_year" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" dir="ltr" placeholder="1985" value="${esc((P.addForm || {}).birth_year || '')}"></label></div>
        <label class="field"><span>${esc(t('nbx_legacy'))}</span><input name="legacy_no" maxlength="40" dir="auto" autocomplete="off" value="${esc((P.addForm || {}).legacy_no || '')}"></label>
        ${P.addErr ? `<p class="err" role="alert">${esc(P.addErr)}</p>` : ''}
        <div class="btnrow start"><button class="btn primary" ${P.addBusy ? 'disabled' : ''}>${esc(t('pm_save'))}</button>
          <button type="button" class="btn ghost" data-act="p-add-cancel">${esc(t('pm_cancel'))}</button></div>
      </form>` : `<div class="btnrow start"><button type="button" class="btn primary small" data-act="p-add-open">+ ${esc(t('pm_new'))}</button></div>`}
      <form data-act="p-search" class="search" role="search"><input name="q" type="search" value="${esc(P.q)}" placeholder="${esc(P.ai ? t('ai_ph') : t('search_ph'))}" aria-label="${esc(P.ai ? t('ai_ph') : t('search_ph'))}">
        <button type="button" class="chip ${P.ai ? 'sel' : ''}" data-act="p-ai" aria-pressed="${P.ai ? 'true' : 'false'}" title="${esc(t('ai_hint'))}">✨ ${esc(t('ai_search'))}</button></form>
      ${P.ai && P.aiSum ? `<p class="aisum small" role="status">✨ ${esc(t('ai_understood'))}: ${esc(P.aiSum)}</p>` : ''}
      ${P.ai && !P.q.trim() ? `<p class="muted small">${esc(t('ai_hint'))}</p>` : ''}
      ${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}${body}`;
  }

  // بيانات إضافية مخصّصة (اسم الحقل + القيمة)
  function extrasCard(d) {
    const ex = P.extras;
    if (ex === null || ex === undefined) return '';
    return `<section class="card"><div class="shead"><h2>${esc(t('ex_title'))}</h2>${!P.exOpen ? `<button class="btn link small" data-act="p-ex-open">${esc(t('ex_add'))}</button>` : ''}</div>
      ${ex.length ? ex.map(x => `<div class="kv"><span>${esc(x.label)}</span><b>${esc(x.value)} <button class="btn link small danger" data-act="p-ex-del" data-id="${esc(x.id)}" aria-label="${esc(t('ex_del'))}">✕</button></b></div>`).join('') : (P.exOpen ? '' : `<p class="muted small">${esc(t('ex_none'))}</p>`)}
      ${P.exOpen ? `<form data-act="p-ex" class="stack note-form">
        <label class="field"><span>${esc(t('ex_label'))}</span><input name="label" maxlength="60" required placeholder="${esc(t('ex_label_ph'))}"></label>
        <label class="field"><span>${esc(t('ex_value'))}</span><input name="value" maxlength="500" required></label>
        <div class="btnrow"><button class="btn primary">${esc(t('save'))}</button><button type="button" class="btn" data-act="p-ex-close">${esc(t('back'))}</button></div>
      </form>` : ''}
    </section>`;
  }

  function viewFile(org) {
    const d = P.data;
    if (!d) return `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}`;
    const p = d.patient, al = alertsOf(d.intakes), cmp = latest(d.intakes, 'complaint');
    const age = p.birth_year ? t('age_years', { n: new Date().getFullYear() - p.birth_year }) : '';
    const hist = latest(d.intakes, 'history');
    const med = (org.me.roles || []).includes('doctor');
    return `
    <section class="phead card">
      <span class="av big">${esc((p.full_name || '?').trim().charAt(0))}</span>
      <div><h1>${esc(p.full_name)}</h1><p class="muted">${esc(age)}<span dir="ltr">${esc(showPhone(p.phone))}</span> · ${esc(t('file_no', { n: p.file_no }))}${p.legacy_no ? ' · <b>' + esc(t('nbx_old', { n: p.legacy_no })) + '</b>' : ''}
        <button type="button" class="btn link small" data-act="p-legacy-edit">${esc(t(p.legacy_no ? 'nbx_edit' : 'nbx_add'))}</button></p>
        ${P.legacyEdit ? `<form data-act="p-legacy-save" class="btnrow start nbxedit" data-noguard><input name="legacy_no" maxlength="40" dir="auto" aria-label="${esc(t('nbx_legacy'))}" placeholder="${esc(t('nbx_legacy'))}" value="${esc(p.legacy_no || '')}"><button class="btn small primary">${esc(t('pm_save'))}</button><button type="button" class="btn small ghost" data-act="p-legacy-edit">${esc(t('pm_cancel'))}</button></form>${P.legacyErr ? `<p class="err small" role="alert">${esc(P.legacyErr)}</p>` : ''}` : ''}</div>
    </section>
    ${window.RafiqMods ? window.RafiqMods.notesCard(d) : ''}
    ${window.RafiqChart ? window.RafiqChart.card(d, org) : ''}
    ${window.RafiqPacks ? window.RafiqPacks.card(d, org) : ''}
    ${extrasCard(d)}
    ${p.phone ? `<div class="btnrow wrap start">${P.rev && P.rev.pid === p.id && P.rev.link ? `<a class="btn small wa" href="${esc(window.RafiqChan.url(p.phone, t('wa_review', { org: org.name, name: (p.full_name || '').split(' ')[0], link: P.rev.link })))}" target="_blank" rel="noopener">${esc(t('rv_send_wa'))}</a><button type="button" class="btn small ghost" data-act="p-rev-copy" data-v="${esc(P.rev.link)}">${esc(P.copied === 'rev' ? t('copied') : t('rv_copy'))}</button>` : `<button type="button" class="btn small" data-act="p-revreq" data-id="${esc(p.id)}" ${P.rev && P.rev.pid === p.id && P.rev.busy ? 'disabled' : ''}>⭐ ${esc(t('rv_ask'))}</button>`}${P.rev && P.rev.pid === p.id && P.rev.err ? `<small class="err" role="alert">${esc(P.rev.err)}</small>` : ''}</div>` : ''}
    ${p.phone && (org.booking_slug || p.intake_token) ? `<div class="btnrow wrap start">${org.booking_slug ? `<a class="btn small wa" href="${esc(waBook(p, org, false))}" target="_blank" rel="noopener">${esc(t('send_book'))}</a>` : ''}${p.intake_token ? `<a class="btn small wa" href="${esc(waIntakeP(p, org))}" target="_blank" rel="noopener">${esc(t('send_intake'))}</a><button type="button" class="btn small ghost" data-act="p-intake-copy" data-v="${esc(intakeLinkP(p, org))}">${esc(P.copied === 'intake' ? t('copied') : t('copy_intake'))}</button>` : ''}</div>` : ''}
    ${window.RafiqMore ? window.RafiqMore.blockCard(d, org) : ''}
    ${window.RafiqLink ? window.RafiqLink.phone2Card(d) : ''}
    ${window.RafiqCompany ? window.RafiqCompany.historyCard(d) : ''}
    ${window.RafiqLab ? window.RafiqLab.patientCard(d) : ''}
    ${G() ? G().caseFileBtn(d, org) : ''}
    ${window.RafiqAcc ? window.RafiqAcc.patientCard(d, org) : ''}
    ${portalView(d, org)}

    ${med ? `<section class="alertbox ${al && al.list.length ? 'on' : ''}">
      <b>${esc(t('alerts'))}</b>
      <p>${al ? (al.list.length ? esc(al.list.join(' · ')) : esc(t('no_alerts'))) : esc(t('intake_none'))}</p>
      ${al && al.meds ? `<p class="small">${esc(t('meds_label'))}${esc(al.meds)}</p>` : ''}
      ${al ? `<p class="small muted2">${esc(t('from_intake', { when: fDate.format(new Date(al.at)) }))}</p>` : ''}
    </section>

    ${cmp ? `<section class="card"><h2>${esc(t('last_complaint'))}</h2><p>${esc(complaintText(cmp.answers.complaint))}</p>
      ${cmp.answers.complaint.notes ? `<p class="muted">«${esc(cmp.answers.complaint.notes)}»</p>` : ''}
      <p class="small muted">${esc(t('from_intake', { when: fDT.format(new Date(cmp.created_at)) }))}</p></section>` : ''}

    ${hist ? `<details class="card"><summary><h2>${esc(t('history_title'))}</h2></summary>
      <ul class="hlist">${Object.keys(ALERT_LABEL).filter(k => hist.answers.history[k] != null).map(k => `<li><span>${esc(L['h_' + k])}</span><b class="${hist.answers.history[k] ? 'yes' : ''}">${esc(hist.answers.history[k] ? t('yes') : t('no'))}</b></li>`).join('')}</ul></details>` : ''}

    <section class="card">
      <div class="shead"><h2>${esc(t('files_title'))}</h2></div>
      <div class="uprow">
        <select data-act="p-kind" aria-label="${esc(t('file_kind_label'))}">${Object.keys(L.file_kind).map(k => `<option value="${k}" ${P.kind === k ? 'selected' : ''}>${esc(L.file_kind[k])}</option>`).join('')}</select>
        <label class="btn small upbtn ${P.upl ? 'dis' : ''}">${esc(P.upl ? t('uploading') : t('add_file'))}<input type="file" accept="image/*,application/pdf" data-act="p-upload" hidden ${P.upl ? 'disabled' : ''}></label>
      </div>
      ${d.files.length ? `<div class="thumbs">${d.files.map(f => {
        const isImg = (f.mime || f.storage_path || '').match(/image|\.(jpg|jpeg|png|webp)$/i);
        const delB = P.fDel === f.id
          ? `<span class="fdel"><button type="button" class="btn small danger" data-act="p-fdel-yes" data-id="${esc(f.id)}">${esc(t('fdel_sure'))}</button><button type="button" class="btn small" data-act="p-fdel-no">${esc(t('fdel_cancel'))}</button></span>`
          : `<button type="button" class="btn small link fdelb" data-act="p-fdel" data-id="${esc(f.id)}">${esc(t('fdel'))}</button>`;
        return `<div class="thumbw"><a class="thumb" href="${esc(f.url || '#')}" target="_blank" rel="noopener">${isImg && f.url ? `<img src="${esc(f.url)}" alt="${esc(L.file_kind[f.kind] || '')}" loading="lazy">` : `<span class="pdf">PDF</span>`}<small>${esc(L.file_kind[f.kind] || '')}${f.tooth ? ' ' + esc(f.tooth) : ''} · ${esc(fDate.format(new Date(f.created_at)))}</small></a>${delB}</div>`;
      }).join('')}</div>` : `<p class="muted small">${esc(t('no_files'))}</p>`}
      ${G() ? G().xrayPanel(org) : ''}
    </section>

    ${window.RafiqNurse ? window.RafiqNurse.vitalsCard(d) : ''}
    ${window.RafiqRad ? window.RafiqRad.card(d, org) : ''}
    ${window.RafiqPhotos ? window.RafiqPhotos.card(d, org) : ''}

    <section class="card">
      <div class="shead"><h2>${esc(t('notes_title'))}</h2>${!P.noteOpen ? `<button class="btn link small" data-act="p-note-open">${esc(t('add_note'))}</button>` : ''}</div>
      ${scribeView()}
      ${P.noteOpen ? `<form data-act="p-note" class="stack note-form">
        ${P.noteDraft ? `<p class="note small">${esc(t('sc_review'))}</p>` : ''}
        ${['complaint', 'findings', 'plan', 'note_for_patient', 'next_session_note'].map(k => `<label class="field"><span>${esc(t('n_' + ({ note_for_patient: 'for_patient', next_session_note: 'next' }[k] || k)))}</span><textarea name="${k}" rows="${P.noteDraft && P.noteDraft[k] ? 4 : 2}">${P.noteDraft ? esc(P.noteDraft[k] || '') : (k === 'complaint' && cmp ? esc(complaintText(cmp.answers.complaint)) : '')}</textarea></label>`).join('')}
        <label class="check"><input type="checkbox" name="share"><span>${esc(t('n_share'))}</span></label>
        <div class="btnrow"><button class="btn primary" ${P.noteBusy ? 'disabled' : ''}>${esc(P.noteBusy ? t('saving') : t('save'))}</button><button type="button" class="btn" data-act="p-note-close">${esc(t('back'))}</button></div>
      </form>` : ''}
      ${d.notes.length ? d.notes.map(n => `<div class="noteitem">
        <p class="small muted">${esc(fDT.format(new Date(n.created_at)))}${n.share_with_patient ? ' · ' + esc(t('shared')) : ''}</p>
        ${n.complaint ? `<p><b>${esc(t('n_complaint'))}:</b> ${esc(n.complaint)}</p>` : ''}
        ${n.findings ? `<p><b>${esc(t('n_findings'))}:</b> ${esc(n.findings)}</p>` : ''}
        ${n.plan ? `<p><b>${esc(t('n_plan'))}:</b> ${esc(n.plan)}</p>` : ''}
        ${n.note_for_patient ? `<p><b>${esc(t('n_for_patient'))}:</b> ${esc(n.note_for_patient)}</p>` : ''}
        ${n.next_session_note ? `<p><b>${esc(t('n_next'))}:</b> ${esc(n.next_session_note)}</p>` : ''}
      </div>`).join('') : (!P.noteOpen ? `<p class="muted small">${esc(t('no_notes'))}</p>` : '')}
    </section>

    ${casesView(d)}
    ${consentsView(d, org)}
    ${G() ? G().medSections(d, org) : ''}
    ${window.RafiqMore ? window.RafiqMore.medSections(d, org) : ''}` : `<p class="note small">${esc(t('no_med_access'))}</p>`}

    ${G() ? G().paySection(d, org) : ''}

    ${d.appointments.length ? `<section class="card"><h2>${esc(t('appts_title'))}</h2>${d.appointments.map(a => `<div class="kv"><span>${esc(fDT.format(new Date(a.starts_at)))}${a.appointment_types ? ' · ' + esc(a.appointment_types.name) : ''}</span><b>${esc(t('st_' + a.status))}</b></div>`).join('')}</section>` : ''}`;
  }

  // ---------- التحميل والأحداث ----------
  async function loadList(rerender) {
    P.err = '';
    P.aiSum = '';
    try {
      if (P.ai && P.q.trim()) { const r = await store.aiSearch(P.q.trim()); P.list = r.rows || []; P.aiSum = r.summary || ''; }
      else P.list = await store.listPatients(P.q);
    } catch (e) {
      P.list = [];
      const k = e.message === 'ai_off' ? 'ai_off' : e.message === 'ai_fail' ? 'ai_fail' : e.message === 'ai_limit' ? 'ai_limit' : '';
      P.err = k ? t(k) : (window.RAFIQ_I18N.err(e.message) || t('err_generic'));
    }
    rerender();
  }
  async function loadFile(id, rerender) {
    P.data = null; P.extras = null; P.exOpen = false; P.err = ''; P.noteOpen = false; P.cnOpen = false; P.csOpen = false; P.evFor = null; P.portal = null; P.resetAsk = false; P.scribe = false; P.scribeMsg = ''; scribeStop(true); P.sc = null; P.noteDraft = null; rerender();
    if (G()) G().loadFile(id, rerender);
    if (window.RafiqMore) window.RafiqMore.loadFile(id);
    if (window.RafiqRad) window.RafiqRad.load(id, rerender);
    if (window.RafiqPhotos) window.RafiqPhotos.load(id, rerender);
    if (window.RafiqNurse) window.RafiqNurse.loadVitals(id, rerender);
    store.listExtras(id).then(r => { P.extras = r; rerender(); }).catch(() => { P.extras = null; });
    try { P.data = await store.getPatient(id); if (!P.data) P.err = t('err_generic'); else { const [pl, sc] = await Promise.all([P.data.patient && P.data.patient.portal_token ? Promise.resolve(P.data.patient.portal_token) : store.portalLink(id).catch(() => null), store.addonInfo('scribe').catch(() => null)]); P.portal = pl; P.scribeCat = sc; } } catch (e) { P.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
    rerender();
  }

  async function refresh(ctx) {
    const y = window.scrollY;
    try { P.data = await store.getPatient(P.data.patient.id); } catch (e) { P.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
    ctx.rerender(); window.scrollTo(0, y);
  }
  async function guard(ctx, fn) { P.err = ''; try { await fn(); } catch (e) { P.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); } await refresh(ctx); }

  async function handle(el, ev, ctx) {
    const a = el.dataset.act;
    if (a === 'p-open') return ctx.openPatient(el.dataset.id);
    if (a === 'p-ai') { P.ai = !P.ai; P.list = null; ctx.rerender(); return loadList(ctx.rerender); }
    if (a === 'p-revreq') {
      const pid = el.dataset.id; P.rev = { pid, busy: true }; ctx.rerender();
      try { const tok = await store.reviewRequest(pid); P.rev = { pid, link: location.origin + location.pathname.replace(/[^/]*$/, '') + 'review.html?t=' + encodeURIComponent(tok) }; }
      catch (e) { P.rev = { pid, err: window.RAFIQ_I18N.err(e.message) || t('err_generic') }; }
      return ctx.rerender();
    }
    if (a === 'p-rev-copy') { try { await navigator.clipboard.writeText(el.dataset.v); P.copied = 'rev'; ctx.rerender(); setTimeout(() => { P.copied = ''; ctx.rerender(); }, 1800); } catch (e) {} return; }
    if (a === 'p-intake-copy') { try { await navigator.clipboard.writeText(el.dataset.v); P.copied = 'intake'; ctx.rerender(); setTimeout(() => { P.copied = ''; ctx.rerender(); }, 1800); } catch (e) {} return; }
    if (a === 'p-legacy-edit') { P.legacyEdit = !P.legacyEdit; P.legacyErr = ''; return ctx.rerender(); }
    if (a === 'p-add-open') { P.adding = true; P.addErr = ''; P.addForm = null; return ctx.rerender(); }
    if (a === 'p-add-cancel') { P.adding = false; P.addErr = ''; P.addForm = null; return ctx.rerender(); }
    if (a === 'p-kind') { P.kind = el.value; return; }
    if (a === 'p-scribe') { if (P.sc && P.sc.st !== 'idle') return; P.scribe = !P.scribe; return ctx.rerender(); }
    if (a === 'p-sc-consent') { if (P.sc) P.sc.consent = !!el.checked; return ctx.rerender(); }
    if (a === 'p-sc-start') { if (ev.type !== 'click' || !P.sc || !P.sc.consent || P.sc.st !== 'idle') return; return scribeStart(ctx); }
    if (a === 'p-sc-stop') { if (ev.type !== 'click') return; return scribeFinish(ctx); }
    if (a === 'p-sc-cancel') { if (ev.type !== 'click') return; scribeStop(); if (P.sc) { P.sc.text = ''; P.sc.err = ''; } return ctx.rerender(); }
    if (a === 'p-ex-open') { P.exOpen = true; return ctx.rerender(); }
    if (a === 'p-ex-close') { P.exOpen = false; return ctx.rerender(); }
    if (a === 'p-ex-del') { try { await store.delExtra(el.dataset.id); P.extras = await store.listExtras(P.data.patient.id); } catch (e) { P.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); } return ctx.rerender(); }
    if (a === 'p-note-open') { P.noteOpen = true; return ctx.rerender(); }
    if (a === 'p-note-close') { P.noteOpen = false; P.noteDraft = null; return ctx.rerender(); }
    if (a === 'p-portal-reset') {
      if (!P.resetAsk) { P.resetAsk = true; return ctx.rerender(); }
      P.resetAsk = false; P.err = '';
      try { P.portal = await store.resetPortalLink(P.data.patient.id); } catch (e) { P.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      return ctx.rerender();
    }
    if (a === 'p-cn-open') { P.cnOpen = true; ctx.rerender(); if (P.cnTpls === null) { try { P.cnTpls = await store.listConsentTemplates(); } catch (e) { P.cnTpls = []; P.err = window.RAFIQ_I18N.err(e.message); } P.cnSel = cnTp().length ? 0 : -1; ctx.rerender(); } return; }
    if (a === 'p-cn-lang' && ev.type === 'change') { P.cnLang = el.value; P.cnSel = cnTp().length ? 0 : -1; return ctx.rerender(); }
    if (a === 'p-cn-renew') { el.disabled = true; return guard(ctx, () => store.renewConsentLink(el.dataset.id)); }
    if (a === 'p-cn-close') { P.cnOpen = false; return ctx.rerender(); }
    if (a === 'p-cn-tpl' && ev.type === 'change') { P.cnSel = Number(el.value); return ctx.rerender(); }
    if (a === 'p-cs-open') { P.csOpen = true; ctx.rerender(); if (P.csTpls === null) { try { P.csTpls = await store.listCaseTemplates(); } catch (e) { P.csTpls = []; P.err = window.RAFIQ_I18N.err(e.message); } ctx.rerender(); } return; }
    if (a === 'p-cs-close') { P.csOpen = false; return ctx.rerender(); }
    if (a === 'p-ev-open') { P.evFor = el.dataset.case; return ctx.rerender(); }
    if (a === 'p-ev-close') { P.evFor = null; return ctx.rerender(); }
    if (a === 'p-step') { el.disabled = true; return guard(ctx, () => store.setStepStatus(el.dataset.case, el.dataset.step, el.dataset.done === '1')); }
    if (a === 'p-cs-share') { const cs = P.data.cases.find(c => c.id === el.dataset.case); return guard(ctx, () => store.updateCase(cs.id, { shared_with_patient: !cs.shared_with_patient })); }
    if (a === 'p-fdel') { P.fDel = el.dataset.id; return ctx.rerender(); }
    if (a === 'p-fdel-no') { P.fDel = null; return ctx.rerender(); }
    if (a === 'p-fdel-yes') {
      const id = el.dataset.id; P.fDel = null; el.disabled = true;
      try { await store.deleteFile(id); P.data.files = P.data.files.filter(x => x.id !== id); P.err = ''; }
      catch (e) { P.err = t('fdel_err') + ' (' + (e.message || '?') + ')'; }
      return ctx.rerender();
    }
    if (a === 'p-upload' && ev.type === 'change' && el.files && el.files[0]) {
      P.upl = true; P.err = ''; ctx.rerender();
      try { const blob = await shrink(el.files[0]); await store.uploadFile(P.data.patient.id, blob, { kind: P.kind }); await loadFile(P.data.patient.id, ctx.rerender); }
      catch (e) { P.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      P.upl = false; return ctx.rerender();
    }
  }
  async function submit(form, ctx) {
    const a = form.dataset.act, fd = new FormData(form);
    if (a === 'p-search') { P.q = String(fd.get('q') || ''); P.list = null; ctx.rerender(); return loadList(ctx.rerender); }
    if (a === 'p-legacy-save') {
      const v = String(fd.get('legacy_no') || '').trim(), p = P.data && P.data.patient; if (!p) return;
      try {
        if (v) await store.patientSetExtra({ patientId: p.id, legacy: v });
        else await store.patientClearLegacy(p.id);
        p.legacy_no = v || null; P.legacyEdit = false; P.legacyErr = '';
      } catch (e) { P.legacyErr = t('nbx_err'); }
      return ctx.rerender();
    }
    if (a === 'p-add-save') {
      const full_name = String(fd.get('full_name') || '').trim(), phone = String(fd.get('phone') || '').replace(/\s/g, '');
      const by = String(fd.get('birth_year') || '').trim(), sex = String(fd.get('sex') || '') || null;
      const legacy = String(fd.get('legacy_no') || '').trim();
      P.addForm = { full_name: String(fd.get('full_name') || ''), phone: String(fd.get('phone') || ''), sex: sex || '', birth_year: by, legacy_no: legacy };
      if (!full_name || phone.length < 7) { P.addErr = t('pm_need'); ctx.rerender(); return; }
      if (by && (!/^\d{4}$/.test(by) || +by < 1900 || +by > new Date().getFullYear())) { P.addErr = t('pm_birth_bad'); ctx.rerender(); return; }
      P.addErr = ''; P.addBusy = true; ctx.rerender();
      try {
        const row = await store.patientAdd({ full_name, phone, sex, birth_year: by ? +by : null });
        if (legacy && row && row.id && store.patientSetExtra) { try { await store.patientSetExtra({ patientId: row.id, legacy }); } catch (x) {} }
        P.addBusy = false; P.adding = false; P.addForm = null; P.q = ''; P.list = null; ctx.rerender();
        await loadList(ctx.rerender);
        return ctx.openPatient(row.id);
      } catch (e) {
        P.addBusy = false; P.addErr = e.message === 'pm_dup' || e.message === 'pm_limit' || e.message === 'acc_demo' ? t(e.message === 'acc_demo' ? 'pm_demo' : e.message) : t('pm_fail');
        ctx.rerender();
      }
      return;
    }
    if (a === 'p-cn') {
      const tpl = P.cnSel >= 0 ? cnTp()[P.cnSel] : null;
      const x = { template_id: tpl && !String(tpl.id).startsWith('ct') ? tpl.id : null, procedure_name: tpl ? tpl.procedure_name : String(fd.get('pname') || '').trim(), body: String(fd.get('body') || '').trim(), tooth: String(fd.get('tooth') || '').trim(), lang: P.cnLang };
      if (!x.procedure_name || !x.body) return;
      P.cnBusy = true; ctx.rerender();
      await guard(ctx, async () => { await store.createConsent(P.data.patient.id, x); P.cnOpen = false; });
      P.cnBusy = false; return ctx.rerender();
    }
    if (a === 'p-cs') {
      const tpl = csTp()[Number(fd.get('tpl'))]; if (!tpl) return;
      P.csBusy = true; ctx.rerender();
      await guard(ctx, async () => { await store.createCase(P.data.patient.id, { title: tpl.name, tooth: String(fd.get('tooth') || '').trim(), steps: tpl.steps, shared: !!fd.get('shared') }); P.csOpen = false; });
      P.csBusy = false; return ctx.rerender();
    }
    if (a === 'p-ev') {
      const cs = P.data.cases.find(c => c.id === form.dataset.case); const steps = cs.case_steps || [];
      const asStep = !!fd.get('asstep');
      // الحدث يوضع بعد آخر مرحلة منجزة؛ والمرحلة الإضافية قبل المرحلة الحالية
      const lastDone = steps.filter(x => x.status === 'done').reduce((m, x) => Math.max(m, Number(x.position)), 0);
      const after = steps.filter(x => Number(x.position) > lastDone).map(x => Number(x.position));
      const position = after.length ? (lastDone + Math.min(...after)) / 2 : lastDone + 1;
      P.evFor = null;
      return guard(ctx, () => store.addCaseStep(cs.id, { title: String(fd.get('title')), kind: asStep ? 'step' : 'event', position, note: String(fd.get('note') || '').trim() }));
    }
    if (a === 'p-ex') {
      try { await store.addExtra(P.data.patient.id, fd.get('label'), fd.get('value')); P.exOpen = false; P.extras = await store.listExtras(P.data.patient.id); }
      catch (e) { P.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      return ctx.rerender();
    }
    if (a === 'p-note') {
      const n = {}; ['complaint', 'findings', 'plan', 'note_for_patient', 'next_session_note'].forEach(k => { const v = String(fd.get(k) || '').trim(); if (v) n[k] = v; });
      if (!Object.keys(n).length) return;
      n.share_with_patient = !!fd.get('share');
      P.noteBusy = true; ctx.rerender();
      try { await store.addNote(P.data.patient.id, n); P.noteBusy = false; P.noteDraft = null; await loadFile(P.data.patient.id, ctx.rerender); }
      catch (e) { P.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); P.noteBusy = false; ctx.rerender(); }
    }
  }

  window.RafiqPatients = { viewList, viewFile, loadList, loadFile, handle, submit, waIntake, waBook, intlPhone, state: P };
})();
