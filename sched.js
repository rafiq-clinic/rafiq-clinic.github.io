// شاشة المواعيد والباركود: المواعيد القادمة، أوقات العمل، أنواع المواعيد، الباركود
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.ar;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };

  const DEFAULT_TYPES = {
    dental: [['كشف واستشارة', 15], ['حشو', 30], ['تنظيف', 30], ['علاج عصب', 60], ['خلع', 30], ['زراعة', 90]],
    _: [['كشف', 20], ['متابعة', 15], ['استشارة', 30]]
  };
  const SLOT_OPTIONS = [10, 15, 20, 30, 45, 60];

  const M = {
    tab: 'upcoming', loaded: false, busy: false, msg: '', err: '',
    hours: [], types: [], appts: [], qr: ''
  };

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
      time: new Intl.DateTimeFormat('ar', { hour: 'numeric', minute: '2-digit', timeZone: tz }),
      day: new Intl.DateTimeFormat('ar', { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz }),
      key: new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: tz })
    };
  }

  async function load(org, rerender) {
    M.loaded = false; M.err = '';
    try {
      const isDoctor = org.me.roles.includes('doctor');
      const [rows, types] = await Promise.all([isDoctor ? store.getAvailability() : Promise.resolve([]), store.getTypes()]);
      M.hours = rowsToWeek(rows) || emptyWeek();
      M.hoursSaved = rows.length > 0;
      M.types = types.length ? types.map(x => ({ id: x.id, name: x.name, minutes: x.minutes }))
        : (DEFAULT_TYPES[(org.departments[0] || {}).specialty] || DEFAULT_TYPES._).map(([name, minutes]) => ({ name, minutes }));
      M.typesSaved = types.length > 0;
      const from = new Date(); from.setHours(0, 0, 0, 0);
      M.appts = await store.listAppointments(from.toISOString(), new Date(from.getTime() + 8 * 864e5).toISOString());
      M.loaded = true;
    } catch (e) { M.err = e.message || t('err_generic'); M.loaded = true; }
    rerender();
    if (window.RafiqQR) window.RafiqQR.svg(bookingLink(org)).then(s => { M.qr = s; rerender(); }).catch(() => {});
  }

  function viewUpcoming(org) {
    if (!M.appts.length) return `<div class="card empty">${esc(t('no_appts'))}</div>`;
    const f = fmt(org); const todayKey = f.key.format(new Date());
    const groups = {};
    for (const a of M.appts) { const k = f.key.format(new Date(a.starts_at)); (groups[k] = groups[k] || []).push(a); }
    return Object.keys(groups).map(k => `
      <h3 class="dayh">${k === todayKey ? esc(t('today')) + ' · ' : ''}${esc(f.day.format(new Date(groups[k][0].starts_at)))}</h3>
      <div class="card list">
        ${groups[k].map(a => {
          const p = a.patients || {}, ty = a.appointment_types;
          const acts = a.status === 'booked' ? [['arrived', 'act_arrived'], ['cancelled', 'act_cancel']]
            : (a.status === 'arrived' || a.status === 'ready') ? [['in_room', 'act_in_room']]
            : a.status === 'in_room' ? [['done', 'act_done']] : [];
          return `<div class="appt st-${esc(a.status)}">
            <div class="when">${esc(f.time.format(new Date(a.starts_at)))}</div>
            <div class="who"><button class="linkname" data-act="s-openp" data-id="${esc(a.patient_id)}">${esc(p.full_name)}</button><small dir="ltr">${esc(p.phone)}</small>
              ${a.booked_name && (a.booked_name.trim().split(/\s+/)[0] !== String(p.full_name || '').trim().split(/\s+/)[0]) ? `<small class="namewarn">${esc(t('name_mismatch', { n: a.booked_name }))}</small>` : ''}
              <small>${ty ? esc(ty.name) + ' · ' : ''}${a.source === 'qr' ? esc(t('src_qr')) : ''}</small></div>
            <div class="side"><span class="chip-st">${esc(t('st_' + a.status))}</span>
              ${(a.status === 'booked' || a.status === 'arrived') && a.public_token && window.RafiqPatients ? `<a class="btn small wa" href="${esc(window.RafiqPatients.waIntake(a, org))}" target="_blank" rel="noopener">${esc(t('send_intake'))}</a>` : ''}
              ${acts.map(([s, l]) => `<button class="btn small ${s === 'cancelled' ? 'ghost' : ''}" data-act="s-status" data-id="${esc(a.id)}" data-v="${s}">${esc(t(l))}</button>`).join('')}</div>
          </div>`;
        }).join('')}
      </div>`).join('');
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
    const link = bookingLink(org);
    return `<div class="card qrcard">
        <h2>${esc(t('qr_title'))}</h2>
        <p class="muted">${esc(t('qr_hint'))}</p>
        <div class="qrbox">${M.qr || '<div class="qrph"></div>'}</div>
        ${!M.hoursSaved && org.me.roles.includes('doctor') ? `<p class="warn small">${esc(t('qr_needs_hours'))}</p>` : ''}
        ${org.kind === 'complex' ? `<p class="note small">${esc(t('complex_soon'))}</p>` : ''}
        <div class="linkrow"><code dir="ltr">${esc(link)}</code><button class="btn small" data-act="copy" data-v="${esc(link)}">${esc(t('copy'))}</button></div>
        <div class="btnrow">
          <a class="btn primary" href="${esc(posterLink(org))}" target="_blank" rel="noopener">${esc(t('print_poster'))}</a>
          <a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${esc(t('open_booking'))}</a>
          ${M.qr ? `<a class="btn" download="rafiq-qr.svg" href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(M.qr)}">${esc(t('download_qr'))}</a>` : ''}
        </div>
      </div>`;
  }

  function view(org) {
    const isDoctor = org.me.roles.includes('doctor');
    const tabs = [['upcoming', 'tab_upcoming']].concat(isDoctor ? [['hours', 'tab_hours']] : []).concat([['types', 'tab_types'], ['qr', 'tab_qr']]);
    let body = '';
    if (!M.loaded) body = `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;
    else if (M.tab === 'hours') body = viewHours();
    else if (M.tab === 'types') body = viewTypes();
    else if (M.tab === 'qr') body = viewQR(org);
    else body = (M.err ? `<p class="err">${esc(M.err)}</p>` : '') + viewUpcoming(org);
    return `<h1>${esc(t('sched_title'))}</h1>
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${M.tab === k}" class="${M.tab === k ? 'on' : ''}" data-act="s-tab" data-v="${k}">${esc(t(l))}</button>`).join('')}</div>
      ${body}`;
  }

  async function handle(el, ev, org, rerender) {
    const a = el.dataset.act, i = +el.dataset.i, j = +el.dataset.j;
    if (a === 's-openp') { return window.RafiqApp.openPatient(el.dataset.id); }
    if (a === 's-tab') { M.tab = el.dataset.v; M.msg = ''; M.err = ''; return rerender(); }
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
      } catch (e) { M.err = e.message || t('err_generic'); }
      M.busy = false; return rerender();
    }
    if (a === 's-status') {
      el.disabled = true;
      try { await store.setAppointmentStatus(el.dataset.id, el.dataset.v); const x = M.appts.find(y => y.id === el.dataset.id); if (x) x.status = el.dataset.v; }
      catch (e) { M.err = e.message || t('err_generic'); }
      return rerender();
    }
  }

  window.RafiqSched = { view, load, handle, state: M };
})();
