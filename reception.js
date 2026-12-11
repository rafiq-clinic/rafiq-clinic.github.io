// صفحة استقبال المجمع: جدول الطبيب مباشرة، وإن سمح الطبيب: حجز وإغلاق أوقات (بدون حساب)
(function () {
  const { t, esc, page, loading, msg, qs, dr, err, L } = window.RafiqPub;
  const I18 = window.RAFIQ_I18N;
  const store = window.RafiqStore, root = document.getElementById('app'), token = qs('t');
  const DAYS = 14;
  const S = { v: undefined, day: 0, form: null, slots: null, busy: false, err: '', okm: '', at: null };
  const fDay = new Intl.DateTimeFormat(I18.loc, { weekday: 'short', day: 'numeric' });
  const fLong = new Intl.DateTimeFormat(I18.loc, { weekday: 'long', day: 'numeric', month: 'long' });
  const fTime = new Intl.DateTimeFormat(I18.loc, { hour: 'numeric', minute: '2-digit' });
  const dayDate = (i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; };
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const inDay = (iso, i) => { const s = dayDate(i), e = dayDate(i + 1); const x = new Date(iso); return x >= s && x < e; };
  const overlapsDay = (c, i) => new Date(c.starts_at) < dayDate(i + 1) && new Date(c.ends_at) > dayDate(i);
  const ST = { pending: 'st_pending', booked: 'rc_st_booked', arrived: 'rc_st_arrived', ready: 'rc_st_arrived', in_room: 'rc_st_in', done: 'rc_st_done', no_show: 'rc_st_noshow' };

  function dayList(v, i) {
    const ap = v.appointments.filter(a => inDay(a.starts_at, i)).map(a => ({ k: 'a', at: a.starts_at, a }));
    const cl = v.closed.filter(c => overlapsDay(c, i)).map(c => ({ k: 'c', at: c.starts_at, c }));
    const all = ap.concat(cl).sort((x, y) => x.at.localeCompare(y.at));
    if (!all.length) return `<div class="card empty">${esc(t('rc_free_day'))}</div>`;
    const manage = v.mode === 'manage';
    return `<div class="rclist">${all.map(x => x.k === 'a' ? `<div class="rcrow ${x.a.mine ? 'mine' : ''}">
        <span class="rct">${esc(fTime.format(new Date(x.a.starts_at)))}<small>${esc(fTime.format(new Date(x.a.ends_at)))}</small></span>
        <span class="rcn"><b>${esc(x.a.name || '')}</b><small>${x.a.type ? esc(x.a.type) + ' · ' : ''}${esc(t(ST[x.a.status] || 'rc_st_booked'))}${x.a.mine ? ' · ' + esc(t('rc_by_you')) : ''}</small>${x.a.phone ? `<a dir="ltr" class="small" href="tel:+${esc(x.a.phone)}">+${esc(x.a.phone)}</a>` : ''}</span>
        ${manage && x.a.mine && x.a.status === 'booked' ? `<button class="btn small bad" data-act="cancel" data-id="${esc(x.a.id)}">${esc(t('rc_cancel'))}</button>` : ''}
      </div>` : `<div class="rcrow closed">
        <span class="rct">${esc(fTime.format(new Date(x.c.starts_at)))}<small>${esc(fTime.format(new Date(x.c.ends_at)))}</small></span>
        <span class="rcn"><b>⛔ ${esc(t('rc_closed'))}</b>${x.c.reason ? `<small>${esc(x.c.reason)}</small>` : ''}</span>
        ${manage && x.c.mine ? `<button class="btn small" data-act="reopen" data-id="${esc(x.c.id)}">${esc(t('rc_reopen'))}</button>` : ''}
      </div>`).join('')}</div>`;
  }

  function formView(v) {
    const f = S.form; if (!f) return '';
    if (f.kind === 'close') return `<form class="card stack k17" data-f="close"><h2>⛔ ${esc(t('rc_close_t'))}</h2><p class="small muted">${esc(fLong.format(dayDate(S.day)))}</p>
      <div class="row2"><label>${esc(t('rc_from'))}<input type="time" name="from" required value="${esc(f.from || '')}"></label><label>${esc(t('rc_to'))}<input type="time" name="to" required value="${esc(f.to || '')}"></label></div>
      <label>${esc(t('rc_reason'))}<input name="reason" maxlength="120" placeholder="${esc(t('rc_reason_ph'))}"></label>
      ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      <div class="btnrow"><button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('rc_close_btn'))}</button><button type="button" class="btn" data-act="fclose">${esc(t('back'))}</button></div></form>`;
    return `<form class="card stack k17" data-f="book"><h2>＋ ${esc(t('rc_book_t'))}</h2><p class="small muted">${esc(fLong.format(dayDate(S.day)))}</p>
      <p class="ql">${esc(t('rc_pick'))}</p>
      ${S.slots === null ? `<p class="small muted">${esc(t('loading'))}</p>` : S.slots.length ? `<div class="chips">${S.slots.map(s => `<button type="button" class="chip ${f.slot === s ? 'sel' : ''}" data-act="slot" data-v="${esc(s)}">${esc(fTime.format(new Date(s)))}</button>`).join('')}</div>` : `<p class="small muted">${esc(t('rc_no_slots'))}</p>`}
      <label>${esc(t('rc_or_time'))}<input type="time" name="time" value="${esc(f.time || '')}"></label>
      ${v.types.length ? `<label>${esc(t('rc_type'))}<select name="type"><option value="">—</option>${v.types.map(x => `<option value="${esc(x.id)}" ${f.type === x.id ? 'selected' : ''}>${esc(x.name)} (${x.minutes})</option>`).join('')}</select></label>` : ''}
      <label>${esc(t('rc_minutes'))}<select name="minutes">${[15, 20, 30, 45, 60, 90, 120].map(m => `<option value="${m}" ${+(f.minutes || 30) === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      <label>${esc(t('rc_name'))}<input name="name" required maxlength="80" autocomplete="off" value="${esc(f.name || '')}"></label>
      <label>${esc(t('rc_phone'))}<input name="phone" required type="tel" dir="ltr" inputmode="tel" placeholder="${esc(window.RafiqPhone.ph())}" value="${esc(f.phone || '')}"></label>
      ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      <div class="btnrow"><button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('rc_book_btn'))}</button><button type="button" class="btn" data-act="fclose">${esc(t('back'))}</button></div></form>`;
  }

  function view() {
    const v = S.v;
    if (v === undefined) return loading();
    if (!v) return msg('', t('rc_invalid'));
    const manage = v.mode === 'manage';
    const count = (i) => v.appointments.filter(a => inDay(a.starts_at, i)).length;
    return page(v.org, `<div class="rchead"><div><h1>${esc(t('rc_title', { doc: dr(v.doctor) }))}</h1>
        <p class="small muted">${esc(v.label)} · <span class="pill ${manage ? 'warn' : 'ok'}">${esc(t(manage ? 'rc_mode_manage' : 'rc_mode_view'))}</span></p></div>
        <span class="live" aria-live="polite">● ${esc(t('rc_live', { at: S.at ? fTime.format(S.at) : '' }))}</span></div>
      ${v.whatsapp ? `<a class="btn small wa" target="_blank" rel="noopener" href="https://wa.me/${esc(v.whatsapp)}">${esc(t('rc_contact'))}</a>` : ''}
      <div class="chips filt rcdays" role="tablist">${Array.from({ length: DAYS }, (_, i) => `<button role="tab" aria-selected="${S.day === i}" class="chip ${S.day === i ? 'sel' : ''}" data-act="day" data-i="${i}">${esc(i === 0 ? t('rc_today') : fDay.format(dayDate(i)))}${count(i) ? ` <b>${count(i)}</b>` : ''}</button>`).join('')}</div>
      <h2 class="rcday">${esc(fLong.format(dayDate(S.day)))}</h2>
      ${S.okm ? `<p class="okmsg" role="status">${esc(S.okm)}</p>` : ''}
      ${!S.form && S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      ${manage && !S.form ? `<div class="btnrow"><button class="btn primary" data-act="fbook">＋ ${esc(t('rc_book_t'))}</button><button class="btn" data-act="fclose_t">⛔ ${esc(t('rc_close_t'))}</button></div>` : ''}
      ${formView(v)}
      ${dayList(v, S.day)}
      <p class="small muted2 rcnote">${esc(t(manage ? 'rc_note_manage' : 'rc_note_view'))}</p>`);
  }
  const render = () => {
    // لا نعيد الرسم أثناء الكتابة في النموذج حتى لا يضيع ما كُتب
    const f = root.querySelector('form[data-f]');
    if (f && S.form) { const fd = new FormData(f); ['name', 'phone', 'time', 'type', 'minutes', 'from', 'to'].forEach(k => { if (fd.has(k)) S.form[k] = String(fd.get(k)); }); }
    root.innerHTML = view();
  };
  async function refresh() {
    try { S.v = await store.extView(token, ymd(dayDate(0)), DAYS); S.at = new Date(); }
    catch (e) { if (S.v === undefined) S.v = null; else if (/صالح|إيقاف/.test(e.message || '')) S.v = null; }
    if (!(document.activeElement && root.contains(document.activeElement) && document.activeElement.matches('input,select,textarea'))) render();
  }
  async function loadSlots() {
    S.slots = null; render();
    try { S.slots = await store.extSlots(token, ymd(dayDate(S.day))); } catch (e) { S.slots = []; }
    render();
  }

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a === 'day') { S.day = +b.dataset.i; S.okm = ''; S.err = ''; if (S.form && S.form.kind === 'book') { S.form.slot = null; return loadSlots(); } return render(); }
    if (a === 'fbook') { S.form = { kind: 'book', minutes: 30 }; S.err = ''; S.okm = ''; return loadSlots(); }
    if (a === 'fclose_t') { S.form = { kind: 'close' }; S.err = ''; S.okm = ''; return render(); }
    if (a === 'fclose') { S.form = null; S.err = ''; return render(); }
    if (a === 'slot') { S.form.slot = b.dataset.v; S.form.time = ''; render(); return; }
    if (a === 'cancel' || a === 'reopen') {
      b.disabled = true; S.err = ''; S.okm = '';
      try { if (a === 'cancel') await store.extCancel(token, b.dataset.id); else await store.extReopen(token, b.dataset.id); S.okm = t(a === 'cancel' ? 'rc_cancelled' : 'rc_reopened'); }
      catch (x) { S.err = err(x.message) || t('err_generic'); }
      return refresh();
    }
  });
  const at = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); const d = dayDate(S.day); d.setHours(h, m, 0, 0); return d; };
  root.addEventListener('submit', async (e) => {
    e.preventDefault(); if (S.busy || !S.form) return;
    const fd = new FormData(e.target), f = S.form; S.err = '';
    try {
      if (f.kind === 'close') {
        const from = String(fd.get('from') || ''), to = String(fd.get('to') || '');
        if (!from || !to || to <= from) { S.err = t('rc_err_time'); return render(); }
        S.busy = true; render();
        await store.extClose(token, at(from).toISOString(), at(to).toISOString(), String(fd.get('reason') || ''));
        S.okm = t('rc_closed_ok');
      } else {
        const time = String(fd.get('time') || ''), name = String(fd.get('name') || '').trim(), phone = String(fd.get('phone') || '').trim();
        Object.assign(f, { time, name, phone, type: String(fd.get('type') || ''), minutes: String(fd.get('minutes') || '30') });
        const startsAt = time ? at(time).toISOString() : f.slot;
        if (!startsAt) { S.err = t('rc_err_pick'); return render(); }
        if (name.length < 2 || phone.replace(/\D/g, '').length < 8) { S.err = t('b_err_data'); return render(); }
        S.busy = true; render();
        await store.extBook(token, { startsAt, minutes: +f.minutes || 30, name, phone, typeId: f.type || null });
        S.okm = t('rc_booked_ok', { name, at: fTime.format(new Date(startsAt)) });
      }
      S.form = null;
    } catch (x) { S.err = err(x.message) || t('err_generic'); if (f.kind === 'book') { S.busy = false; return loadSlots(); } }
    S.busy = false; await refresh(); window.scrollTo(0, 0);
  });
  if (!token) { S.v = null; render(); return; }
  refresh();
  // تحديث مباشر كل دقيقة، وفوراً عند العودة للصفحة
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
