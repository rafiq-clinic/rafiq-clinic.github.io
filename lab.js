// v23: المختبر والتحاليل — قائمة العمل، استلام العينات، إدخال النتائج، الاعتماد، الدليل، وطلب التحاليل من ملف المريض
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const errOf = (e) => I18.err(e && e.message) || t('err_generic');
  const ar = I18.lang === 'ar';
  const V = () => window.RafiqLabView;
  const org = () => (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || {};
  const roles = () => (org().me && org().me.roles) || [];
  const has = (...r) => roles().some(x => r.includes(x));
  const money = (n) => window.RafiqGrowth ? window.RafiqGrowth.money(n, window.RafiqGrowth.orgCur(org())) : String(n);
  const fWhen = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const tname = (x) => ar ? x.name_ar : x.name_en;
  const CATS = ['hematology', 'chemistry', 'diabetes', 'lipids', 'liver', 'kidney', 'thyroid', 'hormones', 'vitamins', 'coagulation', 'serology', 'urine', 'stool', 'microbiology', 'other'];
  const SPECS = ['blood', 'serum', 'plasma', 'urine', 'stool', 'swab', 'other'];

  const Lb = { tab: 'open', q: '', list: null, key: '', open: null, vals: {}, notes: {}, itemErr: {}, walk: null, cat: null, catAll: null, catEdit: null, catQ: '',
    msg: '', err: '', busy: false, report: null, reopen: null, cancel: null, pt: {}, ptOrder: null, ptOpen: null };

  const canResult = () => has('admin', 'lab', 'doctor');
  const canSetup = () => has('admin', 'lab');
  const canWalkin = () => has('admin', 'reception', 'lab');
  const isOn = (o) => store.orgHasLab && store.orgHasLab(o || org());

  async function loadCat(all) {
    try { if (all) Lb.catAll = await store.labCatalog(true); else Lb.cat = await store.labCatalog(false); } catch (e) { Lb.err = errOf(e); if (all) Lb.catAll = []; else Lb.cat = []; }
    rr();
  }
  async function loadList(force) {
    const k = Lb.tab + '|' + Lb.q + '|' + (org().id || '');
    if (!force && Lb.key === k) return; Lb.key = k;
    try { Lb.list = await store.labWorklist(Lb.tab, Lb.q); } catch (e) { Lb.list = []; Lb.err = errOf(e); }
    rr();
  }
  function open() { Object.assign(Lb, { list: null, key: '', msg: '', err: '', report: null, walk: null, catEdit: null }); }

  // ---------- أداة اختيار التحاليل ----------
  function picker(st) {
    if (!Lb.cat) { if (Lb.cat === null) { Lb.cat = undefined; setTimeout(() => loadCat(false), 0); } return `<p class="small muted">${esc(t('b_loading'))}</p>`; }
    const q = (st.q || '').trim().toLowerCase();
    const cats = [...new Set(Lb.cat.map(x => x.category))];
    const list = Lb.cat.filter(x => (!st.cat || x.category === st.cat) && (!q || (x.name_ar + ' ' + x.name_en + ' ' + x.code).toLowerCase().includes(q)));
    const total = Lb.cat.filter(x => st.sel.includes(x.id)).reduce((s, x) => s + (+x.price || 0), 0);
    return `<div class="lb-pick">
      <input class="tp-q" data-act="l-pq" value="${esc(st.q || '')}" placeholder="${esc(t('lx_search_tests'))}" aria-label="${esc(t('lx_search_tests'))}">
      <div class="chips filt"><button type="button" class="chip ${!st.cat ? 'sel' : ''}" data-act="l-pcat" data-v="">${esc(t('tp_lang_all'))}</button>${cats.map(c => `<button type="button" class="chip ${st.cat === c ? 'sel' : ''}" data-act="l-pcat" data-v="${c}">${esc(t('lxc_' + c))}</button>`).join('')}</div>
      <div class="lb-tests">${list.map(x => `<label class="lb-test ${st.sel.includes(x.id) ? 'sel' : ''}"><input type="checkbox" data-act="l-ptest" value="${esc(x.id)}" ${st.sel.includes(x.id) ? 'checked' : ''}><span><b>${esc(tname(x))}</b><small dir="ltr">${esc(x.code)}${x.components.length > 1 ? ' · ' + x.components.length : ''}</small></span>${x.price != null ? `<em>${esc(money(x.price))}</em>` : ''}</label>`).join('') || `<p class="small muted">${esc(t('lx_no_tests'))}</p>`}</div>
      <p class="small lb-sum">${esc(t('lx_selected', { n: st.sel.length }))}${total ? ' · ' + esc(t('lx_total')) + ': <b>' + esc(money(total)) + '</b>' : ''}</p>
    </div>`;
  }

  // ---------- صفحة المختبر ----------
  function view() {
    const o = org();
    if (!isOn(o)) return `<h1>${esc(t('lx_title'))}</h1><div class="card empty">${esc(t('lx_off'))}</div>`;
    const tabs = [['open', 'lx_tab_open'], ['done', 'lx_tab_done'], ['cancelled', 'lx_tab_cancelled']].concat(canSetup() ? [['catalog', 'lx_tab_catalog']] : []);
    const head = `<h1>${esc(t('lx_title'))}</h1>
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${Lb.tab === k}" class="${Lb.tab === k ? 'on' : ''}" data-act="l-tab" data-v="${k}">${esc(t(l))}</button>`).join('')}</div>
      ${Lb.msg ? `<p class="okmsg" role="status">${esc(Lb.msg)}</p>` : ''}${Lb.err ? `<p class="err" role="alert">${esc(Lb.err)}</p>` : ''}`;
    if (Lb.report) return head + reportView();
    if (Lb.tab === 'catalog') return head + catalogView();
    if (Lb.walk) return head + walkForm();
    if (Lb.key !== Lb.tab + '|' + Lb.q + '|' + (o.id || '')) setTimeout(() => loadList(), 0);
    const tools = `<div class="tp-tools"><input class="tp-q" data-act="l-q" value="${esc(Lb.q)}" placeholder="${esc(t('lx_search'))}" aria-label="${esc(t('lx_search'))}">
      ${canWalkin() && Lb.tab === 'open' ? `<button class="btn small ok" data-act="l-walk">+ ${esc(t('lx_walkin'))}</button>` : ''}
      <button class="btn small ghost" data-act="l-refresh">↻ ${esc(t('lx_refresh'))}</button></div>`;
    if (!Lb.list) return head + tools + `<div class="loading small"><span class="logo big"></span></div>`;
    return head + tools + (Lb.list.length ? Lb.list.map(reqCard).join('') : `<div class="card empty">${esc(t(Lb.tab === 'open' ? 'lx_empty_open' : 'lx_empty'))}</div>`);
  }

  function statusChip(r) { return `<span class="lb-st st-${esc(r.status)}">${esc(t('lxs_' + r.status))}</span>`; }
  function reqCard(r) {
    const p = r.patient || {}, openNow = Lb.open === r.id, a = V().age(p.birth_year);
    const done = r.items.filter(i => i.status === 'resulted').length, crit = r.items.some(i => i.critical), abn = r.items.some(i => i.abnormal);
    return `<section class="card lb-req${r.priority === 'urgent' ? ' urgent' : ''}${crit ? ' crit' : ''}">
      <div class="lb-rh" data-act="l-toggle" data-id="${esc(r.id)}" role="button" tabindex="0" aria-expanded="${openNow}">
        <div><b>${esc(p.name)}</b> <small class="muted">${esc([p.sex ? t(p.sex === 'f' ? 'lx_female' : 'lx_male') : '', a != null ? t('lx_age', { n: a }) : ''].filter(Boolean).join(' · '))}</small>
          <div class="small muted"><span dir="ltr">${esc(r.request_no)}</span> · ${esc(fWhen.format(new Date(r.created_at)))}${r.doctor ? ' · ' + esc(r.doctor) : ''}</div></div>
        <div class="lb-badges">${r.priority === 'urgent' ? `<span class="lb-urg">${esc(t('lx_urgent'))}</span>` : ''}${crit ? `<span class="lb-crit">${esc(t('lx_critical'))}</span>` : abn ? `<span class="lb-abn">${esc(t('lx_abnormal'))}</span>` : ''}${statusChip(r)}</div>
      </div>
      <div class="lb-tags">${r.items.map(i => `<span class="tag soft${i.status === 'resulted' ? ' done' : ''}">${esc(tname(i))}</span>`).join('')}${r.total ? `<small class="muted">${esc(money(r.total))}</small>` : ''}</div>
      ${r.note ? `<p class="small muted">📝 ${esc(r.note)}</p>` : ''}
      ${openNow ? reqBody(r) : ''}
      <div class="btnrow start lb-acts">${actions(r, done)}</div>
    </section>`;
  }
  function actions(r, done) {
    const b = [];
    if (r.status === 'requested' && canResult()) b.push(`<button class="btn small primary" data-act="l-collect" data-id="${esc(r.id)}">${esc(t('lx_collect'))}</button>`);
    if (['collected', 'in_progress'].includes(r.status) && canResult()) {
      if (Lb.open !== r.id) b.push(`<button class="btn small primary" data-act="l-toggle" data-id="${esc(r.id)}">${esc(t('lx_enter'))} (${done}/${r.items.length})</button>`);
      if (done === r.items.length) b.push(`<button class="btn small ok" data-act="l-verify" data-id="${esc(r.id)}">${esc(t('lx_verify'))}</button>`);
    }
    if (r.status === 'completed') {
      b.push(`<button class="btn small primary" data-act="l-report" data-id="${esc(r.id)}">${esc(t('lx_view_report'))}</button>`);
      b.push(`<a class="btn small wa" target="_blank" rel="noopener" href="${esc(waLink(r))}">${esc(t('lx_send_wa'))}</a>`);
      if (canSetup()) b.push(Lb.reopen === r.id ? `<span class="lb-inline"><input data-act="l-reason" placeholder="${esc(t('lx_reopen_reason'))}" maxlength="200"><button class="btn small danger" data-act="l-reopenok" data-id="${esc(r.id)}">${esc(t('lx_reopen'))}</button><button class="btn small ghost" data-act="l-x" aria-label="${esc(t('close_btn'))}">✕</button></span>` : `<button class="btn small ghost" data-act="l-reopen" data-id="${esc(r.id)}">${esc(t('lx_reopen'))}</button>`);
    }
    if (['requested', 'collected', 'in_progress'].includes(r.status) && (has('admin', 'lab', 'reception') || has('doctor'))) {
      b.push(Lb.cancel === r.id ? `<span class="lb-inline"><input data-act="l-reason" placeholder="${esc(t('lx_cancel_reason'))}" maxlength="200"><button class="btn small danger" data-act="l-cancelok" data-id="${esc(r.id)}">${esc(t('lx_cancel'))}</button><button class="btn small ghost" data-act="l-x" aria-label="${esc(t('close_btn'))}">✕</button></span>` : `<button class="btn small ghost" data-act="l-cancel" data-id="${esc(r.id)}">${esc(t('lx_cancel'))}</button>`);
    }
    if (r.status === 'cancelled' && r.cancel_reason) b.push(`<small class="muted">${esc(r.cancel_reason)}</small>`);
    if ((r.amendments || []).length) b.push(`<small class="muted">${esc(t('lx_amended', { n: r.amendments.length }))}</small>`);
    return b.join('');
  }
  function waLink(r) {
    const p = r.patient || {}, link = location.origin + location.pathname.replace(/[^/]*$/, '') + 'lab.html?t=' + r.share_token;
    const msg = t('lx_wa_msg', { name: p.name || '', org: org().name || '' }) + '\n' + link;
    let ph = String(p.phone || '').replace(/\D/g, ''); if (ph.startsWith('00')) ph = ph.slice(2); if (/^0\d{9}$/.test(ph)) ph = '966' + ph.slice(1);
    return window.RafiqChan ? window.RafiqChan.url(ph, msg) : 'https://wa.me/' + ph + '?text=' + encodeURIComponent(msg);
  }
  function reqBody(r) {
    const p = r.patient || {};
    if (r.status === 'completed' || r.status === 'cancelled' || !canResult() || r.status === 'requested') return `<div class="lb-res">${r.items.filter(i => i.status === 'resulted').map(i => `<h4>${esc(tname(i))}</h4>${V().resultsTable(i, p.sex)}`).join('') || `<p class="small muted">${esc(t(r.status === 'requested' ? 'lx_wait_sample' : 'lx_no_results'))}</p>`}</div>`;
    return r.items.map(i => {
      const vals = Lb.vals[i.id] || (Lb.vals[i.id] = Object.fromEntries(Object.entries(i.results || {}).map(([k, x]) => [k, x.v])));
      const note = Lb.notes[i.id] != null ? Lb.notes[i.id] : (i.note || '');
      return `<form class="lb-item k17" data-act="l-save" data-id="${esc(i.id)}" novalidate>
        <h4>${esc(tname(i))} <small dir="ltr" class="muted">${esc(i.code)} · ${esc(t('lxsp_' + i.specimen))}</small>${i.status === 'resulted' ? ` <span class="lb-ok">✓ ${esc(t('lx_saved_item'))}</span>` : ''}</h4>
        <div class="lb-grid">${i.components.map(c => {
          const v = vals[c.k] || '', f = store.labFlag(c, v, p.sex), ref = V().refText(c, p.sex);
          const lab = `<span>${esc(ar ? (c.na || c.n) : c.n)}${c.u ? ` <small dir="ltr">(${esc(c.u)})</small>` : ''}</span>`;
          const fl = f && f !== 'N' && f !== 'X' ? `<b class="lb-fl f-${f}">${esc(t('lxf_' + f))}</b>` : '';
          let inp;
          if ((c.t || 'num') === 'choice') inp = `<select data-act="l-val" data-item="${esc(i.id)}" data-k="${esc(c.k)}"><option value="">—</option>${(c.opts || []).map(o => `<option ${v === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
          else if (c.t === 'text') inp = `<input data-act="l-val" data-item="${esc(i.id)}" data-k="${esc(c.k)}" value="${esc(v)}" maxlength="200">`;
          else inp = `<input data-act="l-val" data-item="${esc(i.id)}" data-k="${esc(c.k)}" value="${esc(v)}" inputmode="decimal" dir="ltr" class="${f === 'X' ? 'bad' : ''}">`;
          return `<label class="lb-cell ${f && f !== 'N' ? 'f-' + f : ''}">${lab}${inp}<small class="muted" dir="ltr">${esc(ref)}</small>${fl}</label>`;
        }).join('')}</div>
        <label><span>${esc(t('lx_note'))}</span><input name="note" data-act="l-note" data-item="${esc(i.id)}" value="${esc(note)}" maxlength="500"></label>
        ${Lb.itemErr[i.id] ? `<p class="err">${esc(Lb.itemErr[i.id])}</p>` : ''}
        <button class="btn small primary" ${Lb.busy ? 'disabled' : ''}>${esc(t(i.status === 'resulted' ? 'lx_update' : 'lx_save_results'))}</button>
      </form>`;
    }).join('');
  }

  function reportView() {
    const r = Lb.report;
    return `<div class="btnrow start no-print"><button class="btn small ghost" data-act="l-report-close">${esc(t('back'))}</button><button class="btn small primary" data-act="l-print">🖨 ${esc(t('lx_print'))}</button><a class="btn small wa" target="_blank" rel="noopener" href="${esc(waLink(r))}">${esc(t('lx_send_wa'))}</a></div>
      ${V().report(r, org())}`;
  }

  function walkForm() {
    const w = Lb.walk;
    return `<form class="card stack k17" data-act="l-walk-save" novalidate><h2>${esc(t('lx_walkin'))}</h2>
      <div class="row2"><label><span>${esc(t('b_name'))} *</span><input name="name" value="${esc(w.name || '')}" maxlength="80"></label>
        <label><span>${esc(t('b_phone'))} *</span><input name="phone" type="tel" dir="ltr" inputmode="tel" value="${esc(w.phone || '')}"></label></div>
      <div class="row2"><label><span>${esc(t('lx_sex'))}</span><select name="sex"><option value="">—</option><option value="m" ${w.sex === 'm' ? 'selected' : ''}>${esc(t('lx_male'))}</option><option value="f" ${w.sex === 'f' ? 'selected' : ''}>${esc(t('lx_female'))}</option></select></label>
        <label><span>${esc(t('lx_birth_year'))}</span><input name="by" type="number" inputmode="numeric" min="1900" max="${new Date().getFullYear()}" value="${esc(w.by || '')}"></label></div>
      <p class="small muted">${esc(t('lx_sex_note'))}</p>
      ${picker(w)}
      ${prioNote(w)}
      ${w.err ? `<p class="err" role="alert">${esc(w.err)}</p>` : ''}
      <div class="btnrow start"><button class="btn primary" ${Lb.busy ? 'disabled' : ''}>${esc(Lb.busy ? t('saving') : t('lx_create'))}</button><button type="button" class="btn ghost" data-act="l-walk-x">${esc(t('dp_cancel'))}</button></div></form>`;
  }
  function prioNote(st) {
    return `<div class="row2"><label><span>${esc(t('lx_priority'))}</span><select name="priority" data-act="l-prio"><option value="routine" ${st.priority !== 'urgent' ? 'selected' : ''}>${esc(t('lx_routine'))}</option><option value="urgent" ${st.priority === 'urgent' ? 'selected' : ''}>${esc(t('lx_urgent'))}</option></select></label>
      <label><span>${esc(t('lx_clinical'))}</span><input name="note" maxlength="500" value="${esc(st.note || '')}" placeholder="${esc(t('lx_clinical_ph'))}"></label></div>`;
  }

  // ---------- الدليل ----------
  function catalogView() {
    if (Lb.catAll === null) { Lb.catAll = undefined; setTimeout(() => loadCat(true), 0); }
    if (!Lb.catAll) return `<div class="loading small"><span class="logo big"></span></div>`;
    if (Lb.catEdit) return catEditor();
    const q = Lb.catQ.trim().toLowerCase();
    const list = Lb.catAll.filter(x => !q || (x.name_ar + ' ' + x.name_en + ' ' + x.code).toLowerCase().includes(q));
    const groups = {}; list.forEach(x => (groups[x.category] = groups[x.category] || []).push(x));
    return `<p class="small muted">${esc(t('lx_cat_hint'))}</p>
      <div class="tp-tools"><input class="tp-q" data-act="l-cq" value="${esc(Lb.catQ)}" placeholder="${esc(t('lx_search_tests'))}"><button class="btn small ok" data-act="l-cnew">+ ${esc(t('lx_new_test'))}</button></div>
      ${CATS.filter(c => groups[c]).map(c => `<h3 class="dayh">${esc(t('lxc_' + c))}</h3><div class="card list">${groups[c].map(x => `<div class="kv lb-crow${x.enabled ? '' : ' off'}">
        <span><label class="chk"><input type="checkbox" data-act="l-cen" data-id="${esc(x.id)}" ${x.enabled ? 'checked' : ''}> <b>${esc(tname(x))}</b></label> <small class="muted" dir="ltr">${esc(x.code)}</small>${x.own ? ` <span class="tp-badge s-branch">${esc(t('lx_own'))}</span>` : ''}${x.custom_ranges ? ` <span class="tp-badge">${esc(t('lx_custom_ranges'))}</span>` : ''}</span>
        <span class="btnrow"><input class="lb-price" type="number" min="0" step="0.5" inputmode="decimal" data-act="l-cprice" data-id="${esc(x.id)}" value="${x.price == null ? '' : esc(x.price)}" placeholder="${esc(t('lx_price'))}" aria-label="${esc(t('lx_price'))}"><button class="btn small ghost" data-act="l-cedit" data-id="${esc(x.id)}">${esc(t(x.own ? 'cp_edit' : 'lx_edit_ranges'))}</button></span></div>`).join('')}</div>`).join('')}`;
  }
  function catEditor() {
    const e = Lb.catEdit, own = e.own || !e.id;
    return `<form class="card stack k17" data-act="l-csave" novalidate><h2>${esc(t(e.id ? (own ? 'lx_edit_test' : 'lx_edit_ranges') : 'lx_new_test'))}${e.id ? ': ' + esc(ar ? e.name_ar : e.name_en) : ''}</h2>
      ${own ? `<div class="row2"><label><span>${esc(t('lx_name_ar'))} *</span><input name="name_ar" value="${esc(e.name_ar || '')}"></label><label><span>${esc(t('lx_name_en'))} *</span><input name="name_en" dir="ltr" value="${esc(e.name_en || '')}"></label></div>
        <div class="row2"><label><span>${esc(t('lx_code'))} *</span><input name="code" dir="ltr" maxlength="20" value="${esc(e.code || '')}"></label><label><span>${esc(t('lx_tat'))}</span><input name="tat" type="number" min="1" max="720" value="${esc(e.tat_hours || 24)}"></label></div>
        <div class="row2"><label><span>${esc(t('lx_category'))}</span><select name="category">${CATS.map(c => `<option value="${c}" ${e.category === c ? 'selected' : ''}>${esc(t('lxc_' + c))}</option>`).join('')}</select></label>
        <label><span>${esc(t('lx_specimen'))}</span><select name="specimen">${SPECS.map(c => `<option value="${c}" ${e.specimen === c ? 'selected' : ''}>${esc(t('lxsp_' + c))}</option>`).join('')}</select></label></div>` : `<p class="small muted">${esc(t('lx_ranges_hint'))}</p>`}
      <label><span>${esc(t('lx_price'))}</span><input name="price" type="number" min="0" step="0.5" value="${e.price == null ? '' : esc(e.price)}"></label>
      <div class="lb-comps"><b class="small">${esc(t('lx_components'))}</b>
        <div class="lb-comp lb-comp-h small muted"><span>${esc(t('lx_comp_name'))}</span><span>${esc(t('lx_c_unit'))}</span><span>${esc(t('lx_type'))}</span><span>${esc(t('lx_low'))}</span><span>${esc(t('lx_high'))}</span><span>${esc(t('lx_low_f'))}</span><span>${esc(t('lx_high_f'))}</span><span>${esc(t('lx_crit'))}</span><span></span></div>
        ${e.components.map((c, i) => `<div class="lb-comp" data-i="${i}">
          <span><input data-ck="n" value="${esc(c.n || '')}" placeholder="Name" dir="ltr" ${own ? '' : 'readonly'}>${own ? `<input data-ck="na" value="${esc(c.na || '')}" placeholder="الاسم">` : ''}</span>
          <input data-ck="u" value="${esc(c.u || '')}" dir="ltr" ${own ? '' : 'readonly'}>
          <select data-ck="t" ${own ? '' : 'disabled'}>${['num', 'choice', 'text'].map(x => `<option value="${x}" ${(c.t || 'num') === x ? 'selected' : ''}>${esc(t('lxt_' + x))}</option>`).join('')}</select>
          ${(c.t || 'num') === 'num' ? `<input data-ck="lo" type="number" step="any" value="${esc(c.lo ?? '')}"><input data-ck="hi" type="number" step="any" value="${esc(c.hi ?? '')}"><input data-ck="lo_f" type="number" step="any" value="${esc(c.lo_f ?? '')}" title="${esc(t('lx_low_f'))}"><input data-ck="hi_f" type="number" step="any" value="${esc(c.hi_f ?? '')}" title="${esc(t('lx_high_f'))}"><span class="lb-crit2"><input data-ck="cl" type="number" step="any" value="${esc(c.cl ?? '')}" placeholder="↓"><input data-ck="ch" type="number" step="any" value="${esc(c.ch ?? '')}" placeholder="↑"></span>`
            : c.t === 'choice' ? `<input data-ck="opts" class="span3" value="${esc((c.opts || []).join(', '))}" placeholder="${esc(t('lx_opts_ph'))}" dir="ltr" ${own ? '' : 'readonly'}><input data-ck="ref" value="${esc(c.ref || '')}" placeholder="${esc(t('lx_ref_choice'))}" dir="ltr"><span></span>` : `<span class="span5"></span>`}
          ${own ? `<button type="button" class="btn small ghost" data-act="l-cdel" data-i="${i}" aria-label="${esc(t('remove'))}">✕</button>` : '<span></span>'}
        </div>`).join('')}
        ${own ? `<button type="button" class="btn small" data-act="l-cadd">+ ${esc(t('lx_add_comp'))}</button>` : ''}
        <p class="small muted">${esc(t('lx_sexnote2'))}</p></div>
      ${e.err ? `<p class="err" role="alert">${esc(e.err)}</p>` : ''}
      <div class="btnrow start"><button class="btn primary" ${Lb.busy ? 'disabled' : ''}>${esc(Lb.busy ? t('saving') : t('save'))}</button><button type="button" class="btn ghost" data-act="l-cx">${esc(t('dp_cancel'))}</button>
        ${e.id && own ? `<button type="button" class="btn ghost danger" data-act="l-cremove" data-id="${esc(e.id)}">${esc(t('dp_delete'))}</button>` : ''}
        ${e.id && !own && e.custom_ranges ? `<button type="button" class="btn ghost" data-act="l-creset" data-id="${esc(e.id)}">${esc(t('lx_reset_ranges'))}</button>` : ''}</div></form>`;
  }
  function keepCat() {
    const f = document.querySelector('form[data-act=l-csave]'); if (!f || !Lb.catEdit) return;
    const e = Lb.catEdit;
    ['name_ar', 'name_en', 'code', 'category', 'specimen'].forEach(k => { const i = f.querySelector(`[name=${k}]`); if (i) e[k] = i.value; });
    const tat = f.querySelector('[name=tat]'); if (tat) e.tat_hours = +tat.value || 24;
    const pr = f.querySelector('[name=price]'); if (pr) e.price = pr.value === '' ? null : +pr.value;
    f.querySelectorAll('.lb-comp[data-i]').forEach(row => {
      const c = e.components[+row.dataset.i]; if (!c) return;
      row.querySelectorAll('[data-ck]').forEach(i => {
        const k = i.dataset.ck, v = i.value;
        if (['lo', 'hi', 'lo_f', 'hi_f', 'cl', 'ch'].includes(k)) { if (v === '') delete c[k]; else c[k] = +v; }
        else if (k === 'opts') c.opts = v.split(',').map(x => x.trim()).filter(Boolean);
        else if (k === 'ref') { if (v.trim()) c.ref = v.trim(); else delete c.ref; }
        else c[k] = v;
      });
    });
  }

  // ---------- بطاقة ملف المريض ----------
  function patientCard(d) {
    const o = org(), p = d && d.patient; if (!p || !isOn(o)) return '';
    const st = Lb.pt[p.id];
    if (st === undefined) { Lb.pt[p.id] = null; store.labPatient(p.id).then(x => { Lb.pt[p.id] = x; rr(); }).catch(() => { Lb.pt[p.id] = []; rr(); }); }
    const canOrder = has('admin', 'doctor', 'reception', 'lab');
    const ord = Lb.ptOrder && Lb.ptOrder.pid === p.id ? Lb.ptOrder : null;
    return `<section class="card lb-pcard"><div class="shead"><h2>🧪 ${esc(t('lx_patient_title'))}</h2>${canOrder && !ord ? `<button class="btn small primary" data-act="l-porder" data-id="${esc(p.id)}">+ ${esc(t('lx_order'))}</button>` : ''}</div>
      ${ord ? `<form class="stack k17" data-act="l-porder-save" novalidate>${picker(ord)}${prioNote(ord)}${ord.err ? `<p class="err" role="alert">${esc(ord.err)}</p>` : ''}
        <div class="btnrow start"><button class="btn primary" ${Lb.busy ? 'disabled' : ''}>${esc(Lb.busy ? t('saving') : t('lx_send_lab'))}</button><button type="button" class="btn ghost" data-act="l-porder-x">${esc(t('dp_cancel'))}</button></div></form>` : ''}
      ${!st ? (st === null ? `<p class="small muted">${esc(t('b_loading'))}</p>` : '') : st.length ? `<div class="list">${st.map(r => `<div class="lb-prow">
          <div class="kv"><span><b>${esc(r.items.map(tname).join('، '))}</b> <small class="muted">${esc(fWhen.format(new Date(r.created_at)))}</small></span><span>${r.items.some(i => i.critical) ? `<span class="lb-crit">${esc(t('lx_critical'))}</span> ` : r.items.some(i => i.abnormal) && r.status === 'completed' ? `<span class="lb-abn">${esc(t('lx_abnormal'))}</span> ` : ''}${statusChip(r)}</span></div>
          ${r.status === 'completed' ? (Lb.ptOpen === r.id ? `<div class="lb-res">${r.items.map(i => `<h4>${esc(tname(i))}</h4>${V().resultsTable(i, p.sex)}`).join('')}<div class="btnrow start"><button class="btn small" data-act="l-preport" data-id="${esc(r.id)}">🖨 ${esc(t('lx_print'))}</button><button class="btn small ghost" data-act="l-pclose">${esc(t('lx_hide_results'))}</button></div></div>` : `<button class="btn small ghost" data-act="l-popen" data-id="${esc(r.id)}">${esc(t('lx_show_results'))}</button>`) : ''}
        </div>`).join('')}</div>` : `<p class="small muted">${esc(t('lx_none_patient'))}</p>`}
    </section>`;
  }

  // ---------- الأحداث ----------
  function keepForm(sel, st) { const f = document.querySelector(sel); if (!f || !st) return; ['name', 'phone', 'note'].forEach(k => { const i = f.querySelector(`[name=${k}]`); if (i) st[k] = i.value; }); const s = f.querySelector('[name=sex]'); if (s) st.sex = s.value; const b = f.querySelector('[name=by]'); if (b) st.by = b.value; const pr = f.querySelector('[name=priority]'); if (pr) st.priority = pr.value; }
  const pickState = () => Lb.walk || Lb.ptOrder;
  async function act(fn, okMsg) { Lb.busy = true; Lb.err = ''; rr(); try { await fn(); if (okMsg) Lb.msg = t(okMsg); } catch (e) { Lb.err = errOf(e); } Lb.busy = false; await loadList(true); }

  async function handle(el) {
    const a = el.dataset.act, id = el.dataset.id; Lb.msg = '';
    if (a === 'l-tab') { Lb.tab = el.dataset.v; Lb.err = ''; Lb.list = null; Lb.key = ''; Lb.open = null; Lb.catEdit = null; if (Lb.tab === 'catalog') Lb.catAll = null; return rr(); }
    if (a === 'l-refresh') { Lb.list = null; return loadList(true); }
    if (a === 'l-toggle') { Lb.open = Lb.open === id ? null : id; return rr(); }
    if (a === 'l-walk') { Lb.walk = { sel: [], q: '', cat: '', priority: 'routine' }; return rr(); }
    if (a === 'l-walk-x') { Lb.walk = null; return rr(); }
    if (a === 'l-pcat') { const s = pickState(); if (Lb.walk) keepForm('form[data-act=l-walk-save]', Lb.walk); else keepForm('form[data-act=l-porder-save]', Lb.ptOrder); s.cat = el.dataset.v; return rr(); }
    if (a === 'l-collect') return act(() => store.labCollect(id), 'lx_collected');
    if (a === 'l-verify') { await act(() => store.labVerify(id), 'lx_verified'); Lb.open = null; return rr(); }
    if (a === 'l-report') { try { Lb.report = await store.labGet(id); } catch (e) { Lb.err = errOf(e); } window.scrollTo(0, 0); return rr(); }
    if (a === 'l-report-close') { Lb.report = null; return rr(); }
    if (a === 'l-print') { document.body.classList.add('print-lab'); window.print(); setTimeout(() => document.body.classList.remove('print-lab'), 500); return; }
    if (a === 'l-reopen') { Lb.reopen = id; Lb.cancel = null; return rr(); }
    if (a === 'l-cancel') { Lb.cancel = id; Lb.reopen = null; return rr(); }
    if (a === 'l-x') { Lb.reopen = null; Lb.cancel = null; return rr(); }
    if (a === 'l-reopenok' || a === 'l-cancelok') {
      const reason = (el.parentElement.querySelector('[data-act=l-reason]') || {}).value || '';
      Lb.reopen = null; Lb.cancel = null;
      return act(() => a === 'l-reopenok' ? store.labReopen(id, reason) : store.labCancel(id, reason), a === 'l-reopenok' ? 'lx_reopened' : 'lx_cancelled');
    }
    // الدليل
    if (a === 'l-cnew') { Lb.catEdit = { own: true, code: '', name_ar: '', name_en: '', category: 'other', specimen: 'blood', tat_hours: 24, price: null, components: [{ k: 'c1', n: '', na: '', t: 'num' }] }; return rr(); }
    if (a === 'l-cedit') { const x = Lb.catAll.find(y => y.id === id); if (x) Lb.catEdit = JSON.parse(JSON.stringify(x)); return rr(); }
    if (a === 'l-cx') { Lb.catEdit = null; return rr(); }
    if (a === 'l-cadd') { keepCat(); const n = Lb.catEdit.components.length + 1; Lb.catEdit.components.push({ k: 'c' + n + Math.random().toString(36).slice(2, 4), n: '', na: '', t: 'num' }); return rr(); }
    if (a === 'l-cdel') { keepCat(); Lb.catEdit.components.splice(+el.dataset.i, 1); return rr(); }
    if (a === 'l-cremove') { Lb.busy = true; rr(); try { await store.labTestDelete(id); Lb.catEdit = null; Lb.catAll = null; Lb.cat = null; Lb.msg = t('lx_test_deleted'); } catch (e) { Lb.catEdit.err = errOf(e); } Lb.busy = false; return rr(); }
    if (a === 'l-creset') { const x = Lb.catEdit; try { await store.labTestSave({ id: x.id, price: x.price, enabled: x.enabled, components: null }); Lb.catEdit = null; Lb.catAll = null; Lb.cat = null; Lb.msg = t('saved'); } catch (e) { x.err = errOf(e); } return rr(); }
    // ملف المريض
    if (a === 'l-porder') { Lb.ptOrder = { pid: id, sel: [], q: '', cat: '', priority: 'routine' }; return rr(); }
    if (a === 'l-porder-x') { Lb.ptOrder = null; return rr(); }
    if (a === 'l-popen') { Lb.ptOpen = id; return rr(); }
    if (a === 'l-pclose') { Lb.ptOpen = null; return rr(); }
    if (a === 'l-preport') { try { const r = await store.labGet(id); Lb.tab = 'done'; window.RafiqApp.act('l-open'); Lb.report = r; window.scrollTo(0, 0); } catch (e) { Lb.err = errOf(e); } return rr(); }
  }
  document.addEventListener('change', async (e) => {
    const el = e.target; if (!el || !el.dataset || !String(el.dataset.act || '').startsWith('l-')) return;
    const a = el.dataset.act;
    if (a === 'l-ptest') { const s = pickState(); if (!s) return; if (Lb.walk) keepForm('form[data-act=l-walk-save]', Lb.walk); else keepForm('form[data-act=l-porder-save]', Lb.ptOrder); const set = new Set(s.sel); el.checked ? set.add(el.value) : set.delete(el.value); s.sel = [...set]; s.err = ''; return rr(); }
    if (a === 'l-val' && el.tagName === 'SELECT') { (Lb.vals[el.dataset.item] = Lb.vals[el.dataset.item] || {})[el.dataset.k] = el.value; return rr(); }
    if (a === 'l-cen' || a === 'l-cprice') {
      const x = (Lb.catAll || []).find(y => y.id === el.dataset.id); if (!x) return;
      const row = el.closest('.lb-crow'), en = row.querySelector('[data-act=l-cen]').checked, pv = row.querySelector('[data-act=l-cprice]').value;
      try { await store.labTestSave({ id: x.id, enabled: en, price: pv === '' ? null : +pv, components: x.own ? x.components : (x.custom_ranges ? x.components : null), code: x.code, name_ar: x.name_ar, name_en: x.name_en, category: x.category, specimen: x.specimen, tat_hours: x.tat_hours }); x.enabled = en; x.price = pv === '' ? null : +pv; Lb.cat = null; Lb.msg = t('saved'); } catch (er) { Lb.err = errOf(er); }
      return rr();
    }
    if (a === 'l-prio') { const s = pickState(); if (s) s.priority = el.value; }
    if (el.dataset.ck === 't') { keepCat(); return rr(); }
  });
  document.addEventListener('input', (e) => {
    const el = e.target; if (!el || !el.dataset) return;
    const a = el.dataset.act;
    const keepFocus = (sel) => { const pos = el.selectionStart; rr(); const n = document.querySelector(sel); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } };
    if (a === 'l-val') {
      (Lb.vals[el.dataset.item] = Lb.vals[el.dataset.item] || {})[el.dataset.k] = el.value;
      // تحديث إشارة الخانة مباشرة دون إعادة رسم الصفحة
      const cell = el.closest('.lb-cell'), r = (Lb.list || []).find(x => x.items.some(i => i.id === el.dataset.item)); if (!cell || !r) return;
      const c = r.items.find(i => i.id === el.dataset.item).components.find(x => x.k === el.dataset.k), f = store.labFlag(c, el.value, (r.patient || {}).sex);
      cell.className = 'lb-cell' + (f && f !== 'N' ? ' f-' + f : ''); el.classList.toggle('bad', f === 'X');
      let b = cell.querySelector('.lb-fl'); if (f && f !== 'N' && f !== 'X') { if (!b) { b = document.createElement('b'); cell.appendChild(b); } b.className = 'lb-fl f-' + f; b.textContent = t('lxf_' + f); } else if (b) b.remove();
      return;
    }
    if (a === 'l-note') { Lb.notes[el.dataset.item] = el.value; return; }
    if (!a && Lb.walk && el.closest('form[data-act=l-walk-save]')) { keepForm('form[data-act=l-walk-save]', Lb.walk); return; }
    if (!a && Lb.ptOrder && el.closest('form[data-act=l-porder-save]')) { keepForm('form[data-act=l-porder-save]', Lb.ptOrder); return; }
    if (a === 'l-q') { Lb.q = el.value; clearTimeout(Lb._qt); Lb._qt = setTimeout(() => loadList(), 300); return; }
    if (a === 'l-cq') { Lb.catQ = el.value; return keepFocus('[data-act=l-cq]'); }
    if (a === 'l-pq') { const s = pickState(); if (!s) return; if (Lb.walk) keepForm('form[data-act=l-walk-save]', Lb.walk); else keepForm('form[data-act=l-porder-save]', Lb.ptOrder); s.q = el.value; return keepFocus('[data-act=l-pq]'); }
  });

  async function submit(form) {
    const a = form.dataset.act;
    if (a === 'l-save') {
      const id = form.dataset.id; Lb.itemErr[id] = '';
      Lb.busy = true; rr();
      try { const x = await store.labSaveResults(id, Lb.vals[id] || {}, Lb.notes[id] != null ? Lb.notes[id] : null); Lb.msg = t(x && x.critical ? 'lx_saved_critical' : 'lx_saved'); delete Lb.notes[id]; }
      catch (e) { Lb.itemErr[id] = errOf(e); }
      Lb.busy = false; return loadList(true);
    }
    if (a === 'l-walk-save') {
      const w = Lb.walk; keepForm('form[data-act=l-walk-save]', w); w.err = '';
      if (String(w.name || '').trim().length < 2) { w.err = t('lx_err_name'); return rr(); }
      if (String(w.phone || '').replace(/\D/g, '').length < 8) { w.err = t('lx_err_phone'); return rr(); }
      if (!w.sel.length) { w.err = t('lx_err_tests'); return rr(); }
      Lb.busy = true; rr();
      try { await store.labWalkin({ name: w.name, phone: w.phone, sex: w.sex || null, birth_year: w.by || null, tests: w.sel, priority: w.priority, note: w.note }); Lb.walk = null; Lb.msg = t('lx_created'); Lb.tab = 'open'; }
      catch (e) { w.err = errOf(e); }
      Lb.busy = false; return loadList(true);
    }
    if (a === 'l-porder-save') {
      const s = Lb.ptOrder; keepForm('form[data-act=l-porder-save]', s); s.err = '';
      if (!s.sel.length) { s.err = t('lx_err_tests'); return rr(); }
      Lb.busy = true; rr();
      try { await store.labCreate(s.pid, s.sel, s.priority, s.note); const pid = s.pid; Lb.ptOrder = null; Lb.pt[pid] = await store.labPatient(pid); Lb.key = ''; }
      catch (e) { s.err = errOf(e); }
      Lb.busy = false; return rr();
    }
    if (a === 'l-csave') {
      keepCat(); const e = Lb.catEdit; e.err = '';
      const own = e.own || !e.id;
      if (own) {
        if (String(e.name_ar || '').trim().length < 2 || String(e.name_en || '').trim().length < 2) { e.err = t('lx_err_tname'); return rr(); }
        if (!/^[A-Za-z0-9_.\-]{1,20}$/.test(e.code || '')) { e.err = t('lx_err_code'); return rr(); }
        e.components = e.components.filter(c => String(c.n || c.na || '').trim());
        if (!e.components.length) { e.components = [{ k: 'c1', n: '', na: '', t: 'num' }]; e.err = t('lx_err_comps'); return rr(); }
        e.components.forEach((c, i) => { if (!c.n) c.n = c.na; c.k = (String(c.k || '').toLowerCase().replace(/[^a-z0-9_]/g, '') || 'c' + (i + 1)).slice(0, 20); if (c.t !== 'choice') { delete c.opts; } if (c.t === 'choice' && !(c.opts || []).length) c.opts = ['Negative', 'Positive']; });
        const ks = e.components.map(c => c.k); if (new Set(ks).size !== ks.length) e.components.forEach((c, i) => { c.k = 'c' + (i + 1); });
      }
      for (const c of e.components) { if (c.lo != null && c.hi != null && c.lo > c.hi) { e.err = t('lx_err_range', { n: c.n }); return rr(); } }
      Lb.busy = true; rr();
      try { await store.labTestSave({ ...e, components: e.components }); Lb.catEdit = null; Lb.catAll = null; Lb.cat = null; Lb.msg = t('saved'); }
      catch (x) { e.err = errOf(x); }
      Lb.busy = false; return rr();
    }
  }

  window.RafiqLab = { view, open, handle, submit, patientCard, isOn, state: Lb };
})();
