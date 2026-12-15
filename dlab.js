// v77: معمل الأسنان — فني المعمل عضو في الفريق، ملفات STL مع الطلب، ومراحل لكل حالة (عضة، بروفة، تسليم...)
(function () {
  const S = window.RafiqStore, I = S._int, I18 = window.RAFIQ_I18N;
  const AR = {
    title: 'معمل الأسنان', hint: 'طلبات العيادة لك: حمّل ملفات المسح (STL)، وحدّث مرحلة كل حالة عند استلامها أو إرسالها.',
    open: 'الحالات الجارية', done: 'المُسلَّمة', none: 'لا توجد حالات.', load_err: 'تعذّر تحميل الطلبات.',
    doctor: 'الطبيب', due: 'التسليم المطلوب', file_no: 'ملف {n}', tooth: 'السن {n}', shade: 'اللون {s}',
    stages: 'مراحل الحالة', st_todo: 'لم تبدأ', st_lab: 'في المعمل', st_clinic: 'وصلت العيادة', st_done: 'تمت ✓', st_redo: 'إعادة',
    a_lab: 'استلمها المعمل', a_clinic: 'أرسلتها للعيادة', a_tolab: 'أُرسلت للمعمل', a_arrived: 'وصلت العيادة', a_done: 'تمت مع المريض', a_redo: 'إعادة',
    whole: 'الحالة كاملة', files: 'الملفات', files_n: '{n} ملف', nofiles: 'لا توجد ملفات بعد.', up: 'رفع ملف (STL، صور، PDF)', uploading: 'جارٍ الرفع… {p}%',
    dl: 'تحميل', del: 'حذف', up_err: 'تعذّر رفع الملف ({c}).', big: 'الملف أكبر من 200 ميجا.', demo: 'رفع الملفات غير متاح في الوضع التجريبي.',
    show: 'المراحل والملفات', hide: 'إخفاء', st_err: 'تعذّر تحديث المرحلة.', by: 'بواسطة {n}',
    p_impression: 'بصمة', p_design: 'اعتماد التصميم', p_bite: 'عضة', v3d: 'العارض ثلاثي الأبعاد', v3d1: 'عرض 3D', review: 'مراجعة التصميم', p_metal: 'بروفة معدن', p_bisque: 'بروفة بورسلين', p_tryin: 'بروفة', p_delivery: 'تسليم',
    pick_stages: 'مراحل الحالة (اختر بالترتيب)', custom: 'مرحلة أخرى', add: 'إضافة', files_new: 'ملفات المسح (STL) أو صور (اختياري)',
    privacy: 'تظهر لك أسماء المرضى الأولى وأرقام ملفاتهم فقط.'
  };
  const EN = {
    title: 'Dental lab', hint: 'Orders sent to you by the clinic: download scan files (STL) and update each case stage when you receive or send it.',
    open: 'In progress', done: 'Delivered', none: 'No cases.', load_err: 'Could not load orders.',
    doctor: 'Doctor', due: 'Due', file_no: 'File {n}', tooth: 'Tooth {n}', shade: 'Shade {s}',
    stages: 'Case stages', st_todo: 'Not started', st_lab: 'At the lab', st_clinic: 'At the clinic', st_done: 'Done ✓', st_redo: 'Redo',
    a_lab: 'Received at lab', a_clinic: 'Sent to clinic', a_tolab: 'Sent to lab', a_arrived: 'Arrived at clinic', a_done: 'Done with patient', a_redo: 'Redo',
    whole: 'Whole case', files: 'Files', files_n: '{n} files', nofiles: 'No files yet.', up: 'Upload file (STL, photos, PDF)', uploading: 'Uploading… {p}%',
    dl: 'Download', del: 'Delete', up_err: 'Could not upload the file ({c}).', big: 'The file is larger than 200 MB.', demo: 'File upload is not available in demo mode.',
    show: 'Stages & files', hide: 'Hide', st_err: 'Could not update the stage.', by: 'by {n}',
    p_impression: 'Impression', p_design: 'Design approval', p_bite: 'Bite', v3d: '3D viewer', v3d1: 'View 3D', review: 'Review design', p_metal: 'Metal try-in', p_bisque: 'Bisque try-in', p_tryin: 'Try-in', p_delivery: 'Delivery',
    pick_stages: 'Case stages (pick in order)', custom: 'Other stage', add: 'Add', files_new: 'Scan files (STL) or photos (optional)',
    privacy: 'You only see patients’ first names and file numbers.'
  };
  const L = I18.lang === 'en' ? EN : AR;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const org = () => (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || {};
  const BUCKET = 'labfiles', MAX = 200 * 1024 * 1024;
  const PRESETS = ['impression', 'design', 'bite', 'metal', 'bisque', 'tryin', 'delivery'];
  const DEF = ['bite', 'tryin', 'delivery'];
  const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  const ext = (n) => { const m = /\.([A-Za-z0-9]{1,5})$/.exec(n || ''); return m ? m[1].toLowerCase() : ''; };
  const kindOf = (n, mime) => /^(stl|ply|obj|3mf|dcm|zip)$/.test(ext(n)) ? 'scan' : /^image\//.test(mime || '') ? 'photo' : /pdf/.test(mime || '') ? 'doc' : 'other';
  const sz = (n) => { n = Number(n || 0); return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; };
  const fD = () => new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short' });
  const stLabel = (s) => t('st_' + (s || 'todo'));
  const stageName = (s) => s.label || t('p_' + s.key) || s.key;

  // الحالة العامة للوحدة
  const D = { tab: 'open', rows: null, err: '', open: {}, files: {}, up: null, msg: '', busy: '', newStages: DEF.slice(), custom: [] };

  // ---------- البيانات ----------
  async function loadTech() {
    D.rows = null; D.err = ''; rr();
    try {
      if (I.isDemo) {
        const all = await S.listLab(null);
        D.rows = all.filter(x => D.tab === 'open' ? x.status !== 'fitted' : x.status === 'fitted')
          .map(x => ({ ...x, patient: String((x.patients && x.patients.full_name) || '').split(' ')[0], file_no: '', doctor: '', files: 0, stages: x.stages || [] }));
      } else {
        const c = await I.client();
        const { data, error } = await c.rpc('dlab_orders', { p_org: org().id, p_open: D.tab === 'open' });
        if (error) throw error;
        D.rows = data || [];
      }
    } catch (e) { D.rows = []; D.err = t('load_err') + ' (' + (e.code || e.message || '?') + ')'; }
    rr();
  }
  async function loadFiles(orderId) {
    if (I.isDemo) { D.files[orderId] = []; return rr(); }
    try {
      const c = await I.client();
      const { data, error } = await c.from('lab_order_files').select('*').eq('order_id', orderId).order('created_at');
      if (error) throw error;
      const rows = data || [];
      if (rows.length) {
        const { data: urls } = await c.storage.from(BUCKET).createSignedUrls(rows.map(r => r.storage_path), 3600, { download: true });
        (urls || []).forEach((u, k) => { rows[k].url = u.signedUrl; });
      }
      D.files[orderId] = rows;
    } catch (e) { D.files[orderId] = []; D.err = t('load_err'); }
    rr();
  }
  async function uploadFiles(orderId, files) {
    if (I.isDemo) { D.err = t('demo'); return rr(); }
    const list = Array.from(files || []); if (!list.length) return;
    D.err = ''; D.msg = '';
    const me = await S._me(); const c = me.c;
    const oid = await orgOf(orderId, me);
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (f.size > MAX) { D.err = t('big'); continue; }
      D.up = { id: orderId, p: Math.round(i / list.length * 100) }; rr();
      const path = `${oid}/${orderId}/${uuid()}${ext(f.name) ? '.' + ext(f.name) : ''}`;
      const up = await c.storage.from(BUCKET).upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false });
      if (up.error) { D.err = t('up_err', { c: String(up.error.statusCode || up.error.message || '?').slice(0, 40) }); continue; }
      const ins = await c.from('lab_order_files').insert({ org_id: oid, order_id: orderId, file_name: f.name.slice(0, 300), storage_path: path, mime: f.type || null, size_bytes: f.size, kind: kindOf(f.name, f.type), uploaded_by: me.uid });
      if (ins.error) { await c.storage.from(BUCKET).remove([path]).catch(() => {}); D.err = t('up_err', { c: ins.error.code || '?' }); }
    }
    D.up = null;
    await loadFiles(orderId);
    if (D.rows) { const r = D.rows.find(x => x.id === orderId); if (r) r.files = (D.files[orderId] || []).length; }
    rr();
  }
  async function orgOf(orderId, me) {
    const r = (D.rows || []).find(x => x.id === orderId); if (r && r.org_id) return r.org_id;
    return me.org.id;
  }
  async function delFile(orderId, fid) {
    const row = (D.files[orderId] || []).find(x => x.id === fid); if (!row) return;
    try {
      const c = await I.client();
      const { error } = await c.from('lab_order_files').delete().eq('id', fid); if (error) throw error;
      await c.storage.from(BUCKET).remove([row.storage_path]).catch(() => {});
    } catch (e) { D.err = t('up_err', { c: e.code || '?' }); }
    return loadFiles(orderId);
  }
  async function setStage(orderId, idx, status, after) {
    D.busy = orderId + ':' + idx; D.err = ''; rr();
    try {
      if (I.isDemo) {
        const all = await S.listLab(null); const x = all.find(r => r.id === orderId);
        if (x) { const st = (x.stages || []).slice(); if (idx >= 0 && st[idx]) st[idx] = { ...st[idx], status, at: new Date().toISOString() };
          const ns = idx < 0 ? ({ clinic: 'received', done: 'fitted', redo: 'remake' }[status] || 'sent') : (st.every(s => s.status === 'done') ? 'fitted' : st.some(s => s.status === 'redo') ? 'remake' : st.some(s => s.status === 'clinic') ? 'received' : 'sent');
          await S.updateLab(orderId, { stages: st, status: ns }); }
      } else {
        const c = await I.client();
        const { error } = await c.rpc('lab_stage_set', { p_order: orderId, p_idx: idx, p_status: status, p_note: null });
        if (error) throw error;
      }
    } catch (e) { D.err = (I18.err(e.message) || t('st_err')); }
    D.busy = '';
    if (after) return after();
    return loadTech();
  }

  // ---------- مكونات العرض المشتركة ----------
  function stagesBar(x, who) {
    const st = Array.isArray(x.stages) ? x.stages : [];
    const btn = (idx, s, lbl, cls) => `<button type="button" class="btn small ${cls || ''}" data-dl="stage" data-id="${esc(x.id)}" data-i="${idx}" data-v="${s}" ${D.busy === x.id + ':' + idx ? 'disabled' : ''}>${esc(lbl)}</button>`;
    const acts = (idx, cur) => who === 'tech'
      ? (cur === 'lab' ? btn(idx, 'clinic', t('a_clinic'), 'primary') : cur === 'clinic' || cur === 'done' ? '' : btn(idx, 'lab', t('a_lab')) + btn(idx, 'clinic', t('a_clinic'), 'primary'))
      : (cur === 'todo' || cur === 'redo' ? btn(idx, 'lab', t('a_tolab')) + btn(idx, 'clinic', t('a_arrived')) : cur === 'lab' ? btn(idx, 'clinic', t('a_arrived'), 'primary') : cur === 'clinic' ? btn(idx, 'done', t('a_done'), 'primary') + btn(idx, 'redo', t('a_redo'), 'ghost') : '');
    if (!st.length) {
      const cur = x.status === 'received' ? 'clinic' : x.status === 'fitted' ? 'done' : x.status === 'remake' ? 'redo' : (who === 'tech' ? 'todo' : 'lab');
      const a = acts(-1, cur);
      return a ? `<div class="dlst"><div class="dlstrow"><span class="dlname">${esc(t('whole'))}</span><span class="pill">${esc(stLabel(cur))}</span><span class="btnrow">${a}</span></div></div>` : '';
    }
    return `<div class="dlst" role="list" aria-label="${esc(t('stages'))}">${st.map((s, i) => {
      const cur = s.status || 'todo';
      return `<div class="dlstrow st-${esc(cur)}" role="listitem"><span class="dlnum">${i + 1}</span><span class="dlname">${esc(stageName(s))}</span>
        <span class="pill ${cur === 'done' ? 'ok' : cur === 'redo' ? 'bad' : cur === 'clinic' ? 'wait' : ''}">${esc(stLabel(cur))}</span>
        ${s.at && cur !== 'todo' ? `<small class="muted">${esc(fD().format(new Date(s.at)))}${s.by ? ' · ' + esc(t('by', { n: s.by })) : ''}</small>` : ''}
        <span class="btnrow">${s.key === 'design' && cur === 'clinic' && who !== 'tech' ? `<a class="btn small primary" href="model-view.html?o=${encodeURIComponent(x.id)}">${esc(t('review'))}</a>` : ''}${acts(i, cur)}</span></div>`;
    }).join('')}</div>`;
  }
  function filesBox(x, canUpload) {
    const fl = D.files[x.id];
    const busy = D.up && D.up.id === x.id;
    const mesh = (fl || []).some(f => /\.(stl|ply|obj|zip)$/i.test(f.file_name));
    return `<div class="dlfiles"><b class="small">${esc(t('files'))}</b>${mesh ? ` <a class="btn small primary" href="model-view.html?o=${encodeURIComponent(x.id)}">${esc(t('v3d'))}</a>` : ''}
      ${fl === undefined ? '<p class="small muted">…</p>' : fl.length ? `<ul class="dlflist">${fl.map(f => `<li><span class="dlftag">${esc((ext(f.file_name) || 'file').toUpperCase())}</span><span class="dlfn" dir="auto">${esc(f.file_name)}</span><small class="muted">${esc(sz(f.size_bytes))}</small>
          ${/\.(stl|ply|obj|zip)$/i.test(f.file_name) ? `<a class="btn small" href="model-view.html?o=${encodeURIComponent(x.id)}&amp;f=${encodeURIComponent(f.id)}">${esc(t('v3d1'))}</a>` : ''}<a class="btn small" href="${esc(f.url || '#')}" download="${esc(f.file_name)}" rel="noopener">${esc(t('dl'))}</a>
          ${D.delAsk === f.id ? `<button type="button" class="btn small danger" data-dl="fdel-yes" data-id="${esc(x.id)}" data-f="${esc(f.id)}">${esc(t('del'))} ✓</button>` : `<button type="button" class="btn small link" data-dl="fdel" data-f="${esc(f.id)}">${esc(t('del'))}</button>`}</li>`).join('')}</ul>` : `<p class="small muted">${esc(t('nofiles'))}</p>`}
      ${canUpload ? (I.isDemo ? `<p class="small muted">${esc(t('demo'))}</p>` : `<label class="btn small upbtn ${busy ? 'dis' : ''}">${esc(busy ? t('uploading', { p: D.up.p }) : t('up'))}<input type="file" multiple hidden data-dl="file" data-id="${esc(x.id)}" accept=".stl,.ply,.obj,.3mf,.zip,.dcm,image/*,application/pdf" ${busy ? 'disabled' : ''}></label>`) : ''}
    </div>`;
  }

  // ---------- جانب الطبيب: داخل صف الطلب في ملف المريض / صفحة المعمل ----------
  function orderExtra(x) {
    const st = Array.isArray(x.stages) ? x.stages : [];
    const isOpen = !!D.open[x.id];
    const done = st.filter(s => s.status === 'done').length;
    const head = st.length ? `<span class="dlmini">${st.map(s => `<i class="st-${esc(s.status || 'todo')}" title="${esc(stageName(s))}: ${esc(stLabel(s.status))}"></i>`).join('')}</span><small class="muted">${done}/${st.length}</small>` : '';
    return `<div class="dlx">${head}<button type="button" class="btn link small" data-dl="toggle" data-id="${esc(x.id)}" aria-expanded="${isOpen}">${esc(isOpen ? t('hide') : t('show'))}</button>
      ${isOpen ? `${stagesBar(x, 'doc')}${filesBox(x, true)}${D.err ? `<p class="err small" role="alert">${esc(D.err)}</p>` : ''}` : ''}</div>`;
  }
  // ترتيب طبيعي: بصمة ← عضة ← بروفة معدن ← بروفة بورسلين ← بروفة ← (مراحل مضافة) ← تسليم
  const ordered = () => { const rank = (k) => PRESETS.includes(k) ? (k === 'delivery' ? 100 : PRESETS.indexOf(k)) : 50 + D.custom.indexOf(k) / 100; return D.newStages.slice().sort((a, b) => rank(a) - rank(b)); };
  function formExtra() { return pickHtml() + `<label class="field"><span>${esc(t('files_new'))}</span><input type="file" name="dl_files" multiple accept=".stl,.ply,.obj,.3mf,.zip,.dcm,image/*,application/pdf"></label>`; }
  function pickHtml() {
    const chosen = ordered();
    const all = PRESETS.concat(D.custom.filter(c => !PRESETS.includes(c)));
    return `<fieldset class="dlpick" id="dlpick"><legend>${esc(t('pick_stages'))}</legend>
      <div class="chips">${all.map(k => { const i = chosen.indexOf(k); return `<button type="button" class="chip ${i >= 0 ? 'sel' : ''}" data-dl="pst" data-v="${esc(k)}" aria-pressed="${i >= 0}">${i >= 0 ? `<b>${i + 1}</b> ` : ''}${esc(PRESETS.includes(k) ? t('p_' + k) : k)}</button>`; }).join('')}</div>
      <div class="btnrow start"><input name="dl_custom" maxlength="40" placeholder="${esc(t('custom'))}" aria-label="${esc(t('custom'))}"><button type="button" class="btn small" data-dl="padd">${esc(t('add'))}</button></div>
    </fieldset>`;
  }
  const repaintPick = () => { const f = document.getElementById('dlpick'); if (f) f.outerHTML = pickHtml(); else rr(); };
  // تُستدعى بعد حفظ الطلب الجديد
  function stagesFromForm() { return ordered().map(k => ({ key: PRESETS.includes(k) ? k : 'custom', label: PRESETS.includes(k) ? null : k, status: 'todo' })); }
  function resetForm() { D.newStages = DEF.slice(); D.custom = []; }

  // ---------- صفحة فني المعمل ----------
  function open() { Object.assign(D, { tab: 'open', rows: null, err: '', open: {}, files: {}, msg: '' }); loadTech(); }
  function view() {
    const rows = D.rows;
    return `<h1>${esc(t('title'))}</h1><p class="muted">${esc(t('hint'))}</p>
      <div class="tabs" role="tablist">${[['open', 'open'], ['done', 'done']].map(([k, l]) => `<button role="tab" aria-selected="${D.tab === k}" class="${D.tab === k ? 'on' : ''}" data-dl="tab" data-v="${k}">${esc(t(l))}</button>`).join('')}</div>
      ${D.err ? `<p class="err" role="alert">${esc(D.err)}</p>` : ''}
      ${rows === null ? `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>` : rows.length ? rows.map(x => {
        const overdue = x.status !== 'fitted' && x.due_at && x.due_at < S.localDate(new Date());
        return `<section class="card dlcard">
          <div class="dlhead"><div><b>${esc(x.work)}</b>${x.tooth ? ' · ' + esc(t('tooth', { n: x.tooth })) : ''}${x.shade ? ' · ' + esc(t('shade', { s: x.shade })) : ''}
            <p class="small muted">${esc(x.patient || '')}${x.file_no ? ' · ' + esc(t('file_no', { n: x.file_no })) : ''}${x.doctor ? ' · ' + esc(t('doctor')) + ': ' + esc(x.doctor) : ''}</p></div>
            ${x.due_at ? `<span class="pill ${overdue ? 'bad' : ''}">${esc(t('due'))}: ${esc(fD().format(new Date(x.due_at + 'T12:00:00')))}</span>` : ''}</div>
          ${x.note ? `<p class="small">${esc(x.note)}</p>` : ''}
          ${stagesBar(x, 'tech')}
          ${D.open[x.id] ? filesBox(x, true) : `<button type="button" class="btn small" data-dl="files" data-id="${esc(x.id)}">${esc(t('files'))}${x.files ? ' (' + esc(x.files) + ')' : ''}</button>`}
        </section>`; }).join('') : `<div class="card empty">${esc(t('none'))}</div>`}
      <p class="small muted">${esc(t('privacy'))}</p>`;
  }

  // ---------- الأحداث ----------
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-dl]'); if (!b || b.tagName === 'INPUT') return;
    const a = b.dataset.dl, id = b.dataset.id;
    if (a === 'tab') { D.tab = b.dataset.v; D.open = {}; return loadTech(); }
    if (a === 'toggle' || a === 'files') { D.open[id] = !D.open[id]; if (D.open[id] && D.files[id] === undefined) loadFiles(id); return rr(); }
    if (a === 'stage') {
      const inFile = !document.querySelector('.dlcard');
      return setStage(id, +b.dataset.i, b.dataset.v, inFile ? async () => { if (window.RafiqGrowth && window.RafiqGrowth.reload) await window.RafiqGrowth.reload(); rr(); } : null);
    }
    if (a === 'fdel') { D.delAsk = b.dataset.f; return rr(); }
    if (a === 'fdel-yes') { D.delAsk = null; return delFile(id, b.dataset.f); }
    if (a === 'pst') { const k = b.dataset.v, i = D.newStages.indexOf(k); if (i >= 0) D.newStages.splice(i, 1); else if (D.newStages.length < 12) D.newStages.push(k); return repaintPick(); }
    if (a === 'padd') {
      const inp = b.parentElement.querySelector('input[name="dl_custom"]'); const v = String(inp && inp.value || '').trim().slice(0, 40);
      if (v && !D.custom.includes(v) && D.newStages.length < 12) { D.custom.push(v); D.newStages.push(v); }
      return repaintPick();
    }
  });
  document.addEventListener('change', (e) => {
    const el = e.target; if (!el || !el.dataset || el.dataset.dl !== 'file' || !el.files || !el.files.length) return;
    const files = Array.from(el.files); el.value = ''; uploadFiles(el.dataset.id, files);
  });

  window.RafiqDLab = { open, view, orderExtra, formExtra, stagesFromForm, resetForm, uploadFiles, state: D, t };
})();
