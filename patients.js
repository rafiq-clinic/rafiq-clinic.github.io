// المرضى وملف المريض: البحث، التنبيهات الطبية، الشكوى، التاريخ المرضي، الأشعة، ملاحظات الجلسات
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.ar;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fDate = new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'long', year: 'numeric' });
  const fDT = new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  const P = { q: '', list: null, data: null, loading: false, err: '', upl: false, noteOpen: false, noteBusy: false, kind: 'xray' };

  const ALERT_LABEL = { diabetes: 'سكري', hypertension: 'ضغط مرتفع', heart: 'أمراض قلب', blood_thinners: 'يتناول أدوية سيولة', allergy: 'حساسية', pregnant: 'حامل', smoker: 'مدخن' };

  // ---------- أدوات عامة (تُستخدم أيضاً من شاشة المواعيد) ----------
  function intlPhone(p) {
    let d = String(p || '').replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (/^05\d{8}$/.test(d)) d = '966' + d.slice(1);
    else if (/^5\d{8}$/.test(d)) d = '966' + d;
    else if (/^01\d{9}$/.test(d)) d = '20' + d.slice(1);
    return d;
  }
  function intakeLink(token) { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'intake.html?t=' + encodeURIComponent(token); }
  function waIntake(appt, org) {
    const p = appt.patients || {};
    const when = new Intl.DateTimeFormat('ar', { weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(appt.starts_at));
    const msg = t('wa_msg', { name: (p.full_name || '').split(' ')[0], org: org.name, when, link: intakeLink(appt.public_token) });
    return 'https://wa.me/' + intlPhone(p.phone) + '?text=' + encodeURIComponent(msg);
  }

  function latest(intakes, key) { return (intakes || []).find(i => i.answers && i.answers[key]); }
  function alertsOf(intakes) {
    const h = latest(intakes, 'history'); if (!h) return null;
    const x = h.answers.history, out = [];
    Object.keys(ALERT_LABEL).forEach(k => { if (x[k]) out.push(k === 'allergy' && x.allergy_text ? ALERT_LABEL[k] + ': ' + x.allergy_text : ALERT_LABEL[k]); });
    return { list: out, meds: x.meds, at: h.created_at };
  }
  function complaintText(c) {
    if (!c) return '';
    if (c.text != null && c.has_pain == null) return [c.text, c.duration && 'منذ ' + L.durations[c.duration]].filter(Boolean).join(' — ');
    if (c.has_pain) return [
      'ألم' + (c.severity ? ' شدته ' + c.severity + '/10' : ''),
      c.area && L.areas[c.area], c.duration && 'منذ ' + L.durations[c.duration],
      (c.triggers || []).length && 'يزيد ' + c.triggers.map(k => L.triggers[k]).join('، '),
      c.swelling === true ? 'يوجد تورم' : c.swelling === false ? 'بدون تورم' : ''
    ].filter(Boolean).join(' — ');
    return c.reason ? 'بدون ألم — ' + L.reasons[c.reason] : 'بدون ألم';
  }

  // ضغط الصور الكبيرة قبل الرفع (أقصى ٢٤٠٠ بكسل)
  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 900 * 1024) return file;
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    const k = Math.min(1, 2400 / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(img.src);
    return await new Promise(res => cv.toBlob(b => res(b || file), 'image/jpeg', 0.88));
  }

  // ---------- العرض ----------
  function viewList() {
    let body;
    if (P.list === null) body = `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;
    else if (!P.list.length) body = `<div class="card empty">${esc(t('no_patients'))}</div>`;
    else body = `<div class="card list">${P.list.map(p => `
      <button class="prow" data-act="p-open" data-id="${esc(p.id)}">
        <span class="av">${esc((p.full_name || '?').trim().charAt(0))}</span>
        <span class="pw"><b>${esc(p.full_name)}</b><small dir="ltr">${esc(p.phone)}</small></span>
        <small class="fno">${esc(t('file_no', { n: p.file_no }))}</small>
      </button>`).join('')}</div>`;
    return `<h1>${esc(t('m_patients_title'))}</h1>
      <form data-act="p-search" class="search" role="search"><input name="q" type="search" value="${esc(P.q)}" placeholder="${esc(t('search_ph'))}" aria-label="${esc(t('search_ph'))}"></form>
      ${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}${body}`;
  }

  function viewFile(org) {
    const d = P.data;
    if (!d) return `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}`;
    const p = d.patient, al = alertsOf(d.intakes), cmp = latest(d.intakes, 'complaint');
    const age = p.birth_year ? (new Date().getFullYear() - p.birth_year) + ' سنة · ' : '';
    const hist = latest(d.intakes, 'history');
    return `
    <section class="phead card">
      <span class="av big">${esc((p.full_name || '?').trim().charAt(0))}</span>
      <div><h1>${esc(p.full_name)}</h1><p class="muted">${esc(age)}<span dir="ltr">${esc(p.phone)}</span> · ${esc(t('file_no', { n: p.file_no }))}</p></div>
    </section>

    <section class="alertbox ${al && al.list.length ? 'on' : ''}">
      <b>${esc(t('alerts'))}</b>
      <p>${al ? (al.list.length ? esc(al.list.join(' · ')) : esc(t('no_alerts'))) : esc(t('intake_none'))}</p>
      ${al && al.meds ? `<p class="small">الأدوية: ${esc(al.meds)}</p>` : ''}
      ${al ? `<p class="small muted2">${esc(t('from_intake', { when: fDate.format(new Date(al.at)) }))}</p>` : ''}
    </section>

    ${cmp ? `<section class="card"><h2>${esc(t('last_complaint'))}</h2><p>${esc(complaintText(cmp.answers.complaint))}</p>
      ${cmp.answers.complaint.notes ? `<p class="muted">«${esc(cmp.answers.complaint.notes)}»</p>` : ''}
      <p class="small muted">${esc(t('from_intake', { when: fDT.format(new Date(cmp.created_at)) }))}</p></section>` : ''}

    ${hist ? `<details class="card"><summary><h2>${esc(t('history_title'))}</h2></summary>
      <ul class="hlist">${Object.keys(ALERT_LABEL).filter(k => hist.answers.history[k] != null).map(k => `<li><span>${esc(L['h_' + k])}</span><b class="${hist.answers.history[k] ? 'yes' : ''}">${esc(hist.answers.history[k] ? t('yes') : t('no'))}</b></li>`).join('')}</ul></details>` : ''}

    <section class="card">
      <div class="shead"><h2>${esc(t('files_title'))}</h2></div>
      <div class="uprow">
        <select data-act="p-kind" aria-label="نوع الملف">${Object.keys(L.file_kind).map(k => `<option value="${k}" ${P.kind === k ? 'selected' : ''}>${esc(L.file_kind[k])}</option>`).join('')}</select>
        <label class="btn small upbtn ${P.upl ? 'dis' : ''}">${esc(P.upl ? t('uploading') : t('add_file'))}<input type="file" accept="image/*,application/pdf" data-act="p-upload" hidden ${P.upl ? 'disabled' : ''}></label>
      </div>
      ${d.files.length ? `<div class="thumbs">${d.files.map(f => {
        const isImg = (f.mime || f.storage_path || '').match(/image|\.(jpg|jpeg|png|webp)$/i);
        return `<a class="thumb" href="${esc(f.url || '#')}" target="_blank" rel="noopener">${isImg && f.url ? `<img src="${esc(f.url)}" alt="${esc(L.file_kind[f.kind] || '')}" loading="lazy">` : `<span class="pdf">PDF</span>`}<small>${esc(L.file_kind[f.kind] || '')}${f.tooth ? ' ' + esc(f.tooth) : ''} · ${esc(fDate.format(new Date(f.created_at)))}</small></a>`;
      }).join('')}</div>` : `<p class="muted small">${esc(t('no_files'))}</p>`}
    </section>

    <section class="card">
      <div class="shead"><h2>${esc(t('notes_title'))}</h2>${!P.noteOpen ? `<button class="btn link small" data-act="p-note-open">${esc(t('add_note'))}</button>` : ''}</div>
      ${P.noteOpen ? `<form data-act="p-note" class="stack note-form">
        ${['complaint', 'findings', 'plan', 'note_for_patient', 'next_session_note'].map(k => `<label class="field"><span>${esc(t('n_' + ({ note_for_patient: 'for_patient', next_session_note: 'next' }[k] || k)))}</span><textarea name="${k}" rows="2">${k === 'complaint' && cmp ? esc(complaintText(cmp.answers.complaint)) : ''}</textarea></label>`).join('')}
        <label class="check"><input type="checkbox" name="share"><span>${esc(t('n_share'))}</span></label>
        <div class="btnrow"><button class="btn primary" ${P.noteBusy ? 'disabled' : ''}>${esc(P.noteBusy ? t('saving') : t('save'))}</button><button type="button" class="btn" data-act="p-note-close">${esc(t('back'))}</button></div>
      </form>` : ''}
      ${d.notes.length ? d.notes.map(n => `<div class="noteitem">
        <p class="small muted">${esc(fDT.format(new Date(n.created_at)))}${n.share_with_patient ? ' · ' + esc(t('shared')) : ''}</p>
        ${n.complaint ? `<p><b>${esc(t('n_complaint'))}:</b> ${esc(n.complaint)}</p>` : ''}
        ${n.findings ? `<p><b>${esc(t('n_findings'))}:</b> ${esc(n.findings)}</p>` : ''}
        ${n.plan ? `<p><b>${esc(t('n_plan'))}:</b> ${esc(n.plan)}</p>` : ''}
        ${n.note_for_patient ? `<p><b>${esc(t('n_for_patient'))}:</b> ${esc(n.note_for_patient)}</p>` : ''}
        ${n.next_session_note ? `<p><b>${esc(t('n_next'))}:</b> ${esc(n.next_session_note)}</p>` : ''}
      </div>`).join('') : (!P.noteOpen ? `<p class="muted small">${esc(t('no_notes'))}</p>` : '')}
    </section>

    ${d.appointments.length ? `<section class="card"><h2>${esc(t('appts_title'))}</h2>${d.appointments.map(a => `<div class="kv"><span>${esc(fDT.format(new Date(a.starts_at)))}${a.appointment_types ? ' · ' + esc(a.appointment_types.name) : ''}</span><b>${esc(t('st_' + a.status))}</b></div>`).join('')}</section>` : ''}`;
  }

  // ---------- التحميل والأحداث ----------
  async function loadList(rerender) {
    P.err = '';
    try { P.list = await store.listPatients(P.q); } catch (e) { P.list = []; P.err = e.message || t('err_generic'); }
    rerender();
  }
  async function loadFile(id, rerender) {
    P.data = null; P.err = ''; P.noteOpen = false; rerender();
    try { P.data = await store.getPatient(id); if (!P.data) P.err = t('err_generic'); } catch (e) { P.err = e.message || t('err_generic'); }
    rerender();
  }

  async function handle(el, ev, ctx) {
    const a = el.dataset.act;
    if (a === 'p-open') return ctx.openPatient(el.dataset.id);
    if (a === 'p-kind') { P.kind = el.value; return; }
    if (a === 'p-note-open') { P.noteOpen = true; return ctx.rerender(); }
    if (a === 'p-note-close') { P.noteOpen = false; return ctx.rerender(); }
    if (a === 'p-upload' && ev.type === 'change' && el.files && el.files[0]) {
      P.upl = true; P.err = ''; ctx.rerender();
      try { const blob = await shrink(el.files[0]); await store.uploadFile(P.data.patient.id, blob, { kind: P.kind }); await loadFile(P.data.patient.id, ctx.rerender); }
      catch (e) { P.err = e.message || t('err_generic'); }
      P.upl = false; return ctx.rerender();
    }
  }
  async function submit(form, ctx) {
    const a = form.dataset.act, fd = new FormData(form);
    if (a === 'p-search') { P.q = String(fd.get('q') || ''); P.list = null; ctx.rerender(); return loadList(ctx.rerender); }
    if (a === 'p-note') {
      const n = {}; ['complaint', 'findings', 'plan', 'note_for_patient', 'next_session_note'].forEach(k => { const v = String(fd.get(k) || '').trim(); if (v) n[k] = v; });
      if (!Object.keys(n).length) return;
      n.share_with_patient = !!fd.get('share');
      P.noteBusy = true; ctx.rerender();
      try { await store.addNote(P.data.patient.id, n); P.noteBusy = false; await loadFile(P.data.patient.id, ctx.rerender); }
      catch (e) { P.err = e.message || t('err_generic'); P.noteBusy = false; ctx.rerender(); }
    }
  }

  window.RafiqPatients = { viewList, viewFile, loadList, loadFile, handle, submit, waIntake, state: P };
})();
