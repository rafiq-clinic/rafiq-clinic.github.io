// صفحة حجز المريض (بدون تسجيل دخول) — تُفتح من الباركود
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = document.getElementById('app');
  const slug = new URLSearchParams(location.search).get('s') || '';
  if (window.RafiqStore && window.RafiqStore.applyOrgLogo) window.RafiqStore.applyOrgLogo(slug);
  const fTime = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { hour: 'numeric', minute: '2-digit' });
  const fDayName = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { weekday: 'short' });
  const fDayNum = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { day: 'numeric' });
  const fMonth = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { month: 'long' });
  const fFull = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

  const S = { mode: 'book', wdone: null, wErr: '', info: null, err: '', dept: null, doctor: null, type: null, day: null, slots: null, slot: null, name: '', phone: '', busy: false, done: null };
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; });

  const doctorsIn = () => (S.info.doctors || []).filter(d => !S.dept || !d.department_id || d.department_id === S.dept);
  const typesIn = () => (S.info.types || []).filter(x => !x.department_id || !S.dept || x.department_id === S.dept);

  async function loadSlots() {
    S.slots = null; S.slot = null; render();
    if (!S.doctor || !S.day) return;
    try { S.slots = await store.freeSlots(S.doctor, store.localDate(S.day)); } catch (e) { S.slots = []; S.err = window.RAFIQ_I18N.err(e.message); }
    render();
  }

  function section(n, title, body) { return `<section class="bsec"><h2><span class="num">${n}</span>${esc(title)}</h2>${body}</section>`; }

  function walkForm() {
    const docs = doctorsIn();
    return `<section class="bsec"><p class="muted">${esc(t('wk_hint'))}</p>
      ${docs.length > 1 && S.wcfg && S.wcfg.assign === 'auto' ? `<p class="note">${esc(t('wk_auto_hint'))}</p>` : ''}${docs.length > 1 && !(S.wcfg && S.wcfg.assign === 'auto') ? `<h2>${esc(t('b_doctor'))}</h2><div class="stack tight"><button class="chip wide ${!S.wdoc ? 'sel' : ''}" data-act="wdoc" data-v="">${esc(t('wk_any_doc'))}</button>${docs.map(d => `<button class="chip wide ${S.wdoc === d.id ? 'sel' : ''}" data-act="wdoc" data-v="${esc(d.id)}">${esc(d.name)}</button>`).join('')}</div>` : ''}
      <form data-act="walk" class="stack" novalidate style="margin-top:14px">
        <label class="field"><span>${esc(t('b_name'))}</span><input name="name" autocomplete="name" value="${esc(S.name)}" required></label>
        <label class="field"><span>${esc(t('b_phone'))}</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" value="${esc(S.phone)}" required></label>
        ${S.wErr ? `<p class="err" role="alert">${esc(S.wErr)}</p>` : ''}
        <button class="btn primary block" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('wk_join'))}</button>
      </form></section>`;
  }

  function render() {
    if (!S.info) { root.innerHTML = `<main class="wrap narrow center"><span class="logo big"></span><p class="muted">${esc(S.err || t('b_loading'))}</p></main>`; return; }
    const o = S.info.org;
    const head = `<header class="bhead"><span class="logo big"></span><div><h1>${esc(o.name)}</h1><p>${o.city ? esc(o.city) + ' · ' : ''}${esc(t('b_title'))}</p></div></header>`;
    if (S.wdone) {
      const w = S.wdone;
      root.innerHTML = `${head}<main class="wrap narrow center">
        <p class="muted">${esc(t('wk_your_no'))}</p><div class="wkno" dir="ltr">${esc(w.queue_no)}</div>
        <h1>${esc(w.again ? t('wk_already') : t('wk_done'))}</h1>
        <p class="big">${esc(w.ahead > 0 ? t('wk_ahead', { n: w.ahead }) : t('wk_ahead0'))}</p>
        ${w.doctor ? `<p class="muted">${esc(w.doctor)}</p>` : ''}
        <p class="note">${esc(t('wk_done_sub'))}</p>
        ${w.token ? `<a class="btn primary" href="intake.html?t=${encodeURIComponent(w.token)}">${esc(t('b_intake_now'))}</a>` : ''}</main>`;
      return;
    }
    if (S.done) {
      root.innerHTML = `${head}<main class="wrap narrow center">
        <div class="okc">${'<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L19 7"/></svg>'}</div>
        <h1>${esc(S.done.pending ? t('b_pending') : t('b_done'))}</h1>
        <p class="big">${esc(fFull.format(new Date(S.done.at)))}</p>
        <p class="muted">${esc(S.done.doctor)}${S.done.type ? ' · ' + esc(S.done.type) : ''}</p>
        <p class="note">${esc(S.done.pending ? t('b_pending_sub') : t('b_done_sub'))}</p>
        ${S.done.token ? `<a class="btn primary" href="intake.html?t=${encodeURIComponent(S.done.token)}">${esc(t('b_intake_now'))}</a>` : ''}
        <button class="btn" data-act="again">${esc(t('b_again'))}</button></main>`;
      return;
    }
    let n = 1, html = S.wcfg && S.wcfg.enabled === false ? '' : `<div class="wkmode" role="tablist"><button role="tab" class="chip ${S.mode === 'book' ? 'sel' : ''}" data-act="mode" data-v="book">${esc(t('wk_mode_book'))}</button><button role="tab" class="chip ${S.mode === 'walk' ? 'sel' : ''}" data-act="mode" data-v="walk">${esc(t('wk_mode_walk'))}</button></div>`;
    if (S.mode === 'walk') { root.innerHTML = `${head}<main class="wrap narrow">${html}${walkForm()}</main>`; return; }
    const deps = S.info.departments || [];
    if (deps.length > 1) html += section(n++, t('b_dept'), `<div class="grid2">${deps.map(d => `<button class="chip ${S.dept === d.id ? 'sel' : ''}" data-act="dept" data-v="${esc(d.id)}">${esc(d.name && d.name !== ((window.RAFIQ_I18N.ar || {}).specialties || {})[d.specialty] ? d.name : ((L.specialties || {})[d.specialty] || d.name || d.specialty))}</button>`).join('')}</div>`);
    const docs = doctorsIn();
    if (docs.length > 1) html += section(n++, t('b_doctor'), `<div class="stack tight">${docs.map(d => `<button class="chip wide ${S.doctor === d.id ? 'sel' : ''}" data-act="doctor" data-v="${esc(d.id)}">${esc(d.name)}</button>`).join('')}</div>`);
    const types = typesIn();
    if (types.length) html += section(n++, t('b_type'), `<div class="grid2">${types.map(x => `<button class="chip ${S.type === x.id ? 'sel' : ''}" data-act="type" data-v="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>`);
    if (S.doctor) {
      html += section(n++, t('b_day'), `<div class="days">${days.map((d, i) => `<button class="dayb ${S.day && +S.day === +d ? 'sel' : ''}" data-act="day" data-v="${i}"><small>${esc(i === 0 ? t('today') : fDayName.format(d))}</small><b>${esc(fDayNum.format(d))}</b><small>${esc(fMonth.format(d))}</small></button>`).join('')}</div>`);
      if (S.day) html += section(n++, t('b_time'), S.slots === null ? `<p class="muted">${esc(t('b_loading'))}</p>`
        : S.slots.length ? `<div class="grid3">${S.slots.map(s => `<button class="chip ${S.slot === s ? 'sel' : ''}" data-act="slot" data-v="${esc(s)}">${esc(fTime.format(new Date(s)))}</button>`).join('')}</div>`
        : `<p class="muted">${esc(t('b_no_slots'))}</p>`);
      if (S.err && !S.slot) html += `<p class="err boxerr" role="alert">${esc(S.err)}</p>`;
      if (S.slot) html += section(n++, t('b_your_data'), `<form data-act="book" class="stack" novalidate>
          <label class="field"><span>${esc(t('b_name'))}</span><input name="name" autocomplete="name" value="${esc(S.name)}" required></label>
          <label class="field"><span>${esc(t('b_phone'))}</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" value="${esc(S.phone)}" required></label>
          <label class="check mk"><input type="checkbox" name="mk" ${S.mk ? 'checked' : ''}><span>${esc(t('mk_label'))}</span></label>
          <p class="small muted">${esc(t('lg_booking'))} <a href="privacy.html" target="_blank" rel="noopener">${esc(t('lg_privacy'))}</a>.</p>
          ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
          <button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('b_confirm') + ' · ' + fTime.format(new Date(S.slot)))}</button>
        </form>`);
    } else if (!docs.length) html += `<p class="muted">${esc(t('b_no_slots'))}</p>`;
    // قائمة الانتظار: لمن لم يجد وقتاً مناسباً
    if (store.joinWaitlist && !S.slot) {
      if (S.wl === 'done') html += `<p class="note">${esc(t('wl_joined'))}</p>`;
      else if (S.wl === 'open') html += `<form data-act="wl" class="card stack wlform" novalidate><b>${esc(t('wl_join_t'))}</b><p class="small muted">${esc(t('wl_join_b'))}</p>
          <label class="field"><span>${esc(t('b_name'))}</span><input name="name" autocomplete="name" value="${esc(S.name)}" required></label>
          <label class="field"><span>${esc(t('b_phone'))}</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" value="${esc(S.phone)}" required></label>
          <label class="field"><span>${esc(t('wl_note'))}</span><input name="note" maxlength="300" placeholder="${esc(t('wl_note_ph'))}"></label>
          ${S.wlErr ? `<p class="err" role="alert">${esc(S.wlErr)}</p>` : ''}
          <button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('wl_join_btn'))}</button></form>`;
      else html += `<button class="btn link block" data-act="wl-open">${esc(t('wl_join_link'))}</button>`;
    }
    root.innerHTML = `${head}<main class="wrap narrow">${html}</main>`;
  }

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'FORM') return;
    const a = el.dataset.act, v = el.dataset.v;
    if (a === 'dept') { S.dept = v; const d = doctorsIn(); S.doctor = d.length === 1 ? d[0].id : null; S.type = null; S.err = ''; loadSlots(); }
    else if (a === 'mode') { S.mode = v; S.wErr = ''; render(); }
    else if (a === 'wdoc') { S.wdoc = v || null; render(); }
    else if (a === 'doctor') { S.doctor = v; S.err = ''; loadSlots(); }
    else if (a === 'type') { S.type = v; render(); }
    else if (a === 'day') { S.day = days[+v]; S.err = ''; loadSlots(); }
    else if (a === 'slot') { S.slot = v; S.err = ''; render(); const f = root.querySelector('input[name=name]'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    else if (a === 'again') { S.done = null; S.slot = null; loadSlots(); }
    else if (a === 'wl-open') { S.wl = 'open'; S.wlErr = ''; render(); const f = root.querySelector('.wlform input'); if (f) f.focus(); }
  });

  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (e.target.dataset.act === 'walk') {
      S.name = String(fd.get('name') || '').trim(); S.phone = String(fd.get('phone') || '').trim();
      if (S.name.length < 2 || S.phone.replace(/\D/g, '').length < 8) { S.wErr = t('b_err_data'); return render(); }
      S.busy = true; S.wErr = ''; render();
      try {
        const r = await store.walkinJoin({ slug, doctorId: S.wcfg && S.wcfg.assign === 'auto' ? null : S.wdoc || (doctorsIn().length === 1 ? doctorsIn()[0].id : null), name: S.name, phone: S.phone });
        S.wdone = r || {};
      } catch (err) { S.wErr = window.RAFIQ_I18N.err(err.message) || t('err_generic'); }
      S.busy = false; render(); return window.scrollTo(0, 0);
    }
    if (e.target.dataset.act === 'wl') {
      const nm = String(fd.get('name') || '').trim(), ph = String(fd.get('phone') || '').trim();
      if (nm.length < 2 || ph.replace(/\D/g, '').length < 8) { S.wlErr = t('b_err_data'); return render(); }
      S.busy = true; S.wlErr = ''; render();
      try { await store.joinWaitlist(slug, S.doctor || null, nm, ph, String(fd.get('note') || '').trim()); S.wl = 'done'; }
      catch (err) { S.wlErr = window.RAFIQ_I18N.err(err.message) || t('err_generic'); }
      S.busy = false; return render();
    }
    S.name = String(fd.get('name') || '').trim(); S.phone = String(fd.get('phone') || '').trim(); S.mk = fd.get('mk') === 'on';
    if (S.name.length < 2 || S.phone.replace(/\D/g, '').length < 8) { S.err = t('b_err_data'); return render(); }
    S.busy = true; S.err = ''; render();
    try {
      const res = await store.book({ slug, doctorId: S.doctor, startsAt: S.slot, name: S.name, phone: S.phone, typeId: S.type, marketing: S.mk });
      const doc = (S.info.doctors || []).find(d => d.id === S.doctor), ty = (S.info.types || []).find(x => x.id === S.type);
      let pending = false; try { const inf = res && res.token ? await store.apptInfo(res.token) : null; pending = !!inf && inf.status === 'pending'; } catch (e) { pending = false; }
      S.done = { at: S.slot, doctor: doc ? doc.name : '', type: ty ? ty.name : '', token: res && res.token, pending };
    } catch (err) { S.err = window.RAFIQ_I18N.err(err.message) || t('err_generic'); await loadSlots(); }
    S.busy = false; render(); window.scrollTo(0, 0);
  });

  (async function init() {
    document.title = t('b_title') + ' — ' + t('app_name');
    try {
      const info = slug ? await store.bookingInfo(slug) : null;
      if (!info || !info.org) { S.err = t('b_invalid'); return render(); }
      S.info = info;
      try { S.wcfg = await store.walkinCfg(slug); } catch (e) { S.wcfg = null; }
      const deps = info.departments || [];
      if (deps.length === 1) S.dept = deps[0].id;
      const d = doctorsIn(); if (d.length === 1) S.doctor = d[0].id;
      S.day = days[0];
      render(); if (S.doctor) loadSlots();
    } catch (e) { S.err = t('b_invalid'); render(); }
  })();
})();
