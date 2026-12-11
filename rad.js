// v53: الأشعة والتصوير — رفع CBCT (DICOM) وبانوراما وتقارير وصور في ملف المريض، مع رفع متقطع قابل للاستئناف
(function () {
  const S = window.RafiqStore, I = S._int, I18 = window.RAFIQ_I18N, cfg = window.RAFIQ_CONFIG || {};
  const AR = {
    title: 'الأشعة والتصوير',
    hint: 'ارفع فحص CBCT بصيغة DICOM لمعاينته داخل المنصة، أو بانوراما وتقارير وصورًا.', hint2: 'iRYS: File > Export > Save in DICOM format > Sequence of original axials images',
    kind: 'نوع الفحص', tooth: 'السن (اختياري)', note: 'ملاحظة (اختياري)', pick: 'اختيار ملف الأشعة', uploading: 'جارٍ الرفع…',
    k_cbct: 'CBCT (مقطعية)', k_ct: 'أشعة مقطعية / رنين (DICOM)', k_xray: 'أشعة سينية', k_us: 'سونار (موجات صوتية)', hint_gen: 'ارفع الأشعة المقطعية أو الرنين بصيغة DICOM لمعاينتها داخل المنصة، أو صور الأشعة والسونار والتقارير.', hint_gen2: 'ارفع صور الأشعة والسونار والتقارير.', k_pano: 'بانوراما', k_ceph: 'سيفالومتري', k_periapical: 'أشعة ذروية', k_report: 'تقرير أشعة', k_photo: 'صورة', k_other: 'ملف آخر',
    none: 'لا توجد أشعة مرفوعة بعد.', view: 'معاينة ثلاثية الأبعاد', open: 'فتح', del: 'حذف', del_sure: 'تأكيد الحذف', cancel: 'إلغاء',
    err_big: 'الملف أكبر من 600 ميجا.', err_empty: 'الملف فارغ.', err_net: 'انقطع الاتصال أثناء الرفع. اضغط اختيار الملف وأعد المحاولة، سيكمل الرفع من حيث توقف.',
    err_auth: 'انتهت الجلسة، سجّل الدخول من جديد.', err_save: 'تعذّر حفظ بيانات الفحص (رمز: {c}).', err_up: 'تعذّر رفع الملف (رمز: {c}).', err_del: 'تعذّر الحذف.',
    err_dicom: 'هذا الملف ليس DICOM. اختر نوعًا آخر لرفع صورة أو PDF.', done: 'تم الرفع ✓', demo: 'رفع الأشعة غير متاح في الوضع التجريبي.',
    mb: 'ميجا', dicom_tag: 'DICOM', taken: 'تاريخ الفحص', load_err: 'تعذّر تحميل الأشعة.', retry: 'إعادة المحاولة',
    cf_title: 'الأشعة والتصوير'
  };
  const EN = {
    title: 'Radiology & imaging',
    hint: 'Upload a CBCT as DICOM to view it inside the platform, or panoramic images, reports and photos.', hint2: 'iRYS: File > Export > Save in DICOM format > Sequence of original axials images',
    kind: 'Study type', tooth: 'Tooth (optional)', note: 'Note (optional)', pick: 'Choose radiology file', uploading: 'Uploading…',
    k_cbct: 'CBCT (3D scan)', k_ct: 'CT / MRI (DICOM)', k_xray: 'X-ray', k_us: 'Ultrasound', hint_gen: 'Upload CT or MRI as DICOM to view it inside the platform, or X-ray, ultrasound images and reports.', hint_gen2: 'Upload X-ray and ultrasound images and reports.', k_pano: 'Panoramic', k_ceph: 'Cephalometric', k_periapical: 'Periapical', k_report: 'Radiology report', k_photo: 'Photo', k_other: 'Other file',
    none: 'No radiology uploaded yet.', view: '3D viewer', open: 'Open', del: 'Delete', del_sure: 'Confirm delete', cancel: 'Cancel',
    err_big: 'The file is larger than 600 MB.', err_empty: 'The file is empty.', err_net: 'The connection dropped during upload. Choose the file again and it will resume where it stopped.',
    err_auth: 'Your session expired, please sign in again.', err_save: 'Could not save the study details (code: {c}).', err_up: 'Could not upload the file (code: {c}).', err_del: 'Could not delete.',
    err_dicom: 'This file is not DICOM. Pick another type to upload an image or PDF.', done: 'Uploaded ✓', demo: 'Radiology upload is not available in demo mode.',
    mb: 'MB', dicom_tag: 'DICOM', taken: 'Study date', load_err: 'Could not load radiology.', retry: 'Retry',
    cf_title: 'Radiology & imaging'
  };
  const L = I18.lang === 'en' ? EN : AR;
  const t = (k, v) => { let s = L[k] || k; if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const BUCKET = 'radiology', MAX = 600 * 1024 * 1024, CHUNK = 6 * 1024 * 1024, SMALL = 5 * 1024 * 1024;
  const KINDS = ['cbct', 'pano', 'ceph', 'periapical', 'xray', 'us', 'report', 'photo', 'other'];
  const dentalOrg = (org) => (org && org.departments || []).some(d => d.specialty === 'dental');
  function kindsFor(org) {
    const M = window.RafiqMods, xr = !M || M.on(org, 'xray'), ct = !M || M.on(org, 'ct');
    const ks = (dentalOrg(org) ? ['cbct', 'pano', 'ceph', 'periapical'] : ['cbct', 'xray', 'us']).filter(k => k === 'cbct' ? ct : xr);
    return ks.length ? ks.concat(['report', 'photo', 'other']) : [];
  }
  const kLabel = (org, k) => t(k === 'cbct' && !dentalOrg(org) ? 'k_ct' : 'k_' + k);
  const R = { pid: null, list: null, err: '', up: null, kind: 'cbct', del: null, msg: '' };
  const mb = (n) => (Number(n || 0) / 1048576).toFixed(n > 10485760 ? 0 : 1);
  const sz = (n) => Number(n || 0) < 102400 ? Math.max(1, Math.round(Number(n || 0) / 1024)) + ' ' + (I18.lang === 'en' ? 'KB' : 'ك.ب') : mb(n) + ' ' + t('mb');
  const fD = () => new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', year: 'numeric' });
  const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  const safeName = (n) => { const m = /\.([A-Za-z0-9]{1,5})$/.exec(n || ''); return 'f' + (m ? '.' + m[1].toLowerCase() : ''); };

  // ---------- قراءة وحذف ----------
  async function fetchList(pid, withUrls) {
    const c = await I.client();
    const { data, error } = await c.from('radiology_studies').select('*').eq('patient_id', pid).order('created_at', { ascending: false });
    if (error) throw error;
    const rows = data || [];
    if (withUrls) {
      const flat = rows.filter(r => !r.is_dicom);
      if (flat.length) {
        const { data: urls } = await c.storage.from(BUCKET).createSignedUrls(flat.map(r => r.storage_path), 3600);
        (urls || []).forEach((u, k) => { flat[k].url = u.signedUrl; });
      }
    }
    return rows;
  }
  async function load(pid, rerender) {
    R.pid = pid; R.list = null; R.err = ''; R.del = null; R.msg = '';
    if (I.isDemo) { R.list = []; return; }
    try { R.list = await fetchList(pid, true); } catch (e) { R.list = []; R.err = t('load_err'); }
    if (rerender) rerender();
  }
  async function signedUrl(path, secs) {
    const c = await I.client();
    const { data, error } = await c.storage.from(BUCKET).createSignedUrl(path, secs || 3600);
    if (error) throw error; return data.signedUrl;
  }
  async function getStudy(id) {
    const c = await I.client();
    const { data, error } = await c.from('radiology_studies').select('*').eq('id', id).maybeSingle();
    if (error) throw error; return data;
  }
  async function remove(row) {
    const c = await I.client();
    const a = await c.storage.from(BUCKET).remove([row.storage_path]);
    if (a.error) throw a.error;
    const b = await c.from('radiology_studies').delete().eq('id', row.id);
    if (b.error) throw b.error;
  }

  // ---------- الرفع المتقطع (بروتوكول TUS يدويًا، شرائح 6 ميجا، يستأنف بعد الانقطاع) ----------
  const b64 = (s) => btoa(unescape(encodeURIComponent(String(s))));
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  function tusBases() {
    const bases = [];
    if (cfg.RAD_TUS_URL) bases.push(cfg.RAD_TUS_URL);
    else {
      const u = String(cfg.SUPABASE_URL || '');
      if (/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(u)) bases.push(u.replace('.supabase.co', '.storage.supabase.co') + '/storage/v1/upload/resumable');
      bases.push(u + '/storage/v1/upload/resumable');
    }
    return bases;
  }
  async function tusUpload(file, path, token, onProgress, resumeUrl) {
    const hdr = (extra) => Object.assign({ 'Tus-Resumable': '1.0.0', authorization: 'Bearer ' + token, apikey: cfg.SUPABASE_ANON_KEY }, extra || {});
    let url = resumeUrl || '', offset = 0;
    const keyOf = () => 'radtus:' + R.pid + ':' + file.name + ':' + file.size + ':' + file.lastModified;
    if (url) {
      try {
        const h = await fetch(url, { method: 'HEAD', headers: hdr() });
        if (h.ok) { offset = parseInt(h.headers.get('Upload-Offset') || '0', 10) || 0; if (offset > file.size) { url = ''; offset = 0; } } else { url = ''; }
      } catch (e) { url = ''; }
    }
    if (!url) {
      const meta = ['bucketName ' + b64(BUCKET), 'objectName ' + b64(path), 'contentType ' + b64(file.type || 'application/octet-stream'), 'cacheControl ' + b64('3600')].join(',');
      let lastErr = null;
      for (const base of tusBases()) {
        try {
          const r = await fetch(base, { method: 'POST', headers: hdr({ 'Upload-Length': String(file.size), 'Upload-Metadata': meta, 'x-upsert': 'false' }) });
          if (r.status === 401 || r.status === 403) throw Object.assign(new Error('auth'), { code: 'auth' });
          if (r.status !== 201) { const tx = await r.text().catch(() => ''); throw Object.assign(new Error('create'), { code: 'c' + r.status, detail: tx.slice(0, 120) }); }
          const loc = r.headers.get('Location'); if (!loc) throw Object.assign(new Error('noloc'), { code: 'noloc' });
          url = new URL(loc, base).href; lastErr = null; break;
        } catch (e) { lastErr = e; if (e.code === 'auth' || (e.code && /^c4/.test(e.code))) break; }
      }
      if (!url) throw lastErr || new Error('create');
      try { localStorage.setItem(keyOf(), JSON.stringify({ path, url, t: Date.now() })); } catch (e) {}
    }
    let fails = 0;
    while (offset < file.size) {
      const end = Math.min(offset + CHUNK, file.size);
      try {
        const r = await fetch(url, { method: 'PATCH', headers: hdr({ 'Content-Type': 'application/offset+octet-stream', 'Upload-Offset': String(offset) }), body: file.slice(offset, end) });
        if (r.status === 204 || r.status === 200) {
          const no = parseInt(r.headers.get('Upload-Offset') || '', 10); offset = Number.isFinite(no) ? no : end; fails = 0;
          if (onProgress) onProgress(offset / file.size);
          continue;
        }
        if (r.status === 401 || r.status === 403) throw Object.assign(new Error('auth'), { code: 'auth' });
        if (r.status === 409) { // تعارض الإزاحة: اسأل الخادم عن الموضع الصحيح
          const h = await fetch(url, { method: 'HEAD', headers: hdr() }); offset = parseInt(h.headers.get('Upload-Offset') || '0', 10) || 0; continue;
        }
        if (r.status >= 400 && r.status < 500) throw Object.assign(new Error('patch'), { code: 'p' + r.status });
        throw new Error('retry');
      } catch (e) {
        if (e.code === 'auth' || (e.code && /^p4/.test(e.code))) throw e;
        if (++fails > 8) throw Object.assign(new Error('net'), { code: 'net' });
        await wait(Math.min(1000 * Math.pow(2, fails - 1), 15000));
        try { const h = await fetch(url, { method: 'HEAD', headers: hdr() }); if (h.ok) offset = parseInt(h.headers.get('Upload-Offset') || String(offset), 10) || offset; } catch (x) {}
      }
    }
    try { localStorage.removeItem(keyOf()); } catch (e) {}
  }
  function savedResume(file) {
    try { const j = JSON.parse(localStorage.getItem('radtus:' + R.pid + ':' + file.name + ':' + file.size + ':' + file.lastModified) || 'null'); if (j && j.url && j.path && Date.now() - j.t < 20 * 3600 * 1000) return j; } catch (e) {}
    return null;
  }

  async function isDicom(file) {
    try { const b = new Uint8Array(await file.slice(128, 132).arrayBuffer()); return String.fromCharCode(b[0], b[1], b[2], b[3]) === 'DICM'; } catch (e) { return false; }
  }

  function setProg(p, label) {
    const bar = document.getElementById('radbar'), tx = document.getElementById('radprog');
    if (bar) bar.style.width = Math.round(p * 100) + '%';
    if (tx) tx.textContent = (label || t('uploading')) + ' ' + Math.round(p * 100) + '%';
  }

  async function doUpload(file, form, rerender) {
    if (I.isDemo) { R.err = t('demo'); return rerender(); }
    R.err = ''; R.msg = '';
    if (!file.size) { R.err = t('err_empty'); return rerender(); }
    if (file.size > MAX) { R.err = t('err_big'); return rerender(); }
    const dcm = await isDicom(file);
    let kind = form.kind;
    if (kind === 'cbct' && !dcm) { R.err = t('err_dicom'); return rerender(); }
    if (dcm && !['cbct', 'pano', 'ceph', 'periapical', 'xray'].includes(kind)) kind = 'cbct';
    R.up = { name: file.name }; rerender();
    let path = '', uploaded = false;
    try {
      const me = await S._me(); const c = me.c, org = me.org, uid = me.uid;
      const { data: ses } = await c.auth.getSession(); const token = ses.session && ses.session.access_token;
      if (!token) throw Object.assign(new Error('auth'), { code: 'auth' });
      const res = savedResume(file);
      path = res ? res.path : `${org.id}/${R.pid}/${uuid()}-${safeName(file.name)}`;
      if (file.size <= SMALL) {
        const up = await c.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
        if (up.error) throw Object.assign(new Error('up'), { code: String(up.error.statusCode || up.error.message || 'up').slice(0, 40) });
      } else {
        await tusUpload(file, path, token, (p) => setProg(p), res ? res.url : '');
      }
      uploaded = true;
      const row = { org_id: org.id, patient_id: R.pid, kind, label: null, tooth: (form.tooth || '').trim().slice(0, 40) || null, note: (form.note || '').trim().slice(0, 1000) || null,
        taken_on: form.taken || null, file_name: file.name.slice(0, 300), storage_path: path, mime: file.type || (dcm ? 'application/dicom' : null), size_bytes: file.size, is_dicom: dcm, uploaded_by: uid };
      const ins = await c.from('radiology_studies').insert(row);
      if (ins.error) { await c.storage.from(BUCKET).remove([path]).catch(() => {}); throw Object.assign(new Error('save'), { code: ins.error.code || 'save', stage: 'save' }); }
      R.up = null; R.msg = t('done');
      R.list = await fetchList(R.pid, true);
    } catch (e) {
      R.up = null;
      if (e.code === 'auth') R.err = t('err_auth');
      else if (e.code === 'net') R.err = t('err_net');
      else if (e.stage === 'save' || uploaded) R.err = t('err_save', { c: e.code || '?' });
      else R.err = t('err_up', { c: e.code || e.message || '?' });
    }
    rerender();
  }

  // ---------- العرض ----------
  const kindLabel = (k) => t('k_' + (KINDS.includes(k) ? k : 'other'));
  function item(r) {
    const when = r.taken_on ? fD().format(new Date(r.taken_on + 'T12:00:00')) : fD().format(new Date(r.created_at));
    const meta = [kindLabel(r.kind), r.tooth ? esc(r.tooth) : '', when, sz(r.size_bytes)].filter(Boolean).join(' · ');
    const isImg = !r.is_dicom && /^image\//.test(r.mime || '') || /\.(jpg|jpeg|png|webp)$/i.test(r.file_name || '');
    const lead = r.is_dicom ? `<span class="radtag">${esc(t('dicom_tag'))}</span>` : (isImg && r.url ? `<img class="radthumb" src="${esc(r.url)}" alt="" loading="lazy">` : `<span class="radtag">PDF</span>`);
    const act = r.is_dicom ? `<a class="btn small primary" href="dicom-view.html?s=${encodeURIComponent(r.id)}">${esc(t('view'))}</a>` : `<a class="btn small" href="${esc(r.url || '#')}" target="_blank" rel="noopener">${esc(t('open'))}</a>`;
    const del = R.del === r.id
      ? `<button class="btn small danger" data-rad="del-yes" data-id="${esc(r.id)}">${esc(t('del_sure'))}</button><button class="btn small" data-rad="del-no">${esc(t('cancel'))}</button>`
      : `<button class="btn small link" data-rad="del" data-id="${esc(r.id)}">${esc(t('del'))}</button>`;
    return `<div class="raditem">${lead}<div class="radmain"><b>${esc(meta)}</b>${r.note ? `<p class="small muted">${esc(r.note)}</p>` : ''}<p class="small muted radfn">${esc(r.file_name)}</p></div><div class="radact">${act}${del}</div></div>`;
  }
  function card(d, org) {
    if (!d || !d.patient) return '';
    if (R.pid !== d.patient.id) return '';
    const ks = kindsFor(org); if (!ks.length) return '';
    if (!ks.includes(R.kind)) R.kind = ks[0];
    const dent = dentalOrg(org);
    const today = new Date().toISOString().slice(0, 10);
    const busy = !!R.up;
    return `<section class="card" id="radcard">
      <div class="shead"><h2>${esc(t('title'))}</h2></div>
      <p class="muted small">${esc(t(dent ? 'hint' : ks.includes('cbct') ? 'hint_gen' : 'hint_gen2'))}</p>
      ${dent ? `<p class="muted small" dir="ltr" style="text-align:start">${esc(t('hint2'))}</p>` : ''}
      ${I.isDemo ? `<p class="note small">${esc(t('demo'))}</p>` : `
      <form class="radform" data-rad="form" onsubmit="return false">
        <label class="field"><span>${esc(t('kind'))}</span><select name="kind" data-rad="kind">${ks.map(k => `<option value="${k}" ${R.kind === k ? 'selected' : ''}>${esc(kLabel(org, k))}</option>`).join('')}</select></label>
        <label class="field"><span>${esc(t('taken'))}</span><input type="date" name="taken" value="${today}" max="${today}"></label>
        ${dent ? `<label class="field"><span>${esc(t('tooth'))}</span><input name="tooth" maxlength="40" inputmode="text"></label>` : ''}
        <label class="field"><span>${esc(t('note'))}</span><input name="note" maxlength="1000"></label>
        <label class="btn small upbtn ${busy ? 'dis' : ''}">${esc(busy ? t('uploading') : t('pick'))}<input type="file" data-rad="file" hidden ${busy ? 'disabled' : ''}></label>
        ${busy ? `<div class="radprog"><div class="radtrack"><div id="radbar" class="radfill" style="width:0"></div></div><p class="small muted" id="radprog">${esc(t('uploading'))} 0%</p><p class="small muted">${esc(R.up.name)}</p></div>` : ''}
      </form>`}
      ${R.err ? `<p class="note small" role="alert">${esc(R.err)}</p>` : ''}
      ${R.msg ? `<p class="small" style="color:var(--t-brand)">${esc(R.msg)}</p>` : ''}
      ${R.list === null ? '' : (R.list.length ? `<div class="radlist">${R.list.map(item).join('')}</div>` : `<p class="muted small">${esc(t('none'))}</p>`)}
    </section>`;
  }

  // ---------- أحداث ----------
  function formVals() {
    const f = document.querySelector('form[data-rad="form"]'); if (!f) return { kind: R.kind };
    const g = (n) => (f.elements[n] ? f.elements[n].value : '');
    return { kind: g('kind') || R.kind, taken: g('taken'), tooth: g('tooth'), note: g('note') };
  }
  const rer = () => { if (window.RafiqApp) window.RafiqApp.rerender(); };
  document.addEventListener('change', (e) => {
    const el = e.target; if (!el || !el.dataset || !el.dataset.rad) return;
    if (el.dataset.rad === 'kind') { R.kind = el.value; return; }
    if (el.dataset.rad === 'file' && el.files && el.files[0]) { const f = el.files[0], v = formVals(); R.kind = v.kind; el.value = ''; doUpload(f, v, rer); }
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-rad]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT' || b.tagName === 'FORM') return;
    const a = b.dataset.rad;
    if (a === 'del') { R.del = b.dataset.id; return rer(); }
    if (a === 'del-no') { R.del = null; return rer(); }
    if (a === 'del-yes') {
      const row = (R.list || []).find(x => x.id === b.dataset.id); R.del = null; if (!row) return rer();
      try { await remove(row); R.list = R.list.filter(x => x.id !== row.id); R.msg = ''; R.err = ''; } catch (err) { R.err = t('err_del'); }
      rer();
    }
  });

  // ---------- ملف الحالة (PDF) ----------
  function caseFileHtml(rows, esc2, fDate) {
    if (!rows || !rows.length) return '';
    const cell = (r) => {
      const when = fDate.format(new Date(r.taken_on ? r.taken_on + 'T12:00:00' : r.created_at));
      const cap = `${esc(kindLabel(r.kind))}${r.tooth ? ' ' + esc(r.tooth) : ''} · ${esc(when)}`;
      const isImg = !r.is_dicom && (/^image\//.test(r.mime || '') || /\.(jpg|jpeg|png|webp)$/i.test(r.file_name || ''));
      if (isImg && r.url) return `<figure><img src="${esc(r.url)}" alt=""><figcaption class="small">${cap}${r.note ? ' — ' + esc(r.note) : ''}</figcaption></figure>`;
      return `<figure><span class="pdf">${r.is_dicom ? esc(t('dicom_tag')) : 'PDF'}</span><figcaption class="small">${cap}${r.note ? ' — ' + esc(r.note) : ''}</figcaption></figure>`;
    };
    return `<section class="cfsec"><h2>${esc(t('cf_title'))}</h2><div class="cffiles">${rows.map(cell).join('')}</div></section>`;
  }

  window.RafiqRad = { load, card, getStudy, signedUrl, listForFile: (pid) => fetchList(pid, true), caseFileHtml, t, esc, _tus: tusUpload, _state: R };
})();
