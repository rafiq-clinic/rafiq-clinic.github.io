// ميزات v16 للطاقم: حظر المريض، الباقة المجانية، الإحالات، الاستيراد والتصدير، صفحة العيادة، نسب الأطباء،
// قائمة الانتظار، الوصفات والتقارير، المتابعة بعد الإجراء، المخزون، لوحة الأداء، إعدادات المنصة
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const tIn = (lang, k, v) => { const X = I18.pack(lang || 'ar'); let s = X[k] != null ? X[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fDate = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const fShort = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short' });
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const phoneOf = (p) => window.RafiqPatients && window.RafiqPatients.intlPhone ? window.RafiqPatients.intlPhone(p) : String(p || '').replace(/\D/g, '');
  const wa = (phone, text) => window.RafiqChan.url(phone, text);
  const waShare = (text) => 'https://wa.me/?text=' + encodeURIComponent(text);
  const first = (n) => String(n || '').trim().split(/\s+/)[0];
  const roles = (org) => (org && org.me && org.me.roles) || [];
  const isDoc = (o) => roles(o).includes('doctor'), isAdmin = (o) => roles(o).includes('admin'), isRec = (o) => roles(o).includes('reception');
  const isDental = (o) => (o.departments || []).some(d => d.specialty === 'dental');
  const money = (n, c) => (window.RafiqGrowth ? window.RafiqGrowth.money(n, c) : String(n));
  const orgCur = (o) => (window.RafiqGrowth ? window.RafiqGrowth.orgCur(o) : 'SAR');
  const today = () => store.localDate(new Date());
  const addDays = (n) => store.localDate(new Date(Date.now() + n * 864e5));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const LANGS = { ar: 'العربية', en: 'English' };

  const X = {
    view: null, err: '', busy: '', msg: '', ask: '',
    dash: { loaded: false, usage: null, ref: null },
    f: { pid: null, docs: null, fus: null, docOpen: null, rx: null, fuOpen: false, blockOpen: false, docLang: I18.lang },
    wl: null, wlOpen: false, fub: null, fubOpen: false,
    inv: null, invEdit: null, kpi: { period: 'month', data: null }, com: null,
    imp: null, adm: { limit: null, refs: null }
  };

  // ================= لوحة التحكم: الباقة المجانية والإحالات =================
  function loadDash(org) {
    if (X.dash.loaded) return; X.dash.loaded = true;
    Promise.all([store.planUsage().catch(() => null), isAdmin(org) ? store.myReferrals().catch(() => null) : null])
      .then(([u, r]) => { X.dash.usage = u; X.dash.ref = r; rr(); });
  }
  function dashExtras(org) {
    if (!isAdmin(org)) return '';
    loadDash(org);
    const u = X.dash.usage, r = X.dash.ref;
    let out = '';
    if (u && u.plan === 'free') {
      const pct = Math.min(100, Math.round(u.used / Math.max(1, u.limit) * 100));
      out += `<div class="card freecard ${u.used >= u.limit ? 'full' : ''}"><div class="cnhead"><b>${esc(t('fr_title'))}</b><span class="pill">${esc(t('plan_free'))}</span></div>
        <p class="small">${esc(t('fr_usage', { used: u.used, limit: u.limit }))}</p><div class="meter"><i style="width:${pct}%"></i></div>
        <p class="small muted">${esc(u.used >= u.limit ? t('fr_full') : t('fr_hint'))}</p></div>`;
    }
    if (r && r.code) {
      const link = base() + 'index.html?ref=' + encodeURIComponent(r.code);
      out += `<div class="card refcard"><h2>🎁 ${esc(t('rf_title'))}</h2><p class="small">${esc(t('rf_hint'))}</p>
        <div class="refprog" aria-label="${esc(t('rf_prog', { n: r.paid || 0 }))}"><div class="refbar"><i style="width:${Math.min(100, (r.paid || 0) * 10)}%"></i></div><div class="refbar y"><i style="width:${Math.min(100, r.paid || 0)}%"></i></div><small class="muted">${esc(t('rf_prog', { n: r.paid || 0 }))}</small></div>
        <div class="linkrow"><code dir="ltr">${esc(link)}</code><button class="btn small" data-act="copy" data-v="${esc(link)}">${esc(t('copy'))}</button></div>
        ${window.RafiqChan && window.RafiqChan.share ? window.RafiqChan.share(t('rf_msg', { link }), link, { copy: false }) : `<div class="btnrow start"><a class="btn small wa" href="${esc(waShare(t('rf_msg', { link })))}" target="_blank" rel="noopener">${esc(t('rf_share'))}</a></div>`}
        <p class="small muted">${esc(t('rf_count', { n: r.count || 0, p: r.paid || 0 }))}</p></div>`;
    }
    return out;
  }
  function modules(org) {
    const out = [['box', 'm_inventory', 'inventory']];
    if (isAdmin(org)) out.push(['chart', 'm_kpi', 'kpi']);
    return out;
  }

  // ================= الإعدادات: صفحة العيادة، الاستيراد، التصدير =================
  // v45: البطاقات موزعة على تبويبات الإعدادات (tab: general | comm | security | data | addons؛ بدون tab = الكل)
  function settingsExtra(org, tab) {
    if (!isAdmin(org)) return '';
    const page = base() + 'clinic.html?s=' + org.booking_slug;
    const imp = X.imp;
    const P = {};
    P.addons = window.RafiqAddons ? window.RafiqAddons.addonsCard(org) : '';
    P.comm = window.RafiqLink ? window.RafiqLink.numbersCard(org, 'org') : '';
    P.security = window.RafiqExtra ? window.RafiqExtra.settingsBlock(org) : '';
    const logoUrl = org.logo_path && store.logoUrl ? store.logoUrl(org.logo_path) : '';
    P.general = (store.orgLogoSet ? `<section class="card stack logocard">
        <h2>${esc(t('lg2_title'))}</h2><p class="small muted">${esc(t('lg2_hint'))}</p>
        <div class="logorow">${logoUrl ? `<img class="orglogo" src="${esc(logoUrl)}" alt="">` : `<span class="logo big" aria-hidden="true"></span>`}
          <label class="btn small upbtn">${esc(t(logoUrl ? 'lg2_change' : 'lg2_pick'))}<input type="file" accept="image/png,image/jpeg,image/webp" data-act="x-logofile" hidden></label>
          ${logoUrl ? `<button type="button" class="btn small ghost danger" data-act="x-logodel">${esc(t('lg2_remove'))}</button>` : ''}</div>
        ${X.busy === 'logo' ? `<p class="small muted" role="status">${esc(t('saving'))}</p>` : ''}${X.logoErr ? `<p class="err" role="alert">${esc(X.logoErr)}</p>` : ''}
      </section>` : '') + `<form data-act="x-clinic" class="card stack" novalidate>
        <h2>${esc(t('cp_title'))}</h2><p class="small muted">${esc(t('cp_hint'))}</p>
        <div class="linkrow"><code dir="ltr">${esc(page)}</code><a class="btn small" href="${esc(page)}" target="_blank" rel="noopener">${esc(t('open'))}</a></div>
        <label class="field"><span>${esc(t('cp_phone'))}</span><input name="public_phone" type="tel" dir="ltr" maxlength="30" value="${esc(org.public_phone || '')}"></label>
        <label class="field"><span>${esc(t('cp_address'))}</span><input name="address" maxlength="200" value="${esc(org.address || '')}"></label>
        <label class="field"><span>${esc(t('cp_maps'))}</span><input name="maps_url" type="url" dir="ltr" maxlength="500" placeholder="https://maps.app.goo.gl/..." value="${esc(org.maps_url || '')}"></label>
        <label class="field"><span>${esc(t('cp_about'))}</span><textarea name="about" rows="3" maxlength="800">${esc(org.about || '')}</textarea></label>
        ${X.err && X.busy !== 'imp' ? `<p class="err" role="alert">${esc(X.err)}</p>` : ''}
        <button class="btn primary" ${X.busy === 'cp' ? 'disabled' : ''}>${esc(X.busy === 'cp' ? t('saving') : X.msg === 'cp' ? t('saved') + ' ✓' : t('save'))}</button>
      </form>` + (window.RafiqBoard ? window.RafiqBoard.depCard(org) : '') + (window.RafiqCompany ? window.RafiqCompany.convertCard(org) : '');
    P.data = `<section class="card stack">
        <h2>${esc(t('im_title'))}</h2><p class="small muted">${esc(t('im_hint'))}</p>
        <label class="btn small upbtn">${esc(t('im_pick'))}<input type="file" accept=".csv,.txt,.xlsx,.xls" data-act="x-impfile" hidden></label>
        ${imp && imp.rows ? `<p class="small"><b>${esc(t('im_found', { n: imp.rows.length }))}</b> · ${esc(t('im_cols', { c: imp.cols }))}</p>
          <div class="impprev">${imp.rows.slice(0, 3).map(r => `<div>${esc(r.name)} · <span dir="ltr">${esc(r.phone)}</span></div>`).join('')}</div>
          <button class="btn primary" data-act="x-impgo" ${X.busy === 'imp' ? 'disabled' : ''}>${esc(X.busy === 'imp' ? t('saving') : t('im_go', { n: imp.rows.length }))}</button>` : ''}
        ${imp && imp.result ? `<p class="note small">${esc(t('im_done', imp.result))}</p>` : ''}
        ${imp && imp.err ? `<p class="err">${esc(imp.err)}</p>` : ''}
      </section>
      <section class="card stack">
        <h2>${esc(t('ex2_title'))}</h2><p class="small muted">${esc(t('ex2_hint'))}</p>
        <div class="btnrow start"><button class="btn small" data-act="x-expjson" ${X.busy === 'exp' ? 'disabled' : ''}>${esc(X.busy === 'exp' ? t('loading') : t('ex2_json'))}</button>
          <button class="btn small" data-act="x-expcsv">${esc(t('ex2_csv'))}</button></div>
      </section>`;
    return tab ? (P[tab] || '') : P.addons + P.general + P.comm + P.security + P.data;
  }
  // v46: الشعار يُصغَّر إلى 512 بكسل كحد أقصى ويُحفظ PNG قبل الرفع
  async function saveLogo(file, org, rr) {
    X.logoErr = '';
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) { X.logoErr = t('lg2_bad'); return rr(); }
    X.busy = 'logo'; rr();
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
      const k = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(img.src);
      const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
      if (!blob || blob.size > 500 * 1024) throw new Error('big');
      org.logo_path = await store.orgLogoSet(org.id, blob);
      if (store.dropOrgCache) store.dropOrgCache();
    } catch (e) { X.logoErr = t('lg2_err'); }
    X.busy = ''; rr();
  }
  // قراءة ملف CSV / Excel
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    const firstLine = text.split(/\r?\n/)[0] || '';
    const d = (firstLine.match(/\t/g) || []).length > (firstLine.match(/,/g) || []).length ? '\t' : (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === d) { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(c => String(c).trim()));
  }
  function loadXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = () => res(window.XLSX); s.onerror = rej; document.head.appendChild(s); });
  }
  const H = { name: /^(name|full ?name|patient|الاسم|اسم المريض|الإسم|اسم)$/i, phone: /^(phone|mobile|tel|telephone|cell|الجوال|رقم الجوال|الهاتف|رقم الهاتف|جوال|هاتف|الموبايل)$/i, birth_year: /^(birth ?year|year|yob|سنة الميلاد|الميلاد)$/i, sex: /^(sex|gender|الجنس|النوع)$/i };
  function mapRows(grid) {
    if (!grid.length) return { rows: [], cols: '' };
    const head = grid[0].map(c => String(c || '').trim());
    const idx = {}; head.forEach((h, i) => { for (const k in H) if (idx[k] == null && H[k].test(h)) idx[k] = i; });
    let body = grid;
    if (idx.name != null || idx.phone != null) body = grid.slice(1);
    else { // بدون عناوين: نخمن عمود الجوال بالأرقام والاسم بالنص
      const sample = grid.slice(0, 20);
      const scoreP = head.map((_, i) => sample.filter(r => /^\+?[\d\s-]{8,16}$/.test(String(r[i] || '').trim())).length);
      idx.phone = scoreP.indexOf(Math.max(...scoreP));
      idx.name = head.findIndex((_, i) => i !== idx.phone && sample.some(r => /[^\d\s+-]/.test(String(r[i] || ''))));
    }
    const rows = body.map(r => ({ name: String(r[idx.name] || '').trim(), phone: String(r[idx.phone] || '').trim(), birth_year: idx.birth_year != null ? String(r[idx.birth_year] || '').trim() : '', sex: idx.sex != null ? String(r[idx.sex] || '').trim() : '' }))
      .filter(r => r.name || r.phone);
    const cols = Object.keys(idx).filter(k => idx[k] != null && idx[k] >= 0).map(k => t('im_col_' + k)).join(L.sep);
    return { rows, cols };
  }
  async function readImport(file) {
    X.imp = { rows: null }; rr();
    try {
      let grid;
      if (/\.xlsx?$/i.test(file.name)) { const XL = await loadXLSX(); const wb = XL.read(await file.arrayBuffer(), { type: 'array' }); grid = XL.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false }); }
      else grid = parseCSV(await file.text());
      const m = mapRows(grid);
      if (!m.rows.length) X.imp = { err: t('im_empty') }; else if (m.rows.length > 20000) X.imp = { err: t('im_big') }; else X.imp = m;
    } catch (e) { X.imp = { err: t('im_bad') }; }
    rr();
  }
  function download(name, text, type) {
    const b = new Blob([text], { type }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ================= نسب الأطباء =================
  function commissionField(m, org) {
    if (!isAdmin(org) || !(m.roles || []).includes('doctor')) return '';
    return `<label class="field inline small comm"><span>${esc(t('cm_pct'))}</span><input type="number" min="0" max="100" step="0.5" inputmode="decimal" dir="ltr" data-act="x-comm" data-id="${esc(m.user_id)}" value="${esc(m.commission_pct == null ? '' : m.commission_pct)}" placeholder="—"><span>%</span></label>`;
  }
  async function loadCommission(from, to, org) { if (!isAdmin(org)) { X.com = null; return; } try { X.com = await store.commissionReport(from, to); } catch (e) { X.com = null; } }
  function commissionView(org) {
    if (!isAdmin(org) || !X.com || !X.com.length) return '';
    const cur = orgCur(org);
    return `<section class="card"><h2>${esc(t('cm_title'))}</h2>
      <table class="ktable"><thead><tr><th>${esc(t('role_doctor'))}</th><th>${esc(t('cm_collected'))}</th><th>%</th><th>${esc(t('cm_due'))}</th></tr></thead><tbody>
      ${X.com.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(money(r.collected, cur))}</td><td>${r.pct == null ? '—' : esc(r.pct)}</td><td><b>${esc(money(r.due, cur))}</b></td></tr>`).join('')}</tbody></table>
      <p class="small muted">${esc(t('cm_hint'))}</p></section>`;
  }

  // ================= ملف المريض: الحظر، الوصفات والتقارير، المتابعة =================
  async function loadFile(pid) {
    Object.assign(X.f, { pid, docs: null, fus: null, docOpen: null, rx: null, fuOpen: false, blockOpen: false });
    const [d, f] = await Promise.all([store.listDocs(pid).catch(() => []), store.listFollowups(pid).catch(() => [])]);
    if (X.f.pid !== pid) return; X.f.docs = d; X.f.fus = f; rr();
  }
  function blockCard(d, org) {
    const p = d.patient, can = isAdmin(org) || isRec(org);
    if (p.blocked_at) return `<section class="card blockcard"><b>⛔ ${esc(t('bk_on'))}</b>
      <p class="small">${p.blocked_reason ? esc(p.blocked_reason) + ' · ' : ''}${esc(fDate.format(new Date(p.blocked_at)))}</p>
      ${can ? `<button class="btn small" data-act="x-unblock" data-id="${esc(p.id)}">${esc(t('bk_unblock'))}</button>` : ''}</section>`;
    if (!can) return '';
    if (!X.f.blockOpen) return `<button class="btn link small danger blockbtn" data-act="x-block-open">${esc(t('bk_btn'))}</button>`;
    return `<form data-act="x-block" data-id="${esc(p.id)}" class="card stack blockform"><b>${esc(t('bk_btn'))}</b><p class="small muted">${esc(t('bk_hint'))}</p>
      <label class="field"><span>${esc(t('bk_reason'))}</span><input name="reason" maxlength="300"></label>
      <div class="btnrow"><button class="btn small danger">${esc(t('bk_confirm'))}</button><button type="button" class="btn small" data-act="x-block-close">${esc(t('back'))}</button></div></form>`;
  }
  // تنبيه الحساسية وتداخل الأدوية
  const GROUPS = {
    penicillin: ['penicillin', 'بنسلين', 'بنيسلين', 'amoxi', 'اموكس', 'أموكس', 'augmentin', 'اوجمنتين', 'أوجمنتين', 'ampicillin', 'امبيسلين', 'clavul', 'cloxacillin', 'flucloxacillin'],
    nsaid: ['ibuprofen', 'ايبوبروفين', 'بروفين', 'brufen', 'diclofenac', 'ديكلوفيناك', 'voltaren', 'فولتارين', 'cataflam', 'كتافلام', 'naproxen', 'نابروكسين', 'aspirin', 'اسبرين', 'أسبرين', 'ketorolac', 'mefenamic', 'ponstan', 'بونستان', 'celecoxib', 'nsaid', 'مسكنات'],
    sulfa: ['sulfa', 'سلفا', 'sulfamethoxazole', 'septrin', 'bactrim'],
    macrolide: ['azithro', 'ازيثرو', 'أزيثرو', 'zithromax', 'clarithro', 'erythro'],
    lincosamide: ['clinda', 'كليندا', 'dalacin'],
    metronidazole: ['metronidazole', 'flagyl', 'فلاجيل', 'ميترونيدازول'],
    paracetamol: ['paracetamol', 'باراسيتامول', 'panadol', 'بنادول', 'acetaminophen', 'adol', 'أدول', 'ادول']
  };
  const groupOf = (s) => { s = String(s || '').toLowerCase(); return Object.keys(GROUPS).filter(g => GROUPS[g].some(w => s.includes(w))); };
  function alertsFor(d) {
    const h = (d.intakes || []).find(i => i.answers && i.answers.history); const x = h ? h.answers.history : {};
    return { allergy: !!x.allergy, allergyText: x.allergy_text || '', thinners: !!x.blood_thinners, pregnant: !!x.pregnant };
  }
  function rxWarnings(d, items) {
    const a = alertsFor(d), out = [], ag = groupOf(a.allergyText);
    for (const it of items) {
      if (!it.drug) continue; const dg = groupOf(it.drug);
      if (ag.length && dg.some(g => ag.includes(g))) out.push(t('rx_w_allergy', { drug: it.drug, a: a.allergyText }));
      if (a.thinners && dg.includes('nsaid')) out.push(t('rx_w_thinner', { drug: it.drug }));
    }
    if (a.allergy && !ag.length && items.some(i => i.drug)) out.push(t('rx_w_allergy_gen', { a: a.allergyText || '—' }));
    if (a.pregnant && items.some(i => i.drug)) out.push(t('rx_w_preg'));
    return Array.from(new Set(out));
  }
  const DRUGS = ['Amoxicillin 500 mg', 'Amoxicillin/Clavulanate 625 mg', 'Amoxicillin/Clavulanate 1 g', 'Clindamycin 300 mg', 'Azithromycin 500 mg', 'Metronidazole 500 mg', 'Ibuprofen 400 mg', 'Ibuprofen 600 mg', 'Paracetamol 500 mg', 'Paracetamol 1 g', 'Diclofenac 50 mg', 'Naproxen 500 mg', 'Mefenamic acid 500 mg', 'Chlorhexidine 0.12% mouthwash', 'Benzocaine gel'];
  function docForm(d, org) {
    const k = X.f.docOpen, lg = X.f.docLang;
    const langSel = `<label class="field"><span>${esc(t('tp_lang'))}</span><select data-act="x-doclang">${Object.keys(LANGS).map(l => `<option value="${l}" ${lg === l ? 'selected' : ''}>${LANGS[l]}</option>`).join('')}</select></label>`;
    if (k === 'rx') {
      const items = X.f.rx, warns = rxWarnings(d, items);
      return `<form data-act="x-doc" class="stack note-form" novalidate>${langSel}
        <datalist id="xdrugs">${DRUGS.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
        ${items.map((it, i) => `<div class="rxrow">
          <input data-act="x-rx" data-i="${i}" data-k="drug" list="xdrugs" dir="ltr" placeholder="${esc(t('rx_drug'))}" value="${esc(it.drug)}" aria-label="${esc(t('rx_drug'))}">
          <input data-act="x-rx" data-i="${i}" data-k="dose" placeholder="${esc(t('rx_dose'))}" value="${esc(it.dose)}" aria-label="${esc(t('rx_dose'))}">
          <input data-act="x-rx" data-i="${i}" data-k="days" inputmode="numeric" dir="ltr" placeholder="${esc(t('rx_days'))}" value="${esc(it.days)}" aria-label="${esc(t('rx_days'))}">
          <button type="button" class="btn link danger small" data-act="x-rx-del" data-i="${i}" aria-label="${esc(t('tp_delete'))}">✕</button></div>`).join('')}
        <button type="button" class="btn link small" data-act="x-rx-add">${esc(t('rx_add'))}</button>
        <div id="xrxw">${warns.map(w => `<p class="warnbox">⚠ ${esc(w)}</p>`).join('')}</div>
        <label class="field"><span>${esc(t('rx_notes'))}</span><textarea name="notes" rows="2"></textarea></label>
        ${X.err ? `<p class="err" role="alert">${esc(X.err)}</p>` : ''}
        <div class="btnrow"><button class="btn primary" ${X.busy === 'doc' ? 'disabled' : ''}>${esc(X.busy === 'doc' ? t('saving') : t('dc_save'))}</button><button type="button" class="btn" data-act="x-doc-close">${esc(t('back'))}</button></div></form>`;
    }
    if (k === 'leave') return `<form data-act="x-doc" class="stack note-form" novalidate>${langSel}
        <div class="frow2"><label class="field"><span>${esc(t('lv_from'))}</span><input name="from" type="date" dir="ltr" value="${esc(today())}" required></label>
          <label class="field"><span>${esc(t('lv_days'))}</span><input name="days" type="number" min="1" max="60" inputmode="numeric" dir="ltr" value="1" required></label></div>
        <label class="field"><span>${esc(t('lv_reason'))}</span><input name="reason" maxlength="200"></label>
        <p class="small muted">${esc(t('lv_hint'))}</p>
        ${X.err ? `<p class="err" role="alert">${esc(X.err)}</p>` : ''}
        <div class="btnrow"><button class="btn primary" ${X.busy === 'doc' ? 'disabled' : ''}>${esc(X.busy === 'doc' ? t('saving') : t('dc_save'))}</button><button type="button" class="btn" data-act="x-doc-close">${esc(t('back'))}</button></div></form>`;
    return `<form data-act="x-doc" class="stack note-form" novalidate>${langSel}
        <label class="field"><span>${esc(t('rp_text'))}</span><textarea name="text" rows="6" maxlength="5000" required></textarea></label>
        ${X.err ? `<p class="err" role="alert">${esc(X.err)}</p>` : ''}
        <div class="btnrow"><button class="btn primary" ${X.busy === 'doc' ? 'disabled' : ''}>${esc(X.busy === 'doc' ? t('saving') : t('dc_save'))}</button><button type="button" class="btn" data-act="x-doc-close">${esc(t('back'))}</button></div></form>`;
  }
  function docsView(d, org) {
    const ds = X.f.docs;
    return `<section class="card" id="x-docs"><div class="shead"><h2>${esc(t('dc_title'))}</h2></div>
      ${!X.f.docOpen ? `<div class="btnrow start">${['rx', 'report', 'leave'].map(k => `<button class="btn small" data-act="x-doc-open" data-v="${k}">+ ${esc(t('dc_' + k))}</button>`).join('')}</div>` : docForm(d, org)}
      ${ds === null ? '' : ds.length ? ds.map(x => `<div class="payrow"><div><b>${esc(t('dc_' + x.kind))}</b> <small class="muted" dir="ltr">${esc(x.doc_no)}</small><small class="muted">${esc(fDate.format(new Date(x.created_at)))}${x.kind === 'rx' && x.content.items ? ' · ' + esc(x.content.items.map(i => i.drug).join(L.sep)) : ''}</small></div>
          <a class="btn small" href="doc-print.html?id=${encodeURIComponent(x.id)}&lang=${esc(x.lang || 'ar')}" target="_blank" rel="noopener">${esc(t('cn_print'))}</a></div>`).join('') : (!X.f.docOpen ? `<p class="muted small">${esc(t('dc_none'))}</p>` : '')}
    </section>`;
  }
  const FU_TPL = { extraction: [1, 3], implant: [1, 3, 7], rct: [1, 3], surgery: [1, 2, 7], other: [1] };
  function fuStatus(f) {
    if (f.answered_at) { const a = f.answers || {}; return `<span class="pill ${f.flagged ? 'bad' : 'ok'}">${esc(f.flagged ? t('fu_flag') : t('fu_ok'))}</span><small class="muted">${esc(t('fu_ans', { p: a.pain, b: a.bleeding ? t('yes') : t('no'), s: L.fu_sw[a.swelling] || '' }))}${a.note ? ' · «' + esc(a.note) + '»' : ''}</small>`; }
    if (f.sent_at) return `<span class="pill wait">${esc(t('fu_sent'))}</span>`;
    return `<span class="pill">${esc(f.due_date <= today() ? t('fu_due_now') : t('fu_due', { d: fShort.format(new Date(f.due_date + 'T12:00:00')) }))}</span>`;
  }
  function fuMsg(f, name, org) { return t('wa_followup', { name: first(name), title: f.title, org: org.name, link: base() + 'followup.html?t=' + encodeURIComponent(f.token) }); }
  function followupsView(d, org) {
    const fs = X.f.fus;
    return `<section class="card" id="x-fu"><div class="shead"><h2>${esc(t('fu_title'))}</h2>${!X.f.fuOpen ? `<button class="btn link small" data-act="x-fu-open">${esc(t('fu_new'))}</button>` : ''}</div>
      <p class="small muted">${esc(t('fu_hint'))}</p>
      ${X.f.fuOpen ? `<form data-act="x-fu" class="stack note-form" novalidate>
        <label class="field"><span>${esc(t('fu_after'))}</span><select name="tpl" data-act="x-futpl">${Object.keys(FU_TPL).map(k => `<option value="${k}">${esc(L.fu_tpls[k])}</option>`).join('')}</select></label>
        <label class="field"><span>${esc(t('fu_name'))}</span><input name="title" maxlength="120" value="${esc(L.fu_tpls.extraction)}"></label>
        <label class="field"><span>${esc(t('fu_days'))}</span><input name="days" dir="ltr" value="1, 3"><small class="muted2">${esc(t('fu_days_hint'))}</small></label>
        ${X.err ? `<p class="err" role="alert">${esc(X.err)}</p>` : ''}
        <div class="btnrow"><button class="btn primary" ${X.busy === 'fu' ? 'disabled' : ''}>${esc(X.busy === 'fu' ? t('saving') : t('save'))}</button><button type="button" class="btn" data-act="x-fu-close">${esc(t('back'))}</button></div></form>` : ''}
      ${fs && fs.length ? fs.map(f => `<div class="furow ${f.flagged ? 'flag' : ''}"><div><b>${esc(f.title)}</b> <small class="muted">${esc(fShort.format(new Date(f.due_date + 'T12:00:00')))}</small><div class="fust">${fuStatus(f)}</div></div>
        ${!f.answered_at ? `<a class="btn small wa" href="${esc(wa(d.patient.phone, fuMsg(f, d.patient.full_name, org)))}" target="_blank" rel="noopener" data-act="x-fusend" data-id="${esc(f.id)}">${esc(t('rm_send'))}</a>` : ''}</div>`).join('') : ''}
    </section>`;
  }
  function medSections(d, org) { return isDoc(org) ? docsView(d, org) + followupsView(d, org) : ''; }

  // ================= المواعيد: متابعات اليوم وقائمة الانتظار =================
  function loadSched() {
    X.fub = null; X.wl = null;
    store.listFollowups(null, { upto: today() }).then(x => { X.fub = x; rr(); }).catch(() => { X.fub = []; });
    store.listWaitlist().then(x => { X.wl = x; rr(); }).catch(() => { X.wl = []; });
  }
  function followBar(org) {
    const l = X.fub || [];
    const flagged = l.filter(f => f.flagged && f.answered_at), toSend = l.filter(f => !f.answered_at);
    if (!l.length) return '';
    return `<button class="btn block fubtn ${flagged.length ? 'alert' : ''}" data-act="x-fub" aria-expanded="${X.fubOpen}">🩺 ${esc(t('fu_bar', { n: toSend.length }))}${flagged.length ? ' · ⚠ ' + esc(t('fu_bar_flag', { n: flagged.length })) : ''}</button>
      ${X.fubOpen ? `<div class="card remind">${l.map(f => `<div class="furow ${f.flagged ? 'flag' : ''}"><div><button class="linkname" data-act="x-openp" data-id="${esc(f.patient_id)}">${esc(f.patients && f.patients.full_name)}</button> <small class="muted">${esc(f.title)}</small><div class="fust">${fuStatus(f)}</div></div>
        ${!f.answered_at ? `<a class="btn small wa" href="${esc(wa(f.patients && f.patients.phone, fuMsg(f, f.patients && f.patients.full_name, org)))}" target="_blank" rel="noopener" data-act="x-fusend" data-id="${esc(f.id)}">${esc(f.sent_at ? t('rm_sent') : t('rm_send'))}</a>` : ''}</div>`).join('')}</div>` : ''}`;
  }
  function waitBadge() { const n = (X.wl || []).length; return n ? ` (${n})` : ''; }
  function waitlistView(org, doctors) {
    const l = X.wl;
    const link = base() + 'book.html?s=' + org.booking_slug;
    const docName = (id) => ((doctors || []).find(d => d.user_id === id) || {}).display_name || '';
    return `<p class="muted">${esc(t('wl_hint'))}</p>
      ${!X.wlOpen ? `<button class="btn ok block" data-act="x-wl-open">${esc(t('wl_add'))}</button>` : `<form data-act="x-wl" class="card stack" novalidate>
        <label class="field"><span>${esc(t('b_name'))}</span><input name="name" required maxlength="80"></label>
        <label class="field"><span>${esc(t('b_phone'))}</span><input name="phone" type="tel" dir="ltr" required></label>
        ${(doctors || []).length > 1 ? `<label class="field"><span>${esc(t('nb_doctor'))}</span><select name="doctor"><option value="">${esc(t('all_doctors'))}</option>${doctors.map(d => `<option value="${esc(d.user_id)}">${esc(d.display_name)}</option>`).join('')}</select></label>` : ''}
        <label class="field"><span>${esc(t('wl_note'))}</span><input name="note" maxlength="300" placeholder="${esc(t('wl_note_ph'))}"></label>
        ${X.err ? `<p class="err" role="alert">${esc(X.err)}</p>` : ''}
        <div class="btnrow"><button class="btn primary">${esc(t('save'))}</button><button type="button" class="btn" data-act="x-wl-close">${esc(t('back'))}</button></div></form>`}
      ${l === null ? `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>` : l.length ? `<div class="card list">${l.map(w => `<div class="recrow"><div><b>${esc(w.full_name)}</b><small dir="ltr" class="muted">+${esc(w.phone)}</small>
          <small class="muted">${esc(fShort.format(new Date(w.created_at)))}${w.source === 'public' ? ' · ' + esc(t('wl_public')) : ''}${w.doctor_id ? ' · ' + esc(docName(w.doctor_id)) : ''}${w.contacted_at ? ' · ' + esc(t('wl_contacted')) : ''}</small>${w.note ? `<small class="muted2">${esc(w.note)}</small>` : ''}</div>
        <div class="btnrow"><a class="btn small wa" href="${esc(wa(w.phone, t('wa_waitlist', { name: first(w.full_name), org: org.name, link })))}" target="_blank" rel="noopener" data-act="x-wlsent" data-id="${esc(w.id)}">${esc(t('wl_offer'))}</a>
          <button class="btn small ghost" data-act="x-wlclose" data-id="${esc(w.id)}">${esc(t('wl_close'))}</button></div></div>`).join('')}</div>` : `<div class="card empty">${esc(t('wl_none'))}</div>`}`;
  }

  // ================= المخزون =================
  function viewInventory(org) {
    const l = X.inv, e = X.invEdit, lim = addDays(30), td = today();
    return `<h1>${esc(t('iv_title'))}</h1>
      ${!e ? `<button class="btn ok block" data-act="x-iv-new">${esc(t('iv_add'))}</button>` : `<form data-act="x-iv" class="card stack" novalidate>
        <label class="field"><span>${esc(t('iv_name'))}</span><input name="name" required maxlength="120" value="${esc(e.name || '')}"></label>
        <div class="frow2"><label class="field"><span>${esc(t('iv_qty'))}</span><input name="qty" type="number" min="0" step="any" inputmode="decimal" dir="ltr" value="${esc(e.qty == null ? '' : e.qty)}"></label>
          <label class="field"><span>${esc(t('iv_unit'))}</span><input name="unit" maxlength="30" value="${esc(e.unit || '')}" placeholder="${esc(t('iv_unit_ph'))}"></label></div>
        <div class="frow2"><label class="field"><span>${esc(t('iv_min'))}</span><input name="min_qty" type="number" min="0" step="any" inputmode="decimal" dir="ltr" value="${esc(e.min_qty == null ? '' : e.min_qty)}"></label>
          <label class="field"><span>${esc(t('iv_exp'))}</span><input name="expiry" type="date" dir="ltr" value="${esc(e.expiry || '')}"></label></div>
        ${X.err ? `<p class="err" role="alert">${esc(X.err)}</p>` : ''}
        <div class="btnrow"><button class="btn primary">${esc(t('save'))}</button><button type="button" class="btn" data-act="x-iv-close">${esc(t('back'))}</button></div></form>`}
      ${l === null ? `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>` : l.length ? `<div class="card list">${l.map(i => {
        const low = Number(i.qty) <= Number(i.min_qty), expd = i.expiry && i.expiry < td, soon = i.expiry && !expd && i.expiry <= lim;
        return `<div class="ivrow ${low || expd ? 'warn' : ''}"><div><b>${esc(i.name)}</b><small class="muted">${esc(i.qty)} ${esc(i.unit || '')}${i.expiry ? ' · ' + esc(t('iv_exp_d', { d: fShort.format(new Date(i.expiry + 'T12:00:00')) })) : ''}</small>
          <div>${low ? `<span class="pill bad">${esc(t('iv_low'))}</span>` : ''}${expd ? `<span class="pill bad">${esc(t('iv_expired'))}</span>` : soon ? `<span class="pill wait">${esc(t('iv_soon'))}</span>` : ''}</div></div>
          <div class="ivbtns"><button class="btn small" data-act="x-iv-adj" data-id="${esc(i.id)}" data-v="-1" aria-label="-1">−</button><button class="btn small" data-act="x-iv-adj" data-id="${esc(i.id)}" data-v="1" aria-label="+1">+</button>
            <button class="btn small ghost" data-act="x-iv-edit" data-id="${esc(i.id)}">${esc(t('gp_edit'))}</button><button class="btn small link danger" data-act="x-iv-del" data-id="${esc(i.id)}">${esc(X.ask === 'iv' + i.id ? t('tp_confirm') : '✕')}</button></div></div>`;
      }).join('')}</div>` : `<div class="card empty">${esc(t('iv_none'))}</div>`}`;
  }

  // ================= لوحة الأداء =================
  function range(k) {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    if (k === 'last') return [new Date(d.getFullYear(), d.getMonth() - 1, 1), new Date(d.getFullYear(), d.getMonth(), 1)];
    if (k === '90') return [new Date(d.getTime() - 90 * 864e5), new Date(d.getTime() + 864e5)];
    return [new Date(d.getFullYear(), d.getMonth(), 1), new Date(d.getFullYear(), d.getMonth() + 1, 1)];
  }
  const pctOf = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  function viewKpi(org) {
    const k = X.kpi.data, cur = orgCur(org);
    const card = (label, val, sub, cls) => `<div class="stat ${cls || ''}"><small>${esc(label)}</small><b>${esc(val)}</b>${sub ? `<small class="muted">${esc(sub)}</small>` : ''}</div>`;
    return `<h1>${esc(t('kp_title'))}</h1>
      <div class="chips filt">${['month', 'last', '90'].map(p => `<button class="chip ${X.kpi.period === p ? 'sel' : ''}" data-act="x-kper" data-v="${p}">${esc(t('kp_' + p))}</button>`).join('')}</div>
      ${!k ? `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>` : `
      <div class="statgrid">
        ${card(t('kp_revenue'), money(k.revenue, cur), '', 'big')}
        ${card(t('kp_appts'), k.appts, t('kp_done', { n: k.done }))}
        ${card(t('kp_noshow'), pctOf(k.no_show, k.appts), String(k.no_show), Number(k.no_show) / Math.max(1, k.appts) > 0.15 ? 'bad' : '')}
        ${card(t('kp_cancel'), pctOf(k.cancelled, k.appts), String(k.cancelled))}
        ${card(t('kp_confirm'), pctOf(k.confirmed, k.appts), String(k.confirmed))}
        ${card(t('kp_new'), k.new_patients, '')}
        ${card(t('kp_accept'), pctOf(k.plans_accepted, k.plans_sent), t('kp_accept_sub', { a: k.plans_accepted, s: k.plans_sent }))}
        ${card(t('kp_accepted_value'), money(k.accepted_value, cur), '')}
        ${card(t('kp_rating'), k.rating == null ? '—' : k.rating + ' ★', '')}
      </div>
      ${(k.by_doctor || []).length ? `<section class="card"><h2>${esc(t('kp_by_doc'))}</h2><table class="ktable"><thead><tr><th>${esc(t('role_doctor'))}</th><th>${esc(t('kp_appts'))}</th><th>${esc(t('kp_noshow'))}</th><th>${esc(t('kp_revenue'))}</th></tr></thead><tbody>
        ${k.by_doctor.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.appts)} <small class="muted">(${esc(r.done)} ✓)</small></td><td>${esc(pctOf(r.no_show, r.appts))}</td><td><b>${esc(money(r.revenue, cur))}</b></td></tr>`).join('')}</tbody></table></section>` : ''}
      <p class="small muted">${esc(t('kp_hint'))}</p>`}
      ${X.err ? `<p class="err">${esc(X.err)}</p>` : ''}`;
  }
  function view(org) { if (X.view === 'inventory') return viewInventory(org); if (X.view === 'kpi') return viewKpi(org); return ''; }
  async function load(v, org) {
    X.view = v; X.err = ''; X.ask = ''; X.invEdit = null;
    try {
      if (v === 'inventory') { X.inv = null; rr(); X.inv = await store.listInventory(); }
      if (v === 'kpi') { X.kpi.data = null; rr(); const [a, b] = range(X.kpi.period); X.kpi.data = await store.orgKpis(a.toISOString(), b.toISOString()); }
    } catch (e) { X.err = I18.err(e.message) || t('err_generic'); if (v === 'inventory') X.inv = []; }
    rr();
  }

  // ================= لوحة المنصة =================
  async function loadAdmin() {
    try { const [l, r] = await Promise.all([store.getSetting('free_new_patients_month'), store.adminReferrals()]); X.adm.limit = l == null ? 30 : Number(l); X.adm.refs = r; } catch (e) { X.adm.refs = []; }
  }
  function adminExtra() {
    return `<section class="card"><h2>${esc(t('pf_title'))}</h2><p class="small muted">${esc(t('pf_hint'))}</p>
        <div class="frow2"><label class="field"><span>${esc(t('pf_limit'))}</span><input type="number" min="0" max="10000" dir="ltr" data-act="x-pflimit" value="${esc(X.adm.limit == null ? 30 : X.adm.limit)}"></label>
        <button class="btn primary" data-act="x-pfsave">${esc(X.msg === 'pf' ? t('saved') + ' ✓' : t('save'))}</button></div></section>
      <section class="card"><h2>${esc(t('pr2_title'))}</h2>
        ${X.adm.refs && X.adm.refs.length ? `<table class="ktable"><thead><tr><th>${esc(t('r_name'))}</th><th>${esc(t('pr2_count'))}</th><th>${esc(t('pr2_paid'))}</th></tr></thead><tbody>${X.adm.refs.map(r => `<tr><td>${esc(r.name)}${r.city ? ' · ' + esc(r.city) : ''}</td><td>${esc(r.count)}</td><td>${esc(r.paid)}</td></tr>`).join('')}</tbody></table>` : `<p class="muted small">${esc(t('pa_none'))}</p>`}</section>`;
  }

  // ================= الأحداث =================
  async function handle(el, ev, ctx) {
    const a = el.dataset.act, id = el.dataset.id, org = ctx.org;
    const isField = el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA';
    if (a === 'x-rx') { if (ev.type === 'click') return; X.f.rx[+el.dataset.i][el.dataset.k] = el.value; const w = document.getElementById('xrxw'); if (w && window.RafiqPatients.state.data) w.innerHTML = rxWarnings(window.RafiqPatients.state.data, X.f.rx).map(x => `<p class="warnbox">⚠ ${esc(x)}</p>`).join(''); return; }
    if (a === 'x-pflimit') { if (ev.type !== 'click') X.adm.limit = el.value; return; }
    if (a === 'x-comm') {
      if (ev.type !== 'change') return;
      const v = el.value === '' ? null : Math.max(0, Math.min(100, Number(el.value)));
      try { await store.setCommission(id, v); el.classList.add('saved'); setTimeout(() => el.classList.remove('saved'), 900); } catch (e) { alertErr(e); }
      return;
    }
    if (a === 'x-impfile') { if (ev.type === 'change' && el.files[0]) readImport(el.files[0]); return; }
    if (a === 'x-logofile') { if (ev.type === 'change' && el.files[0]) saveLogo(el.files[0], org, rr); return; }
    if (a === 'x-logodel') { if (ev.type !== 'click') return; X.busy = 'logo'; X.logoErr = ''; rr(); try { await store.orgLogoRemove(org.id); org.logo_path = null; if (store.dropOrgCache) store.dropOrgCache(); } catch (e) { X.logoErr = t('lg2_err'); } X.busy = ''; return rr(); }
    if (a === 'x-doclang') { if (ev.type === 'change') { X.f.docLang = el.value; rr(); } return; }
    if (a === 'x-futpl') {
      if (ev.type !== 'change') return;
      const f = el.form; f.title.value = L.fu_tpls[el.value]; f.days.value = FU_TPL[el.value].join(', '); return;
    }
    if (isField && ev.type === 'click') return;
    if (a === 'x-open') return ctx.go && ctx.go(el.dataset.v);
    if (a === 'x-openp') return window.RafiqApp.openPatient(id);
    // الحظر
    if (a === 'x-block-open') { X.f.blockOpen = true; return rr(); }
    if (a === 'x-block-close') { X.f.blockOpen = false; return rr(); }
    if (a === 'x-unblock') { try { await store.setPatientBlock(id, false); } catch (e) { return alertErr(e); } return reloadPatient(); }
    // الوثائق
    if (a === 'x-doc-open') { X.err = ''; X.f.docOpen = el.dataset.v; X.f.rx = [{ drug: '', dose: '', days: '' }]; return rr(); }
    if (a === 'x-doc-close') { X.f.docOpen = null; X.err = ''; return rr(); }
    if (a === 'x-rx-add') { X.f.rx.push({ drug: '', dose: '', days: '' }); return rr(); }
    if (a === 'x-rx-del') { X.f.rx.splice(+el.dataset.i, 1); if (!X.f.rx.length) X.f.rx.push({ drug: '', dose: '', days: '' }); return rr(); }
    // المتابعة
    if (a === 'x-fu-open') { X.f.fuOpen = true; X.err = ''; return rr(); }
    if (a === 'x-fu-close') { X.f.fuOpen = false; X.err = ''; return rr(); }
    if (a === 'x-fusend') { store.markFollowupSent(id).catch(() => {}); for (const l of [X.f.fus, X.fub]) { const f = (l || []).find(x => x.id === id); if (f) f.sent_at = new Date().toISOString(); } setTimeout(rr, 50); return; }
    if (a === 'x-fub') { X.fubOpen = !X.fubOpen; return rr(); }
    // قائمة الانتظار
    if (a === 'x-wl-open') { X.wlOpen = true; X.err = ''; return rr(); }
    if (a === 'x-wl-close') { X.wlOpen = false; X.err = ''; return rr(); }
    if (a === 'x-wlsent') { store.updateWaitlist(id, { contacted_at: new Date().toISOString() }).catch(() => {}); const w = (X.wl || []).find(x => x.id === id); if (w) w.contacted_at = new Date().toISOString(); setTimeout(rr, 50); return; }
    if (a === 'x-wlclose') { try { await store.updateWaitlist(id, { closed_at: new Date().toISOString() }); X.wl = (X.wl || []).filter(x => x.id !== id); } catch (e) { return alertErr(e); } return rr(); }
    // المخزون
    if (a === 'x-iv-new') { X.invEdit = {}; X.err = ''; return rr(); }
    if (a === 'x-iv-close') { X.invEdit = null; X.err = ''; return rr(); }
    if (a === 'x-iv-edit') { X.invEdit = Object.assign({}, (X.inv || []).find(i => i.id === id)); X.err = ''; rr(); window.scrollTo(0, 0); return; }
    if (a === 'x-iv-adj') { try { const q = await store.adjustInventory(id, Number(el.dataset.v)); const i = (X.inv || []).find(x => x.id === id); if (i) i.qty = q; } catch (e) { return alertErr(e); } return rr(); }
    if (a === 'x-iv-del') { if (X.ask !== 'iv' + id) { X.ask = 'iv' + id; return rr(); } X.ask = ''; try { await store.deleteInventory(id); } catch (e) { return alertErr(e); } return load('inventory', org); }
    // لوحة الأداء
    if (a === 'x-kper') { X.kpi.period = el.dataset.v; return load('kpi', org); }
    // الإعدادات
    if (a === 'x-impgo') {
      X.busy = 'imp'; rr();
      try { const r = await store.importPatients(X.imp.rows); X.imp = { result: { i: r.inserted, d: r.duplicates, b: r.invalid } }; } catch (e) { X.imp = Object.assign(X.imp || {}, { err: I18.err(e.message) }); }
      X.busy = ''; return rr();
    }
    if (a === 'x-expjson') {
      X.busy = 'exp'; rr();
      try { const d = await store.exportAll(); download('smart-clinic-export-' + today() + '.json', JSON.stringify(d, null, 1), 'application/json'); } catch (e) { alertErr(e); }
      X.busy = ''; return rr();
    }
    if (a === 'x-expcsv') {
      try {
        const d = await store.exportAll(); const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
        const rows = [['file_no', 'name', 'phone', 'birth_year', 'sex', 'created_at', 'blocked'].join(',')].concat(d.patients.map(p => [p.file_no, p.full_name, p.phone, p.birth_year, p.sex, p.created_at, p.blocked_at ? 'yes' : ''].map(q).join(',')));
        download('patients-' + today() + '.csv', '﻿' + rows.join('\r\n'), 'text/csv;charset=utf-8');
      } catch (e) { alertErr(e); }
      return;
    }
    if (a === 'x-pfsave') { try { await store.setSetting('free_new_patients_month', Math.max(0, parseInt(X.adm.limit, 10) || 0)); X.msg = 'pf'; } catch (e) { return alertErr(e); } rr(); setTimeout(() => { X.msg = ''; rr(); }, 1500); return; }
  }
  function alertErr(e) { X.err = I18.err(e && e.message) || t('err_generic'); rr(); }
  function reloadPatient() { const pid = window.RafiqPatients.state.data && window.RafiqPatients.state.data.patient.id; if (pid) window.RafiqApp.openPatient(pid); }

  async function submit(form, ctx) {
    const a = form.dataset.act, fd = new FormData(form), org = ctx.org; X.err = '';
    if (a === 'x-block') {
      try { await store.setPatientBlock(form.dataset.id, true, String(fd.get('reason') || '').trim()); } catch (e) { return alertErr(e); }
      X.f.blockOpen = false; return reloadPatient();
    }
    if (a === 'x-doc') {
      const k = X.f.docOpen; let content;
      if (k === 'rx') { const items = X.f.rx.filter(i => String(i.drug || '').trim()).map(i => ({ drug: i.drug.trim(), dose: String(i.dose || '').trim(), days: String(i.days || '').trim() })); if (!items.length) { X.err = t('err_required'); return rr(); } content = { items, notes: String(fd.get('notes') || '').trim(), warnings: rxWarnings(window.RafiqPatients.state.data, items) }; }
      else if (k === 'leave') { const days = parseInt(fd.get('days'), 10); if (!fd.get('from') || !(days >= 1 && days <= 60)) { X.err = t('err_required'); return rr(); } content = { from: fd.get('from'), days, reason: String(fd.get('reason') || '').trim() }; }
      else { const text = String(fd.get('text') || '').trim(); if (!text) { X.err = t('err_required'); return rr(); } content = { text }; }
      X.busy = 'doc'; rr();
      try { const d = await store.addDoc(X.f.pid, { kind: k, content, lang: X.f.docLang }); X.f.docOpen = null; X.f.docs = await store.listDocs(X.f.pid); if (d && d.id) window.open('doc-print.html?id=' + encodeURIComponent(d.id) + '&lang=' + X.f.docLang, '_blank'); }
      catch (e) { X.err = I18.err(e.message) || t('err_generic'); }
      X.busy = ''; return rr();
    }
    if (a === 'x-fu') {
      const title = String(fd.get('title') || '').trim(), days = String(fd.get('days') || '').split(/[,،\s]+/).map(x => parseInt(x, 10)).filter(n => n >= 0 && n <= 90);
      if (!title || !days.length) { X.err = t('err_required'); return rr(); }
      X.busy = 'fu'; rr();
      try { await store.addFollowups(X.f.pid, Array.from(new Set(days)).map(n => ({ title, due_date: addDays(n) }))); X.f.fuOpen = false; X.f.fus = await store.listFollowups(X.f.pid); }
      catch (e) { X.err = I18.err(e.message) || t('err_generic'); }
      X.busy = ''; return rr();
    }
    if (a === 'x-wl') {
      try { await store.addWaitlist({ full_name: String(fd.get('name') || ''), phone: String(fd.get('phone') || ''), doctor_id: fd.get('doctor') || null, note: String(fd.get('note') || '').trim() }); X.wlOpen = false; X.wl = await store.listWaitlist(); }
      catch (e) { X.err = I18.err(e.message) || t('err_generic'); }
      return rr();
    }
    if (a === 'x-iv') {
      try { await store.saveInventory({ id: X.invEdit && X.invEdit.id, name: fd.get('name'), qty: fd.get('qty'), unit: String(fd.get('unit') || '').trim(), min_qty: fd.get('min_qty'), expiry: fd.get('expiry') || null }); X.invEdit = null; X.inv = await store.listInventory(); }
      catch (e) { X.err = I18.err(e.message) || t('err_generic'); }
      return rr();
    }
    if (a === 'x-clinic') {
      const patch = { public_phone: String(fd.get('public_phone') || '').trim() || null, address: String(fd.get('address') || '').trim() || null, about: String(fd.get('about') || '').trim() || null, maps_url: String(fd.get('maps_url') || '').trim() || null };
      if (patch.maps_url && !/^https:\/\//.test(patch.maps_url)) { X.err = t('cp_maps_bad'); return rr(); }
      X.busy = 'cp'; X.msg = ''; rr();
      try { await store.saveOrgSettings(patch); Object.assign(org, patch); X.msg = 'cp'; } catch (e) { X.err = I18.err(e.message) || t('err_generic'); }
      X.busy = ''; return rr();
    }
  }

  window.RafiqMore = { state: X, dashExtras, modules, settingsExtra, commissionField, loadCommission, commissionView, loadFile, blockCard, medSections,
    loadSched, followBar, waitlistView, waitBadge, view, load, loadAdmin, adminExtra, handle, submit, rxWarnings };
})();
