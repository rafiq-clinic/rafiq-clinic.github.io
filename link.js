// v17: أرقام واتساب الرسمية، الرقم الثاني للمريض، ورابط استقبال المجمع غير المشترك
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const digits = (p) => String(p || '').replace(/\D/g, '');
  const intl = (p) => window.RafiqPatients && window.RafiqPatients.intlPhone ? window.RafiqPatients.intlPhone(p) : digits(p);
  const show = (p) => p ? '\u2066+' + digits(p) + '\u2069' : '';
  const wa = (phone, text) => 'https://wa.me/' + intl(phone) + '?text=' + encodeURIComponent(text);
  const roles = (o) => (o && o.me && o.me.roles) || [];
  const isDoc = (o) => roles(o).includes('doctor'), isAdmin = (o) => roles(o).includes('admin');
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const errOf = (e) => I18.err(e && e.message) || t('err_generic');
  const fDay = new Intl.DateTimeFormat(I18.loc, { weekday: 'long', day: 'numeric', month: 'long' });
  const fTime = new Intl.DateTimeFormat(I18.loc, { hour: 'numeric', minute: '2-digit' });
  const fWhen = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  const K = {
    wn: { org: { edit: false, err: '', busy: false }, me: { edit: false, err: '', busy: false } },
    p2: { edit: false, err: '', busy: false },
    links: null, auto: null, form: null, err: '', msg: '', busy: false, copied: null
  };
  const linkUrl = (l) => base() + 'reception.html?t=' + encodeURIComponent(l.token);

  // ================= ١) الأرقام الرسمية =================
  function numbersCard(org, scope) {
    const st = K.wn[scope], cur = scope === 'org' ? org.wa_number : org.me && org.me.wa_number;
    return `<section class="card wnum k17" id="wn-${scope}">
      <h2>📱 ${esc(t(scope === 'org' ? 'wn_title_org' : 'wn_title_me'))}</h2>
      <p class="small muted">${esc(t(scope === 'org' ? 'wn_hint_org' : 'wn_hint_me'))}</p>
      ${cur && !st.edit ? `<div class="wnrow"><b dir="ltr">${esc(show(cur))}</b><span class="pill ok">${esc(t('wn_official'))}</span>
          <button class="btn small" data-act="k-wn-edit" data-s="${scope}">${esc(t('wn_change'))}</button></div>`
        : st.edit || !cur ? `<form data-act="k-wn" data-s="${scope}" class="stack">
          <input name="num" type="tel" dir="ltr" inputmode="tel" autocomplete="tel" placeholder="${esc(window.RafiqPhone.ph())}" value="${esc(st.val != null ? st.val : cur ? '+' + digits(cur) : '')}" aria-label="${esc(t('wn_label'))}">
          <div class="warnbox"><b>⚠ ${esc(t('wn_warn_t'))}</b><p>${esc(t(scope === 'org' ? 'wn_warn_org' : 'wn_warn_me'))}</p>
            <label class="chk"><input type="checkbox" name="confirm"> ${esc(t('wn_confirm'))}</label></div>
          ${st.err ? `<p class="err">${esc(st.err)}</p>` : ''}
          <div class="btnrow"><button class="btn primary" ${st.busy ? 'disabled' : ''}>${esc(st.busy ? t('saving') : t('wn_save'))}</button>
            ${cur ? `<button type="button" class="btn" data-act="k-wn-cancel" data-s="${scope}">${esc(t('back'))}</button><button type="button" class="btn bad" data-act="k-wn-del" data-s="${scope}">${esc(t('wn_remove'))}</button>` : ''}</div>
        </form>` : ''}
      <p class="small muted2">${esc(t('wn_how'))}</p>
    </section>`;
  }

  // ================= ٢) الرقم الثاني للمريض =================
  function phone2Card(d) {
    const p = d && d.patient; if (!p) return '';
    const st = K.p2; if (st.pid !== p.id) Object.assign(st, { pid: p.id, edit: false, err: '', busy: false });
    if (!st.edit) return `<section class="card p2card"><div class="p2row"><span>👥 <b>${esc(t('p2_title'))}</b>${p.phone2 ? ` · <span dir="ltr">${esc(show(p.phone2))}</span>${p.phone2_label ? ` <small class="muted">(${esc(p.phone2_label)})</small>` : ''}` : ` <small class="muted">${esc(t('p2_none'))}</small>`}</span>
      <button class="btn small" data-act="k-p2-edit">${esc(p.phone2 ? t('wn_change') : t('p2_add'))}</button></div></section>`;
    return `<section class="card p2card k17"><h2>👥 ${esc(t('p2_title'))}</h2><p class="small muted">${esc(t('p2_hint'))}</p>
      <form data-act="k-p2" data-id="${esc(p.id)}" class="stack">
        <input name="label" maxlength="40" placeholder="${esc(t('p2_label_ph'))}" value="${esc(st.label != null ? st.label : p.phone2_label || '')}" aria-label="${esc(t('p2_label'))}">
        <input name="num" type="tel" dir="ltr" inputmode="tel" placeholder="${esc(window.RafiqPhone.ph())}" value="${esc(st.num != null ? st.num : p.phone2 ? '+' + p.phone2 : '')}" aria-label="${esc(t('p2_num'))}">
        ${st.err ? `<p class="err">${esc(st.err)}</p>` : ''}
        <div class="btnrow"><button class="btn primary" ${st.busy ? 'disabled' : ''}>${esc(st.busy ? t('saving') : t('save'))}</button>
          <button type="button" class="btn" data-act="k-p2-cancel">${esc(t('back'))}</button>
          ${p.phone2 ? `<button type="button" class="btn bad" data-act="k-p2-del" data-id="${esc(p.id)}">${esc(t('p2_remove'))}</button>` : ''}</div>
      </form></section>`;
  }

  // سجل الأرقام الثانية لكل رقم مريض (يُملأ تلقائياً عند تحميل المرضى والمواعيد)
  const REG = {};
  const note = (p) => { if (p && p.phone) REG[intl(p.phone)] = p.phone2 ? { phone2: p.phone2, label: p.phone2_label, name: p.full_name } : null; };
  ['listAppointments', 'listPatients', 'getPatient'].forEach(fn => {
    const orig = store[fn]; if (!orig) return;
    store[fn] = async function () {
      const r = await orig.apply(this, arguments);
      try { if (Array.isArray(r)) r.forEach(x => note(x.patients || x)); else if (r && r.patient) note(r.patient); } catch (e) {}
      return r;
    };
  });

  // عند الضغط على زر واتساب لمريض له رقم ثانٍ: اختيار المستلم
  let chooser = null;
  let chooserDismiss = null;
  function closeChooser() { if (chooser) { chooser.remove(); chooser = null; } if (chooserDismiss) { const d = chooserDismiss; chooserDismiss = null; d(); } }
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="https://wa.me/"]');
    if (!a || a.dataset.p2 || !document.getElementById('app') || a.closest('.p2choose')) return;
    const m = a.getAttribute('href').match(/^https:\/\/wa\.me\/(\d+)(\?text=.*)?$/); if (!m) return;
    const info = REG[m[1]]; if (!info) return;
    e.preventDefault(); closeChooser();
    const q = m[2] || '', lbl = info.label ? ' (' + info.label + ')' : '';
    chooser = document.createElement('div'); chooser.className = 'p2choose'; chooser.setAttribute('role', 'dialog'); chooser.setAttribute('aria-modal', 'true');
    chooser.innerHTML = `<div class="sheet"><b>${esc(t('p2_choose'))}</b>
      <a class="btn block wa" target="_blank" rel="noopener" data-p2="1" href="https://wa.me/${m[1]}${esc(q)}">${esc(t('p2_to_patient'))} · <span dir="ltr">+${m[1]}</span></a>
      <a class="btn block wa" target="_blank" rel="noopener" data-p2="2" href="https://wa.me/${intl(info.phone2)}${esc(q)}">${esc(t('p2_to_second'))}${esc(lbl)} · <span dir="ltr">${esc(show(info.phone2))}</span></a>
      <p class="small muted">${esc(t('p2_both'))}</p>
      <button class="btn block" data-p2close="1">${esc(t('k_close'))}</button></div>`;
    chooser.addEventListener('click', (ev) => {
      if (ev.target === chooser || ev.target.closest('[data-p2close]')) return closeChooser();
      const x = ev.target.closest('a[data-p2]'); if (!x) return;
      // نبقي النافذة مفتوحة لإرسال النسخة الثانية، ونعلّم المرسَل
      x.classList.add('sent');
    });
    document.body.appendChild(chooser);
    chooserDismiss = window.RafiqNav ? window.RafiqNav.overlay(() => { if (chooser) { chooser.remove(); chooser = null; } chooserDismiss = null; }) : null;
    const f = chooser.querySelector('a'); if (f) f.focus();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeChooser(); });

  // ================= ٣) رابط استقبال المجمع =================
  async function load(org) {
    K.links = null; K.err = '';
    try { K.links = await store.listExtLinks(); } catch (e) { K.links = []; K.err = errOf(e); }
    if (K.auto === null) { K.auto = false; try { const c = await store.addonInfo('auto_reminders'); K.auto = !!(c && c.active); } catch (e) {} }
    rr();
  }

  function summaryText(org, l, appts, docName) {
    const now = Date.now(), until = now + 48 * 36e5;
    const mine = (appts || []).filter(a => a.doctor_id === l.doctor_id && !['cancelled', 'no_show'].includes(a.status) && new Date(a.starts_at).getTime() >= now - 36e5 && new Date(a.starts_at).getTime() < until);
    const byDay = {};
    mine.forEach(a => { const k = fDay.format(new Date(a.starts_at)); (byDay[k] = byDay[k] || []).push(a); });
    const lines = Object.keys(byDay).map(k => '*' + k + '*\n' + byDay[k].map(a => '• ' + fTime.format(new Date(a.starts_at)) + ' — ' + (a.booked_name || (a.patients && a.patients.full_name) || '')).join('\n'));
    return t('xl_sum_head', { doc: I18.dr(docName), org: org.name }) + '\n\n' + (lines.length ? lines.join('\n\n') : t('xl_sum_none')) + '\n\n' + t('xl_sum_link', { link: linkUrl(l) });
  }

  function extView(org, doctors, appts) {
    if (K.links === null) { load(org); return `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>`; }
    const docs = (doctors || []).filter(d => d.roles && d.roles.includes('doctor'));
    const docName = (id) => ((docs.find(d => d.user_id === id) || {}).display_name) || (org.me.user_id === id ? org.me.display_name : '');
    const canPick = isAdmin(org) && docs.length > 1;
    const f = K.form;
    const list = K.links.filter(l => isAdmin(org) || l.doctor_id === org.me.user_id);
    return `<p class="muted">${esc(t('xl_intro'))}</p>
      ${isDoc(org) ? numbersCard(org, 'me') : ''}
      ${K.err ? `<p class="err">${esc(K.err)}</p>` : ''}
      ${K.msg ? `<p class="okmsg">${esc(K.msg)}</p>` : ''}
      ${f ? `<form class="card stack k17" data-act="k-xl">
          <h2>${esc(t(f.id ? 'xl_edit' : 'xl_new'))}</h2>
          ${canPick && !f.id ? `<label>${esc(t('xl_doctor'))}<select name="doctor">${docs.map(d => `<option value="${esc(d.user_id)}" ${d.user_id === f.doctor_id ? 'selected' : ''}>${esc(I18.dr(d.display_name))}</option>`).join('')}</select></label>` : ''}
          <label>${esc(t('xl_label'))}<input name="label" maxlength="60" required value="${esc(f.label || '')}" placeholder="${esc(t('xl_label_ph'))}"></label>
          <label>${esc(t('xl_phone'))}<input name="phone" type="tel" dir="ltr" inputmode="tel" placeholder="${esc(window.RafiqPhone.ph())}" value="${esc(f.reception_phone ? '+' + f.reception_phone : '')}"></label>
          <fieldset class="modes"><legend>${esc(t('xl_mode'))}</legend>
            <label class="mode"><input type="radio" name="mode" value="view" ${f.mode !== 'manage' ? 'checked' : ''}><span><b>👁 ${esc(t('xl_view'))}</b><small>${esc(t('xl_view_d'))}</small></span></label>
            <label class="mode"><input type="radio" name="mode" value="manage" ${f.mode === 'manage' ? 'checked' : ''}><span><b>✍️ ${esc(t('xl_manage'))}</b><small>${esc(t('xl_manage_d'))}</small></span></label>
          </fieldset>
          <label class="chk"><input type="checkbox" name="show_phone" ${f.show_phone ? 'checked' : ''}> ${esc(t('xl_show_phone'))}</label>
          <label>${esc(t('xl_auto'))}<select name="hours" ${K.auto ? '' : 'disabled'}><option value="">${esc(t('xl_auto_off'))}</option>${[3, 6, 12, 24].map(h => `<option value="${h}" ${+f.notify_hours === h ? 'selected' : ''}>${esc(t('xl_every', { n: h }))}</option>`).join('')}</select></label>
          ${K.auto ? '' : `<p class="small muted">🔒 ${esc(t('xl_auto_lock'))}</p>`}
          <div class="btnrow"><button class="btn primary" ${K.busy ? 'disabled' : ''}>${esc(K.busy ? t('saving') : t('save'))}</button><button type="button" class="btn" data-act="k-xl-close">${esc(t('back'))}</button></div>
        </form>`
        : `<button class="btn primary block" data-act="k-xl-new">＋ ${esc(t('xl_new'))}</button>`}
      ${list.length ? list.map(l => `<section class="card xl ${l.revoked_at ? 'off' : ''}">
          <div class="xlhead"><b>🏥 ${esc(l.label)}</b>
            <span class="pill ${l.revoked_at ? 'bad' : l.mode === 'manage' ? 'warn' : 'ok'}">${esc(l.revoked_at ? t('xl_revoked') : t(l.mode === 'manage' ? 'xl_manage' : 'xl_view'))}</span></div>
          <p class="small muted">${isAdmin(org) && docs.length > 1 ? esc(I18.dr(docName(l.doctor_id))) + ' · ' : ''}${l.reception_phone ? `<span dir="ltr">${esc(show(l.reception_phone))}</span> · ` : ''}${esc(l.last_seen_at ? t('xl_seen', { when: fWhen.format(new Date(l.last_seen_at)) }) : t('xl_never'))}${l.notify_hours ? ' · ⏱ ' + esc(t('xl_every', { n: l.notify_hours })) : ''}</p>
          ${l.revoked_at ? `<div class="btnrow"><button class="btn small" data-act="k-xl-rotate" data-id="${esc(l.id)}">${esc(t('xl_reactivate'))}</button><button class="btn small bad" data-act="k-xl-del" data-id="${esc(l.id)}">${esc(t('k_delete'))}</button></div>`
          : `<div class="btnrow wrap">
            <button class="btn small" data-act="k-xl-copy" data-id="${esc(l.id)}">${esc(K.copied === l.id ? t('copied') : t('xl_copy'))}</button>
            <a class="btn small" href="${esc(linkUrl(l))}" target="_blank" rel="noopener">${esc(t('xl_open'))}</a>
            ${l.reception_phone ? `<a class="btn small wa" target="_blank" rel="noopener" href="${esc(wa(l.reception_phone, t('xl_wa_msg', { doc: I18.dr(docName(l.doctor_id)), link: linkUrl(l) })))}">${esc(t('xl_send'))}</a>
              <a class="btn small wa" target="_blank" rel="noopener" href="${esc(wa(l.reception_phone, summaryText(org, l, appts, docName(l.doctor_id))))}">${esc(t('xl_summary'))}</a>` : ''}
            <button class="btn small" data-act="k-xl-mode" data-id="${esc(l.id)}">${esc(t(l.mode === 'manage' ? 'xl_to_view' : 'xl_to_manage'))}</button>
            <button class="btn small" data-act="k-xl-edit" data-id="${esc(l.id)}">${esc(t('k_edit'))}</button>
            <button class="btn small" data-act="k-xl-rotate" data-id="${esc(l.id)}" title="${esc(t('xl_rotate_d'))}">${esc(t('xl_rotate'))}</button>
            <button class="btn small bad" data-act="k-xl-revoke" data-id="${esc(l.id)}">${esc(t('xl_revoke'))}</button>
          </div>
            ${window.RafiqChan && window.RafiqChan.share ? window.RafiqChan.share(t('xl_wa_msg', { doc: I18.dr(docName(l.doctor_id)), link: linkUrl(l) }), linkUrl(l), { phone: l.reception_phone || '', copy: false }) : ''}`}
        </section>`).join('') : `<div class="card empty">${esc(t('xl_empty'))}</div>`}`;
  }

  // ================= الأحداث =================
  const findL = (id) => (K.links || []).find(l => l.id === id);
  async function handle(el, ev, ctx) {
    const a = el.dataset.act, org = ctx.org;
    if (a === 'k-wn-edit') { Object.assign(K.wn[el.dataset.s], { edit: true, err: '', val: null }); return rr(); }
    if (a === 'k-wn-cancel') { K.wn[el.dataset.s].edit = false; return rr(); }
    if (a === 'k-wn-del') {
      const s = el.dataset.s, st = K.wn[s]; st.busy = true; rr();
      try { await store.setWaNumber(s, '', false); if (s === 'org') org.wa_number = null; else org.me.wa_number = null; st.edit = false; st.err = ''; } catch (e) { st.err = errOf(e); }
      st.busy = false; return rr();
    }
    if (a === 'k-p2-edit') { Object.assign(K.p2, { edit: true, err: '', num: null, label: null }); return rr(); }
    if (a === 'k-p2-cancel') { K.p2.edit = false; return rr(); }
    if (a === 'k-p2-del') { return savePhone2(el.dataset.id, '', ''); }
    if (a === 'k-xl-new') { K.form = { doctor_id: isDoc(org) ? org.me.user_id : null, mode: 'view' }; K.msg = ''; return rr(); }
    if (a === 'k-xl-close') { K.form = null; return rr(); }
    if (a === 'k-xl-edit') { K.form = { ...findL(el.dataset.id) }; K.msg = ''; rr(); window.scrollTo(0, 0); return; }
    if (a === 'k-xl-copy') {
      const l = findL(el.dataset.id); if (!l) return;
      try { await navigator.clipboard.writeText(linkUrl(l)); } catch (e) {}
      K.copied = l.id; rr(); setTimeout(() => { K.copied = null; rr(); }, 1800); return;
    }
    const act = { 'k-xl-rotate': 'rotate', 'k-xl-revoke': 'revoke', 'k-xl-del': 'delete' }[a];
    if (act || a === 'k-xl-mode') {
      const l = findL(el.dataset.id); if (!l) return;
      el.disabled = true; K.err = ''; K.msg = '';
      try {
        if (a === 'k-xl-mode') { const to = l.mode === 'manage' ? 'view' : 'manage'; await store.saveExtLink({ ...l, mode: to }); K.msg = t(to === 'view' ? 'xl_now_view' : 'xl_now_manage'); }
        else { await store.extLinkAction(l.id, act); K.msg = t('xl_done_' + act); }
        K.links = await store.listExtLinks();
      } catch (e) { K.err = errOf(e); }
      return rr();
    }
  }

  async function savePhone2(pid, num, label) {
    const st = K.p2; st.busy = true; st.err = ''; rr();
    try {
      const r = await store.savePhone2(pid, num, label);
      const P = window.RafiqPatients && window.RafiqPatients.state, d = P && P.data;
      if (d && d.patient && d.patient.id === pid) { d.patient.phone2 = r ? r.phone2 : null; d.patient.phone2_label = r ? r.phone2_label : null; note(d.patient); }
      st.edit = false; st.num = st.label = null;
    } catch (e) { st.err = errOf(e); }
    st.busy = false; rr();
  }

  async function submit(form, ctx) {
    const a = form.dataset.act, fd = new FormData(form), org = ctx.org;
    if (a === 'k-wn') {
      const s = form.dataset.s, st = K.wn[s], num = String(fd.get('num') || '').trim(); st.val = num;
      if (digits(num).length < 8) { st.err = t('wn_err_num'); return rr(); }
      if (!fd.get('confirm')) { st.err = t('wn_err_confirm'); return rr(); }
      st.busy = true; st.err = ''; rr();
      try { const v = await store.setWaNumber(s, num, true); if (s === 'org') org.wa_number = v; else org.me.wa_number = v; st.edit = false; st.val = null; } catch (e) { st.err = errOf(e); }
      st.busy = false; return rr();
    }
    if (a === 'k-p2') { K.p2.num = String(fd.get('num') || ''); K.p2.label = String(fd.get('label') || ''); }
    if (a === 'k-p2') return savePhone2(form.dataset.id, String(fd.get('num') || '').trim(), String(fd.get('label') || '').trim());
    if (a === 'k-xl') {
      const f = K.form; if (!f || K.busy) return;
      const x = { id: f.id || null, doctor_id: String(fd.get('doctor') || f.doctor_id || org.me.user_id), label: String(fd.get('label') || '').trim(),
        reception_phone: String(fd.get('phone') || '').trim(), mode: fd.get('mode') === 'manage' ? 'manage' : 'view', show_phone: !!fd.get('show_phone'),
        notify_hours: K.auto ? (+fd.get('hours') || null) : (f.notify_hours || null) };
      Object.assign(f, x);
      if (x.label.length < 2) { K.err = t('xl_err_label'); return rr(); }
      if (x.reception_phone && digits(x.reception_phone).length < 8) { K.err = t('wn_err_num'); return rr(); }
      K.busy = true; K.err = ''; rr();
      try { await store.saveExtLink(x); K.links = await store.listExtLinks(); K.form = null; K.msg = t(f.id ? 'xl_saved' : 'xl_created'); } catch (e) { K.err = errOf(e); }
      K.busy = false; return rr();
    }
  }

  window.RafiqLink = { numbersCard, phone2Card, extView, load, handle, submit, state: K, note };
})();
