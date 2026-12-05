// v20: جدول المواعيد المرئي (يوم لكل الأطباء / أسبوع لطبيب) + إدارة الأقسام
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const roles = (o) => (o && o.me && o.me.roles) || [];
  const seesAll = (o) => roles(o).includes('admin') || roles(o).includes('reception');
  const isAdmin = (o) => roles(o).includes('admin');
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const errOf = (e) => I18.err(e && e.message) || t('err_generic');
  const PX = 1.4;            // بكسل لكل دقيقة
  const DAY = 864e5;
  const mid = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const hm = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
  const minsOf = (d) => d.getHours() * 60 + d.getMinutes();
  const fTime = new Intl.DateTimeFormat(I18.loc, { hour: 'numeric', minute: '2-digit' });
  const fHour = new Intl.DateTimeFormat(I18.loc, { hour: 'numeric' });
  const fDayS = new Intl.DateTimeFormat(I18.loc, { weekday: 'short', day: 'numeric', month: 'short' });
  const fDayL = new Intl.DateTimeFormat(I18.loc, { weekday: 'long', day: 'numeric', month: 'long' });
  const weekStart = (d) => { const s = L.dir === 'rtl' ? 6 : 0; const x = mid(d); while (x.getDay() !== s) x.setDate(x.getDate() - 1); return x; };

  const B = { mode: 'day', date: mid(new Date()), doc: '', dep: '', data: null, appts: [], key: '', loading: false, err: '' };

  function range() {
    if (B.mode === 'week') { const s = weekStart(B.date); return [s, addDays(s, 7)]; }
    return [mid(B.date), addDays(mid(B.date), 1)];
  }
  const keyNow = (o) => [B.mode, +B.date, B.mode === 'week' ? docFor(o) : '', o.id].join('|');
  function docFor(o) { return seesAll(o) ? B.doc : o.me.user_id; }

  async function load(o) {
    const k = keyNow(o); if (B.loading === k) return;
    B.loading = k; B.err = '';
    const [f, to] = range();
    try {
      const [data, appts] = await Promise.all([store.boardData(f.toISOString(), to.toISOString()), store.listAppointments(f.toISOString(), to.toISOString())]);
      if (B.loading !== k) return;
      B.data = data; B.appts = appts || []; B.key = k;
    } catch (e) { B.err = errOf(e); B.key = k; B.data = { avail: [], closed: [] }; B.appts = []; }
    B.loading = false; rr();
  }

  // ---------- العرض ----------
  function view(o, doctors) {
    doctors = (doctors || []).slice();
    if (!seesAll(o)) { B.mode = 'week'; doctors = doctors.filter(d => d.user_id === o.me.user_id); if (!doctors.length && roles(o).includes('doctor')) doctors = [{ user_id: o.me.user_id, display_name: o.me.display_name, department_id: o.me.department_id }]; }
    if (doctors.length <= 1) B.mode = 'week';
    if (B.mode === 'week' && seesAll(o) && !doctors.some(d => d.user_id === B.doc)) B.doc = (doctors[0] || {}).user_id || '';
    if (B.key !== keyNow(o)) { if (!B.loading) setTimeout(() => load(o), 0); }
    const deps = (o.departments || []);
    const depIds = new Set(doctors.map(d => d.department_id).filter(Boolean));
    const showDep = seesAll(o) && B.mode === 'day' && o.kind === 'complex' && depIds.size > 1;
    if (B.dep && !depIds.has(B.dep)) B.dep = '';

    const head = `<div class="bd-bar">
      ${seesAll(o) && doctors.length > 1 ? `<div class="bd-seg" role="group">${['day', 'week'].map(m => `<button class="${B.mode === m ? 'on' : ''}" data-act="b-mode" data-v="${m}" aria-pressed="${B.mode === m}">${esc(t('bd_' + m))}</button>`).join('')}</div>` : ''}
      <div class="bd-nav">
        <button class="btn small ghost" data-act="b-move" data-v="-1" aria-label="${esc(t('bd_prev'))}">${L.dir === 'rtl' ? '›' : '‹'}</button>
        <button class="btn small ghost" data-act="b-today">${esc(t('today'))}</button>
        <button class="btn small ghost" data-act="b-move" data-v="1" aria-label="${esc(t('bd_next'))}">${L.dir === 'rtl' ? '‹' : '›'}</button>
        <input type="date" class="bd-date" data-act="b-date" value="${store.localDate(B.date)}" aria-label="${esc(t('b_day'))}">
      </div>
      </div>
      <p class="bd-title"><b>${esc(B.mode === 'week' ? fDayS.format(range()[0]) + ' – ' + fDayS.format(addDays(range()[0], 6)) : fDayL.format(B.date))}</b></p>
      ${B.mode === 'week' && seesAll(o) && doctors.length > 1 ? `<label class="field"><span>${esc(t('nb_doctor'))}</span><select data-act="b-doc">${doctors.map(d => `<option value="${esc(d.user_id)}" ${B.doc === d.user_id ? 'selected' : ''}>${esc(d.display_name)}</option>`).join('')}</select></label>` : ''}
      ${showDep ? `<div class="chips filt"><button class="chip ${!B.dep ? 'sel' : ''}" data-act="b-dep" data-v="">${esc(t('bd_all_deps'))}</button>${deps.filter(d => depIds.has(d.id)).map(d => `<button class="chip ${B.dep === d.id ? 'sel' : ''}" data-act="b-dep" data-v="${esc(d.id)}">${esc(store.depLabel(d))}</button>`).join('')}</div>` : ''}`;

    if (!doctors.length) return head + `<div class="card empty">${esc(t('bd_no_doctors'))}</div>`;
    if (B.key !== keyNow(o) || !B.data) return head + `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;

    // الأعمدة
    let cols;
    if (B.mode === 'day') {
      cols = doctors.filter(d => !B.dep || d.department_id === B.dep).map(d => ({ doc: d.user_id, day: mid(B.date), title: d.display_name, sub: store.depLabel(deps.find(x => x.id === d.department_id)) }));
    } else {
      const s = range()[0], d = doctors.find(x => x.user_id === docFor(o)) || doctors[0];
      cols = Array.from({ length: 7 }, (_, i) => ({ doc: d.user_id, day: addDays(s, i), title: fDayS.format(addDays(s, i)), sub: '' }));
    }
    const A = B.data.avail, C = B.data.closed;
    for (const c of cols) {
      const s = +c.day, e = s + DAY;
      c.periods = A.filter(r => r.doctor_id === c.doc && r.weekday === c.day.getDay()).map(r => [hm(r.start_time), hm(r.end_time)]);
      c.appts = B.appts.filter(a => a.doctor_id === c.doc && +new Date(a.starts_at) >= s && +new Date(a.starts_at) < e);
      c.closed = C.filter(x => x.doctor_id === c.doc && +new Date(x.starts_at) < e && +new Date(x.ends_at) > s);
      c.active = c.appts.filter(a => a.status !== 'cancelled' && a.status !== 'no_show').length;
    }
    // نطاق الساعات
    let lo = Infinity, hi = -Infinity;
    for (const c of cols) {
      for (const [a, b] of c.periods) { lo = Math.min(lo, a); hi = Math.max(hi, b); }
      for (const a of c.appts) { const st = new Date(a.starts_at), en = new Date(a.ends_at || +st + 30 * 6e4); lo = Math.min(lo, minsOf(st)); hi = Math.max(hi, minsOf(st) + Math.max(15, (en - st) / 6e4)); }
    }
    if (!isFinite(lo)) { lo = 9 * 60; hi = 17 * 60; }
    lo = Math.max(0, Math.floor(lo / 60) * 60); hi = Math.min(24 * 60, Math.ceil(hi / 60) * 60); if (hi - lo < 120) hi = Math.min(24 * 60, lo + 120);
    const H = (hi - lo) * PX, y = (m) => (m - lo) * PX;
    const now = new Date(), todayK = +mid(now);

    const hours = []; for (let m = lo; m <= hi; m += 60) hours.push(m);
    const axis = `<div class="bd-axis" style="height:${H}px">${hours.map(m => `<span style="top:${y(m)}px">${esc(fHour.format(new Date(2000, 0, 1, Math.floor(m / 60) % 24)))}</span>`).join('')}</div>`;
    const lines = hours.map(m => `<i class="bd-hl" style="top:${y(m)}px"></i>`).join('');
    const colHtml = cols.map((c, ci) => {
      const work = c.periods.map(([a, b]) => `<i class="bd-work" style="top:${y(a)}px;height:${(b - a) * PX}px"></i>`).join('');
      const cl = c.closed.map(x => {
        const st = Math.max(+new Date(x.starts_at), +c.day), en = Math.min(+new Date(x.ends_at), +c.day + DAY);
        const a = (st - +c.day) / 6e4, b = (en - +c.day) / 6e4;
        return `<div class="bd-closed" style="top:${y(a)}px;height:${Math.max(12, (b - a) * PX)}px"><small>${esc(x.reason || t('bd_closed'))}</small></div>`;
      }).join('');
      const ap = c.appts.map(a => {
        const st = new Date(a.starts_at), en = new Date(a.ends_at || +st + 30 * 6e4), m = minsOf(st), len = Math.max(15, (en - st) / 6e4);
        const p = a.patients || {}, nm = p.full_name || a.booked_name || '—', ty = a.appointment_types && a.appointment_types.name;
        return `<button class="bd-ap st-${esc(a.status)}" style="top:${y(m)}px;height:${Math.max(22, len * PX - 2)}px" data-act="b-open" data-id="${esc(a.patient_id)}" title="${esc(fTime.format(st) + ' · ' + nm + (ty ? ' · ' + ty : '') + ' · ' + t('st_' + a.status))}">
          <b>${esc(fTime.format(st))}</b> ${esc(nm)}${ty && len >= 25 ? `<small>${esc(ty)}</small>` : ''}</button>`;
      }).join('');
      const nowLine = +c.day === todayK && minsOf(now) >= lo && minsOf(now) <= hi ? `<i class="bd-now" style="top:${y(minsOf(now))}px"></i>` : '';
      return `<div class="bd-col${+c.day === todayK && B.mode === 'week' ? ' today' : ''}" style="height:${H}px" data-act="b-cell" data-ci="${ci}" data-lo="${lo}">${lines}${work}${cl}${ap}${nowLine}</div>`;
    }).join('');
    const heads = cols.map(c => `<div class="bd-h${+c.day === todayK && B.mode === 'week' ? ' today' : ''}"><b>${esc(c.title)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}<small class="muted">${c.periods.length ? esc(t('bd_count', { n: c.active })) : esc(t('bd_off'))}</small></div>`).join('');
    B.cols = cols.map(c => ({ doc: c.doc, day: c.day, periods: c.periods }));
    const gc = `grid-template-columns:52px repeat(${cols.length}, minmax(${B.mode === 'week' ? 104 : 132}px, 1fr))`;
    const noHours = cols.every(c => !c.periods.length) && !B.data.avail.length;
    const hint = noHours ? `<div class="warn">${esc(t('bd_no_hours'))}${roles(o).includes('doctor') ? ` <button class="btn small" data-act="s-tab" data-v="hours">${esc(t('tab_hours'))}</button>` : ''}</div>` : '';
    return head + hint + (B.err ? `<p class="err">${esc(B.err)}</p>` : '') + `
      <div class="bd-wrap" role="region" aria-label="${esc(t('tab_board'))}" tabindex="0">
        <div class="bd-grid" style="${gc}"><div class="bd-h corner"></div>${heads}${axis}${colHtml}</div>
      </div>
      <p class="small muted bd-legend"><span class="lg work"></span>${esc(t('bd_leg_work'))} <span class="lg off"></span>${esc(t('bd_leg_off'))} <span class="lg closed"></span>${esc(t('bd_closed'))} · ${esc(t('bd_tap_hint'))}</p>`;
  }

  // ---------- الأحداث ----------
  async function handle(el, ev, o) {
    const a = el.dataset.act;
    if (a === 'b-mode') { B.mode = el.dataset.v; return rr(); }
    if (a === 'b-today') { B.date = mid(new Date()); return rr(); }
    if (a === 'b-move') { B.date = addDays(B.date, (+el.dataset.v) * (B.mode === 'week' ? 7 : 1)); return rr(); }
    if (a === 'b-dep') { B.dep = el.dataset.v; return rr(); }
    if (a === 'b-open') { return window.RafiqApp.openPatient(el.dataset.id); }
    if (a === 'b-cell') {
      const c = (B.cols || [])[+el.dataset.ci]; if (!c) return;
      const can = seesAll(o) || (roles(o).includes('doctor') && c.doc === o.me.user_id); if (!can) return;
      const r = el.getBoundingClientRect(), m = +el.dataset.lo + (ev.clientY - r.top) / PX;
      if (!c.periods.some(([s, e]) => m >= s && m < e)) return;
      if (+c.day < +mid(new Date())) return;
      return startBooking(o, c.doc, c.day, m);
    }
    if (a.startsWith('b-dep-')) return depHandle(el, o);
  }
  async function startBooking(o, doc, day, minute) {
    const S = window.RafiqSched; if (!S) return;
    const M = S.state;
    M.nb = { doctor: doc, day: mid(day), slots: null, slot: null, err: '' };
    M.tab = 'upcoming'; rr(); window.scrollTo(0, 0);
    try { M.nb.slots = await store.freeSlots(doc, store.localDate(day)); }
    catch (e) { M.nb.slots = []; M.nb.err = errOf(e); }
    const want = +day + minute * 6e4;
    const pick = (M.nb.slots || []).find(s => Math.abs(+new Date(s) - want) < 30 * 6e4 && +new Date(s) <= want + 6e4) || (M.nb.slots || []).find(s => +new Date(s) >= want && +new Date(s) - want < 30 * 6e4);
    if (pick) M.nb.slot = pick;
    rr();
    const n = document.querySelector('form[data-act=s-nb] input[name=name]'); if (n) n.focus();
  }
  document.addEventListener('change', (e) => {
    const el = e.target.closest && e.target.closest('[data-act^="b-"]'); if (!el) return;
    const a = el.dataset.act;
    if (a === 'b-doc') { B.doc = el.value; rr(); }
    if (a === 'b-date' && el.value) { const [y, m, d] = el.value.split('-').map(Number); B.date = new Date(y, m - 1, d); rr(); }
    if (a === 'b-dep-spec') { D.spec = el.value; D.err = ''; rr(); }
  });

  // ================= إدارة الأقسام =================
  const D = { adding: false, spec: '', edit: null, del: null, err: '', msg: '', busy: false, counts: null };
  function depCard(o) {
    if (!isAdmin(o)) return '';
    const deps = o.departments || [], clinic = o.kind === 'clinic';
    if (D.counts === null) { D.counts = {}; store.listMembers().then(ms => { D.counts = {}; for (const m of ms) if (m.active && m.department_id) D.counts[m.department_id] = (D.counts[m.department_id] || 0) + 1; rr(); }).catch(() => {}); }
    const used = new Set(deps.map(d => d.specialty));
    const avail = store.SPECIALTY_CODES.filter(c => c === 'other' || !used.has(c));
    const base = (d) => (L.specialties || {})[d.specialty] || d.specialty;
    return `<section class="card stack k17" id="deps">
      <h2>${esc(t(clinic ? 'dp_title_clinic' : 'dp_title'))}</h2>
      <p class="small muted">${esc(t(clinic ? 'dp_hint_clinic' : 'dp_hint'))}</p>
      <div class="list">${deps.map(d => D.edit === d.id ? `
        <form class="row-edit" data-act="b-dep-ren" data-id="${esc(d.id)}" novalidate>
          <input name="name" value="${esc(d.custom_name || '')}" placeholder="${esc(base(d))}" maxlength="60" aria-label="${esc(t('dp_name'))}">
          <button class="btn small primary" ${D.busy ? 'disabled' : ''}>${esc(t('save'))}</button>
          <button type="button" class="btn small ghost" data-act="b-dep-cancel">${esc(t('dp_cancel'))}</button>
        </form>` : `
        <div class="kv dep-row">
          <span><b>${esc(store.depLabel(d))}</b>${d.custom_name && d.specialty !== 'other' ? ` <small class="muted">(${esc(base(d))})</small>` : ''}${!clinic ? ` <small class="muted">· ${esc(t('dp_members', { n: (D.counts || {})[d.id] || 0 }))}</small>` : ''}</span>
          <span class="btnrow">
            <button class="btn small ghost" data-act="b-dep-edit" data-id="${esc(d.id)}">${esc(t('dp_rename'))}</button>
            ${!clinic && deps.length > 1 ? (D.del === d.id
              ? `<button class="btn small danger" data-act="b-dep-delok" data-id="${esc(d.id)}" ${D.busy ? 'disabled' : ''}>${esc(t('dp_del_confirm'))}</button><button class="btn small ghost" data-act="b-dep-cancel">${esc(t('dp_cancel'))}</button>`
              : `<button class="btn small ghost" data-act="b-dep-del" data-id="${esc(d.id)}">${esc(t('dp_delete'))}</button>`) : ''}
          </span>
        </div>`).join('')}</div>
      ${!clinic ? (D.adding ? `<form class="stack" data-act="b-dep-add" novalidate>
          <label class="field"><span>${esc(t('dp_spec'))}</span><select name="spec" data-act="b-dep-spec"><option value="">—</option>${avail.map(c => `<option value="${c}" ${D.spec === c ? 'selected' : ''}>${esc((L.specialties || {})[c] || c)}</option>`).join('')}</select></label>
          <label class="field"><span>${esc(t(D.spec === 'other' ? 'dp_name_req' : 'dp_name_opt'))}</span><input name="name" maxlength="60" placeholder="${esc(t('dp_name_ph'))}"></label>
          <div class="btnrow start"><button class="btn small primary" ${D.busy ? 'disabled' : ''}>${esc(t('dp_add'))}</button><button type="button" class="btn small ghost" data-act="b-dep-cancel">${esc(t('dp_cancel'))}</button></div>
        </form>` : `<button class="btn small" data-act="b-dep-new">+ ${esc(t('dp_add'))}</button>`) : ''}
      ${D.err ? `<p class="err" role="alert">${esc(D.err)}</p>` : ''}${D.msg ? `<p class="okmsg" role="status">${esc(D.msg)}</p>` : ''}
    </section>`;
  }
  async function refreshDeps(o) { o.departments = await store.listDepartments(); D.counts = null; }
  async function depHandle(el, o) {
    const a = el.dataset.act; D.msg = '';
    if (a === 'b-dep-new') { Object.assign(D, { adding: true, spec: '', err: '', edit: null, del: null }); return rr(); }
    if (a === 'b-dep-cancel') { Object.assign(D, { adding: false, edit: null, del: null, err: '' }); return rr(); }
    if (a === 'b-dep-edit') { Object.assign(D, { edit: el.dataset.id, del: null, adding: false, err: '' }); rr(); const i = document.querySelector('form[data-act=b-dep-ren] input'); if (i) i.focus(); return; }
    if (a === 'b-dep-del') { Object.assign(D, { del: el.dataset.id, edit: null, err: '' }); return rr(); }
    if (a === 'b-dep-delok') {
      D.busy = true; rr();
      try { await store.deptDelete(el.dataset.id); await refreshDeps(o); D.del = null; D.msg = t('dp_deleted'); } catch (e) { D.err = errOf(e); }
      D.busy = false; return rr();
    }
  }
  async function submit(form, o) {
    const a = form.dataset.act, fd = new FormData(form), name = String(fd.get('name') || '').trim();
    D.err = ''; D.msg = '';
    if (a === 'b-dep-add') {
      const spec = String(fd.get('spec') || D.spec || '');
      if (!spec) { D.err = t('dp_pick'); return rr(); }
      if (spec === 'other' && name.length < 2) { D.err = t('ob_other_need'); return rr(); }
      D.busy = true; rr();
      try { await store.deptSave(null, spec, name || null); await refreshDeps(o); Object.assign(D, { adding: false, spec: '', msg: t('dp_added') }); } catch (e) { D.err = errOf(e); }
      D.busy = false; return rr();
    }
    if (a === 'b-dep-ren') {
      D.busy = true; rr();
      try { await store.deptSave(form.dataset.id, null, name || null); await refreshDeps(o); D.edit = null; D.msg = t('saved'); } catch (e) { D.err = errOf(e); }
      D.busy = false; return rr();
    }
  }

  window.RafiqBoard = { view, load, handle, submit, depCard, state: B, deps: D };
})();
