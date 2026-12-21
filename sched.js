// شاشة المواعيد والباركود: المواعيد القادمة، أوقات العمل، أنواع المواعيد، الباركود
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.cur;
  const showPhone = (p) => { const s = /^[1-9]\d{9,14}$/.test(String(p || '')) ? '+' + p : (p || ''); return s ? '\u2066' + s + '\u2069' : ''; }; // v64: عزل الرقم كي لا تنقلب علامة + في الواجهة العربية
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };

  const DEFAULT_TYPES = {
    dental: L.def_types_dental,
    _: L.def_types_generic
  };
  const SLOT_OPTIONS = [10, 15, 20, 30, 45, 60];

  const M = {
    tab: 'upcoming', loaded: false, busy: false, msg: '', err: '',
    hours: [], types: [], appts: [], qr: '', doctors: [], fdoc: '', qrDoc: '',
    nb: null  // نموذج الحجز من العيادة: { doctor, day, slots, slot, name, phone, type, busy, err, done }
  };
  const roleOf = (org, r) => (org.me.roles || []).includes(r);
  const seesAll = (org) => roleOf(org, 'admin') || roleOf(org, 'reception');

  function emptyWeek() {
    // افتراضي: السبت–الخميس ٩–١ و٤–٨، الجمعة إجازة
    return [0, 1, 2, 3, 4, 5, 6].map(d => ({ weekday: d, on: d !== 5, slot: 30, periods: d === 5 ? [] : [{ start: '09:00', end: '13:00' }, { start: '16:00', end: '20:00' }] }));
  }
  function rowsToWeek(rows) {
    if (!rows.length) return null;
    return [0, 1, 2, 3, 4, 5, 6].map(d => {
      const r = rows.filter(x => x.weekday === d);
      return { weekday: d, on: r.length > 0, slot: r[0] ? r[0].slot_minutes : 30, periods: r.length ? r.map(x => ({ start: x.start_time, end: x.end_time })) : [{ start: '09:00', end: '13:00' }] };
    });
  }
  function weekToRows(week) {
    const rows = [];
    for (const d of week) if (d.on) for (const p of d.periods) {
      if (!(p.end > p.start)) throw new Error(t('err_time'));
      rows.push({ weekday: d.weekday, start_time: p.start, end_time: p.end, slot_minutes: +d.slot });
    }
    return rows;
  }

  const bookingLink = (org) => location.origin + location.pathname.replace(/[^/]*$/, '') + 'book.html?s=' + org.booking_slug;
  const posterLink = (org) => location.origin + location.pathname.replace(/[^/]*$/, '') + 'print.html?s=' + org.booking_slug + '&n=' + encodeURIComponent(org.name);

  function fmt(org) {
    const tz = org.timezone || undefined;
    return {
      time: new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { hour: 'numeric', minute: '2-digit', timeZone: tz }),
      day: new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz }),
      key: new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: tz })
    };
  }

  async function load(org, rerender) {
    M.loaded = false; M.err = '';
    try {
      const isDoctor = org.me.roles.includes('doctor');
      // v44: أربعة طلبات مستقلة تعمل معاً بدل ثلاث جولات متتالية
      const from = new Date(); from.setHours(0, 0, 0, 0);
      const [rows, types, appts, doctors] = await Promise.all([isDoctor ? store.getAvailability() : Promise.resolve([]), store.getTypes(),
        store.listAppointments(from.toISOString(), new Date(from.getTime() + 8 * 864e5).toISOString()), store.listDoctors().catch(() => [])]);
      M.hours = rowsToWeek(rows) || emptyWeek();
      M.hoursSaved = rows.length > 0;
      M.types = types.length ? types.map(x => ({ id: x.id, name: x.name, minutes: x.minutes }))
        : (DEFAULT_TYPES[(org.departments[0] || {}).specialty] || DEFAULT_TYPES._).map(([name, minutes]) => ({ name, minutes }));
      M.typesSaved = types.length > 0;
      M.appts = appts;
      M.doctors = doctors;
      M.an = isDoctor ? await store.listApptNotes(M.appts.filter(a => a.doctor_id === org.me.user_id).map(a => a.id)).catch(() => ({})) : {};
      M.loaded = true;
      if (window.RafiqMore) window.RafiqMore.loadSched();
    } catch (e) { M.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); M.loaded = true; }
    rerender();
    makeQR(org, rerender);
  }

  function makeQR(org, rerender) {
    const d = M.qrDoc && M.doctors.find(x => x.user_id === M.qrDoc);
    const link = d ? docLink(d) : bookingLink(org);
    M.qr = '';
    if (window.RafiqQR) window.RafiqQR.svg(link).then(s => { M.qr = s; rerender(); }).catch(() => {});
  }
  const docLink = (d) => location.origin + location.pathname.replace(/[^/]*$/, '') + 'book.html?s=' + d.booking_slug;
  const docName = (id) => (M.doctors.find(d => d.user_id === id) || {}).display_name || '';

  function newBookingForm(org) {
    const nb = M.nb; if (!nb) return '';
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; });
    const f = fmt(org);
    if (nb.done) return `<div class="card nbdone" role="status"><b>${esc(t('nb_done'))}</b><p class="small muted">${esc(nb.done)}</p>
      <div class="btnrow start"><button class="btn small" data-act="s-nb-new">${esc(t('nb_another'))}</button><button class="btn small ghost" data-act="s-nb-close">${esc(t('back'))}</button></div></div>`;
    return `<div class="card nbform">
      <div class="shead"><h2>${esc(t('nb_title'))}</h2><button class="btn link small" data-act="s-nb-close" aria-label="${esc(t('close_btn'))}">✕</button></div>
      ${M.doctors.length > 1 && seesAll(org) ? `<label class="field"><span>${esc(t('nb_doctor'))}</span><select data-act="s-nb-doc"><option value="">—</option>${M.doctors.map(d => `<option value="${esc(d.user_id)}" ${nb.doctor === d.user_id ? 'selected' : ''}>${esc(d.display_name)}</option>`).join('')}</select></label>` : ''}
      ${nb.doctor ? `<div class="field"><span>${esc(t('b_day'))}</span><div class="days">${days.map((d, i) => `<button class="dayb ${nb.day && +nb.day === +d ? 'sel' : ''}" data-act="s-nb-day" data-i="${i}"><small>${esc(i === 0 ? t('today') : new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { weekday: 'short' }).format(d))}</small><b>${esc(new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { day: 'numeric' }).format(d))}</b></button>`).join('')}</div></div>` : ''}
      ${nb.doctor ? `<div class="btnrow start"><button type="button" class="btn small ${nb.walk ? 'primary' : ''}" data-act="s-nb-walk">${esc(t('wk_now'))}</button></div>` : ''}
      ${nb.walk ? `<form data-act="s-nb" class="stack"><p class="small muted">${esc(t('wk_staff_hint'))}</p>
        ${M.types.filter(x => x.id).length ? `<label class="field"><span>${esc(t('b_type'))}</span><select name="type"><option value="">—</option>${M.types.filter(x => x.id).map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}
        ${pickField(nb)}
        <label class="field"><span>${esc(t('b_name'))}</span><input name="name" required value="${esc(nb.name || '')}"></label>
        <label class="field"><span>${esc(t('b_phone'))}</span><input name="phone" type="tel" inputmode="tel" dir="ltr" required value="${esc(nb.phone || '')}"></label>
        ${extraFields(nb)}
        <button class="btn primary" ${nb.busy ? 'disabled' : ''}>${esc(nb.busy ? t('saving') : t('wk_add'))}</button></form>` : ''}
      ${!nb.walk && nb.day ? (nb.slots === null ? `<p class="muted small">${esc(t('b_loading'))}</p>` : nb.slots.length ? `<div class="grid3">${nb.slots.map(x => `<button class="chip ${nb.slot === x ? 'sel' : ''}" data-act="s-nb-slot" data-v="${esc(x)}">${esc(f.time.format(new Date(x)))}</button>`).join('')}</div>` : `<p class="muted small">${esc(t('b_no_slots'))}</p>`) : ''}
      ${!nb.walk && nb.slot ? `<form data-act="s-nb" class="stack">
        ${M.types.filter(x => x.id).length ? `<label class="field"><span>${esc(t('b_type'))}</span><select name="type"><option value="">—</option>${M.types.filter(x => x.id).map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}
        ${pickField(nb)}
        <label class="field"><span>${esc(t('b_name'))}</span><input name="name" required value="${esc(nb.name || '')}"></label>
        <label class="field"><span>${esc(t('b_phone'))}</span><input name="phone" type="tel" inputmode="tel" dir="ltr" required value="${esc(nb.phone || '')}"></label>
        ${extraFields(nb)}
        <button class="btn primary" ${nb.busy ? 'disabled' : ''}>${esc(nb.busy ? t('saving') : t('b_confirm') + ' · ' + f.time.format(new Date(nb.slot)))}</button>
      </form>` : ''}
      ${nb.err ? `<p class="err" role="alert">${esc(nb.err)}</p>` : ''}
    </div>`;
  }

  // v88: اختيار مريض مسجل سابقًا عند الحجز أو الحضور بدون موعد
  function pickRows(nb) {
    const r = nb.res; if (!r) return '';
    if (!r.length) return `<p class="small muted">${esc(t('nbp_none'))}</p>`;
    return r.slice(0, 8).map(p => `<button type="button" class="nbpick" data-act="s-nb-pick" data-id="${esc(p.id)}"><b>${esc(p.full_name)}</b><small dir="ltr">${esc(p.phone || '')}</small><small>${esc(t('nbp_file', { n: p.file_no || '—' }))}</small></button>`).join('');
  }
  function pickField(nb) {
    if (nb.pick) return `<div class="nbpicked" role="status"><span>✓ ${esc(t('nbp_picked'))}: <b>${esc(nb.pick.full_name)}</b> · ${esc(t('nbp_file', { n: nb.pick.file_no || '—' }))}</span><button type="button" class="btn link small" data-act="s-nb-unpick">${esc(t('nbp_change'))}</button></div>`;
    return `<div class="field nbp"><span>${esc(t('nbp_label'))}</span><input type="search" data-act="s-nb-q" autocomplete="off" enterkeyhint="search" placeholder="${esc(t('nbp_ph'))}" value="${esc(nb.q || '')}"><div class="nbres" id="nbres">${pickRows(nb)}</div><small class="muted">${esc(t('nbp_hint'))}</small></div>`;
  }
  let pickT = 0, pickN = 0;
  function pickSearch(el) {
    const nb = M.nb; if (!nb) return;
    nb.q = el.value; clearTimeout(pickT);
    const q = nb.q.trim(), box = () => document.getElementById('nbres');
    if (q.length < 2) { nb.res = null; const b = box(); if (b) b.innerHTML = ''; return; }
    pickT = setTimeout(async () => {
      const n = ++pickN; let r = [];
      try { r = await store.listPatients(q); } catch (e) { r = []; }
      if (n !== pickN || !M.nb || M.nb !== nb || nb.pick) return;
      nb.res = r; const b = box(); if (b) b.innerHTML = pickRows(nb);
    }, 250);
  }

  // v74: بيانات اختيارية عند الحجز (رقم الملف القديم، الهوية، سنة الميلاد، الجنس، ملاحظة)
  function extraFields(nb) {
    const x = nb.x || {}, open = Object.keys(x).some(k => x[k]);
    return `<details class="nbx" ${open ? 'open' : ''}><summary>${esc(t('nbx_title'))}</summary><div class="stack">
      <label class="field"><span>${esc(t('nbx_legacy'))}</span><input name="x_legacy" maxlength="40" dir="auto" autocomplete="off" value="${esc(x.legacy || '')}"></label>
      <div class="row2"><label class="field"><span>${esc(t('nbx_nid'))}</span><input name="x_nid" maxlength="20" inputmode="numeric" dir="ltr" autocomplete="off" value="${esc(x.nid || '')}"></label>
      <label class="field"><span>${esc(t('pm_birth'))}</span><input name="x_birth" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" dir="ltr" placeholder="1985" value="${esc(x.birth || '')}"></label></div>
      <label class="field"><span>${esc(t('pm_sex'))}</span><select name="x_sex"><option value="">—</option><option value="m" ${x.sex === 'm' ? 'selected' : ''}>${esc(t('pm_male'))}</option><option value="f" ${x.sex === 'f' ? 'selected' : ''}>${esc(t('pm_female'))}</option></select></label>
      <label class="field"><span>${esc(t('nbx_note'))}</span><textarea name="x_note" rows="2" maxlength="2000">${esc(x.note || '')}</textarea></label>
    </div></details>`;
  }
  async function saveExtra(nb, patientId) {
    const x = nb.x || {}; if (!Object.keys(x).some(k => x[k])) return;
    try { await store.patientSetExtra({ patientId, phone: nb.phone, doctorId: nb.doctor, legacy: x.legacy, nid: x.nid, birth: x.birth, sex: x.sex, note: x.note }); nb.x = {}; }
    catch (e) { nb.done += ' · ⚠️ ' + t('nbx_fail'); }
  }

  function viewUpcoming(org) {
    const all = seesAll(org), multi = M.doctors.length > 1;
    const canBook = all || roleOf(org, 'doctor');
    const top = (canBook && !M.nb ? `<button class="btn ok block" data-act="s-nb-open">${esc(t('nb_open'))}</button>` : '') + newBookingForm(org)
      + (window.RafiqGrowth ? window.RafiqGrowth.remindBar(M.appts, org) : '') + (window.RafiqMore ? window.RafiqMore.followBar(org) : '')
      + (all && multi ? `<div class="chips filt"><button class="chip ${!M.fdoc ? 'sel' : ''}" data-act="s-fdoc" data-v="">${esc(t('all_doctors'))}</button>${M.doctors.map(d => `<button class="chip ${M.fdoc === d.user_id ? 'sel' : ''}" data-act="s-fdoc" data-v="${esc(d.user_id)}">${esc(d.display_name)}</button>`).join('')}</div>` : '');
    const list = M.appts.filter(a => !M.fdoc || a.doctor_id === M.fdoc);
    const npend = list.filter(a => a.status === 'pending').length;
    const pendBar = npend ? `<div class="note warn" role="status"><b>${esc(t('pend_bar', { n: npend }))}</b></div>` : '';
    if (!list.length) return top + `<div class="card empty">${esc(t('no_appts'))}</div>`;
    // طلبات الحجز بانتظار الموافقة تظهر أولاً
    const f = fmt(org); const todayKey = f.key.format(new Date());
    const groups = {};
    for (const a of list) { const k = f.key.format(new Date(a.starts_at)); (groups[k] = groups[k] || []).push(a); }
    return top + pendBar + Object.keys(groups).map(k => `
      <h3 class="dayh">${k === todayKey ? esc(t('today')) + ' · ' : ''}${esc(f.day.format(new Date(groups[k][0].starts_at)))}</h3>
      <div class="card list">
        ${groups[k].map(a => {
          const p = a.patients || {}, ty = a.appointment_types;
          const acts = a.status === 'booked' ? [['arrived', 'act_arrived'], ['cancelled', 'act_cancel']]
            : (a.status === 'arrived' || a.status === 'ready') ? [['in_room', 'act_in_room']]
            : a.status === 'in_room' ? [['done', 'act_done']] : [];
          return `<div class="appt st-${esc(a.status)}">
            <div class="when">${esc(f.time.format(new Date(a.starts_at)))}</div>
            <div class="who">${a.is_walkin ? `<span class="pill wk">${esc(t('wk_badge', { n: a.queue_no || '—' }))}</span> ` : ''}${a.room_ready_at && a.status !== 'done' ? `<span class="pill ok">✓ ${esc(a.room ? t('nu_room_n_ready', { r: a.room }) : t('nu_room_is_ready'))}</span> ` : ''}<button class="linkname" data-act="s-openp" data-id="${esc(a.patient_id)}">${esc(p.full_name)}</button><small dir="ltr">${esc(showPhone(p.phone))}</small>
              ${a.booked_name && (a.booked_name.trim().split(/\s+/)[0] !== String(p.full_name || '').trim().split(/\s+/)[0]) ? `<small class="namewarn">${esc(t('name_mismatch', { n: a.booked_name }))}</small>` : ''}
              <small>${ty ? esc(ty.name) + ' · ' : ''}${a.source === 'qr' ? esc(t('src_qr')) : a.source === 'staff' ? esc(t('src_staff')) : ''}${all && multi && a.doctor_id ? ' · ' + esc(docName(a.doctor_id)) : ''}</small></div>
            ${mine(a, org) ? anoteBlock(a) : ''}
            <div class="side"><span class="chip-st">${esc(t('st_' + a.status))}</span>${window.RafiqGrowth ? window.RafiqGrowth.rowBadges(a) + window.RafiqGrowth.rowActions(a, org) : ''}
              ${(a.status === 'booked' || a.status === 'arrived') && a.public_token && window.RafiqPatients ? `<a class="btn small wa" href="${esc(window.RafiqPatients.waIntake(a, org))}" target="_blank" rel="noopener">${esc(t('send_intake'))}</a>` : ''}
              ${a.status === 'cancelled' && org.booking_slug && p.phone && window.RafiqPatients ? `<a class="btn small wa" href="${esc(window.RafiqPatients.waBook(p, org, true))}" target="_blank" rel="noopener">${esc(t('send_rebook'))}</a>` : ''}
              ${a.status === 'pending' ? `<select class="durpick" aria-label="${esc(t('pend_len'))}" data-act="s-dur" data-id="${esc(a.id)}">${[10, 15, 20, 30, 45, 60, 90, 120].map(m => `<option value="${m}" ${m === durOf(a) ? 'selected' : ''}>${m} ${esc(t('minutes'))}</option>`).join('')}</select><button class="btn small ok" data-act="s-approve" data-id="${esc(a.id)}">${esc(t('pend_ok'))}</button><button class="btn small ghost" data-act="s-status" data-id="${esc(a.id)}" data-v="cancelled">${esc(t('pend_no'))}</button>` : ''}
              ${a.status === 'booked' && M.appr && M.appr[a.id] && p.phone ? `<a class="btn small wa" href="${esc(apprLink(a, p, org, f))}" target="_blank" rel="noopener">${esc(t('pend_send_ok'))}</a>` : ''}
              ${acts.map(([s, l]) => `<button class="btn small ${s === 'cancelled' ? 'ghost' : ''}" data-act="s-status" data-id="${esc(a.id)}" data-v="${s}">${esc(t(l))}</button>`).join('')}</div>
          </div>`;
        }).join('')}
      </div>`).join('');
  }

  // مدة الموعد بالدقائق (الافتراضي المقترح لطلب الموافقة)
  const durOf = (a) => { const m = Math.round((new Date(a.ends_at) - new Date(a.starts_at)) / 6e4); return [10, 15, 20, 30, 45, 60, 90, 120].includes(m) ? m : 30; };
  function apprLink(a, p, org, f) {
    const when = f.day.format(new Date(a.starts_at)) + ' ' + f.time.format(new Date(a.starts_at));
    const msg = t('wa_approved', { name: String(p.full_name || '').split(' ')[0], org: org.name, when });
    return window.RafiqChan.url(p.phone, msg);
  }

  // ملاحظة خاصة بالموعد: لطبيب الموعد فقط
  const mine = (a, org) => org.me.roles.includes('doctor') && a.doctor_id === org.me.user_id;
  function anoteBlock(a) {
    const n = (M.an || {})[a.id];
    if (M.anOpen === a.id) return `<form class="anote" data-act="s-an-save" data-id="${esc(a.id)}"><textarea name="note" rows="3" maxlength="2000" placeholder="${esc(t('an_ph'))}">${esc(n || '')}</textarea><div class="btnrow"><button class="btn small primary">${esc(t('save'))}</button><button type="button" class="btn small" data-act="s-an-close">${esc(t('back'))}</button></div><small class="muted">${esc(t('an_hint'))}</small></form>`;
    return `<div class="anote">${n ? `<p class="small">🔒 ${esc(n)}</p>` : ''}<button class="btn link small" data-act="s-an-open" data-id="${esc(a.id)}">${esc(n ? t('an_edit') : t('an_add'))}</button></div>`;
  }

  function viewHours() {
    return `<p class="muted">${esc(t('hours_hint'))}</p>
      ${M.hours.map((d, i) => `
      <div class="card day ${d.on ? '' : 'off'}">
        <div class="dayrow">
          <label class="switch"><input type="checkbox" data-act="s-day" data-i="${i}" ${d.on ? 'checked' : ''}><b>${esc(L.days[d.weekday])}</b></label>
          ${d.on ? `<label class="mini">${esc(t('slot_len'))}
            <select data-act="s-slot" data-i="${i}">${SLOT_OPTIONS.map(m => `<option value="${m}" ${+d.slot === m ? 'selected' : ''}>${m} ${esc(t('minutes'))}</option>`).join('')}</select></label>`
            : `<span class="muted small">${esc(t('day_off'))}</span>`}
        </div>
        ${d.on ? d.periods.map((p, j) => `
          <div class="period">
            <label>${esc(t('from'))}<input type="time" step="900" value="${esc(p.start)}" data-act="s-time" data-i="${i}" data-j="${j}" data-k="start"></label>
            <label>${esc(t('to'))}<input type="time" step="900" value="${esc(p.end)}" data-act="s-time" data-i="${i}" data-j="${j}" data-k="end"></label>
            ${d.periods.length > 1 ? `<button class="btn link danger small" data-act="s-delp" data-i="${i}" data-j="${j}">${esc(t('remove'))}</button>` : ''}
          </div>`).join('') + (d.periods.length < 2 ? `<button class="btn link small" data-act="s-addp" data-i="${i}">${esc(t('add_period'))}</button>` : '') : ''}
      </div>`).join('')}
      ${M.err ? `<p class="err" role="alert">${esc(M.err)}</p>` : ''}
      <button class="btn primary" data-act="s-save-hours" ${M.busy ? 'disabled' : ''}>${esc(M.busy ? t('saving') : M.msg === 'hours' ? t('saved') + ' ✓' : t('save'))}</button>`;
  }

  function viewTypes() {
    return `<p class="muted">${esc(t('types_hint'))}</p>
      <div class="card list">
        ${M.types.map((x, i) => `<div class="typerow">
          <input aria-label="${esc(t('type_name'))}" value="${esc(x.name)}" data-act="s-tname" data-i="${i}">
          <select aria-label="${esc(t('slot_len'))}" data-act="s-tmin" data-i="${i}">${[10, 15, 20, 30, 45, 60, 90, 120].map(m => `<option value="${m}" ${+x.minutes === m ? 'selected' : ''}>${m} ${esc(t('minutes'))}</option>`).join('')}</select>
          <button class="btn link danger small" data-act="s-tdel" data-i="${i}" aria-label="${esc(t('remove'))}">✕</button>
        </div>`).join('')}
        <button class="btn link" data-act="s-tadd">${esc(t('add_type'))}</button>
      </div>
      ${M.err ? `<p class="err" role="alert">${esc(M.err)}</p>` : ''}
      <button class="btn primary" data-act="s-save-types" ${M.busy ? 'disabled' : ''}>${esc(M.busy ? t('saving') : M.msg === 'types' ? t('saved') + ' ✓' : t('save'))}</button>`;
  }

  function viewQR(org) {
    const d = M.qrDoc && M.doctors.find(x => x.user_id === M.qrDoc);
    const link = d ? docLink(d) : bookingLink(org);
    const pick = org.kind === 'complex' && M.doctors.length ? `<div class="chips filt"><button class="chip ${!M.qrDoc ? 'sel' : ''}" data-act="s-qrdoc" data-v="">${esc(t('qr_complex'))}</button>${M.doctors.map(x => `<button class="chip ${M.qrDoc === x.user_id ? 'sel' : ''}" data-act="s-qrdoc" data-v="${esc(x.user_id)}">${esc(x.display_name)}</button>`).join('')}</div>` : '';
    return `<div class="card qrcard">
        <h2>${esc(d ? t('qr_doc_title', { n: d.display_name }) : t('qr_title'))}</h2>
        ${pick}
        <p class="muted">${esc(t(d ? 'qr_doc_hint' : 'qr_hint'))}</p>
        <div class="qrbox">${M.qr || '<div class="qrph"></div>'}</div>
        ${roleOf(org, 'admin') ? `<div class="apprbox"><label class="switch"><input type="checkbox" data-act="s-bk-appr" data-v="${org.booking_approval ? '0' : '1'}" ${org.booking_approval ? 'checked' : ''}><b>${esc(t('bk_appr'))}</b></label><p class="muted small">${esc(t('bk_appr_hint'))}</p>
          <label class="switch"><input type="checkbox" data-act="s-wk-on" ${org.walkin_enabled !== false ? 'checked' : ''}><b>${esc(t('wk_set_on'))}</b></label>
          <label class="field inline"><span>${esc(t('wk_set_max'))}</span><input type="number" min="1" max="200" dir="ltr" data-act="s-wk-max" value="${esc(org.walkin_max || 15)}" style="max-width:90px"></label>
          ${org.kind === 'complex' ? `<div class="field"><span>${esc(t('wk_set_assign'))}</span><div class="chips filt"><button class="chip ${org.walkin_assign !== 'auto' ? 'sel' : ''}" data-act="s-wk-as" data-v="choose">${esc(t('wk_as_choose'))}</button><button class="chip ${org.walkin_assign === 'auto' ? 'sel' : ''}" data-act="s-wk-as" data-v="auto">${esc(t('wk_as_auto'))}</button></div></div>` : ''}${M.err ? `<p class="err" role="alert">${esc(M.err)}</p>` : ''}</div>` : ''}
        ${!M.hoursSaved && org.me.roles.includes('doctor') ? `<p class="warn small">${esc(t('qr_needs_hours'))}</p>` : ''}
        <div class="linkrow"><code dir="ltr">${esc(link)}</code><button class="btn small" data-act="copy" data-v="${esc(link)}">${esc(t('copy'))}</button></div>
        <div class="btnrow">
           <a class="btn primary" href="${esc(d ? posterLink({ booking_slug: d.booking_slug, name: org.name + ' — ' + d.display_name }) : posterLink(org))}" target="_blank" rel="noopener">${esc(t('print_poster'))}</a>
          <a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${esc(t('open_booking'))}</a>
          ${M.qr ? `<a class="btn" download="rafiq-qr.svg" href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(M.qr)}">${esc(t('download_qr'))}</a>` : ''}
        </div>
      </div>`;
  }

  function view(org) {
    const isDoctor = roleOf(org, 'doctor'), admin = roleOf(org, 'admin');
    const tabs = [['upcoming', 'tab_upcoming']].concat(window.RafiqBoard && (seesAll(org) || isDoctor) ? [['board', 'tab_board']] : []).concat([['waitlist', 'tab_waitlist']]).concat(isDoctor ? [['hours', 'tab_hours']] : []).concat(isDoctor || admin ? [['types', 'tab_types']] : []).concat([['qr', 'tab_qr']]).concat(window.RafiqLink && (isDoctor || admin) ? [['ext', 'tab_ext']] : []);
    if (!tabs.some(x => x[0] === M.tab)) M.tab = 'upcoming';
    let body = '';
    if (!M.loaded) body = `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;
    else if (M.tab === 'board') body = window.RafiqBoard.view(org, M.doctors);
    else if (M.tab === 'hours') body = viewHours();
    else if (M.tab === 'types') body = viewTypes();
    else if (M.tab === 'qr') body = viewQR(org);
    else if (M.tab === 'ext') body = window.RafiqLink.extView(org, M.doctors, M.appts);
    else if (M.tab === 'waitlist') body = window.RafiqMore ? window.RafiqMore.waitlistView(org, M.doctors) : '';
    else body = (M.err ? `<p class="err">${esc(M.err)}</p>` : '') + viewUpcoming(org);
    return `<h1>${esc(t('sched_title'))}</h1>
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${M.tab === k}" class="${M.tab === k ? 'on' : ''}" data-act="s-tab" data-v="${k}">${esc(t(l))}${k === 'waitlist' && window.RafiqMore ? window.RafiqMore.waitBadge() : ''}</button>`).join('')}</div>
      ${body}`;
  }

  async function handle(el, ev, org, rerender) {
    const a = el.dataset.act, i = +el.dataset.i, j = +el.dataset.j;
    if (a === 's-openp') { return window.RafiqApp.openPatient(el.dataset.id); }
    if (a === 's-dur') { M.dur = M.dur || {}; M.dur[el.dataset.id] = +el.value; return; }
    if (a === 's-approve') {
      el.disabled = true;
      try { const mins = (M.dur || {})[el.dataset.id] || durOf(M.appts.find(y => y.id === el.dataset.id) || {}); await store.approveAppointment(el.dataset.id, mins); const x = M.appts.find(y => y.id === el.dataset.id); if (x) { x.status = 'booked'; x.ends_at = new Date(new Date(x.starts_at).getTime() + mins * 6e4).toISOString(); } M.appr = M.appr || {}; M.appr[el.dataset.id] = true; }
      catch (e) { M.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      return rerender();
    }
    if (a === 's-bk-appr') {
      el.disabled = true;
      try { await store.setBookingApproval(el.dataset.v === '1'); org.booking_approval = el.dataset.v === '1'; }
      catch (e) { M.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      return rerender();
    }
    if ((a === 's-wk-max' && ev.type === 'change') || a === 's-wk-on' || a === 's-wk-as') {
      const on = a === 's-wk-on' ? el.checked : org.walkin_enabled !== false;
      const mx = a === 's-wk-max' ? Math.max(1, Math.min(200, parseInt(el.value, 10) || 15)) : (org.walkin_max || 15);
      const as = a === 's-wk-as' ? el.dataset.v : (org.walkin_assign || 'choose');
      try { await store.setWalkin(org.id, on, mx, as); org.walkin_enabled = on; org.walkin_max = mx; org.walkin_assign = as; M.err = ''; }
      catch (e) { M.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      return rerender();
    }
    if (a === 's-an-open') { M.anOpen = el.dataset.id; return rerender(); }
    if (a === 's-an-close') { M.anOpen = null; return rerender(); }
    if (a === 's-fdoc') { M.fdoc = el.dataset.v; return rerender(); }
    if (a === 's-qrdoc') { M.qrDoc = el.dataset.v; rerender(); return makeQR(org, rerender); }
    if (a === 's-nb-open' || a === 's-nb-new') { M.nb = { doctor: M.doctors.length === 1 ? M.doctors[0].user_id : (roleOf(org, 'doctor') && !seesAll(org) ? org.me.user_id : (M.fdoc || '')), day: null, slots: null, slot: null }; return rerender(); }
    if (a === 's-nb-close') { M.nb = null; return rerender(); }
    if (a === 's-nb-q') { if (ev.type === 'input') pickSearch(el); return; }
    if (a === 's-nb-pick') { const p = (M.nb.res || []).find(x => x.id === el.dataset.id); if (p) Object.assign(M.nb, { pick: { id: p.id, full_name: p.full_name, file_no: p.file_no }, name: p.full_name, phone: p.phone || '', res: null, q: '', err: '' }); return rerender(); }
    if (a === 's-nb-unpick') { Object.assign(M.nb, { pick: null, name: '', phone: '', res: null, q: '' }); return rerender(); }
    if (a === 's-nb-walk') { Object.assign(M.nb, { walk: !M.nb.walk, slot: null, err: '' }); return rerender(); }
    if (a === 's-nb-doc' && ev.type === 'change') { Object.assign(M.nb, { doctor: el.value, day: null, slots: null, slot: null, err: '' }); return rerender(); }
    if (a === 's-nb-day') {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i);
      Object.assign(M.nb, { day: d, slots: null, slot: null, err: '' }); rerender();
      try { M.nb.slots = await store.freeSlots(M.nb.doctor, store.localDate(d)); } catch (e) { M.nb.slots = []; M.nb.err = window.RAFIQ_I18N.err(e.message); }
      return rerender();
    }
    if (a === 's-nb-slot') { M.nb.slot = el.dataset.v; M.nb.err = ''; rerender(); const n = document.querySelector('form[data-act=s-nb] input[name=name]'); if (n) n.focus(); return; }
    if (a === 's-tab') { M.tab = el.dataset.v; M.msg = ''; M.err = ''; if (M.tab === 'ext' && window.RafiqLink) window.RafiqLink.state.links = null; return rerender(); }
    if (a === 's-day') { M.hours[i].on = el.checked; if (el.checked && !M.hours[i].periods.length) M.hours[i].periods = [{ start: '09:00', end: '13:00' }]; M.msg = ''; return rerender(); }
    if (a === 's-slot') { M.hours[i].slot = +el.value; M.msg = ''; return; }
    if (a === 's-time') { M.hours[i].periods[j][el.dataset.k] = el.value; M.msg = ''; return; }
    if (a === 's-addp') { M.hours[i].periods.push({ start: '16:00', end: '20:00' }); return rerender(); }
    if (a === 's-delp') { M.hours[i].periods.splice(j, 1); return rerender(); }
    if (a === 's-tname') { M.types[i].name = el.value; M.msg = ''; return; }
    if (a === 's-tmin') { M.types[i].minutes = +el.value; M.msg = ''; return; }
    if (a === 's-tdel') { M.types.splice(i, 1); return rerender(); }
    if (a === 's-tadd') { M.types.push({ name: '', minutes: 30 }); rerender(); const ins = document.querySelectorAll('[data-act=s-tname]'); if (ins.length) ins[ins.length - 1].focus(); return; }
    if (a === 's-save-hours' || a === 's-save-types') {
      M.busy = true; M.err = ''; M.msg = ''; rerender();
      try {
        if (a === 's-save-hours') { await store.saveAvailability(weekToRows(M.hours)); M.hoursSaved = true; M.msg = 'hours'; }
        else {
          const list = M.types.filter(x => x.name.trim()).map(x => ({ ...x, name: x.name.trim() }));
          M.types = (await store.saveTypes(list)).map(x => ({ id: x.id, name: x.name, minutes: x.minutes })); M.typesSaved = true; M.msg = 'types';
        }
      } catch (e) { M.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      M.busy = false; return rerender();
    }
    if (a === 's-status') {
      el.disabled = true;
      try { await store.setAppointmentStatus(el.dataset.id, el.dataset.v); const x = M.appts.find(y => y.id === el.dataset.id); if (x) x.status = el.dataset.v; }
      catch (e) { M.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      return rerender();
    }
  }

  async function submit(form, org, rerender) {
    if (form.dataset.act === 's-an-save') {
      const id = form.dataset.id, note = String(new FormData(form).get('note') || '').trim();
      try { await store.saveApptNote(id, note); M.an = M.an || {}; if (note) M.an[id] = note; else delete M.an[id]; M.anOpen = null; M.err = ''; }
      catch (e) { M.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      return rerender();
    }
    if (form.dataset.act !== 's-nb' || !M.nb || M.nb.busy) return;
    const fd = new FormData(form), nb = M.nb;
    nb.name = String(fd.get('name') || '').trim(); nb.phone = String(fd.get('phone') || '').trim();
    if (nb.name.length < 2 || nb.phone.replace(/\D/g, '').length < 8) { nb.err = t('b_err_data'); return rerender(); }
    nb.x = { legacy: String(fd.get('x_legacy') || '').trim(), nid: String(fd.get('x_nid') || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s/g, ''), birth: String(fd.get('x_birth') || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim(), sex: String(fd.get('x_sex') || ''), note: String(fd.get('x_note') || '').trim() };
    if (nb.x.birth && (!/^\d{4}$/.test(nb.x.birth) || +nb.x.birth < 1900 || +nb.x.birth > new Date().getFullYear())) { nb.err = t('pm_birth_bad'); return rerender(); }
    nb.busy = true; nb.err = ''; rerender();
    if (nb.walk) {
      try {
        const r = await store.staffWalkin({ doctorId: nb.doctor, name: nb.name, phone: nb.phone, typeId: fd.get('type') || null });
        nb.done = nb.name + ' · ' + t('wk_queue_no', { n: (r && r.queue_no) || '—' }) + (M.doctors.length > 1 ? ' · ' + docName(nb.doctor) : '');
        await saveExtra(nb, null);
        nb.busy = false; const from = new Date(); from.setHours(0, 0, 0, 0); try { M.appts = await store.listAppointments(from.toISOString(), new Date(from.getTime() + 8 * 864e5).toISOString()); } catch (x) {} return rerender();
      } catch (e) { nb.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); nb.busy = false; return rerender(); }
    }
    try {
      const bk = await store.staffBook({ doctorId: nb.doctor, startsAt: nb.slot, name: nb.name, phone: nb.phone, typeId: fd.get('type') || null });
      const f = fmt(org);
      nb.done = nb.name + ' · ' + f.day.format(new Date(nb.slot)) + ' · ' + f.time.format(new Date(nb.slot)) + (M.doctors.length > 1 ? ' · ' + docName(nb.doctor) : '');
      await saveExtra(nb, bk && bk.patient_id);
      const from = new Date(); from.setHours(0, 0, 0, 0);
      M.appts = await store.listAppointments(from.toISOString(), new Date(from.getTime() + 8 * 864e5).toISOString());
    } catch (e) { nb.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); nb.slot = null; try { nb.slots = await store.freeSlots(nb.doctor, store.localDate(nb.day)); } catch (x) {} }
    nb.busy = false; rerender();
  }

  // v46: تحديث صامت لقائمة المواعيد عند وصول إشعار لحظي (بلا شاشة تحميل)
  async function refreshAppts(org, rerender) {
    if (!M.loaded || M.busy) return;
    try {
      const from = new Date(); from.setHours(0, 0, 0, 0);
      const appts = await store.listAppointments(from.toISOString(), new Date(from.getTime() + 8 * 864e5).toISOString());
      M.appts = appts;
      if (org.me.roles.includes('doctor')) M.an = await store.listApptNotes(appts.filter(a => a.doctor_id === org.me.user_id).map(a => a.id)).catch(() => M.an);
      rerender();
    } catch (e) {}
  }
  window.RafiqSched = { view, load, handle, submit, state: M, refreshAppts };
})();
