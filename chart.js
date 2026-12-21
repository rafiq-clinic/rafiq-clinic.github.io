// v90: مخطط الأسنان التفاعلي — حالة كل سن مع سجلّها، داخل ملف المريض (للطبيب في عيادات الأسنان)
(function () {
  const store = window.RafiqStore;
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const en = () => { try { return (window.RAFIQ_I18N.loc || document.documentElement.lang || 'ar').slice(0, 2) === 'en'; } catch (e) { return false; } };
  const AR = { title: 'مخطط الأسنان', hint: 'اضغط على السن لتسجيل حالته. لأكثر من سن فعّل «تحديد عدة أسنان» أو اختر فكًا كاملًا. يبقى السجل كاملاً مع التاريخ.', up: 'الفك العلوي', low: 'الفك السفلي', allt: 'كل الأسنان', clr: 'مسح التحديد', cnt: '{n} سن محدد', multi: 'تحديد عدة أسنان', perm: 'دائمة', prim: 'لبنية', right: 'يمين المريض', left: 'يسار المريض',
    tooth: 'سن', save: 'تسجيل', saving: 'جارٍ الحفظ…', note: 'ملاحظة (اختياري)', hist: 'سجل هذا السن', none: 'لا يوجد سجل لهذا السن بعد.', del: 'حذف', pick: 'اختر الحالة', sum: 'ملخص', clean: 'لا توجد ملاحظات مسجلة على الأسنان بعد.', err: 'تعذّر الحفظ. حاول مرة أخرى.', close: 'إغلاق',
    st: { healthy: 'سليم', caries: 'تسوس', filling: 'حشو', rct: 'علاج عصب', crown: 'تاج', bridge: 'جسر', implant: 'زرعة', veneer: 'فينير', missing: 'مفقود', extract: 'يحتاج خلع', fracture: 'كسر', mobile: 'سن متخلخل', denture: 'طقم متحرك', ortho: 'تقويم', other: 'أخرى' } };
  const EN = { title: 'Dental chart', hint: 'Tap a tooth to record its condition. For several teeth turn on “Select several teeth” or pick a whole arch. The full history is kept with dates.', up: 'Upper arch', low: 'Lower arch', allt: 'All teeth', clr: 'Clear selection', cnt: '{n} teeth selected', multi: 'Select several teeth', perm: 'Permanent', prim: 'Primary', right: "Patient's right", left: "Patient's left",
    tooth: 'Tooth', save: 'Record', saving: 'Saving…', note: 'Note (optional)', hist: 'History of this tooth', none: 'No records for this tooth yet.', del: 'Delete', pick: 'Choose a condition', sum: 'Summary', clean: 'No tooth findings recorded yet.', err: 'Could not save. Try again.', close: 'Close',
    st: { healthy: 'Healthy', caries: 'Caries', filling: 'Filling', rct: 'Root canal', crown: 'Crown', bridge: 'Bridge', implant: 'Implant', veneer: 'Veneer', missing: 'Missing', extract: 'To extract', fracture: 'Fracture', mobile: 'Mobile tooth', denture: 'Removable denture', ortho: 'Orthodontics', other: 'Other' } };
  const L = () => (en() ? EN : AR);
  const STATES = ['healthy', 'caries', 'filling', 'rct', 'crown', 'bridge', 'implant', 'veneer', 'missing', 'extract', 'fracture', 'mobile', 'denture', 'ortho', 'other'];
  const ROWS = {
    perm: [[18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]],
    prim: [[55, 54, 53, 52, 51, 61, 62, 63, 64, 65], [85, 84, 83, 82, 81, 71, 72, 73, 74, 75]]
  };
  const T = { pid: null, marks: null, sels: [], set: 'perm', st: '', busy: false, err: '' };
  const rr = () => window.RafiqApp && window.RafiqApp.rerender();
  const org = () => window.RafiqApp && window.RafiqApp.org();
  const live = () => !!(window.RAFIQ_CONFIG && window.RAFIQ_CONFIG.SUPABASE_URL);
  const DK = 'rafiq_demo_teeth';
  const dget = () => { try { return JSON.parse(localStorage.getItem(DK) || '[]'); } catch (e) { return []; } };
  const dset = (a) => { try { localStorage.setItem(DK, JSON.stringify(a)); } catch (e) {} };

  const api = {
    async list(pid) {
      if (!live()) return dget().filter(m => m.patient_id === pid).sort((a, b) => b.created_at.localeCompare(a.created_at));
      const c = await store._int.client();
      const { data, error } = await c.from('tooth_marks').select('id,tooth,state,note,doctor_id,created_at').eq('patient_id', pid).order('created_at', { ascending: false }).limit(600);
      if (error) throw new Error(error.message); return data || [];
    },
    async add(pid, teeth, state, note) {
      const o = org();
      if (!live()) { const a = dget(), out = teeth.map(tooth => ({ id: 'tm' + Date.now() + Math.random().toString(36).slice(2, 6) + tooth, patient_id: pid, tooth, state, note: note || null, doctor_id: o && o.me && o.me.user_id, created_at: new Date().toISOString() })); out.forEach(m => a.push(m)); dset(a); return out; }
      const c = await store._int.client();
      const { data, error } = await c.from('tooth_marks').insert(teeth.map(tooth => ({ org_id: o.id, patient_id: pid, tooth, state, note: note || null }))).select('id,tooth,state,note,doctor_id,created_at');
      if (error) throw new Error(error.message); return data || [];
    },
    async del(id) {
      if (!live()) { dset(dget().filter(m => m.id !== id)); return; }
      const c = await store._int.client(); const { error } = await c.from('tooth_marks').delete().eq('id', id);
      if (error) throw new Error(error.message);
    }
  };

  function load(pid) {
    T.pid = pid; T.marks = null; T.sels = []; T.st = ''; T.err = '';
    api.list(pid).then(x => { if (T.pid === pid) { T.marks = x; rr(); } }).catch(() => { if (T.pid === pid) { T.marks = []; T.off = true; rr(); } });
  }
  const OV = ['denture', 'ortho'];
  // الحالة الأساسية للسن = أحدث تسجيل غير الطقم/التقويم؛ والطقم والتقويم يظهران فوقها ولا يخفيانها. «سليم» يمسح ما قبله.
  const latest = () => { const by = {}, ov = {}, clr = {}; (T.marks || []).forEach(m => { const t = m.tooth; if (OV.includes(m.state)) { if (!ov[t] && !clr[t]) ov[t] = m; } else { if (!by[t]) by[t] = m; if (m.state === 'healthy' && by[t] === m) clr[t] = true; } }); by._ov = ov; return by; };
  const fmt = (iso) => { try { return new Intl.DateTimeFormat(window.RAFIQ_I18N.loc || 'ar', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)); } catch (e) { return iso.slice(0, 10); } };

  function toothBtn(n, by) {
    const m = by[n], s = m && m.state !== 'healthy' ? m.state : '', l = L(), o = by._ov[n] ? by._ov[n].state : '';
    return `<button type="button" class="tct ${s ? 'st-' + s : ''} ${o ? 'ov-' + o : ''} ${T.sels.includes(n) ? 'sel' : ''}" data-act="tc-tooth" data-v="${n}" aria-pressed="${T.sels.includes(n)}" aria-label="${esc(l.tooth + ' ' + n + (s ? ' — ' + l.st[s] : '') + (o ? ' — ' + l.st[o] : ''))}" title="${esc((s ? l.st[s] : l.st.healthy) + (o ? ' · ' + l.st[o] : ''))}"><i></i><b>${n}</b></button>`;
  }
  function row(arr, by) { const h = arr.length / 2; return `<div class="tcrow">${arr.slice(0, h).map(n => toothBtn(n, by)).join('')}<span class="tcmid"></span>${arr.slice(h).map(n => toothBtn(n, by)).join('')}</div>`; }

  function panel(by) {
    const l = L(); if (!T.sels.length) return '';
    const one = T.sels.length === 1, n = one ? T.sels[0] : l.cnt.replace('{n}', T.sels.length);
    const hist = one ? (T.marks || []).filter(m => m.tooth === n) : [], me = (org() && org().me && org().me.user_id);
    return `<div class="tcpanel" id="tcpanel">
      <div class="shead"><h3>${one ? esc(l.tooth) + ' ' : ''}${esc(n)}${one && by[n] && by[n].state !== 'healthy' ? ' · <span class="tcpill st-' + esc(by[n].state) + '">' + esc(l.st[by[n].state]) + '</span>' : ''}</h3><button type="button" class="btn link small" data-act="tc-close" aria-label="${esc(l.close)}">✕</button></div>
      <p class="small muted">${esc(l.pick)}</p>
      <div class="chips tcstates">${STATES.map(s => `<button type="button" class="chip ${T.st === s ? 'sel' : ''}" data-act="tc-st" data-v="${s}"><i class="tcdot st-${s}"></i>${esc(l.st[s])}</button>`).join('')}</div>
      <label class="field"><span>${esc(l.note)}</span><input id="tcnote" maxlength="300" autocomplete="off"></label>
      <div class="btnrow start"><button type="button" class="btn primary small" data-act="tc-save" ${!T.st || T.busy ? 'disabled' : ''}>${esc(T.busy ? l.saving : l.save)}</button></div>
      ${T.err ? `<p class="err" role="alert">${esc(T.err)}</p>` : ''}
      ${one ? `<h4>${esc(l.hist)}</h4>` : `<p class="small muted" dir="ltr">${esc(T.sels.slice().sort((a, b) => a - b).join(', '))}</p>`}
      ${!one ? '' : hist.length ? `<ul class="tchist">${hist.map(m => `<li><i class="tcdot st-${esc(m.state)}"></i><b>${esc(l.st[m.state] || m.state)}</b>${m.note ? ' — ' + esc(m.note) : ''} <small class="muted">${esc(fmt(m.created_at))}</small>${m.doctor_id === me ? ` <button type="button" class="btn link small danger" data-act="tc-del" data-id="${esc(m.id)}">${esc(l.del)}</button>` : ''}</li>`).join('')}</ul>` : `<p class="small muted">${esc(l.none)}</p>`}
    </div>`;
  }
  const tl = (a) => { const l = L(), out = []; let r = a.slice(); [['perm', 0, l.up], ['perm', 1, l.low], ['prim', 0, l.up + ' (' + l.prim + ')'], ['prim', 1, l.low + ' (' + l.prim + ')']].forEach(x => { const row = ROWS[x[0]][x[1]]; if (row.every(n => r.includes(n))) { out.push(x[2]); r = r.filter(n => !row.includes(n)); } }); return out.concat(r.sort((p, q) => p - q)).join('، '); };
  function summary(by) {
    const l = L(), g = {}; Object.keys(by).forEach(n => { if (n === '_ov') return; const s = by[n].state; if (s !== 'healthy') (g[s] = g[s] || []).push(+n); }); Object.keys(by._ov).forEach(n => { const s = by._ov[n].state; (g[s] = g[s] || []).push(+n); });
    const ks = STATES.filter(s => g[s]); if (!ks.length) return `<p class="small muted">${esc(l.clean)}</p>`;
    return `<p class="small tcsum"><b>${esc(l.sum)}:</b> ${ks.map(s => `<span><i class="tcdot st-${s}"></i>${esc(l.st[s])}: <span dir="auto">${esc(tl(g[s]))}</span></span>`).join(' · ')}</p>`;
  }

  function card(d, o) {
    const pid = d && d.patient && d.patient.id; if (!pid || !o) return '';
    if (!(o.me && (o.me.roles || []).includes('doctor'))) return '';
    if (!(o.departments || []).some(x => x.specialty === 'dental')) return '';
    if (T.pid !== pid) load(pid);
    if (T.off) return '';
    const l = L();
    if (T.marks === null) return `<section class="card tccard" id="sec-chart"><h2>🦷 ${esc(l.title)}</h2><div class="loading small" aria-busy="true"><span class="logo big"></span></div></section>`;
    const by = latest(), rows = ROWS[T.set];
    return `<section class="card tccard" id="sec-chart"><div class="shead"><h2>🦷 ${esc(l.title)}</h2>
        <div class="chips filt"><button type="button" class="chip ${T.set === 'perm' ? 'sel' : ''}" data-act="tc-set" data-v="perm">${esc(l.perm)}</button><button type="button" class="chip ${T.set === 'prim' ? 'sel' : ''}" data-act="tc-set" data-v="prim">${esc(l.prim)}</button></div></div>
      <p class="muted small">${esc(l.hint)}</p>
      <div class="chips tcquick"><button type="button" class="chip ${T.multi ? 'sel' : ''}" data-act="tc-multi" aria-pressed="${!!T.multi}">${esc(l.multi)}</button>${[['up', l.up], ['low', l.low], ['all', l.allt]].map(x => `<button type="button" class="chip" data-act="tc-all" data-v="${x[0]}">${esc(x[1])}</button>`).join('')}${T.sels.length ? `<button type="button" class="chip" data-act="tc-all" data-v="none">${esc(l.clr)}</button>` : ''}</div>
      <div class="tcwrap" dir="ltr"><div class="tcsides"><small>${esc(l.right)}</small><small>${esc(l.left)}</small></div>
        <div class="tcjaw ${T.set}">${row(rows[0], by)}<div class="tcline"></div>${row(rows[1], by)}</div></div>
      ${summary(by)}${panel(by)}</section>`;
  }

  async function handle(el) {
    const a = el.dataset.act;
    if (a === 'tc-set') { T.set = el.dataset.v; T.sels = []; T.st = ''; return rr(); }
    if (a === 'tc-multi') { T.multi = !T.multi; if (!T.multi && T.sels.length > 1) T.sels = []; return rr(); }
    if (a === 'tc-all') { const v = el.dataset.v, r = ROWS[T.set]; T.sels = v === 'up' ? r[0].slice() : v === 'low' ? r[1].slice() : v === 'all' ? r[0].concat(r[1]) : []; T.st = ''; T.err = ''; return rr(); }
    if (a === 'tc-tooth') { const n = +el.dataset.v, keepN = (document.getElementById('tcnote') || {}).value || ''; T.sels = T.multi ? (T.sels.includes(n) ? T.sels.filter(x => x !== n) : T.sels.concat(n)) : (T.sels.length === 1 && T.sels[0] === n ? [] : [n]); if (!T.multi) T.st = ''; T.err = ''; rr(); const nn = document.getElementById('tcnote'); if (nn) nn.value = keepN; const p = document.getElementById('tcpanel'); if (p && p.scrollIntoView) p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    if (a === 'tc-close') { T.sels = []; T.st = ''; return rr(); }
    if (a === 'tc-st') { const ni = document.getElementById('tcnote'), keep = ni ? ni.value : ''; T.st = el.dataset.v; T.err = ''; rr(); const n2 = document.getElementById('tcnote'); if (n2) n2.value = keep; return; }
    if (a === 'tc-save') {
      if (!T.sels.length || !T.st || T.busy) return;
      const ni = document.getElementById('tcnote'), note = ni ? ni.value.trim().slice(0, 300) : '';
      T.busy = true; T.err = ''; rr(); const n3 = document.getElementById('tcnote'); if (n3) n3.value = note;
      try { const ms = await api.add(T.pid, T.sels.slice(), T.st, note); T.marks = ms.concat(T.marks || []); T.st = ''; if (T.sels.length > 1) T.sels = []; }
      catch (e) { T.err = L().err; }
      T.busy = false; return rr();
    }
    if (a === 'tc-del') { try { await api.del(el.dataset.id); T.marks = (T.marks || []).filter(m => m.id !== el.dataset.id); } catch (e) { T.err = L().err; } return rr(); }
  }
  window.RafiqChart = { card, handle, state: T, STATES };
})();
