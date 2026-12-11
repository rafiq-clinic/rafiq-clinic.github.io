// v66: التمريض — مواعيد اليوم والاستدعاء وتجهيز الغرفة والعلامات الحيوية، وبطاقة العلامات في ملف المريض
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const org = () => (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || {};
  const fTime = new Intl.DateTimeFormat(I18.loc, { hour: 'numeric', minute: '2-digit' });
  const fWhen = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const client = () => store._int.client();
  const N = { list: null, err: '', msg: '', busy: '', vit: null, room: null, timer: 0, at: 0 };
  const VF = [['bp_sys', 40, 300, 1], ['bp_dia', 20, 200, 1], ['pulse', 20, 250, 1], ['temp', 30, 45, 0.1], ['spo2', 50, 100, 1], ['glucose', 10, 900, 1], ['weight', 1, 400, 0.1]];

  // ---------- قائمة اليوم ----------
  async function load(quiet) {
    if (store.isDemo) { N.list = []; return rr(); }
    if (!quiet) { N.err = ''; }
    try {
      const c = await client();
      const { data, error } = await c.rpc('nurse_today', { p_org: org().id });
      if (error) throw error;
      N.list = data || []; N.at = Date.now();
    } catch (e) { if (!N.list) N.list = []; N.err = t('nu_err') + ' (' + (e.code || e.message || '?') + ')'; }
    rr();
  }
  function open() {
    Object.assign(N, { list: null, err: '', msg: '', busy: '', vit: null, room: null });
    load();
    clearInterval(N.timer);
    N.timer = setInterval(() => { if (window.RafiqApp && window.RafiqApp.view && window.RafiqApp.view() !== 'nurse') { clearInterval(N.timer); return; } if (!N.vit && !N.room && !N.busy) load(true); }, 30000);
  }

  const stPill = (s) => `<span class="pill nu-${esc(s)}">${esc(t('st_' + s))}</span>`;
  function row(a) {
    const busy = N.busy === a.id, vOpen = N.vit === a.id, rOpen = N.room === a.id;
    const done = a.status === 'done';
    const acts = done ? '' : `
      ${a.status === 'booked' ? `<button class="btn small" data-act="nu-arrived" data-id="${esc(a.id)}" ${busy ? 'disabled' : ''}>${esc(t('nu_arrived'))}</button>` : ''}
      ${a.room_ready_at ? `<button class="btn small ghost" data-act="nu-room-clear" data-id="${esc(a.id)}" ${busy ? 'disabled' : ''}>${esc(t('nu_room_clear'))}</button>`
        : `<button class="btn small" data-act="nu-room" data-id="${esc(a.id)}" ${busy ? 'disabled' : ''}>${esc(t('nu_room_ready'))}</button>`}
      ${a.status !== 'in_room' ? `<button class="btn small primary" data-act="nu-call" data-id="${esc(a.id)}" ${busy ? 'disabled' : ''}>${esc(t('nu_call'))}</button>` : ''}
      ${a.patient_id ? `<button class="btn small" data-act="nu-vit" data-id="${esc(a.id)}">${esc(a.vitals_at ? t('nu_vit_again') : t('nu_vit'))}</button>` : ''}`;
    return `<li class="nurow ${done ? 'dim' : ''}">
      <div class="nutop"><b class="nutime" dir="ltr">${a.is_walkin ? '#' + esc(a.queue_no || '') : esc(fTime.format(new Date(a.starts_at)))}</b>
        <span class="nuname"><b>${esc(a.patient_name || '—')}</b>${a.file_no ? `<small class="muted"> · ${esc(t('file_no', { n: a.file_no }))}</small>` : ''}</span>
        ${a.is_walkin ? `<span class="pill wk">${esc(t('wk_badge', { n: a.queue_no || '—' }))}</span>` : ''}${stPill(a.status)}</div>
      <p class="small muted">${a.doctor_name ? esc(a.doctor_name) : ''}${a.type_name ? ' · ' + esc(a.type_name) : ''}</p>
      ${a.room_ready_at || a.called_at || a.vitals_at ? `<div class="nutags">
        ${a.room_ready_at ? `<span class="pill ok">✓ ${esc(a.room ? t('nu_room_n_ready', { r: a.room }) : t('nu_room_is_ready'))}</span>` : ''}
        ${a.called_at ? `<span class="pill">${esc(t('nu_called_at', { t: fTime.format(new Date(a.called_at)) }))}</span>` : ''}
        ${a.vitals_at ? `<span class="pill ok">✓ ${esc(t('nu_vit_done'))}</span>` : ''}
      </div>` : ''}
      ${rOpen ? `<form class="nuroom" data-act="nu-room-save" data-id="${esc(a.id)}">
          <label class="field"><span>${esc(t('nu_room_no'))}</span><input name="room" maxlength="20" value="${esc(a.room || '')}" placeholder="${esc(t('nu_room_ph'))}"></label>
          <ul class="nucheck small">${L.nu_checklist.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          <div class="btnrow start"><button class="btn small primary" type="submit">${esc(t('nu_room_confirm'))}</button><button class="btn small ghost" type="button" data-act="nu-cancel">${esc(t('dp_cancel'))}</button></div></form>` : ''}
      ${vOpen ? vitForm(a) : ''}
      <div class="btnrow wrap start">${acts}${window.RafiqMods ? window.RafiqMods.notesToggle(a.patient_id) : ''}</div>
      ${window.RafiqMods ? window.RafiqMods.notesInline(a.patient_id) : ''}</li>`;
  }
  function vitForm(a) {
    return `<form class="nuvit" data-act="nu-vit-save" data-id="${esc(a.id)}">
      <div class="vgrid">${VF.map(([k, mn, mx, st]) => `<label class="field"><span>${esc(t('v_' + k))}</span><input name="${k}" type="number" inputmode="decimal" dir="ltr" min="${mn}" max="${mx}" step="${st}"></label>`).join('')}</div>
      <label class="field"><span>${esc(t('v_note'))}</span><input name="note" maxlength="500"></label>
      <div class="btnrow start"><button class="btn small primary" type="submit">${esc(t('nu_vit_save'))}</button><button class="btn small ghost" type="button" data-act="nu-cancel">${esc(t('dp_cancel'))}</button></div></form>`;
  }
  function view() {
    const rows = N.list;
    return `<section class="card"><div class="shead"><h1>${esc(t('m_nurse'))}</h1><button class="btn small ghost" data-act="nu-refresh">${esc(t('nu_refresh'))}</button></div>
      <p class="muted small">${esc(t('nu_hint'))}</p>
      ${N.msg ? `<p class="okmsg" role="status">${esc(N.msg)}</p>` : ''}${N.err ? `<p class="err" role="alert">${esc(N.err)}</p>` : ''}
      ${rows == null ? `<p class="muted">${esc(t('loading'))}</p>` : rows.length ? `<ul class="nulist">${rows.map(row).join('')}</ul>` : `<p class="muted">${esc(t('nu_none'))}</p>`}
    </section>`;
  }

  async function act(id, action, room) {
    N.busy = id; N.err = ''; N.msg = ''; rr();
    try { const c = await client(); const { error } = await c.rpc('nurse_appt', { p_id: id, p_action: action, p_room: room || null }); if (error) throw error; N.room = null; }
    catch (e) { N.err = t('nu_err') + ' (' + (e.code || e.message || '?') + ')'; }
    N.busy = ''; await load(true);
  }
  async function handle(el) {
    const a = el.dataset.act, id = el.dataset.id;
    if (a === 'nu-refresh') return load();
    if (a === 'nu-cancel') { N.vit = null; N.room = null; return rr(); }
    if (a === 'nu-arrived') return act(id, 'arrived');
    if (a === 'nu-room') { N.room = id; N.vit = null; return rr(); }
    if (a === 'nu-room-clear') return act(id, 'room_clear');
    if (a === 'nu-call') return act(id, 'call');
    if (a === 'nu-vit') { N.vit = id; N.room = null; return rr(); }
  }
  async function submit(form) {
    const a = form.dataset.act, id = form.dataset.id, fd = new FormData(form);
    if (a === 'nu-room-save') return act(id, 'room_ready', String(fd.get('room') || '').trim());
    if (a === 'nu-vit-save') {
      const ap = (N.list || []).find(x => x.id === id); if (!ap) return;
      const row = { org_id: org().id, patient_id: ap.patient_id, appointment_id: ap.id, note: String(fd.get('note') || '').trim().slice(0, 500) || null };
      let any = false;
      for (const [k, mn, mx] of VF) { const v = String(fd.get(k) || '').trim(); if (!v) continue; const n = Number(v); if (!isFinite(n) || n < mn || n > mx) { N.err = t('v_range', { f: t('v_' + k), a: mn, b: mx }); return rr(); } row[k] = k === 'temp' || k === 'weight' ? Math.round(n * 10) / 10 : Math.round(n); any = true; }
      if (!any) { N.err = t('v_empty'); return rr(); }
      N.busy = id; N.err = ''; rr();
      try { const c = await client(); const r = await c.from('patient_vitals').insert(row); if (r.error) throw r.error; N.vit = null; N.msg = t('nu_vit_saved', { name: ap.patient_name || '' }); }
      catch (e) { N.err = t('nu_err') + ' (' + (e.code || e.message || '?') + ')'; }
      N.busy = ''; return load(true);
    }
  }

  // ---------- بطاقة العلامات الحيوية في ملف المريض (للطبيب) ----------
  const VC = { pid: null, list: null };
  async function loadVitals(pid, rerender) {
    VC.pid = pid; VC.list = null;
    if (store.isDemo) { VC.list = []; return; }
    try { const c = await client(); const { data, error } = await c.from('patient_vitals').select('*').eq('patient_id', pid).order('created_at', { ascending: false }).limit(6); if (error) throw error; VC.list = data || []; }
    catch (e) { VC.list = []; }
    if (rerender) rerender();
  }
  function vitalsCard(d) {
    if (!d || !d.patient || VC.pid !== d.patient.id || !VC.list || !VC.list.length) return '';
    const fmt = (v) => [v.bp_sys && v.bp_dia ? `${t('v_bp')} ${v.bp_sys}/${v.bp_dia}` : '', v.pulse ? `${t('v_pulse')} ${v.pulse}` : '', v.temp ? `${t('v_temp')} ${v.temp}` : '',
      v.spo2 ? `SpO₂ ${v.spo2}%` : '', v.glucose ? `${t('v_glucose')} ${v.glucose}` : '', v.weight ? `${t('v_weight')} ${v.weight}` : ''].filter(Boolean);
    return `<section class="card"><h2>${esc(t('v_title'))}</h2><ul class="vlist">${VC.list.map((v, i) => `<li class="${i ? 'muted' : ''}">
      <small>${esc(fWhen.format(new Date(v.created_at)))}</small> <span class="vvals">${fmt(v).map(x => `<span class="vv">⁦${esc(x)}⁩</span>`).join('')}</span>${v.note ? `<small> — ${esc(v.note)}</small>` : ''}</li>`).join('')}</ul></section>`;
  }

  window.RafiqNurse = { open, view, handle, submit, loadVitals, vitalsCard, state: N };
})();
