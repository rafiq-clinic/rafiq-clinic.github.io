// ملف الحالة الكامل للطبيب: كل ما يخص المريض مؤرخاً في مستند واحد للطباعة أو الحفظ PDF
(function () {
  const { t, esc, L, dr } = window.RafiqPub;
  const I = window.RAFIQ_I18N, store = window.RafiqStore, root = document.getElementById('app');
  const pid = new URLSearchParams(location.search).get('p') || '';
  const fD = new Intl.DateTimeFormat(I.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const fDT = new Intl.DateTimeFormat(I.loc, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const money = (n, c) => new Intl.NumberFormat(I.loc, { maximumFractionDigits: 2 }).format(Number(n || 0)) + ' ' + (!c || c === 'SAR' ? t('cur_sar') : c);
  const showPhone = (p) => { const s = /^[1-9]\d{9,14}$/.test(String(p || '')) ? '+' + p : (p || ''); return s ? '\u2066' + s + '\u2069' : ''; }; // v64: عزل الرقم كي لا تنقلب علامة + في الواجهة العربية
  const sec = (k, body) => `<section class="cfsec"><h2>${esc(t(k))}</h2>${body || `<p class="muted small">${esc(t('cfile_none'))}</p>`}</section>`;
  const sigImg = (s) => s && /^data:image\/png;base64,/.test(s) ? `<img class="cfsig" src="${s}" alt="${esc(t('cfile_sig'))}">` : '';

  function intakeHtml(i) {
    const a = i.answers || {}, out = [];
    if (a.history) {
      const h = a.history;
      out.push(Object.keys(L.alert_label).filter(k => h[k] != null).map(k => `${esc(L['h_' + k] || k)} <b>${esc(h[k] ? t('yes') : t('no'))}</b>`).join(' · '));
      if (h.allergy_text) out.push(`${esc(t('allergy_what'))} <b>${esc(h.allergy_text)}</b>`);
      if (h.meds) out.push(`${esc(t('meds_label'))}<b>${esc(h.meds)}</b>`);
    }
    if (a.complaint) {
      const c = a.complaint, parts = [];
      if (c.pain != null) parts.push(c.pain ? t('cp_pain') + (c.severity ? ' ' + t('cp_sev', { n: c.severity }) : '') : t('cp_no_pain'));
      if (c.area) parts.push(L.areas[c.area] || c.area);
      if (c.duration) parts.push(t('cp_since', { d: L.durations[c.duration] || c.duration }));
      if (c.triggers && c.triggers.length) parts.push(t('cp_worse', { x: c.triggers.map(k => L.triggers[k] || k).join(L.sep) }));
      if (c.swelling != null) parts.push(c.swelling ? t('cp_swell') : t('cp_no_swell'));
      if (c.reason) parts.push(L.reasons[c.reason] || c.reason);
      if (c.text) parts.push(c.text);
      out.push(`<b>${esc(t('last_complaint'))}:</b> ${esc(parts.join(L.sep))}${c.notes ? ` — «${esc(c.notes)}»` : ''}`);
    }
    if (a.changed != null) out.push(`${esc(t('f_changed'))} <b>${esc(a.changed ? t('yes') : t('no'))}</b>`);
    return `<div class="cfitem"><p class="small muted">${esc(fDT.format(new Date(i.created_at)))}</p>${out.map(x => `<p>${x}</p>`).join('')}</div>`;
  }

  async function load() {
    const org = await store.myOrg();
    if (!org || !org.me || !(org.me.roles || []).includes('doctor')) { root.innerHTML = window.RafiqPub.msg('', t('pr_need_login')) + `<p style="text-align:center"><a class="btn primary" href="./">${esc(t('cf_open_app'))}</a></p>`; return; }
    const d = await store.getPatient(pid);
    let rad = []; try { if (window.RafiqRad) rad = await window.RafiqRad.listForFile(pid); } catch (e) { rad = []; }
    if (!d) { root.innerHTML = window.RafiqPub.msg(org.name, t('err_generic')); return; }
    const [plans, pays, labs, bal] = await Promise.all([store.listPlans(pid).catch(() => []), store.listPayments(pid).catch(() => []), store.listLab(pid).catch(() => []), store.balance(pid).catch(() => null)]);
    const cons = await Promise.all(d.consents.map(c => store.getConsent(c.id).then(x => x || c).catch(() => c)));
    const p = d.patient, cur = (bal && bal.currency) || (plans[0] && plans[0].currency) || 'SAR';
    document.title = t('cfile_title') + ' — ' + p.full_name;
    root.innerHTML = `<div class="bar noprint"><button class="btn" onclick="history.length>1?history.back():location.href='./'">${esc(t('back'))}</button> <button class="btn primary" onclick="window.print()">${esc(t('cfile_print'))}</button><p class="small muted">${esc(t('cfile_hint'))}</p></div>
    <main class="sheet casefile">
      <header class="cfhead"><div><h1>${esc(t('cfile_title'))}</h1><p class="muted">${esc(org.name)}${org.city ? ' · ' + esc(org.city) : ''}</p></div>
        <p class="small muted">${esc(t('cfile_gen', { d: fDT.format(new Date()) }))}<br>${esc(dr(org.me.display_name))}</p></header>
      ${sec('cfile_patient', `<table class="cftable"><tr><th>${esc(t('sg_patient'))}</th><td>${esc(p.full_name)}</td><th>${esc(t('file_no', { n: '' }).replace(/[#\s]+$/, ''))}</th><td>${esc(p.file_no || '')}</td></tr>
        <tr><th>${esc(t('b_phone'))}</th><td dir="ltr">${esc(showPhone(p.phone))}</td><th>${esc(t('in_sex'))}</th><td>${esc(p.sex === 'm' ? t('in_male') : p.sex === 'f' ? t('in_female') : '—')}${p.birth_year ? ' · ' + esc(p.birth_year) : ''}</td></tr></table>`)}
      ${sec('cfile_visits', d.appointments.length ? `<table class="cftable">${d.appointments.slice().reverse().map(a => `<tr><td>${esc(fDT.format(new Date(a.starts_at)))}</td><td>${esc(a.appointment_types ? a.appointment_types.name : '')}</td><td><b>${esc(t('st_' + a.status))}</b></td></tr>`).join('')}</table>` : '')}
      ${sec('cfile_intakes', d.intakes.length ? d.intakes.slice().reverse().map(intakeHtml).join('') : '')}
      ${sec('cfile_notes', d.notes.length ? d.notes.slice().reverse().map(n => `<div class="cfitem"><p class="small muted">${esc(fDT.format(new Date(n.created_at)))}${n.share_with_patient ? ' · ' + esc(t('shared')) : ''}</p>
        ${[['complaint', 'n_complaint'], ['findings', 'n_findings'], ['plan', 'n_plan'], ['note_for_patient', 'n_for_patient'], ['next_session_note', 'n_next']].filter(([k]) => n[k]).map(([k, l]) => `<p><b>${esc(t(l))}:</b> ${esc(n[k])}</p>`).join('')}</div>`).join('') : '')}
      ${sec('cfile_plans', plans.length ? plans.slice().reverse().map(pl => `<div class="cfitem"><p><b>${esc(pl.title)}</b> · ${esc(t('tp_st_' + pl.status))} · ${esc(fD.format(new Date(pl.created_at)))}</p>
        <table class="cftable">${pl.items.map(x => `<tr><td dir="ltr">${esc(x.tooth || '—')}</td><td>${esc(x.procedure)}${x.qty > 1 ? ' ×' + esc(x.qty) : ''}</td><td>${esc(money(x.price * (x.qty || 1), pl.currency))}</td><td>${x.done ? '✓' : ''}</td></tr>`).join('')}
        <tr><th colspan="2">${esc(t('tp_total'))}${Number(pl.discount) > 0 ? ` (${esc(t('tp_discount'))} ${esc(money(pl.discount, pl.currency))})` : ''}</th><th colspan="2">${esc(money(pl.total, pl.currency))}</th></tr></table>
        ${pl.accepted_at ? `<p class="small">${esc(t('pr_signer'))}: ${esc(pl.signer_name)} · ${esc(fDT.format(new Date(pl.accepted_at)))}</p>${sigImg(pl.signature)}` : ''}</div>`).join('') : '')}
      ${sec('cfile_consents', cons.length ? cons.slice().reverse().map(c => `<div class="cfitem"><p><b>${esc(c.procedure_name)}</b>${c.tooth ? ' · ' + esc(t('tooth_n', { n: c.tooth })) : ''} · <span dir="ltr">${esc(c.doc_no || '')}</span> · ${esc(c.signed_at ? t('cn_signed') : t('cn_pending'))}</p>
        ${c.body_snapshot ? `<p class="small cfbody">${esc(c.body_snapshot).replace(/\n/g, '<br>')}</p>` : ''}
        ${c.signed_at ? `<p class="small">${esc(t('pr_signer'))}: ${esc(c.signer_name || '')} · ${esc(fDT.format(new Date(c.signed_at)))}${c.signer_phone ? ' · ' + esc(c.signer_phone) : ''}</p>${sigImg(c.signature_data)}` : ''}</div>`).join('') : '')}
      ${sec('cfile_cases', d.cases.length ? d.cases.map(cs => `<div class="cfitem"><p><b>${esc(cs.title)}</b>${cs.tooth ? ' · ' + esc(t('tooth_n', { n: cs.tooth })) : ''}</p>
        <table class="cftable">${cs.case_steps.map(s => `<tr><td>${esc(s.title)}${s.kind === 'event' ? ' ⚠' : ''}</td><td>${s.done_at ? esc(fD.format(new Date(s.done_at))) + ' ✓' : s.due_date ? esc(t('cs_due', { d: s.due_date })) : ''}</td><td>${esc(s.note || '')}</td></tr>`).join('')}</table></div>`).join('') : '')}
      ${sec('cfile_files', d.files.length ? `<div class="cffiles">${d.files.map(f => { const img = (f.mime || f.storage_path || '').match(/image|\.(jpg|jpeg|png|webp)$/i); return `<figure>${img && f.url ? `<img src="${esc(f.url)}" alt="">` : '<span class="pdf">PDF</span>'}<figcaption class="small">${esc(L.file_kind[f.kind] || '')}${f.tooth ? ' ' + esc(f.tooth) : ''} · ${esc(fD.format(new Date(f.created_at)))}</figcaption></figure>`; }).join('')}</div>` : '')}
      ${window.RafiqRad ? window.RafiqRad.caseFileHtml(rad, esc, fD) : ''}
      ${sec('cfile_lab', labs.length ? `<table class="cftable">${labs.map(x => `<tr><td>${esc(x.work)}${x.tooth ? ' · ' + esc(x.tooth) : ''}${x.shade ? ' · ' + esc(x.shade) : ''}</td><td>${esc(x.lab_name)}</td><td>${esc(x.sent_at || '')}${x.received_at ? ' → ' + esc(x.received_at) : ''}</td><td>${esc(L.lb_st[x.status] || x.status)}</td></tr>`).join('')}</table>` : '')}
      ${sec('cfile_payments', pays.length ? `<table class="cftable">${pays.slice().reverse().map(x => `<tr><td>${esc(fDT.format(new Date(x.paid_at)))}</td><td>${esc(money(x.amount, cur))}</td><td>${esc(L.py_methods[x.method] || x.method)}</td><td>${esc(x.note || '')}</td></tr>`).join('')}
        ${bal ? `<tr><th>${esc(t('py_accepted'))}</th><td>${esc(money(bal.accepted_total, cur))}</td><th>${esc(t('py_balance'))}</th><td>${esc(money(bal.balance, cur))}</td></tr>` : ''}</table>` : '')}
    </main>`;
  }
  root.innerHTML = window.RafiqPub.loading();
  load().catch(e => { root.innerHTML = window.RafiqPub.msg('', I.err(e.message) || t('err_generic')); });
})();
