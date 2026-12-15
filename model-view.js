// v78: العارض ثلاثي الأبعاد لحالات المعمل — طبقات، قياس، ملاحظات على النموذج، مقطع، خريطة التلامس، لقطات، واعتماد التصميم
(function () {
  'use strict';
  const M = window.RafiqMesh, S = window.RafiqStore, I = S._int, I18 = window.RAFIQ_I18N, root = document.getElementById('app');
  const AR = {
    title: 'العارض ثلاثي الأبعاد', back: 'رجوع', loading: 'جارٍ تنزيل {n}…', parsing: 'جارٍ تجهيز {n}…', none: 'لا توجد ملفات ثلاثية الأبعاد (STL أو PLY أو OBJ أو ZIP) في هذا الطلب.',
    e_open: 'تعذّر فتح الطلب. سجّل الدخول من التطبيق بحساب له صلاحية على هذه الحالة.', e_app: 'فتح التطبيق', e_webgl: 'جهازك أو متصفحك لا يدعم العرض ثلاثي الأبعاد (WebGL).', e_file: 'تعذّر قراءة {n}', demo: 'العارض غير متاح في الوضع التجريبي.',
    t_rot: 'تدوير', t_meas: 'قياس', t_note: 'ملاحظة', v_occ: 'إطباقي', v_front: 'أمامي', v_right: 'يمين', v_left: 'يسار', v_flip: 'قلب', reset: 'ملء الشاشة', clip: 'مقطع', heat: 'خريطة التلامس', shot: 'لقطة',
    layers: 'الطبقات', notes: 'الملاحظات على النموذج', meas: 'القياسات', scan_col: 'ألوان المسح', opacity: 'الشفافية', mm: 'مم',
    h_rot: 'اسحب للتدوير · إصبعان للتكبير والتحريك · زر الفأرة الأيمن للتحريك', h_rot_t: 'اسحب بإصبع للتدوير · إصبعان للتكبير والتحريك', h_meas: 'المس نقطتين على النموذج لقياس المسافة بينهما', h_note: 'المس النقطة التي تريد التعليق عليها',
    note_ph: 'اكتب ملاحظتك على هذه النقطة…', save: 'حفظ', cancel: 'إلغاء', no_notes: 'لا توجد ملاحظات بعد. اختر «ملاحظة» ثم المس النموذج.', resolved: 'تم ✓', reopen: 'إعادة فتح', del: 'حذف', clear: 'مسح',
    heat_a: 'لوّن', heat_b: 'مقارنة بـ', heat_go: 'احسب', heat_off: 'إيقاف الخريطة', heat_busy: 'جارٍ الحساب…', heat_need: 'تحتاج طبقتين على الأقل (مثلاً: التصميم والفك المقابل).',
    heat_leg: ['≤0.1 مم تلامس', '≤0.25', '≤0.5', '≤1', '≤2 مم'], heat_note: 'المسافة بين سطح الطبقة الملوّنة وأقرب نقطة في الطبقة الأخرى. لا يميّز التداخل من التلامس.',
    shot_ok: 'حُفظت اللقطة في ملفات الحالة ✓', shot_err: 'تعذّر حفظ اللقطة.', err: 'تعذّر الحفظ ({c}).',
    design: 'اعتماد التصميم', d_approve: 'اعتماد التصميم ✓', d_changes: 'طلب تعديل', d_send: 'أرسلت التصميم للمراجعة', d_note_ph: 'ما المطلوب تعديله؟ (أضف ملاحظات على النموذج أيضاً)',
    d_done: 'اعتُمد التصميم ✓', d_wait: 'التصميم بانتظار مراجعة الطبيب', d_redo: 'مطلوب تعديل التصميم', d_ok: 'تم ✓',
    st_todo: 'لم تبدأ', st_lab: 'في المعمل', st_clinic: 'وصلت العيادة', st_done: 'تمت ✓', st_redo: 'إعادة',
    files: 'الملفات', show: 'عرض', tris: '{n} مثلث', disclaimer: 'للمراجعة والتواصل بين العيادة والمعمل، وليس بديلاً عن برنامج التصميم.', panel: 'اللوحة'
  };
  const EN = {
    title: '3D viewer', back: 'Back', loading: 'Downloading {n}…', parsing: 'Preparing {n}…', none: 'This order has no 3D files (STL, PLY, OBJ or ZIP).',
    e_open: 'Could not open the order. Sign in from the app with an account that has access to this case.', e_app: 'Open the app', e_webgl: 'Your device or browser does not support 3D (WebGL).', e_file: 'Could not read {n}', demo: 'The viewer is not available in demo mode.',
    t_rot: 'Rotate', t_meas: 'Measure', t_note: 'Note', v_occ: 'Occlusal', v_front: 'Front', v_right: 'Right', v_left: 'Left', v_flip: 'Flip', reset: 'Fit', clip: 'Section', heat: 'Contact map', shot: 'Snapshot',
    layers: 'Layers', notes: 'Notes on the model', meas: 'Measurements', scan_col: 'Scan colors', opacity: 'Opacity', mm: 'mm',
    h_rot: 'Drag to rotate · two fingers to zoom and pan · right mouse button to pan', h_rot_t: 'Drag with one finger to rotate · two fingers to zoom and pan', h_meas: 'Tap two points on the model to measure the distance', h_note: 'Tap the point you want to comment on',
    note_ph: 'Write your note on this point…', save: 'Save', cancel: 'Cancel', no_notes: 'No notes yet. Choose "Note", then tap the model.', resolved: 'Done ✓', reopen: 'Reopen', del: 'Delete', clear: 'Clear',
    heat_a: 'Color', heat_b: 'Compared with', heat_go: 'Compute', heat_off: 'Turn off map', heat_busy: 'Computing…', heat_need: 'You need at least two layers (e.g. the design and the opposing arch).',
    heat_leg: ['≤0.1 mm contact', '≤0.25', '≤0.5', '≤1', '≤2 mm'], heat_note: 'Distance from the colored layer’s surface to the nearest point of the other layer. It does not tell penetration from contact.',
    shot_ok: 'Snapshot saved to the case files ✓', shot_err: 'Could not save the snapshot.', err: 'Could not save ({c}).',
    design: 'Design approval', d_approve: 'Approve design ✓', d_changes: 'Request changes', d_send: 'Design sent for review', d_note_ph: 'What should change? (add notes on the model too)',
    d_done: 'Design approved ✓', d_wait: 'Design waiting for the doctor’s review', d_redo: 'Design changes requested', d_ok: 'Done ✓',
    st_todo: 'Not started', st_lab: 'At the lab', st_clinic: 'At the clinic', st_done: 'Done ✓', st_redo: 'Redo',
    files: 'Files', show: 'Show', tris: '{n} triangles', disclaimer: 'For review and clinic–lab communication; not a replacement for design software.', panel: 'Panel'
  };
  const L = I18.lang === 'en' ? EN : AR;
  const TOUCH = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  const t = (k, v) => { if (k === 'h_rot' && TOUCH) k = 'h_rot_t'; let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qs = new URLSearchParams(location.search), OID = qs.get('o') || '', FID = qs.get('f') || '';
  const BUCKET = 'labfiles', PAL = ['#eadfca', '#9ec5e8', '#f2a7b5', '#b9e4c9', '#f7d08a', '#c9b8f0'];
  const hex2 = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const back = () => { if (history.length > 1) history.back(); else location.href = 'app.html'; };
  const msg = (text, extra) => { root.innerHTML = `<div class="mvmsg"><p>${esc(text)}</p>${extra || ''}<p><button class="mvbtn" data-mv="back">${esc(t('back'))}</button></p></div>`; };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));

  const St = { order: null, me: null, tech: false, files: [], layers: [], notes: [], meas: [], tool: 'rot', pend: null, noteAt: null, clip: null, clipVal: 0, heat: null, busy: '', flash: '', panel: window.innerWidth > 900, dnote: false };
  let R = null, cam = null, canvas = null, rad = 50, center = [0, 0, 0], dirty = true, c = null;

  // ---------- التحميل ----------
  async function fetchBuf(url, label) {
    const r = await fetch(url); if (!r.ok) throw new Error('net');
    const total = +r.headers.get('Content-Length') || 0;
    if (!r.body || !total) return await r.arrayBuffer();
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; progress(label, got / total); }
    const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
  }
  function progress(label, f) { const el = document.getElementById('mvprog'); if (el) el.innerHTML = `<p>${esc(t('loading', { n: label }))}</p><div class="mvtrack"><div class="mvfill" style="width:${Math.round(f * 100)}%"></div></div>`; }
  async function addLayerFrom(name, buf, fileId) {
    const el = document.getElementById('mvprog'); if (el) el.innerHTML = `<p>${esc(t('parsing', { n: name }))}</p>`;
    await new Promise(r => setTimeout(r, 30));
    const mesh = M.prepare(M.parse(name, buf));
    const layer = { id: uuid(), name: name.split('/').pop(), fileId, mesh, visible: true, color: hex2(PAL[St.layers.length % PAL.length]), hex: PAL[St.layers.length % PAL.length], alpha: 1, useScanColor: !!mesh.col, heat: false };
    St.layers.push(layer); if (R) R.upload(layer);
    return layer;
  }
  async function loadFile(f) {
    const { data, error } = await c.storage.from(BUCKET).createSignedUrl(f.storage_path, 3600);
    if (error || !data) throw new Error('url');
    const buf = await fetchBuf(data.signedUrl, f.file_name);
    if (M.kindOf(f.file_name) === 'zip') {
      const ents = (await M.unzip(buf)).filter(e => M.isMesh(e.name));
      for (const e of ents) { try { await addLayerFrom(e.name, await e.get(), f.id); } catch (x) { St.flash = t('e_file', { n: e.name }); } }
    } else await addLayerFrom(f.file_name, buf, f.id);
    f.loaded = true;
  }
  async function start() {
    if (I.isDemo) return msg(t('demo'));
    if (!OID) return msg(t('e_open'));
    try {
      c = await I.client();
      const { data: { user } } = await c.auth.getUser(); if (!user) throw new Error('auth');
      const o = await c.from('lab_orders').select('id,org_id,patient_id,work,tooth,shade,stages,status,doctor_id').eq('id', OID).maybeSingle();
      if (o.error || !o.data) throw new Error('order');
      St.order = o.data;
      const me = await c.from('org_members').select('roles,display_name').eq('org_id', o.data.org_id).eq('user_id', user.id).maybeSingle();
      St.me = { uid: user.id, roles: (me.data && me.data.roles) || [], name: (me.data && me.data.display_name) || '' };
      St.tech = St.me.roles.length > 0 && St.me.roles.every(r => r === 'dlab');
      const [fl, an] = await Promise.all([
        c.from('lab_order_files').select('*').eq('order_id', OID).order('created_at'),
        c.from('lab_annotations').select('*').eq('order_id', OID).order('created_at')
      ]);
      St.files = (fl.data || []).filter(f => /^(stl|ply|obj|zip)$/.test(M.kindOf(f.file_name)));
      St.notes = an.data || [];
    } catch (e) { return msg(t('e_open'), `<p><a class="mvbtn" href="app.html">${esc(t('e_app'))}</a></p>`); }
    if (!St.files.length) return msg(t('none'));
    shell();
    try { R = M.renderer(canvas); } catch (e) { return msg(t('e_webgl')); }
    cam = M.camera();
    const first = FID ? St.files.filter(f => f.id === FID) : St.files.slice(0, 4);
    for (const f of (first.length ? first : St.files.slice(0, 1))) { try { await loadFile(f); } catch (e) { St.flash = t('e_file', { n: f.file_name }); } }
    const p = document.getElementById('mvprog'); if (p) p.remove();
    fit(true); panel(); loop();
  }

  // ---------- الكاميرا ----------
  function bounds() {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const l of St.layers) if (l.visible) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], l.mesh.min[k]); max[k] = Math.max(max[k], l.mesh.max[k]); }
    if (!isFinite(min[0])) return { min: [-10, -10, -10], max: [10, 10, 10] };
    return { min, max };
  }
  let axes = null;
  function fit(orient) {
    const b = bounds(); center = b.min.map((v, k) => (v + b.max[k]) / 2);
    const dims = b.max.map((v, k) => v - b.min[k]); rad = Math.max(1, Math.hypot(...dims) / 2);
    const cvs = canvas || {}, asp = (cvs.clientWidth || 1) / (cvs.clientHeight || 1), half = Math.atan(Math.tan(cam.fov / 2) * Math.min(1, asp));
    cam.target = center.slice(); cam.dist = rad / Math.sin(half) * 1.02;
    if (orient || !axes) {
      const ord = [0, 1, 2].sort((a, b2) => dims[a] - dims[b2]); // أصغر بُعد = اتجاه الإطباق
      const ax = (i) => { const v = [0, 0, 0]; v[i] = 1; return v; };
      axes = { occ: ax(ord[0]), side: ax(ord[2]), depth: ax(ord[1]) };
      view('occ');
    }
    dirty = true;
  }
  function view(k) {
    const a = axes; if (!a) return;
    if (k === 'occ') cam.look(M.V.mul(a.occ, -1), a.depth);
    else if (k === 'front') cam.look(a.depth, a.occ);
    else if (k === 'right') cam.look(a.side, a.occ);
    else if (k === 'left') cam.look(M.V.mul(a.side, -1), a.occ);
    else if (k === 'flip') cam.roll(Math.PI);
    dirty = true;
  }

  // ---------- الواجهة ----------
  function shell() {
    const o = St.order, st = designStage();
    root.innerHTML = `<div class="mv">
      <div class="mvhead"><button class="mvbtn" data-mv="back">${esc(t('back'))}</button>
        <div class="mvtitle"><b>${esc(o.work || t('title'))}</b>${o.tooth ? ` <small>· ${esc(o.tooth)}</small>` : ''}${o.shade ? ` <small>· ${esc(o.shade)}</small>` : ''}</div>
        <button class="mvbtn mvpanbtn" data-mv="panel" aria-label="${esc(t('panel'))}">☰</button>
        <div id="mvdesign" class="mvdesign">${designBox(st)}</div></div>
      <div class="mvtools" role="toolbar">
        ${['rot', 'meas', 'note'].map(k => `<button class="mvbtn ${St.tool === k ? 'on' : ''}" data-mv="tool" data-v="${k}" aria-pressed="${St.tool === k}">${esc(t('t_' + k))}</button>`).join('')}
        <span class="mvsep"></span>
        ${['occ', 'front', 'right', 'left', 'flip'].map(k => `<button class="mvbtn" data-mv="view" data-v="${k}">${esc(t('v_' + k))}</button>`).join('')}
        <button class="mvbtn" data-mv="fit">${esc(t('reset'))}</button>
        <span class="mvsep"></span>
        <button class="mvbtn ${St.clip ? 'on' : ''}" data-mv="clip" aria-pressed="${!!St.clip}">${esc(t('clip'))}</button>
        <button class="mvbtn ${St.heat ? 'on' : ''}" data-mv="heatp">${esc(t('heat'))}</button>
        <button class="mvbtn" data-mv="shot">${esc(t('shot'))}</button>
      </div>
      <div class="mvbody"><div class="mvstage"><canvas id="mvc"></canvas><div id="mvov" class="mvov"></div><svg id="mvsvg" class="mvsvg"></svg>
        <div id="mvprog" class="mvprog"><p>…</p></div><p class="mvhint" id="mvhint">${esc(t('h_' + St.tool))}</p><div id="mvflash" class="mvflash" role="status"></div><div id="mvnoteform"></div></div>
        <aside id="mvpanel" class="mvpanel ${St.panel ? '' : 'hid'}"></aside></div>
      <p class="mvfoot">${esc(t('disclaimer'))}</p></div>`;
    canvas = document.getElementById('mvc');
    bindCanvas();
  }
  function designStage() { const st = Array.isArray(St.order.stages) ? St.order.stages : []; const i = st.findIndex(s => s.key === 'design'); return i < 0 ? null : { i, s: st[i] }; }
  function designBox(ds) {
    if (!ds) return '';
    const cur = ds.s.status || 'todo';
    const pill = `<span class="mvpill st-${esc(cur)}">${esc(cur === 'done' ? t('d_done') : cur === 'clinic' ? t('d_wait') : cur === 'redo' ? t('d_redo') : t('design') + ': ' + t('st_' + cur))}</span>`;
    if (St.tech) return pill + (cur === 'clinic' || cur === 'done' ? '' : `<button class="mvbtn on" data-mv="dsend">${esc(t('d_send'))}</button>`);
    if (cur === 'clinic') return pill + `<button class="mvbtn ok" data-mv="dappr">${esc(t('d_approve'))}</button><button class="mvbtn" data-mv="dchg">${esc(t('d_changes'))}</button>`
      + (St.dnote ? `<div class="mvdnote"><textarea id="mvdn" rows="2" maxlength="300" placeholder="${esc(t('d_note_ph'))}"></textarea><button class="mvbtn on" data-mv="dchg-go">${esc(t('save'))}</button><button class="mvbtn" data-mv="dchg-x">${esc(t('cancel'))}</button></div>` : '');
    return pill;
  }
  function panel() {
    const el = document.getElementById('mvpanel'); if (!el) return;
    const multi = St.layers.length > 1;
    el.innerHTML = `<h3>${esc(t('layers'))}</h3>
      ${St.layers.map(l => `<div class="mvlayer"><label class="mvchk"><input type="checkbox" data-mv="vis" data-id="${l.id}" ${l.visible ? 'checked' : ''}><span dir="auto">${esc(l.name)}</span></label>
        <small>${esc(t('tris', { n: l.mesh.tris.toLocaleString(I18.loc) }))}</small>
        <div class="mvlrow"><input type="color" value="${l.hex}" data-mv="col" data-id="${l.id}" aria-label="color"><input type="range" min="15" max="100" value="${Math.round(l.alpha * 100)}" data-mv="alpha" data-id="${l.id}" aria-label="${esc(t('opacity'))}">
        ${l.mesh.col ? `<label class="mvchk"><input type="checkbox" data-mv="scol" data-id="${l.id}" ${l.useScanColor ? 'checked' : ''}>${esc(t('scan_col'))}</label>` : ''}</div></div>`).join('')}
      ${St.files.filter(f => !f.loaded).length ? `<div class="mvmore">${St.files.filter(f => !f.loaded).map(f => `<button class="mvbtn sm" data-mv="loadf" data-id="${f.id}">+ ${esc(f.file_name)}</button>`).join('')}</div>` : ''}
      ${St.heatOpen ? `<h3>${esc(t('heat'))}</h3>${multi ? `<div class="mvheat"><label>${esc(t('heat_a'))} <select id="mvha">${St.layers.map((l, i) => `<option value="${l.id}" ${(St.heatA ? St.heatA === l.id : i === St.layers.length - 1) ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
        <label>${esc(t('heat_b'))} <select id="mvhb">${St.layers.map((l, i) => `<option value="${l.id}" ${(St.heatB ? St.heatB === l.id : i === 0) ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
        <div class="mvlrow"><button class="mvbtn on" data-mv="heatgo">${esc(St.busy === 'heat' ? t('heat_busy') : t('heat_go'))}</button>${St.heat ? `<button class="mvbtn" data-mv="heatoff">${esc(t('heat_off'))}</button>` : ''}</div>
        <div class="mvleg">${M.HEAT.map(([, c2], i) => `<span><i style="background:rgb(${c2.join(',')})"></i>${esc(L.heat_leg[i])}</span>`).join('')}</div><small>${esc(t('heat_note'))}</small></div>` : `<p class="mvsmall">${esc(t('heat_need'))}</p>`}` : ''}
      <h3>${esc(t('meas'))}</h3>${St.meas.length ? St.meas.map((m, i) => `<div class="mvnote"><b>${i + 1}</b><span>${m.d.toFixed(2)} ${esc(t('mm'))}</span></div>`).join('') + `<button class="mvbtn sm" data-mv="mclear">${esc(t('clear'))}</button>` : `<p class="mvsmall">${esc(t('h_meas'))}</p>`}
      <h3>${esc(t('notes'))}</h3>${St.notes.length ? St.notes.map((n, i) => `<div class="mvnote ${n.resolved ? 'res' : ''}"><b class="pinn" data-mv="goto" data-id="${n.id}">${i + 1}</b><div><p dir="auto">${esc(n.body)}</p><small>${esc(n.author_name || '')} · ${esc(new Date(n.created_at).toLocaleDateString(I18.loc))}</small>
        <div class="mvlrow"><button class="mvbtn sm" data-mv="nres" data-id="${n.id}">${esc(n.resolved ? t('reopen') : t('resolved'))}</button>${n.author === St.me.uid ? `<button class="mvbtn sm" data-mv="ndel" data-id="${n.id}">${esc(t('del'))}</button>` : ''}</div></div></div>`).join('') : `<p class="mvsmall">${esc(t('no_notes'))}</p>`}`;
  }
  function flash(s) { const el = document.getElementById('mvflash'); if (!el) return; el.textContent = s; el.classList.add('on'); clearTimeout(flash._t); flash._t = setTimeout(() => el.classList.remove('on'), 3200); }
  function retool() {
    document.querySelectorAll('[data-mv="tool"]').forEach(b => { const on = b.dataset.v === St.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const h = document.getElementById('mvhint'); if (h) h.textContent = t('h_' + St.tool); St.pend = null; dirty = true;
  }

  // ---------- الرسم والطبقة العلوية ----------
  function loop() {
    if (dirty && R && canvas) {
      dirty = false;
      R.draw(cam, St.layers, { rad, bg: [0.07, 0.1, 0.098], clip: St.clip ? clipPlane() : null });
      overlay();
    }
    requestAnimationFrame(loop);
  }
  function clipPlane() { const n = St.clip, s = M.V.dot(n, center) + St.clipVal / 100 * rad; return [-n[0], -n[1], -n[2], s]; }
  function overlay() {
    const ov = document.getElementById('mvov'), svg = document.getElementById('mvsvg'); if (!ov || !svg) return;
    ov.innerHTML = St.notes.map((n, i) => { const p = cam.project(n.pos, rad); if (!p) return ''; return `<button class="mvpin ${n.resolved ? 'res' : ''} ${St.focus === n.id ? 'focus' : ''}" style="left:${p[0]}px;top:${p[1]}px" data-mv="goto" data-id="${n.id}" title="${esc(n.body)}">${i + 1}</button>`; }).join('')
      + (St.noteAt ? (() => { const p = cam.project(St.noteAt, rad); return p ? `<span class="mvpin new" style="left:${p[0]}px;top:${p[1]}px">+</span>` : ''; })() : '');
    let s = '';
    const seg = (a, b2, label) => { const p = cam.project(a, rad), q = cam.project(b2, rad); if (!p || !q) return; s += `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/><circle cx="${p[0]}" cy="${p[1]}" r="4"/><circle cx="${q[0]}" cy="${q[1]}" r="4"/>`; if (label) s += `<text x="${(p[0] + q[0]) / 2}" y="${(p[1] + q[1]) / 2 - 8}">${label}</text>`; };
    St.meas.forEach(m => seg(m.a, m.b, m.d.toFixed(2) + ' ' + t('mm')));
    if (St.pend) { const p = cam.project(St.pend, rad); if (p) s += `<circle cx="${p[0]}" cy="${p[1]}" r="5"/>`; }
    svg.innerHTML = s;
  }

  // ---------- الالتقاط ----------
  function pick(x, y) {
    const r = cam.ray(x, y, rad); let best = null;
    for (const l of St.layers) {
      if (!l.visible) continue;
      const h = M.raycast(l.mesh, r.o, r.d);
      if (h && (!best || h.t < best.t)) { if (St.clip) { const pl = clipPlane(); if (M.V.dot([pl[0], pl[1], pl[2]], h.p) + pl[3] > 0) continue; } best = Object.assign(h, { layer: l }); }
    }
    return best;
  }
  function onTap(x, y) {
    if (St.tool === 'rot') return;
    const h = pick(x, y); if (!h) return;
    if (St.tool === 'meas') {
      if (!St.pend) { St.pend = h.p; } else { St.meas.push({ a: St.pend, b: h.p, d: M.V.len(M.V.sub(h.p, St.pend)) }); St.pend = null; panel(); }
      dirty = true; return;
    }
    if (St.tool === 'note') { St.noteAt = h.p; St.noteFile = h.layer.fileId; noteForm(); dirty = true; }
  }
  function noteForm() {
    const el = document.getElementById('mvnoteform'); if (!el) return;
    el.innerHTML = St.noteAt ? `<div class="mvnf"><textarea id="mvnt" rows="2" maxlength="500" placeholder="${esc(t('note_ph'))}"></textarea><div class="mvlrow"><button class="mvbtn on" data-mv="nsave">${esc(t('save'))}</button><button class="mvbtn" data-mv="ncancel">${esc(t('cancel'))}</button></div></div>` : '';
    const ta = document.getElementById('mvnt'); if (ta) ta.focus();
  }

  // ---------- التفاعل باللمس والفأرة ----------
  function bindCanvas() {
    const pts = new Map(); let moved = 0, last = null, pinch = null, button = 0;
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0; last = [e.offsetX, e.offsetY]; button = e.button; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; } });
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (d > 0 && pinch.d > 0) cam.zoom(pinch.d / d); cam.pan(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch = { d, m }; moved += 10; dirty = true; return;
      }
      const dx = e.offsetX - last[0], dy = e.offsetY - last[1]; last = [e.offsetX, e.offsetY]; moved += Math.abs(dx) + Math.abs(dy);
      if (button === 2 || button === 1 || e.shiftKey) cam.pan(dx, dy); else cam.orbit(dx, dy);
      dirty = true;
    });
    const up = (e) => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (pts.size === 0 && moved < 6) onTap(e.offsetX, e.offsetY); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = null; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.zoom(Math.exp(e.deltaY * 0.0012)); dirty = true; }, { passive: false });
    window.addEventListener('resize', () => { dirty = true; });
  }

  // ---------- العمليات ----------
  async function stage(status, note) {
    const ds = designStage(); if (!ds) return;
    const { data, error } = await c.rpc('lab_stage_set', { p_order: OID, p_idx: ds.i, p_status: status, p_note: note || null });
    if (error) return flash(I18.err(error.message) || t('err', { c: error.code || '?' }));
    St.order.stages = data.stages; St.order.status = data.status; St.dnote = false;
    const el = document.getElementById('mvdesign'); if (el) el.innerHTML = designBox(designStage());
    flash(t('d_ok'));
  }
  async function saveNote() {
    const ta = document.getElementById('mvnt'); const body = String(ta && ta.value || '').trim().slice(0, 500); if (!body || !St.noteAt) return;
    const row = { org_id: St.order.org_id, order_id: OID, file_id: St.noteFile || null, pos: St.noteAt.map(v => Math.round(v * 1000) / 1000), body, author: St.me.uid };
    const { data, error } = await c.from('lab_annotations').insert(row).select('*').single();
    if (error) return flash(t('err', { c: error.code || '?' }));
    St.notes.push(data); St.noteAt = null; noteForm(); panel(); dirty = true;
  }
  async function snapshot() {
    try {
      R.draw(cam, St.layers, { rad, bg: [0.07, 0.1, 0.098], clip: St.clip ? clipPlane() : null });
      const cv = document.createElement('canvas'); cv.width = canvas.width; cv.height = canvas.height; const x = cv.getContext('2d');
      x.drawImage(canvas, 0, 0); const k = canvas.width / canvas.clientWidth;
      x.font = `700 ${Math.round(13 * k)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      St.notes.forEach((n, i) => { const p = cam.project(n.pos, rad); if (!p) return; x.fillStyle = n.resolved ? '#64748b' : '#f59e0b'; x.beginPath(); x.arc(p[0] * k, p[1] * k, 12 * k, 0, 7); x.fill(); x.fillStyle = '#111'; x.fillText(String(i + 1), p[0] * k, p[1] * k); });
      x.strokeStyle = '#38bdf8'; x.lineWidth = 2 * k; x.fillStyle = '#e0f2fe';
      St.meas.forEach(m => { const p = cam.project(m.a, rad), q = cam.project(m.b, rad); if (!p || !q) return; x.beginPath(); x.moveTo(p[0] * k, p[1] * k); x.lineTo(q[0] * k, q[1] * k); x.stroke(); x.fillText(m.d.toFixed(2) + ' ' + t('mm'), (p[0] + q[0]) / 2 * k, ((p[1] + q[1]) / 2 - 10) * k); });
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      const path = `${St.order.org_id}/${OID}/${uuid()}.png`, name = (I18.lang === 'en' ? 'snapshot-' : 'لقطة-') + new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-') + '.png';
      const up = await c.storage.from(BUCKET).upload(path, blob, { contentType: 'image/png' }); if (up.error) throw up.error;
      const ins = await c.from('lab_order_files').insert({ org_id: St.order.org_id, order_id: OID, file_name: name, storage_path: path, mime: 'image/png', size_bytes: blob.size, kind: 'photo', uploaded_by: St.me.uid });
      if (ins.error) { await c.storage.from(BUCKET).remove([path]).catch(() => {}); throw ins.error; }
      flash(t('shot_ok'));
    } catch (e) { flash(t('shot_err')); }
  }
  async function heatGo() {
    const a = St.layers.find(l => l.id === (document.getElementById('mvha') || {}).value), b = St.layers.find(l => l.id === (document.getElementById('mvhb') || {}).value);
    if (!a || !b || a === b) return flash(t('heat_need'));
    St.heatA = a.id; St.heatB = b.id;
    St.busy = 'heat'; panel(); await new Promise(r => setTimeout(r, 40));
    if (St.heat && St.heat !== a) { St.heat.heat = false; R.setColors(St.heat, St.heat.useScanColor ? St.heat.mesh.col : null); }
    const d = M.distances(a.mesh, b.mesh, 2);
    R.setColors(a, M.heatColors(d)); a.heat = true; St.heat = a; St.busy = ''; panel(); dirty = true;
    const tb = document.querySelector('[data-mv="heatp"]'); if (tb) tb.classList.add('on');
  }
  function heatOff() { if (!St.heat) return; const l = St.heat; l.heat = false; R.setColors(l, l.useScanColor ? l.mesh.col : null); St.heat = null; panel(); dirty = true; const tb = document.querySelector('[data-mv="heatp"]'); if (tb) tb.classList.remove('on'); }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-mv]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
    const a = b.dataset.mv, id = b.dataset.id;
    if (a === 'back') return back();
    if (a === 'tool') { St.tool = b.dataset.v; St.noteAt = null; noteForm(); return retool(); }
    if (a === 'view') return view(b.dataset.v);
    if (a === 'fit') return fit(false);
    if (a === 'panel') { St.panel = !St.panel; document.getElementById('mvpanel').classList.toggle('hid', !St.panel); return; }
    if (a === 'clip') { St.clip = St.clip ? null : cam.basis().fwd; St.clipVal = 0; shellTools(); dirty = true; return; }
    if (a === 'heatp') { St.heatOpen = !St.heatOpen; St.panel = true; document.getElementById('mvpanel').classList.remove('hid'); return panel(); }
    if (a === 'heatgo') return heatGo();
    if (a === 'heatoff') return heatOff();
    if (a === 'shot') return snapshot();
    if (a === 'mclear') { St.meas = []; St.pend = null; panel(); dirty = true; return; }
    if (a === 'nsave') return saveNote();
    if (a === 'ncancel') { St.noteAt = null; noteForm(); dirty = true; return; }
    if (a === 'goto') { const n = St.notes.find(x => x.id === id); if (n) { cam.target = n.pos.slice(); cam.dist = Math.max(8, rad * 0.8); St.focus = id; dirty = true; } return; }
    if (a === 'nres') { const n = St.notes.find(x => x.id === id); if (!n) return; const { error } = await c.from('lab_annotations').update({ resolved: !n.resolved }).eq('id', id); if (error) return flash(t('err', { c: error.code })); n.resolved = !n.resolved; panel(); dirty = true; return; }
    if (a === 'ndel') { const { error } = await c.from('lab_annotations').delete().eq('id', id); if (error) return flash(t('err', { c: error.code })); St.notes = St.notes.filter(x => x.id !== id); panel(); dirty = true; return; }
    if (a === 'loadf') { const f = St.files.find(x => x.id === id); if (!f) return; const pr = document.createElement('div'); pr.id = 'mvprog'; pr.className = 'mvprog'; document.querySelector('.mvstage').appendChild(pr); try { await loadFile(f); } catch (x) { flash(t('e_file', { n: f.file_name })); } pr.remove(); fit(false); panel(); return; }
    if (a === 'dappr') return stage('done');
    if (a === 'dsend') return stage('clinic');
    if (a === 'dchg') { St.dnote = true; document.getElementById('mvdesign').innerHTML = designBox(designStage()); const ta = document.getElementById('mvdn'); if (ta) ta.focus(); return; }
    if (a === 'dchg-x') { St.dnote = false; document.getElementById('mvdesign').innerHTML = designBox(designStage()); return; }
    if (a === 'dchg-go') { const v = (document.getElementById('mvdn') || {}).value || ''; return stage('redo', v.trim()); }
  });
  function shellTools() {
    const bar = document.querySelector('.mvtools'); if (!bar) return;
    const btn = bar.querySelector('[data-mv="clip"]'); btn.classList.toggle('on', !!St.clip); btn.setAttribute('aria-pressed', !!St.clip);
    const old = bar.querySelector('[data-mv="clipv"]'); if (old) old.remove();
    if (St.clip) btn.insertAdjacentHTML('afterend', `<input type="range" min="-100" max="100" value="0" data-mv="clipv" aria-label="${esc(t('clip'))}" class="mvrange">`);
  }
  document.addEventListener('input', (e) => {
    const el = e.target; if (!el.dataset || !el.dataset.mv) return;
    const l = St.layers.find(x => x.id === el.dataset.id);
    if (el.dataset.mv === 'clipv') { St.clipVal = +el.value; dirty = true; }
    else if (el.dataset.mv === 'alpha' && l) { l.alpha = +el.value / 100; dirty = true; }
    else if (el.dataset.mv === 'col' && l) { l.hex = el.value; l.color = hex2(el.value); dirty = true; }
  });
  document.addEventListener('change', (e) => {
    const el = e.target; if (!el.dataset || !el.dataset.mv) return;
    const l = St.layers.find(x => x.id === el.dataset.id); if (!l) return;
    if (el.dataset.mv === 'vis') { l.visible = el.checked; dirty = true; }
    if (el.dataset.mv === 'scol') { l.useScanColor = el.checked; if (!l.heat) R.setColors(l, l.useScanColor ? l.mesh.col : null); dirty = true; }
  });

  // للاختبار
  window.RafiqModelView = { state: St, _load: async (name, buf) => { const l = await addLayerFrom(name, buf, null); return l; }, _boot: (order) => { St.order = order; St.me = { uid: 'x', roles: ['doctor'] }; St.files = []; shell(); R = M.renderer(canvas); cam = M.camera(); const p = document.getElementById('mvprog'); if (p) p.remove(); return { fit: () => { fit(true); panel(); loop(); }, add: async (n, b) => { await addLayerFrom(n, b, null); } }; }, cam: () => cam, pick, view };
  if (!window.__MV_TEST) start();
})();
