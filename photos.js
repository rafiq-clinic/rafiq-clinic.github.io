// v77: تصوير المرضى — موافقة التصوير، مجموعات قبل/أثناء/بعد، الحالات المميزة، وملف الأعمال والمنشورات الدعائية بضغطة
(function () {
  const S = window.RafiqStore, I = S._int, I18 = window.RAFIQ_I18N;
  const AR = {
    title: 'تصوير المريض', hint: 'صوّر الحالة قبل العلاج وأثناءه وبعده. ميّز الحالات الجميلة بالنجمة لتدخل في ملف أعمالك ومنشوراتك.',
    cons: 'موافقة التصوير', c_clin: 'للملف الطبي', c_mark: 'للنشر والتسويق', c_none: 'لم تُطلب', c_wait: 'بانتظار توقيع المريض', c_ok: 'موقّعة ✓',
    c_req: 'طلب موافقة', c_made: 'أُضيفت الموافقة إلى قسم الإقرارات في ملف المريض: أرسل له رابط التوقيع أو وقّعها في العيادة.',
    c_clin_name: 'موافقة على التصوير الطبي', c_mark_name: 'موافقة على التصوير والنشر',
    c_clin_body: 'أوافق على تصوير فمي وأسناني ووجهي بالقدر اللازم قبل العلاج وأثناءه وبعده، وحفظ الصور في ملفي الطبي لدى {org} لأغراض التشخيص والتوثيق ومتابعة العلاج فقط، ولا تُشارك مع أي جهة دون إذني.',
    c_mark_body: 'أوافق على تصوير حالتي قبل العلاج وأثناءه وبعده، وعلى استخدام هذه الصور لدى {org} في ملف أعمال الطبيب ومنشورات التوعية والتسويق على الموقع ووسائل التواصل، دون ذكر اسمي أو أي بيانات تعرّف بي، مع إخفاء العينين في صور الوجه الكامل. يحق لي سحب هذه الموافقة في أي وقت بطلب مكتوب، ويتوقف بعدها النشر الجديد.',
    newset: '+ حالة مصوّرة جديدة', s_title: 'عنوان الحالة', s_title_ph: 'مثال: ابتسامة هوليود — قشور خزفية', s_cat: 'التصنيف', s_note: 'ملاحظة (اختياري)', save: 'حفظ', cancel: 'إلغاء',
    before: 'قبل', during: 'أثناء', after: 'بعد', add: '+ {s}', uploading: 'جارٍ الرفع…', none: 'لا توجد صور بعد. أنشئ حالة مصوّرة ثم أضف صور قبل وبعد.',
    feat: 'حالة مميزة', unfeat: 'إلغاء التمييز', promo: 'منشور دعائي', del_set: 'حذف الحالة', del_sure: 'تأكيد الحذف', del: 'حذف',
    need_ba: 'يحتاج المنشور صورة «قبل» وصورة «بعد» على الأقل.', no_cons: 'لا توجد موافقة نشر موقّعة لهذا المريض، فلن تدخل الحالة في المنشورات وملف الأعمال.',
    err: 'تعذّر الحفظ ({c}).', load_err: 'تعذّر تحميل الصور.', demo: 'التصوير غير متاح في الوضع التجريبي.', dl: 'تحميل الصورة', share: 'مشاركة', close: 'إغلاق',
    cats: ['تجميل الأسنان', 'زراعة', 'تركيبات', 'تقويم', 'علاج عصب', 'تبييض', 'لثة', 'جراحة', 'أطفال', 'جلدية وتجميل', 'أخرى'],
    // ملف الأعمال
    pf_title: 'ملف الأعمال والمنشورات', pf_hint: 'من الحالات المميزة التي وقّع أصحابها موافقة النشر: أنشئ سيرتك المهنية المصوّرة أو منشورات جاهزة لوسائل التواصل بضغطة واحدة.',
    pf_profile: 'نبذتك المهنية', pf_bio: 'نبذة قصيرة', pf_bio_ph: 'مثال: طبيب أسنان عام بخبرة 10 سنوات في الزراعة والتركيبات التجميلية…', pf_quals: 'المؤهلات والشهادات (سطر لكل واحدة)', pf_saved: 'حُفظت ✓',
    pf_cases: 'الحالات المميزة', pf_n: '{n} حالة جاهزة للنشر', pf_excl: '{n} حالة بدون موافقة نشر (لن تُستخدم)', pf_empty: 'لا توجد حالات مميزة بعد. من ملف أي مريض: أضف صور قبل وبعد، ثم اضغط «حالة مميزة».',
    pf_cv: 'إنشاء ملف الأعمال (CV)', pf_posts: 'منشورات لكل الحالات', pf_collage: 'صورة ملخص الحالات', pf_dlall: 'تحميل الكل', pf_making: 'جارٍ التجهيز…',
    pf_doc: 'الطبيب', pf_all: 'كل الأطباء', cv_cases: 'من حالاتي', cv_quals: 'المؤهلات', cv_about: 'نبذة', cv_book: 'للحجز', cv_print: 'طباعة / حفظ PDF',
    post_tag: 'قبل وبعد', post_book: 'احجز موعدك', collage_t: 'من حالاتنا', ok_cons: 'موافقة نشر ✓', no_cons_b: 'بدون موافقة'
  };
  const EN = {
    title: 'Clinical photos', hint: 'Photograph the case before, during and after treatment. Star your best cases to include them in your portfolio and posts.',
    cons: 'Photo consent', c_clin: 'Medical record', c_mark: 'Publishing & marketing', c_none: 'Not requested', c_wait: 'Waiting for patient signature', c_ok: 'Signed ✓',
    c_req: 'Request consent', c_made: 'The consent was added to the patient’s consents section: send the signing link or sign it in the clinic.',
    c_clin_name: 'Consent to clinical photography', c_mark_name: 'Consent to photography and publishing',
    c_clin_body: 'I consent to photographs of my mouth, teeth and face as needed before, during and after treatment, kept in my medical record at {org} for diagnosis, documentation and follow-up only, and not shared with anyone without my permission.',
    c_mark_body: 'I consent to photographs of my case before, during and after treatment, and to {org} using them in the doctor’s portfolio and in educational and marketing posts on the website and social media, without my name or any identifying details, with the eyes hidden in full-face photos. I may withdraw this consent at any time in writing, after which no new publishing will happen.',
    newset: '+ New photo case', s_title: 'Case title', s_title_ph: 'e.g. Hollywood smile — porcelain veneers', s_cat: 'Category', s_note: 'Note (optional)', save: 'Save', cancel: 'Cancel',
    before: 'Before', during: 'During', after: 'After', add: '+ {s}', uploading: 'Uploading…', none: 'No photos yet. Create a photo case, then add before and after photos.',
    feat: 'Featured case', unfeat: 'Unfeature', promo: 'Promo post', del_set: 'Delete case', del_sure: 'Confirm delete', del: 'Delete',
    need_ba: 'A post needs at least one "before" and one "after" photo.', no_cons: 'This patient has no signed publishing consent, so the case will not be used in posts or the portfolio.',
    err: 'Could not save ({c}).', load_err: 'Could not load photos.', demo: 'Photos are not available in demo mode.', dl: 'Download image', share: 'Share', close: 'Close',
    cats: ['Cosmetic dentistry', 'Implants', 'Prosthodontics', 'Orthodontics', 'Root canal', 'Whitening', 'Gums', 'Surgery', 'Pediatric', 'Dermatology & aesthetics', 'Other'],
    pf_title: 'Portfolio & posts', pf_hint: 'From featured cases whose patients signed the publishing consent: create your illustrated professional CV or ready social posts in one tap.',
    pf_profile: 'Your professional profile', pf_bio: 'Short bio', pf_bio_ph: 'e.g. General dentist with 10 years of experience in implants and cosmetic prosthodontics…', pf_quals: 'Qualifications and certificates (one per line)', pf_saved: 'Saved ✓',
    pf_cases: 'Featured cases', pf_n: '{n} cases ready to publish', pf_excl: '{n} cases without publishing consent (not used)', pf_empty: 'No featured cases yet. From any patient file: add before and after photos, then tap "Featured case".',
    pf_cv: 'Create portfolio (CV)', pf_posts: 'Posts for all cases', pf_collage: 'Cases summary image', pf_dlall: 'Download all', pf_making: 'Preparing…',
    pf_doc: 'Doctor', pf_all: 'All doctors', cv_cases: 'Selected cases', cv_quals: 'Qualifications', cv_about: 'About', cv_book: 'Book', cv_print: 'Print / save PDF',
    post_tag: 'Before & after', post_book: 'Book your visit', collage_t: 'From our cases', ok_cons: 'Consent ✓', no_cons_b: 'No consent'
  };
  const L = I18.lang === 'en' ? EN : AR;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const org = () => (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || {};
  const BUCKET = 'clinphotos', STAGES = ['before', 'during', 'after'];
  const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  const fD = () => new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', year: 'numeric' });
  const FONT = "'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, sans-serif";

  const P = { pid: null, sets: null, photos: {}, cons: { photo_clinical: null, photo_marketing: null }, newOpen: false, err: '', msg: '', up: null, del: null, promo: null };

  // ---------- تحميل ----------
  async function load(pid, rerender) {
    Object.assign(P, { pid, sets: null, photos: {}, cons: { photo_clinical: null, photo_marketing: null }, newOpen: false, err: '', msg: '', up: null, del: null, promo: null });
    if (I.isDemo) { P.sets = []; return (rerender || rr)(); }
    try {
      const c = await I.client();
      const [s, ph, cn] = await Promise.all([
        c.from('photo_sets').select('*').eq('patient_id', pid).order('created_at', { ascending: false }),
        c.from('clinical_photos').select('*').eq('patient_id', pid).order('created_at'),
        c.from('consents').select('scope,signed_at').eq('patient_id', pid).not('scope', 'is', null)
      ]);
      if (s.error) throw s.error; if (ph.error) throw ph.error;
      if (P.pid !== pid) return;
      const rows = ph.data || [];
      if (rows.length) {
        const { data: urls } = await c.storage.from(BUCKET).createSignedUrls(rows.map(r => r.storage_path), 3600);
        (urls || []).forEach((u, k) => { rows[k].url = u.signedUrl; });
      }
      P.photos = {}; rows.forEach(r => { (P.photos[r.set_id] = P.photos[r.set_id] || []).push(r); });
      P.sets = s.data || [];
      (cn.data || []).forEach(x => { const cur = P.cons[x.scope]; if (x.signed_at) P.cons[x.scope] = 'ok'; else if (cur !== 'ok') P.cons[x.scope] = 'wait'; });
    } catch (e) { P.sets = []; P.err = t('load_err') + ' (' + (e.code || e.message || '?') + ')'; }
    (rerender || rr)();
  }

  // ضغط الصورة قبل الرفع: أقصى ضلع 2000 بكسل، JPEG
  async function shrink(file) {
    try {
      if (!/^image\//.test(file.type) || /gif|svg/.test(file.type)) return file;
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      if (k === 1 && file.size < 1.5 * 1048576) return file;
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.86));
      return blob ? new File([blob], (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch (e) { return file; }
  }
  async function upload(setId, stage, files) {
    if (I.isDemo) { P.err = t('demo'); return rr(); }
    const list = Array.from(files || []).filter(f => /^image\//.test(f.type || '') || /\.(jpe?g|png|webp|heic)$/i.test(f.name || ''));
    if (!list.length) return;
    P.up = setId + ':' + stage; P.err = ''; rr();
    try {
      const me = await S._me(); const c = me.c;
      for (const f0 of list) {
        const f = await shrink(f0);
        const path = `${me.org.id}/${P.pid}/${uuid()}.${/png/.test(f.type) ? 'png' : /webp/.test(f.type) ? 'webp' : 'jpg'}`;
        const up = await c.storage.from(BUCKET).upload(path, f, { contentType: f.type || 'image/jpeg', upsert: false });
        if (up.error) throw Object.assign(new Error('up'), { code: String(up.error.statusCode || up.error.message || 'up').slice(0, 40) });
        const ins = await c.from('clinical_photos').insert({ org_id: me.org.id, set_id: setId, patient_id: P.pid, stage, storage_path: path, file_name: (f0.name || '').slice(0, 300), mime: f.type || null, size_bytes: f.size, taken_on: S.localDate(new Date()), uploaded_by: me.uid });
        if (ins.error) { await c.storage.from(BUCKET).remove([path]).catch(() => {}); throw Object.assign(new Error('save'), { code: ins.error.code }); }
      }
    } catch (e) { P.err = t('err', { c: e.code || e.message || '?' }); }
    P.up = null;
    return load(P.pid);
  }
  async function newSet(f) {
    const title = String(f.title || '').trim().slice(0, 120); if (!title) return;
    try {
      const me = await S._me();
      const { error } = await me.c.from('photo_sets').insert({ org_id: me.org.id, patient_id: P.pid, doctor_id: me.uid, title, category: String(f.category || '').trim().slice(0, 60) || null, note: String(f.note || '').trim().slice(0, 500) || null });
      if (error) throw error;
      P.newOpen = false;
    } catch (e) { P.err = t('err', { c: e.code || '?' }); return rr(); }
    return load(P.pid);
  }
  async function setFeatured(id, on) {
    try { const c = await I.client(); const { error } = await c.from('photo_sets').update({ featured: on }).eq('id', id); if (error) throw error; const s = (P.sets || []).find(x => x.id === id); if (s) s.featured = on; }
    catch (e) { P.err = t('err', { c: e.code || '?' }); }
    rr();
  }
  async function delSet(id) {
    try {
      const c = await I.client(); const paths = (P.photos[id] || []).map(p => p.storage_path);
      const { error } = await c.from('photo_sets').delete().eq('id', id); if (error) throw error;
      if (paths.length) await c.storage.from(BUCKET).remove(paths).catch(() => {});
    } catch (e) { P.err = t('err', { c: e.code || '?' }); }
    P.del = null; return load(P.pid);
  }
  async function delPhoto(id) {
    try {
      const c = await I.client(); let row = null; for (const k in P.photos) row = row || P.photos[k].find(p => p.id === id);
      const { error } = await c.from('clinical_photos').delete().eq('id', id); if (error) throw error;
      if (row) await c.storage.from(BUCKET).remove([row.storage_path]).catch(() => {});
    } catch (e) { P.err = t('err', { c: e.code || '?' }); }
    P.del = null; return load(P.pid);
  }
  async function requestConsent(scope) {
    const o = org(), mk = scope === 'photo_marketing';
    try {
      await S.createConsent(P.pid, { procedure_name: t(mk ? 'c_mark_name' : 'c_clin_name'), body: t(mk ? 'c_mark_body' : 'c_clin_body', { org: o.name || '' }), scope, lang: I18.lang });
      P.cons[scope] = 'wait'; P.msg = t('c_made');
      if (window.RafiqPatients && window.RafiqPatients.loadFile) { const pid = P.pid, keep = { ...P }; await window.RafiqPatients.loadFile(pid, rr); Object.assign(P, { msg: keep.msg }); }
    } catch (e) { P.err = I18.err(e.message) || t('err', { c: '?' }); }
    rr();
  }

  // ---------- بطاقة ملف المريض ----------
  function consPill(scope) {
    const v = P.cons[scope];
    return `<div class="phcons"><span>${esc(t(scope === 'photo_marketing' ? 'c_mark' : 'c_clin'))}</span>
      <span class="pill ${v === 'ok' ? 'ok' : v === 'wait' ? 'wait' : ''}">${esc(t(v === 'ok' ? 'c_ok' : v === 'wait' ? 'c_wait' : 'c_none'))}</span>
      ${v ? '' : `<button type="button" class="btn small" data-ph="cons" data-v="${scope}">${esc(t('c_req'))}</button>`}</div>`;
  }
  function setBox(s) {
    const ph = P.photos[s.id] || [];
    const col = (st) => {
      const items = ph.filter(p => p.stage === st);
      const busy = P.up === s.id + ':' + st;
      return `<div class="phcol"><b class="small">${esc(t(st))}</b>
        <div class="phgrid">${items.map(p => `<figure class="phit"><a href="${esc(p.url || '#')}" target="_blank" rel="noopener"><img src="${esc(p.url || '')}" alt="${esc(t(st))}" loading="lazy"></a>
          ${P.del === 'p' + p.id ? `<button type="button" class="phx danger" data-ph="pdel-yes" data-id="${esc(p.id)}" aria-label="${esc(t('del_sure'))}">✓</button>` : `<button type="button" class="phx" data-ph="pdel" data-id="${esc(p.id)}" aria-label="${esc(t('del'))}">×</button>`}</figure>`).join('')}</div>
        ${I.isDemo ? '' : `<label class="btn small upbtn ${busy ? 'dis' : ''}">${esc(busy ? t('uploading') : t('add', { s: t(st) }))}<input type="file" accept="image/*" multiple hidden data-ph="file" data-set="${esc(s.id)}" data-stage="${st}" ${busy ? 'disabled' : ''}></label>`}</div>`;
    };
    return `<div class="phset ${s.featured ? 'feat' : ''}">
      <div class="phhead"><div><b>${esc(s.title)}</b><small class="muted">${s.category ? esc(s.category) + ' · ' : ''}${esc(fD().format(new Date(s.created_at)))}</small></div>
        <button type="button" class="btn small ${s.featured ? 'primary' : ''}" data-ph="feat" data-id="${esc(s.id)}" aria-pressed="${!!s.featured}">${s.featured ? '★ ' + esc(t('feat')) : '☆ ' + esc(t('feat'))}</button></div>
      ${s.note ? `<p class="small muted">${esc(s.note)}</p>` : ''}
      <div class="phcols">${STAGES.map(col).join('')}</div>
      <div class="btnrow start"><button type="button" class="btn small" data-ph="promo" data-id="${esc(s.id)}">${esc(t('promo'))}</button>
        ${P.del === 's' + s.id ? `<button type="button" class="btn small danger" data-ph="sdel-yes" data-id="${esc(s.id)}">${esc(t('del_sure'))}</button><button type="button" class="btn small" data-ph="nodel">${esc(t('cancel'))}</button>` : `<button type="button" class="btn small link" data-ph="sdel" data-id="${esc(s.id)}">${esc(t('del_set'))}</button>`}</div>
      ${s.featured && P.cons.photo_marketing !== 'ok' ? `<p class="note small">${esc(t('no_cons'))}</p>` : ''}
      ${P.promo && P.promo.id === s.id ? promoBox() : ''}
    </div>`;
  }
  function card(d) {
    if (!d || !d.patient || P.pid !== d.patient.id) return '';
    return `<section class="card" id="phcard">
      <div class="shead"><h2>${esc(t('title'))}</h2>${!P.newOpen && !I.isDemo ? `<button class="btn link small" data-ph="new">${esc(t('newset'))}</button>` : ''}</div>
      <p class="muted small">${esc(t('hint'))}</p>
      ${I.isDemo ? `<p class="note small">${esc(t('demo'))}</p>` : ''}
      <div class="phconsbox"><b class="small">${esc(t('cons'))}</b>${consPill('photo_clinical')}${consPill('photo_marketing')}</div>
      ${P.newOpen ? `<form class="stack note-form" data-ph="form" onsubmit="return false">
        <label class="field"><span>${esc(t('s_title'))}</span><input name="title" required maxlength="120" placeholder="${esc(t('s_title_ph'))}"></label>
        <label class="field"><span>${esc(t('s_cat'))}</span><input name="category" list="phcats" maxlength="60"><datalist id="phcats">${L.cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
        <label class="field"><span>${esc(t('s_note'))}</span><input name="note" maxlength="500"></label>
        <div class="btnrow"><button type="button" class="btn primary" data-ph="save">${esc(t('save'))}</button><button type="button" class="btn" data-ph="cancel">${esc(t('cancel'))}</button></div></form>` : ''}
      ${P.err ? `<p class="err small" role="alert">${esc(P.err)}</p>` : ''}${P.msg ? `<p class="note small">${esc(P.msg)}</p>` : ''}
      ${P.sets === null ? '' : P.sets.length ? P.sets.map(setBox).join('') : `<p class="muted small">${esc(t('none'))}</p>`}
    </section>`;
  }

  // ---------- مولّد الصور ----------
  async function bitmapOf(path) {
    const c = await I.client();
    const { data, error } = await c.storage.from(BUCKET).download(path);
    if (error || !data) throw error || new Error('dl');
    return createImageBitmap(data, { imageOrientation: 'from-image' });
  }
  function cover(ctx, img, x, y, w, h, r) {
    const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
    ctx.save(); roundRect(ctx, x, y, w, h, r || 0); ctx.clip();
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h); ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function fit(ctx, text, max, size, weight) { let s = size; do { ctx.font = `${weight || 700} ${s}px ${FONT}`; s -= 2; } while (ctx.measureText(text).width > max && s > 18); return s + 2; }
  let logoBmp;
  async function logo(o) {
    if (logoBmp !== undefined) return logoBmp;
    logoBmp = null;
    try { if (o.logo_path && S.logoUrl) { const r = await fetch(S.logoUrl(o.logo_path)); if (r.ok) logoBmp = await createImageBitmap(await r.blob()); } } catch (e) {}
    return logoBmp;
  }
  const brand = () => (getComputedStyle(document.documentElement).getPropertyValue('--t-brand') || '#0f6b5e').trim() || '#0f6b5e';
  function bookLink(o) { return o.booking_slug ? (location.host + location.pathname.replace(/[^/]*$/, '') + 'book.html?s=' + o.booking_slug).replace(/^www\./, '') : location.host; }

  // منشور قبل/بعد 1080×1350
  async function postCanvas(cs, o, docName) {
    const bp = cs.photos.find(p => p.stage === 'before'), ap = cs.photos.slice().reverse().find(p => p.stage === 'after');
    if (!bp || !ap) return null;
    const [b, a, lg] = await Promise.all([bitmapOf(bp.path), bitmapOf(ap.path), logo(o)]);
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), br = brand(), rtl = I18.lang !== 'en';
    x.fillStyle = '#f6f8f7'; x.fillRect(0, 0, W, H);
    x.fillStyle = br; x.fillRect(0, 0, W, 150);
    x.direction = rtl ? 'rtl' : 'ltr'; x.textBaseline = 'middle';
    if (lg) { const k = 100 / lg.height; x.drawImage(lg, rtl ? 40 : W - 40 - lg.width * k, 25, lg.width * k, 100); }
    x.fillStyle = '#fff'; x.textAlign = rtl ? 'right' : 'left';
    fit(x, o.name || '', W - 220, 46); x.fillText(o.name || '', rtl ? W - 50 : 50, 75);
    x.fillStyle = '#12302b'; x.textAlign = 'center';
    fit(x, cs.title, W - 120, 54); x.fillText(cs.title, W / 2, 220);
    x.font = `500 30px ${FONT}`; x.fillStyle = '#5b6b68'; x.fillText(cs.category || t('post_tag'), W / 2, 280);
    const top = 330, ih = 790, gap = 20, iw = (W - 80 - gap) / 2;
    const first = rtl ? [b, t('before')] : [b, t('before')], second = [a, t('after')];
    const lx = rtl ? 40 + iw + gap : 40, rx = rtl ? 40 : 40 + iw + gap;
    cover(x, first[0], lx, top, iw, ih, 28); cover(x, second[0], rx, top, iw, ih, 28);
    const tag = (txt, cx, fill) => { x.font = `700 34px ${FONT}`; const w = x.measureText(txt).width + 48; x.fillStyle = fill; roundRect(x, cx - w / 2, top + ih - 80, w, 58, 29); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(txt, cx, top + ih - 51); };
    tag(first[1], lx + iw / 2, 'rgba(18,48,43,.85)'); tag(second[1], rx + iw / 2, br);
    x.fillStyle = '#12302b'; x.textAlign = 'center'; x.font = `700 36px ${FONT}`; x.fillText(docName || '', W / 2, 1180);
    x.font = `500 28px ${FONT}`; x.fillStyle = '#5b6b68';
    const contact = [t('post_book'), o.public_phone ? '⁦' + o.public_phone + '⁩' : ''].filter(Boolean).join(' · ');
    x.fillText(contact, W / 2, 1235);
    x.direction = 'ltr'; x.font = `500 24px ${FONT}`; x.fillStyle = br; x.fillText(bookLink(o), W / 2, 1285);
    return cv;
  }
  // صورة ملخص: حتى 6 حالات (قبل/بعد) 1080×1350
  async function collageCanvas(cases, o, title) {
    const use = cases.slice(0, 6); if (!use.length) return null;
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), br = brand(), rtl = I18.lang !== 'en', lg = await logo(o);
    x.fillStyle = '#f6f8f7'; x.fillRect(0, 0, W, H); x.fillStyle = br; x.fillRect(0, 0, W, 170);
    x.direction = rtl ? 'rtl' : 'ltr'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = '#fff';
    if (lg) { const k = 90 / lg.height; x.drawImage(lg, rtl ? 40 : W - 40 - lg.width * k, 40, lg.width * k, 90); }
    fit(x, title, W - 260, 52); x.fillText(title, W / 2, 85);
    const cols = 2, rows = Math.ceil(use.length / cols), top = 200, cellH = (H - top - 130) / rows - 16, cellW = (W - 80 - 20) / cols;
    for (let i = 0; i < use.length; i++) {
      const cs = use[i], bp = cs.photos.find(p => p.stage === 'before'), ap = cs.photos.slice().reverse().find(p => p.stage === 'after');
      const col = rtl ? cols - 1 - (i % cols) : i % cols, row = Math.floor(i / cols), cx = 40 + col * (cellW + 20), cy = top + row * (cellH + 16);
      const [b, a] = await Promise.all([bitmapOf(bp.path), bitmapOf(ap.path)]);
      const hw = (cellW - 8) / 2, ih = cellH - 46;
      cover(x, rtl ? a : b, cx, cy, hw, ih, 16); cover(x, rtl ? b : a, cx + hw + 8, cy, hw, ih, 16);
      x.fillStyle = '#12302b'; fit(x, cs.title, cellW - 10, 26, 600); x.fillText(cs.title, cx + cellW / 2, cy + ih + 24);
    }
    x.fillStyle = br; x.font = `700 32px ${FONT}`; x.fillText(o.name || '', W / 2, H - 80);
    x.direction = 'ltr'; x.font = `500 24px ${FONT}`; x.fillStyle = '#5b6b68'; x.fillText(bookLink(o), W / 2, H - 38);
    return cv;
  }
  const fileName = (s) => String(s || 'post').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60).replace(/\s+/g, '-') || 'post';
  function download(cv, name) { const a = document.createElement('a'); a.href = cv.toDataURL('image/jpeg', 0.9); a.download = fileName(name) + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); }
  async function shareCanvases(list) {
    try {
      const files = await Promise.all(list.map(async ([cv, n]) => new File([await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9))], fileName(n) + '.jpg', { type: 'image/jpeg' })));
      if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files }); return true; }
    } catch (e) {}
    return false;
  }

  // منشور حالة واحدة من ملف المريض
  function promoBox() {
    const p = P.promo;
    return `<div class="phpromo">${p.err ? `<p class="note small">${esc(p.err)}</p>` : p.busy ? `<p class="small muted">${esc(t('pf_making'))}</p>` : `<img src="${esc(p.url)}" alt="${esc(t('promo'))}">
      <div class="btnrow"><button type="button" class="btn small primary" data-ph="promo-dl">${esc(t('dl'))}</button>${navigator.share ? `<button type="button" class="btn small" data-ph="promo-share">${esc(t('share'))}</button>` : ''}<button type="button" class="btn small ghost" data-ph="promo-close">${esc(t('close'))}</button></div>`}</div>`;
  }
  async function makePromo(id) {
    const s = (P.sets || []).find(x => x.id === id); if (!s) return;
    const photos = (P.photos[id] || []).map(p => ({ stage: p.stage, path: p.storage_path }));
    P.promo = { id, busy: true }; rr();
    try {
      const o = org(); const cv = await postCanvas({ title: s.title, category: s.category, photos }, o, (o.me && o.me.display_name) || '');
      if (!cv) { P.promo = { id, err: t('need_ba') }; return rr(); }
      P.promo = { id, cv, url: cv.toDataURL('image/jpeg', 0.9), name: s.title };
    } catch (e) { P.promo = { id, err: t('load_err') }; }
    rr();
  }

  // ---------- صفحة ملف الأعمال ----------
  const F = { cases: null, err: '', msg: '', bio: '', quals: '', posts: null, busy: '', doc: '' };
  async function open() {
    Object.assign(F, { cases: null, err: '', msg: '', posts: null, busy: '' });
    if (I.isDemo) { F.cases = []; return rr(); }
    rr();
    try {
      const me = await S._me(); const c = me.c, o = me.org;
      const [cs, pr] = await Promise.all([
        c.rpc('portfolio_cases', { p_org: o.id, p_doctor: null }),
        c.from('org_members').select('bio,quals').eq('org_id', o.id).eq('user_id', me.uid).maybeSingle()
      ]);
      if (cs.error) throw cs.error;
      F.cases = cs.data || []; F.bio = (pr.data && pr.data.bio) || ''; F.quals = (pr.data && pr.data.quals) || '';
    } catch (e) { F.cases = []; F.err = t('load_err') + ' (' + (e.code || e.message || '?') + ')'; }
    rr();
  }
  const usable = () => (F.cases || []).filter(c => c.consent && c.photos.some(p => p.stage === 'before') && c.photos.some(p => p.stage === 'after') && (!F.doc || c.doctor_id === F.doc));
  function view() {
    const o = org(), all = F.cases, ok = all ? usable() : [], excl = all ? all.filter(c => !c.consent && (!F.doc || c.doctor_id === F.doc)).length : 0;
    const docs = all ? Array.from(new Map(all.map(c => [c.doctor_id, c.doctor])).entries()) : [];
    const isAdm = (o.me && o.me.roles || []).includes('admin');
    return `<h1>${esc(t('pf_title'))}</h1><p class="muted">${esc(t('pf_hint'))}</p>
      ${I.isDemo ? `<p class="note small">${esc(t('demo'))}</p>` : ''}
      <section class="card stack"><h2>${esc(t('pf_profile'))}</h2>
        <label class="field"><span>${esc(t('pf_bio'))}</span><textarea name="pf_bio" rows="3" maxlength="1200" placeholder="${esc(t('pf_bio_ph'))}">${esc(F.bio)}</textarea></label>
        <label class="field"><span>${esc(t('pf_quals'))}</span><textarea name="pf_quals" rows="3" maxlength="1200">${esc(F.quals)}</textarea></label>
        <div class="btnrow start"><button type="button" class="btn small primary" data-ph="pf-save">${esc(t('save'))}</button>${F.msg ? `<span class="small" style="color:var(--t-brand)">${esc(F.msg)}</span>` : ''}</div></section>
      <section class="card"><div class="shead"><h2>${esc(t('pf_cases'))}</h2>
        ${isAdm && docs.length > 1 ? `<select data-ph="pf-doc" aria-label="${esc(t('pf_doc'))}"><option value="">${esc(t('pf_all'))}</option>${docs.map(([id, n]) => `<option value="${esc(id)}" ${F.doc === id ? 'selected' : ''}>${esc(n || '')}</option>`).join('')}</select>` : ''}</div>
        ${all === null ? `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>` : !all.length ? `<p class="muted">${esc(t('pf_empty'))}</p>` : `
        <p class="small"><b>${esc(t('pf_n', { n: ok.length }))}</b>${excl ? ' · <span class="muted">' + esc(t('pf_excl', { n: excl })) + '</span>' : ''}</p>
        <div class="pflist">${all.filter(c => !F.doc || c.doctor_id === F.doc).map(c => `<div class="pfitem"><b>${esc(c.title)}</b><small class="muted">${c.category ? esc(c.category) + ' · ' : ''}${esc(c.doctor || '')}</small>
          <span class="pill ${c.consent ? 'ok' : 'bad'}">${esc(t(c.consent ? 'ok_cons' : 'no_cons_b'))}</span></div>`).join('')}</div>
        <div class="btnrow start pfacts">
          <button type="button" class="btn primary" data-ph="pf-cv" ${ok.length || F.bio ? '' : 'disabled'}>${esc(F.busy === 'cv' ? t('pf_making') : t('pf_cv'))}</button>
          <button type="button" class="btn" data-ph="pf-posts" ${ok.length ? '' : 'disabled'}>${esc(F.busy === 'posts' ? t('pf_making') : t('pf_posts'))}</button>
          <button type="button" class="btn" data-ph="pf-collage" ${ok.length ? '' : 'disabled'}>${esc(F.busy === 'collage' ? t('pf_making') : t('pf_collage'))}</button></div>`}
        ${F.err ? `<p class="err small" role="alert">${esc(F.err)}</p>` : ''}
      </section>
      ${F.posts ? `<section class="card"><div class="shead"><h2>${esc(t(F.posts.kind === 'collage' ? 'pf_collage' : 'pf_posts'))}</h2>
          <div class="btnrow"><button type="button" class="btn small primary" data-ph="pf-dlall">${esc(t('pf_dlall'))}</button>${navigator.share ? `<button type="button" class="btn small" data-ph="pf-share">${esc(t('share'))}</button>` : ''}</div></div>
        <div class="pfposts">${F.posts.list.map(([cv, n], i) => `<figure><img src="${esc(cv.__url)}" alt="${esc(n)}"><figcaption class="small"><button type="button" class="btn small" data-ph="pf-dl" data-i="${i}">${esc(t('dl'))}</button></figcaption></figure>`).join('')}</div></section>` : ''}`;
  }
  async function makePosts(kind) {
    F.busy = kind; F.err = ''; rr();
    try {
      const o = org(), list = [];
      if (kind === 'collage') { const cv = await collageCanvas(usable(), o, t('collage_t')); if (cv) list.push([cv, o.name + ' ' + t('collage_t')]); }
      else for (const cs of usable()) { const cv = await postCanvas(cs, o, cs.doctor); if (cv) list.push([cv, cs.title]); }
      list.forEach(([cv]) => { cv.__url = cv.toDataURL('image/jpeg', 0.85); });
      F.posts = { kind, list };
    } catch (e) { F.err = t('load_err'); }
    F.busy = ''; rr();
  }
  async function makeCV() {
    F.busy = 'cv'; F.err = ''; rr();
    const w = window.open('', '_blank');
    try {
      const o = org(), cases = usable().slice(0, 12);
      const docName = F.doc ? ((F.cases || []).find(c => c.doctor_id === F.doc) || {}).doctor : (o.me && o.me.display_name) || '';
      const pairs = [];
      for (const cs of cases) {
        const bp = cs.photos.find(p => p.stage === 'before'), ap = cs.photos.slice().reverse().find(p => p.stage === 'after');
        const [b, a] = await Promise.all([bitmapOf(bp.path), bitmapOf(ap.path)]);
        const toUrl = (bm) => { const cv = document.createElement('canvas'); const k = Math.min(1, 700 / Math.max(bm.width, bm.height)); cv.width = bm.width * k; cv.height = bm.height * k; cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', 0.82); };
        pairs.push({ title: cs.title, cat: cs.category, b: toUrl(b), a: toUrl(a) });
      }
      const lg = o.logo_path && S.logoUrl ? S.logoUrl(o.logo_path) : '';
      const specs = (o.departments || []).map(d => d.name || ((I18.cur.specialties || {})[d.specialty] || d.specialty)).filter(Boolean).join(' · ');
      const cats = {}; cases.forEach(c => { if (c.category) cats[c.category] = (cats[c.category] || 0) + 1; });
      const quals = String(F.quals || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
      const dir = I18.lang === 'en' ? 'ltr' : 'rtl';
      const html = `<!DOCTYPE html><html lang="${I18.lang}" dir="${dir}"><head><meta charset="utf-8"><title>${esc(docName)} — ${esc(o.name || '')}</title>
<style>@page{size:A4;margin:14mm}body{font-family:${FONT};color:#12302b;margin:0;padding:24px;max-width:900px;margin-inline:auto}
header{display:flex;align-items:center;gap:18px;border-bottom:4px solid ${brand()};padding-bottom:16px}header img{height:72px}
h1{margin:0;font-size:30px}.sub{color:#5b6b68;margin:4px 0 0}h2{color:${brand()};font-size:20px;margin:24px 0 8px}
.chips span{display:inline-block;background:#eef4f2;border-radius:99px;padding:4px 12px;margin:3px;font-size:13px}
ul{margin:0;padding-inline-start:20px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.case{break-inside:avoid;border:1px solid #dfe7e4;border-radius:12px;padding:10px}
.ba{display:grid;grid-template-columns:1fr 1fr;gap:6px}.ba figure{margin:0;position:relative}.ba img{width:100%;height:150px;object-fit:cover;border-radius:8px;display:block}
.ba figcaption{position:absolute;bottom:6px;inset-inline-start:6px;background:rgba(18,48,43,.8);color:#fff;border-radius:99px;padding:1px 10px;font-size:12px}
.case b{display:block;margin-top:6px}.case small{color:#5b6b68}footer{margin-top:28px;border-top:1px solid #dfe7e4;padding-top:12px;color:#5b6b68;font-size:13px;text-align:center}
.pbtn{position:fixed;inset-inline-end:16px;top:16px;background:${brand()};color:#fff;border:0;border-radius:10px;padding:10px 16px;font:inherit;cursor:pointer}@media print{.pbtn{display:none}body{padding:0}}</style></head>
<body><button class="pbtn" onclick="print()">${esc(t('cv_print'))}</button>
<header>${lg ? `<img src="${esc(lg)}" alt="">` : ''}<div><h1>${esc(docName)}</h1><p class="sub">${esc([specs, o.name, o.city].filter(Boolean).join(' — '))}</p></div></header>
${F.bio ? `<h2>${esc(t('cv_about'))}</h2><p>${esc(F.bio)}</p>` : ''}
${quals.length ? `<h2>${esc(t('cv_quals'))}</h2><ul>${quals.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}
${Object.keys(cats).length ? `<div class="chips">${Object.entries(cats).map(([k, n]) => `<span>${esc(k)} · ${n}</span>`).join('')}</div>` : ''}
${pairs.length ? `<h2>${esc(t('cv_cases'))}</h2><div class="grid">${pairs.map(p => `<div class="case"><div class="ba"><figure><img src="${p.b}" alt=""><figcaption>${esc(t('before'))}</figcaption></figure><figure><img src="${p.a}" alt=""><figcaption>${esc(t('after'))}</figcaption></figure></div><b>${esc(p.title)}</b>${p.cat ? `<small>${esc(p.cat)}</small>` : ''}</div>`).join('')}</div>` : ''}
<footer>${esc(t('cv_book'))}: <span dir="ltr">${esc(bookLink(o))}</span>${o.public_phone ? ` · <span dir="ltr">${esc(o.public_phone)}</span>` : ''}</footer></body></html>`;
      if (w) { w.document.open(); w.document.write(html); w.document.close(); }
      else { const blob = new Blob([html], { type: 'text/html' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName(docName) + '.html'; a.click(); }
    } catch (e) { F.err = t('load_err'); if (w) w.close(); }
    F.busy = ''; rr();
  }

  // ---------- الأحداث ----------
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-ph]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT' || b.tagName === 'TEXTAREA') return;
    const a = b.dataset.ph, id = b.dataset.id;
    if (a === 'new') { P.newOpen = true; P.err = ''; return rr(); }
    if (a === 'cancel') { P.newOpen = false; return rr(); }
    if (a === 'save') { const f = b.closest('form'); return newSet({ title: f.elements.title.value, category: f.elements.category.value, note: f.elements.note.value }); }
    if (a === 'feat') { const s = (P.sets || []).find(x => x.id === id); return setFeatured(id, !(s && s.featured)); }
    if (a === 'sdel') { P.del = 's' + id; return rr(); }
    if (a === 'pdel') { P.del = 'p' + id; return rr(); }
    if (a === 'nodel') { P.del = null; return rr(); }
    if (a === 'sdel-yes') return delSet(id);
    if (a === 'pdel-yes') return delPhoto(id);
    if (a === 'cons') return requestConsent(b.dataset.v);
    if (a === 'promo') return makePromo(id);
    if (a === 'promo-close') { P.promo = null; return rr(); }
    if (a === 'promo-dl' && P.promo && P.promo.cv) return download(P.promo.cv, P.promo.name);
    if (a === 'promo-share' && P.promo && P.promo.cv) { if (!(await shareCanvases([[P.promo.cv, P.promo.name]]))) download(P.promo.cv, P.promo.name); return; }
    if (a === 'pf-save') {
      const root = b.closest('.card'); const bio = root.querySelector('[name="pf_bio"]').value, quals = root.querySelector('[name="pf_quals"]').value;
      try { const me = await S._me(); const { error } = await me.c.rpc('member_profile_save', { p_org: me.org.id, p_bio: bio, p_quals: quals }); if (error) throw error; F.bio = bio.trim(); F.quals = quals.trim(); F.msg = t('pf_saved'); }
      catch (err) { F.err = t('err', { c: err.code || '?' }); }
      return rr();
    }
    if (a === 'pf-cv') return makeCV();
    if (a === 'pf-posts') return makePosts('posts');
    if (a === 'pf-collage') return makePosts('collage');
    if (a === 'pf-dl' && F.posts) { const p = F.posts.list[+b.dataset.i]; if (p) download(p[0], p[1]); return; }
    if (a === 'pf-dlall' && F.posts) { for (const [cv, n] of F.posts.list) { download(cv, n); await new Promise(r => setTimeout(r, 350)); } return; }
    if (a === 'pf-share' && F.posts) { if (!(await shareCanvases(F.posts.list))) for (const [cv, n] of F.posts.list) download(cv, n); return; }
  });
  document.addEventListener('change', (e) => {
    const el = e.target; if (!el || !el.dataset) return;
    if (el.dataset.ph === 'file' && el.files && el.files.length) { const files = Array.from(el.files); el.value = ''; return upload(el.dataset.set, el.dataset.stage, files); }
    if (el.dataset.ph === 'pf-doc') { F.doc = el.value; F.posts = null; return rr(); }
  });

  window.RafiqPhotos = { load, card, open, view, state: P, pstate: F, t, _post: postCanvas, _collage: collageCanvas };
})();
