// v36: المحاسبة — نظرة عامة، الفواتير، المصروفات، اليومية، التقارير، القواعد، الإعدادات
//      + تجميع الشركة + محرر الدول والقواعد لمدير المنصة + بطاقة الجنسية والفواتير في ملف المريض
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur, AR = I18.lang !== 'en' && L.dir === 'rtl';
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const errOf = (e) => { const m = e && e.message; if (m === 'acc_demo') return t('ac_demo_only'); return I18.err(m) || t('err_generic'); };
  const app = () => window.RafiqApp || {};
  const org = () => (app().org && app().org()) || null;
  const roles = () => ((org() || {}).me || {}).roles || [];
  const nm = (x) => x ? (AR ? (x.name_ar || x.name_en) : (x.name_en || x.name_ar)) : '';
  const nf = new Intl.NumberFormat(I18.loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pf = new Intl.NumberFormat(I18.loc, { maximumFractionDigits: 4 });
  const fD = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', year: 'numeric' });
  const fM = new Intl.DateTimeFormat(I18.loc, { month: 'short', year: 'numeric' });
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = () => iso(new Date());
  const dshow = (s) => s ? fD.format(new Date(String(s).slice(0, 10) + 'T12:00:00')) : '—';
  const money = (n, cur) => nf.format(+n || 0) + (cur ? ' ' + cur : '');
  const KINDS = ['service', 'medicine', 'equipment', 'product', 'other'];
  const METHODS = ['cash', 'card', 'transfer', 'credit', 'other'];
  const TREAT = ['standard', 'zero', 'exempt', 'borne_by_state', 'out_of_scope', 'contribution'];
  const KEYS = ['tax_output', 'tax_input', 'tax_state_receivable', 'social_payable', 'salaries_payable', 'payable'];
  const EXP_KEYS = ['expense_social', 'expense_salaries', 'expense_other'];
  const NATS = ['SA', 'EG', 'YE', 'SD', 'JO', 'SY', 'LB', 'PS', 'IQ', 'AE', 'KW', 'QA', 'BH', 'OM', 'PK', 'IN', 'BD', 'PH', 'ID', 'NP', 'LK', 'ET', 'TR', 'MA', 'TN', 'DZ', 'US', 'GB'];
  let regionName = (c) => c;
  try { const dn = new Intl.DisplayNames([I18.loc], { type: 'region' }); regionName = (c) => { try { return dn.of(c) || c; } catch (e) { return c; } }; } catch (e) {}

  const A = { orgId: null, orgName: '', boot: null, bootKey: '', tab: 'overview', period: 'month', from: '', to: '', msg: '', err: '', busy: false,
    pl: null, plKey: '', tax: null, ar: null, inv: null, invKey: '', ed: null, exp: null, expKey: '', xe: null, jr: null, jrKey: '', je: null,
    rep: 'tb', repData: null, repKey: '', ledAcc: '', re: null, acctNew: false,
    co: { period: 'month', base: 'SAR', data: null, key: '', branch: null },
    pa: { list: null, code: '', data: null, re: null, newCountry: false },
    pt: { pid: null, inv: null, ed: null, natOpen: false, msg: '', err: '' },
    z: { key: '', data: null, msg: '', err: '', env: 'sandbox', offAsk: false },
    im: { kind: 'opening', text: '', file: '', rows: null, cols: null, asOf: '', plug: false, lock: true, create: true, result: null, list: null, listKey: '' },
    yr: null, yrKey: '' };

  // ================= أدوات =================
  function range(p, from, to) {
    const d = new Date(); d.setHours(12, 0, 0, 0);
    if (p === 'custom' && from && to) return [from, to];
    if (p === 'last') return [iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), iso(new Date(d.getFullYear(), d.getMonth(), 1))];
    if (p === 'year') return [iso(new Date(d.getFullYear(), 0, 1)), iso(new Date(d.getFullYear() + 1, 0, 1))];
    if (p === 'all') return ['2000-01-01', iso(new Date(d.getFullYear() + 1, 0, 1))];
    return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), iso(new Date(d.getFullYear(), d.getMonth() + 1, 1))];
  }
  const curRange = () => range(A.period, A.from, A.to);
  const oid = () => A.orgId || (org() || {}).id;
  const cur = () => (A.boot && A.boot.currency) || 'SAR';
  const accts = () => ((A.boot || {}).accounts || []).filter(a => a.active);
  const leaf = () => accts().filter(a => a.key || a.parent_code);
  const acctName = (id) => { const a = accts().find(x => x.id === id); return a ? a.code + ' · ' + nm(a) : ''; };
  const rules = (dom) => ((A.boot || {}).rules || []).filter(r => r.domain === dom);
  const ctry = () => (A.boot || {}).country || {};
  const taxLabel = () => AR ? (ctry().tax_label_ar || t('ac_tax')) : (ctry().tax_label_en || t('ac_tax'));
  const busy = (b) => { A.busy = b; rr(); };
  const ok = (m) => { A.msg = m || t('xl_saved'); A.err = ''; };
  const fail = (e) => { A.err = errOf(e); A.msg = ''; };
  const canAcc = (o) => { o = o || org(); if (!o) return false; const r = (o.me || {}).roles || []; return r.includes('admin') || !!(o.company && (o.company.roles || []).some(x => ['owner', 'ceo', 'cfo', 'finance', 'accounting'].includes(x))); };
  const canBill = (o) => { o = o || org(); const r = ((o || {}).me || {}).roles || []; return canAcc(o) || r.includes('reception') || r.includes('doctor'); };
  function csv(name, rows) {
    const body = rows.map(r => r.map(v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8' })); a.download = name + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const csvBtn = (k) => `<button type="button" class="btn small ghost" data-act="f-csv" data-v="${k}">⬇︎ ${esc(t('ac_csv'))}</button>`;

  // ================= التحميل =================
  async function boot(force) {
    const k = oid(); if (!k) return;
    if (!force && A.bootKey === k && A.boot) return;
    A.bootKey = k;
    try { A.boot = await store.accBootstrap(k); } catch (e) { A.boot = { error: errOf(e), accounts: [], rules: [], settings: {} }; }
    rr();
  }
  function open(id, name) {
    if ((id || null) !== A.orgId) { Object.assign(A, { z: { key: '', data: null, msg: '', err: '', env: 'sandbox', offAsk: false }, boot: null, bootKey: '', pl: null, plKey: '', inv: null, invKey: '', exp: null, expKey: '', jr: null, jrKey: '', repData: null, repKey: '' }); }
    A.orgId = id || null; A.orgName = name || ''; A.msg = ''; A.err = ''; A.ed = null; A.xe = null; A.je = null; A.re = null;
    boot(true);
  }
  const lazy = (key, have, fn) => { if (have !== key) setTimeout(fn, 0); };

  // ================= الصفحة =================
  function view() {
    if (!A.boot) { if (A.bootKey !== oid()) setTimeout(() => boot(), 0); return `<h1>${esc(t('ac_title'))}</h1><div class="loading small" aria-busy="true"><span class="logo big"></span></div>`; }
    if (A.boot.error) return `<h1>${esc(t('ac_title'))}</h1><p class="err" role="alert">${esc(A.boot.error)}</p>`;
    const tabs = [['overview', 'ac_t_overview'], ['invoices', 'ac_t_invoices'], ['expenses', 'ac_t_expenses'], ['journal', 'ac_t_journal'], ['reports', 'ac_t_reports'], ['rules', 'ac_t_rules'], ['import', 'ac_t_import'], ['settings', 'ac_t_settings']];
    const s = A.boot.settings || {};
    const head = `${A.orgId ? '' : `<h1>${esc(t('ac_title'))}</h1>`}${A.orgName ? `<h2>${esc(A.orgName)}</h2>` : ''}
      <p class="muted small">${esc(nm(ctry()))} · ${esc(cur())} · ${esc(t(s.revenue_basis === 'invoice' ? 'ac_basis_invoice' : 'ac_basis_cash'))}${s.tax_registered ? ' · ' + esc(taxLabel()) + ' ✓' : ''}</p>
      ${A.boot.demo ? `<p class="note small">${esc(t('ac_demo_note'))}</p>` : ''}
      ${+A.boot.errors ? `<p class="warnbox small">⚠︎ ${esc(t('ac_post_errors', { n: A.boot.errors }))}</p>` : ''}
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${A.tab === k}" class="${A.tab === k ? 'on' : ''}" data-act="f-tab" data-v="${k}">${esc(t(l))}</button>`).join('')}</div>
      ${A.msg ? `<p class="okmsg" role="status">${esc(A.msg)}</p>` : ''}${A.err ? `<p class="err" role="alert">${esc(A.err)}</p>` : ''}`;
    let body = '';
    if (A.tab === 'invoices') body = A.ed ? invEditor(A.ed, 'f') : invList();
    else if (A.tab === 'expenses') body = A.xe ? expForm() : expList();
    else if (A.tab === 'journal') body = A.je ? jeForm() : jrList();
    else if (A.tab === 'reports') body = reports();
    else if (A.tab === 'rules') body = A.re ? ruleForm(A.re, 'branch') : rulesView();
    else if (A.tab === 'settings') body = settingsView();
    else if (A.tab === 'import') body = importView();
    else body = overview();
    return `<div class="accw">${head}${body}</div>`;
  }
  const periodChips = (act, sel, withCustom) => `<div class="chips filt">${['month', 'last', 'year', 'all'].concat(withCustom ? ['custom'] : []).map(k => `<button class="chip ${sel === k ? 'sel' : ''}" data-act="${act}" data-v="${k}">${esc(t('ac_p_' + k))}</button>`).join('')}</div>
    ${withCustom && sel === 'custom' ? `<form class="acrow" data-act="f-custom"><label class="field"><span>${esc(t('ac_from'))}</span><input type="date" name="from" value="${esc(A.from)}" required></label><label class="field"><span>${esc(t('ac_to'))}</span><input type="date" name="to" value="${esc(A.to)}" required></label><button class="btn small">${esc(t('ac_show'))}</button></form>` : ''}`;

  // ---------- نظرة عامة ----------
  function overview() {
    const [f, to] = curRange(), key = oid() + f + to;
    lazy(key, A.plKey, async () => { A.plKey = key; A.pl = null; try { const [pl, tx, ar] = await Promise.all([store.accProfitLoss(oid(), f, to), store.accTaxReturn(oid(), f, to).catch(() => null), store.accReceivables(oid()).catch(() => [])]); A.pl = pl; A.tax = tx; A.ar = ar; } catch (e) { A.pl = { error: errOf(e) }; } rr(); });
    const p = A.pl;
    const arTot = (A.ar || []).reduce((s, r) => s + Math.max(0, +r.balance || 0), 0);
    return `${periodChips('f-per', A.period, true)}
      ${!p ? `<div class="loading small"><span class="logo big"></span></div>` : p.error ? `<p class="err">${esc(p.error)}</p>` : `
      <div class="statgrid">
        <div class="stat big"><small>${esc(t('ac_revenue'))}</small><b>${esc(money(p.revenue, cur()))}</b></div>
        <div class="stat"><small>${esc(t('ac_expenses'))}</small><b>${esc(money(p.expenses, cur()))}</b></div>
        <div class="stat ${+p.profit < 0 ? 'neg' : 'pos'}"><small>${esc(t(+p.profit < 0 ? 'ac_loss' : 'ac_profit'))}</small><b>${esc(money(p.profit, cur()))}</b></div>
        <div class="stat"><small>${esc(t('ac_receivables'))}</small><b>${esc(money(arTot, cur()))}</b></div>
        ${A.tax && (A.boot.settings || {}).tax_registered ? `<div class="stat"><small>${esc(t('ac_tax_due', { tax: taxLabel() }))}</small><b>${esc(money(A.tax.net_payable, cur()))}</b></div>` : ''}
      </div>
      ${(p.months || []).length > 1 ? `<section class="card"><h2>${esc(t('ac_by_month'))}</h2><table class="ktable"><thead><tr><th>${esc(t('ac_month'))}</th><th>${esc(t('ac_revenue'))}</th><th>${esc(t('ac_expenses'))}</th><th>${esc(t('ac_profit'))}</th></tr></thead><tbody>
        ${p.months.map(m => `<tr><td>${esc(fM.format(new Date(m.month + 'T12:00:00')))}</td><td>${esc(money(m.revenue))}</td><td>${esc(money(m.expenses))}</td><td><b>${esc(money((+m.revenue || 0) - (+m.expenses || 0)))}</b></td></tr>`).join('')}</tbody></table></section>` : ''}
      ${(p.accounts || []).length ? `<section class="card"><h2>${esc(t('ac_breakdown'))}</h2>${p.accounts.map(a => `<div class="kv"><span>${esc(a.code)} · ${esc(nm(a))}</span><b class="${a.type === 'revenue' ? 'pos' : ''}">${esc(money(a.amount))}</b></div>`).join('')}</section>`
        : `<div class="card empty">${esc(t('ac_no_moves'))}</div>`}`}
      ${yearlyCard()}
      <section class="card"><h2>${esc(t('ac_quick'))}</h2><div class="btnrow wrap start">
        <button class="btn small" data-act="f-go" data-v="invoices" data-new="1">+ ${esc(t('ac_new_invoice'))}</button>
        <button class="btn small" data-act="f-go" data-v="expenses" data-new="1">+ ${esc(t('ac_new_expense'))}</button>
        <button class="btn small" data-act="f-go" data-v="reports" data-r="tax">${esc(t('ac_r_tax', { tax: taxLabel() }))}</button>
        <button class="btn small" data-act="f-go" data-v="reports" data-r="ar">${esc(t('ac_r_ar'))}</button></div></section>`;
  }

  // ---------- الفواتير ----------
  function invList() {
    const key = oid();
    lazy(key, A.invKey, async () => { A.invKey = key; A.inv = null; try { A.inv = await store.accInvoices(oid()); } catch (e) { A.inv = []; fail(e); } rr(); });
    const s = (A.boot || {}).settings || {};
    return `<div class="shead"><h2>${esc(t('ac_t_invoices'))}</h2><button class="btn small primary-s" data-act="f-inv-new">+ ${esc(t('ac_new_invoice'))}</button></div>
      ${s.revenue_basis !== 'invoice' ? `<p class="note small">${esc(t('ac_inv_cash_note'))}</p>` : ''}
      ${!A.inv ? `<div class="loading small"><span class="logo big"></span></div>` : A.inv.length ? `<div class="card list">${A.inv.map(i => `<div class="kv">
        <span><b>${esc(i.number || t('ac_draft'))}</b>${i.kind === 'credit' ? ` <span class="pill">${esc(t('ac_credit_note'))}</span>` : ''} · ${esc(i.full_name)} <small class="muted">${esc(dshow(i.issue_date || i.created_at))}</small>${+i.credited_total ? ` <small class="muted">· ${esc(t('ac_credited'))}</small>` : ''}</span>
        <span class="btnrow"><span class="pill ${i.status === 'issued' ? 'ok' : i.status === 'void' ? 'bad' : ''}">${esc(t('ac_st_' + i.status))}</span><b>${esc(money(i.total, i.currency))}</b>
        <button class="btn small ghost" data-act="f-inv-open" data-id="${esc(i.id)}">${esc(t('ac_open'))}</button></span></div>`).join('')}</div>`
        : `<div class="card empty">${esc(t('ac_no_invoices'))}</div>`}`;
  }
  const blankInv = (patient) => ({ id: null, patient: patient || null, lines: [{ description: '', kind: 'service', qty: 1, unit_price: '', discount: 0 }], note: '', search: '', results: null, saved: null });
  // ctx: 'f' (شاشة المحاسبة) أو 'fp' (ملف المريض)
  function invEditor(ed, ctx) {
    const sv = ed.saved, locked = sv && sv.status !== 'draft';
    if (locked) return invShow(sv, ctx);
    const cu = sv ? sv.currency : cur();
    return `<form class="card stack" data-act="${ctx}-inv-save" data-noguard>
      <div class="shead"><h2>${esc(sv ? t('ac_draft') : t('ac_new_invoice'))}</h2><button type="button" class="btn link small" data-act="${ctx}-inv-close" aria-label="${esc(t('close_btn'))}">✕</button></div>
      ${ed.patient ? `<div class="kv"><span>${esc(t('ac_patient'))}: <b>${esc(ed.patient.full_name)}</b>${ed.patient.nationality ? ` · <small>${esc(regionName(ed.patient.nationality))}</small>` : ''}</span>${ctx === 'f' && !sv ? `<button type="button" class="btn link small" data-act="f-inv-unpick">${esc(t('ac_change'))}</button>` : ''}</div>`
        : `<label class="field"><span>${esc(t('ac_patient'))}</span><div class="acrow"><input name="q" value="${esc(ed.search)}" placeholder="${esc(t('search_ph'))}" aria-label="${esc(t('search_ph'))}"><button type="button" class="btn small" data-act="f-inv-search">${esc(t('ac_find'))}</button></div></label>
        ${ed.results ? (ed.results.length ? `<div class="list">${ed.results.slice(0, 8).map(p => `<button type="button" class="kv acpick" data-act="f-inv-pick" data-id="${esc(p.id)}"><span>${esc(p.full_name)}</span><small dir="ltr">${esc(p.phone || '')}</small></button>`).join('')}</div>` : `<p class="small muted">${esc(t('ac_no_results'))}</p>`) : ''}`}
      <div class="aclines">${ed.lines.map((l, i) => `<div class="acline">
        <input name="d${i}" value="${esc(l.description)}" placeholder="${esc(t('ac_item'))}" aria-label="${esc(t('ac_item'))}" maxlength="200" required>
        <select name="k${i}" aria-label="${esc(t('ac_kind'))}">${KINDS.map(k => `<option value="${k}" ${l.kind === k ? 'selected' : ''}>${esc(t('ac_k_' + k))}</option>`).join('')}</select>
        <input name="q${i}" type="number" min="0.01" step="0.01" value="${esc(l.qty)}" aria-label="${esc(t('ac_qty'))}" class="acn">
        <input name="p${i}" type="number" min="0" step="0.01" value="${esc(l.unit_price)}" placeholder="${esc(t('ac_price'))}" aria-label="${esc(t('ac_price'))}" class="acn" required>
        <input name="x${i}" type="number" min="0" step="0.01" value="${esc(l.discount || '')}" placeholder="${esc(t('ac_discount'))}" aria-label="${esc(t('ac_discount'))}" class="acn">
        ${ed.lines.length > 1 ? `<button type="button" class="btn small ghost" data-act="${ctx}-inv-del" data-i="${i}" aria-label="${esc(t('remove'))}">✕</button>` : '<span></span>'}
        ${sv && sv.lines && sv.lines[i] ? `<small class="muted acltax">${esc(taxText(sv.lines[i], cu, sv))}</small>` : ''}
      </div>`).join('')}</div>
      <button type="button" class="btn link small" data-act="${ctx}-inv-add">+ ${esc(t('ac_add_line'))}</button>
      <label class="field"><span>${esc(t('ac_note'))}</span><input name="note" value="${esc(ed.note || '')}" maxlength="500"></label>
      ${taxMode(ed, sv)}
      ${sv ? totalsBox(sv) : `<p class="small muted">${esc(t('ac_tax_auto'))}</p>`}
      <div class="btnrow wrap start">
        <button class="btn primary-s" ${!ed.patient || A.busy ? 'disabled' : ''}>${esc(t(sv ? 'ac_recalc' : 'ac_save_draft'))}</button>
        ${sv ? `<button type="button" class="btn ok" data-act="${ctx}-inv-issue" ${A.busy ? 'disabled' : ''}>${esc(t('ac_issue'))}</button>
          <button type="button" class="btn ghost" data-act="${ctx}-inv-void">${esc(t('ac_delete_draft'))}</button>` : ''}
      </div></form>`;
  }
  // v71: الضريبة تُضاف على السعر أو السعر شامل لها (لكل فاتورة)، ولا ضريبة إن لم تكن المنشأة مسجلة
  const regKnown = (sv) => sv && sv.org ? !!sv.org.tax_registered : (A.boot && A.boot.settings && 'tax_registered' in A.boot.settings ? !!A.boot.settings.tax_registered : null);
  function taxMode(ed, sv) {
    const reg = regKnown(sv);
    if (reg === false) return `<p class="note small">${esc(t('ac_no_vat_unreg'))}</p>`;
    const def = sv && typeof sv.prices_incl === 'boolean' ? sv.prices_incl : (A.boot && A.boot.settings ? !!A.boot.settings.prices_include_tax : null);
    const v = typeof ed.incl === 'boolean' ? ed.incl : def;
    return `<fieldset class="taxmode"><legend class="small">${esc(t('ac_tax_mode'))}</legend>
      <label class="ckrow"><input type="radio" name="incl" value="1" ${v === true ? 'checked' : ''}> ${esc(t('ac_tm_incl'))}</label>
      <label class="ckrow"><input type="radio" name="incl" value="0" ${v === false ? 'checked' : ''}> ${esc(t('ac_tm_excl'))}</label></fieldset>`;
  }
  function taxText(l, cu, inv) {
    const tx = (l.taxes || []);
    if (!tx.length) return inv && inv.org && !inv.org.tax_registered ? t('ac_no_vat') : t('ac_no_tax_rule');
    return tx.map(x => `${nm(x)}: ${x.treatment === 'standard' || x.treatment === 'borne_by_state' ? money(x.amount, cu) : t('ac_tr_' + x.treatment)}`).join(' · ');
  }
  function totalsBox(i) {
    return `<div class="totals">
      <div class="kv"><span>${esc(t('ac_subtotal'))}</span><b>${esc(money(i.subtotal, i.currency))}</b></div>
      <div class="kv"><span>${esc(taxLabel())}</span><b>${esc(money(i.tax_total, i.currency))}</b></div>
      ${+i.state_tax ? `<div class="kv"><span>${esc(t('ac_state_tax'))}</span><b>${esc(money(i.state_tax, i.currency))}</b></div>` : ''}
      ${+i.rounding ? `<div class="kv"><span>${esc(t('ac_rounding'))}</span><b>${esc(money(i.rounding, i.currency))}</b></div>` : ''}
      <div class="kv big"><span>${esc(t('ac_total_due'))}</span><b>${esc(money(i.total, i.currency))}</b></div></div>`;
  }
  function invShow(i, ctx) {
    const taxReg = () => !!((i.org || {}).tax_registered);
    return `<section class="card" id="acinv">
      <div class="shead"><h2>${esc(i.number || t('ac_draft'))} <span class="pill ${i.status === 'issued' ? 'ok' : 'bad'}">${esc(t('ac_st_' + i.status))}</span></h2><button type="button" class="btn link small" data-act="${ctx}-inv-close" aria-label="${esc(t('close_btn'))}">✕</button></div>
      <p class="small">${i.kind === 'credit' ? `<b>${esc(t('ac_credit_note'))}</b> ${esc(t('ac_for_invoice', { n: (i.ref || {}).number || '' }))} · ${esc(i.ref_reason || '')}<br>` : ''}${esc((i.patient || {}).full_name || '')} · ${esc(dshow(i.issue_date))}${i.void_reason ? ' · ' + esc(i.void_reason) : ''}${+i.credited_total ? ' · ' + esc(t('ac_credited')) : ''}</p>
      ${i.zatca_status && i.zatca_status !== 'none' ? `<p class="small"><span class="pill ${i.zatca_status === 'reported' ? 'ok' : i.zatca_status === 'pending' ? 'wait' : 'bad'}">${esc(t('ac_z_' + i.zatca_status))}</span></p>` : ''}
      <table class="ktable"><thead><tr><th>${esc(t('ac_item'))}</th><th>${esc(t('ac_qty'))}</th><th>${esc(t('ac_net'))}</th><th>${esc(taxLabel())}</th></tr></thead><tbody>
      ${(i.lines || []).map(l => `<tr><td>${esc(l.description)} <small class="muted">${esc(t('ac_k_' + l.kind))}</small></td><td>${esc(pf.format(l.qty))}</td><td>${esc(money(l.net))}</td><td><small>${esc(taxText(l, i.currency, i))}</small></td></tr>`).join('')}</tbody></table>
      ${totalsBox(i)}
      <div class="btnrow wrap start">
        <button type="button" class="btn small" data-act="${ctx}-inv-print">🖨 ${esc(t('ac_print'))}</button>
        ${i.status === 'issued' && i.kind === 'invoice' && !(+i.credited_total) && canAcc() ? (A.voidAsk === i.id ? `<input class="acreason" data-noguard id="acvr" placeholder="${esc(t(taxReg() ? 'ac_credit_reason' : 'ac_void_reason'))}" maxlength="200"><button type="button" class="btn small danger" data-act="${ctx}-inv-${taxReg() ? 'credit' : 'void'}">${esc(t(taxReg() ? 'ac_confirm_credit' : 'ac_confirm_void'))}</button>`
          : `<button type="button" class="btn small ghost danger" data-act="${ctx}-inv-voidask">${esc(t(taxReg() ? 'ac_issue_credit' : 'ac_void'))}</button>`) : ''}
      </div></section>`;
  }
  // رمز QR للمرحلة الأولى: TLV (اسم البائع، الرقم الضريبي، الوقت، الإجمالي شامل الضريبة، الضريبة) بترميز Base64
  function tlv(vals) {
    const enc = new TextEncoder(), parts = [];
    vals.forEach((v, k) => { const b = enc.encode(String(v)); parts.push(Uint8Array.of(k + 1, b.length), b); });
    const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; parts.forEach(p => { all.set(p, o); o += p.length; });
    let s = ''; all.forEach(c => { s += String.fromCharCode(c); }); return btoa(s);
  }
  function zatcaQr(i) {
    const o = i.org || {}; if (!o.tax_registered || !o.tax_number || i.status !== 'issued' || (o.country && o.country !== 'SA')) return '';
    if (i.qr) return i.qr;   // رمز المرحلة الثانية الموقّع إن وُجد
    const vat = (+i.tax_total || 0) + (+i.state_tax || 0), tot = (+i.subtotal || 0) + vat;
    const ts = new Date(i.issued_at || (i.issue_date + 'T12:00:00')).toISOString().replace(/\.\d{3}Z$/, 'Z');
    return tlv([o.name || '', o.tax_number, ts, tot.toFixed(2), vat.toFixed(2)]);
  }
  async function printInvoice(i) {
    const o = i.org || {}, cu = i.currency;
    const q = zatcaQr(i); let qrSvg = '';
    if (q && window.RafiqQR) { try { qrSvg = await window.RafiqQR.svg(q, { label: 'ZATCA QR' }); } catch (e) { qrSvg = ''; } }
    const html = `<div class="pinv" dir="${L.dir}"><h1>${esc(o.name || '')}</h1>${o.address ? `<p>${esc(o.address)}</p>` : ''}
      ${o.tax_number ? `<p>${esc(AR ? o.tax_id_label_ar : o.tax_id_label_en)}: <b dir="ltr">${esc(o.tax_number)}</b></p>` : ''}
      ${o.cr_number ? `<p>${esc(t('ac_cr'))}: <b dir="ltr">${esc(o.cr_number)}</b></p>` : ''}
      <h2>${esc(i.kind === 'credit' ? t('ac_credit_note') : o.tax_registered ? t('ac_tax_invoice_s') : t('ac_invoice'))} ${esc(i.number || '')}</h2>
      ${i.kind === 'credit' ? `<p>${esc(t('ac_for_invoice', { n: (i.ref || {}).number || '' }))} · ${esc(t('ac_reason'))}: ${esc(i.ref_reason || '')}</p>` : ''}
      <p>${esc(t('ac_date'))}: ${esc(dshow(i.issue_date))} · ${esc(t('ac_patient'))}: ${esc((i.patient || {}).full_name || '')}</p>
      <table><thead><tr><th>${esc(t('ac_item'))}</th><th>${esc(t('ac_qty'))}</th><th>${esc(t('ac_price'))}</th><th>${esc(t('ac_discount'))}</th><th>${esc(t('ac_net'))}</th><th>${esc(AR ? o.tax_label_ar : o.tax_label_en)}</th></tr></thead><tbody>
      ${(i.lines || []).map(l => `<tr><td>${esc(l.description)}</td><td>${esc(pf.format(l.qty))}</td><td>${esc(money(l.unit_price))}</td><td>${esc(money(l.discount))}</td><td>${esc(money(l.net))}</td><td>${esc(taxText(l, cu, i))}</td></tr>`).join('')}</tbody></table>
      ${totalsBox(i)}${i.note ? `<p>${esc(i.note)}</p>` : ''}${i.status === 'void' ? `<p class="void">${esc(t('ac_st_void'))}</p>` : ''}
      ${qrSvg ? `<div class="pqr">${qrSvg}</div>` : ''}</div>`;
    let box = document.getElementById('accprint'); if (!box) { box = document.createElement('div'); box.id = 'accprint'; document.body.appendChild(box); }
    box.innerHTML = html; document.documentElement.classList.add('accprint');
    const done = () => { document.documentElement.classList.remove('accprint'); box.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); window.print(); setTimeout(done, 3000);
  }
  function readInv(form, ed) {
    if (!form) return;
    const fd = new FormData(form);
    ed.lines = ed.lines.map((l, i) => ({ description: String(fd.get('d' + i) || ''), kind: String(fd.get('k' + i) || 'service'), qty: String(fd.get('q' + i) || '1'), unit_price: String(fd.get('p' + i) || ''), discount: String(fd.get('x' + i) || '') }));
    ed.note = String(fd.get('note') || ''); if (fd.has('q')) ed.search = String(fd.get('q') || '');
    if (fd.has('incl')) ed.incl = fd.get('incl') === '1';
  }
  async function invAction(a, el, ed, setEd, after) {
    const form = el.closest('form'); if (form) readInv(form, ed);
    if (a === 'inv-add') { ed.lines.push({ description: '', kind: 'service', qty: 1, unit_price: '', discount: 0 }); return rr(); }
    if (a === 'inv-del') { ed.lines.splice(+el.dataset.i, 1); return rr(); }
    if (a === 'inv-close') { setEd(null); A.voidAsk = null; return rr(); }
    if (a === 'inv-search') { try { ed.results = await store.listPatients(ed.search); } catch (e) { ed.results = []; } return rr(); }
    if (a === 'inv-pick') { const p = (ed.results || []).find(x => x.id === el.dataset.id); ed.patient = p || null; ed.results = null; return rr(); }
    if (a === 'inv-unpick') { ed.patient = null; return rr(); }
    if (a === 'inv-print') return printInvoice(ed.saved);
    if (a === 'inv-voidask') { A.voidAsk = ed.saved.id; return rr(); }
    if (a === 'inv-issue') {
      busy(true);
      try { const s = await store.accInvoiceSave(ed.saved.org_id, ed.saved.id, ed.patient.id, ed.saved.plan_id, payloadLines(ed), ed.note, ed.incl); ed.saved = await store.accInvoiceIssue(s.id); ok(t('ac_issued_ok')); zatcaKick(ed.saved); if (window.RafiqDirty) window.RafiqDirty.clear(); after && after(); }
      catch (e) { fail(e); } return busy(false);
    }
    if (a === 'inv-credit') {
      const reason = (document.getElementById('acvr') || {}).value || '';
      busy(true);
      try { ed.saved = await store.accInvoiceCredit(ed.saved.id, reason); A.voidAsk = null; ok(t('ac_credit_ok')); zatcaKick(ed.saved); after && after(); } catch (e) { fail(e); } return busy(false);
    }
    if (a === 'inv-void') {
      const reason = (document.getElementById('acvr') || {}).value || '';
      busy(true);
      try { const r = await store.accInvoiceVoid(ed.saved.id, reason); if (r && r.deleted) setEd(null); else ed.saved = r; A.voidAsk = null; ok(); after && after(); } catch (e) { fail(e); } return busy(false);
    }
  }
  const payloadLines = (ed) => ed.lines.map(l => ({ description: l.description.trim(), kind: l.kind, qty: +l.qty || 1, unit_price: +l.unit_price || 0, discount: +l.discount || 0 }));
  async function invSave(form, ed, orgId, after) {
    readInv(form, ed);
    if (!ed.patient) return;
    busy(true);
    try { ed.saved = await store.accInvoiceSave(orgId, ed.saved && ed.saved.id, ed.patient.id, null, payloadLines(ed), ed.note, ed.incl); ok(t('ac_draft_saved')); if (window.RafiqDirty) window.RafiqDirty.clear(); after && after(); }
    catch (e) { fail(e); }
    busy(false);
  }
  async function openInvoice(id) {
    busy(true);
    try { const s = await store.accInvoiceGet(id); A.ed = { ...blankInv(s.patient ? { id: s.patient_id, ...s.patient } : null), saved: s, note: s.note || '', lines: (s.lines || []).map(l => ({ description: l.description, kind: l.kind, qty: l.qty, unit_price: l.unit_price, discount: l.discount })) }; }
    catch (e) { fail(e); }
    busy(false);
  }

  // ---------- المصروفات ----------
  function expList() {
    const [f, to] = curRange(), key = oid() + f + to;
    lazy(key, A.expKey, async () => { A.expKey = key; A.exp = null; try { A.exp = await store.accExpenses(oid(), f, to); } catch (e) { A.exp = []; fail(e); } rr(); });
    const tot = (A.exp || []).reduce((s, x) => s + (+x.total || 0), 0);
    return `${periodChips('f-per', A.period, true)}
      <div class="shead"><h2>${esc(t('ac_t_expenses'))} ${A.exp ? `<small class="muted">${esc(money(tot, cur()))}</small>` : ''}</h2><button class="btn small primary-s" data-act="f-exp-new">+ ${esc(t('ac_new_expense'))}</button></div>
      ${!A.exp ? `<div class="loading small"><span class="logo big"></span></div>` : A.exp.length ? `<div class="card list">${A.exp.map(x => `<div class="kv">
        <span><b>${esc(nm({ name_ar: x.account_name_ar, name_en: x.account_name_en }))}</b>${x.vendor ? ' · ' + esc(x.vendor) : ''} <small class="muted">${esc(dshow(x.spent_on))} · ${esc(t('ac_m_' + x.method))}</small>${x.note ? `<small class="muted"> · ${esc(x.note)}</small>` : ''}</span>
        <span class="btnrow"><b>${esc(money(x.total))}</b>${+x.tax_amount ? `<small class="muted">${esc(t('ac_incl_tax', { n: money(x.tax_amount) }))}</small>` : ''}
        <button class="btn small ghost" data-act="f-exp-edit" data-id="${esc(x.id)}">${esc(t('ac_edit'))}</button>
        <button class="btn small ghost" data-act="f-exp-del" data-id="${esc(x.id)}" aria-label="${esc(t('remove'))}">✕</button></span></div>`).join('')}</div>`
        : `<div class="card empty">${esc(t('ac_no_expenses'))}</div>`}`;
  }
  function expForm() {
    const x = A.xe, list = leaf().filter(a => a.type === 'expense' || (a.type === 'asset' && ['inventory', 'equipment'].includes(a.key)));
    const pr = rules('purchase');
    return `<form class="card stack" data-act="f-exp-save">
      <div class="shead"><h2>${esc(t(x.id ? 'ac_edit_expense' : 'ac_new_expense'))}</h2><button type="button" class="btn link small" data-act="f-exp-close" aria-label="${esc(t('close_btn'))}">✕</button></div>
      <label class="field"><span>${esc(t('ac_category'))}</span><select name="account_id" required>${list.map(a => `<option value="${esc(a.id)}" ${x.account_id === a.id ? 'selected' : ''}>${esc(a.code + ' · ' + nm(a))}</option>`).join('')}</select></label>
      <div class="acrow">
        <label class="field"><span>${esc(t('ac_amount_net'))}</span><input name="amount" type="number" min="0.01" step="0.01" value="${esc(x.amount || '')}" required></label>
        <label class="field"><span>${esc(t('ac_date'))}</span><input name="spent_on" type="date" value="${esc(x.spent_on || today())}" required></label>
      </div>
      <div class="acrow">
        <label class="field"><span>${esc(taxLabel())}</span><select name="rule_id"><option value="">${esc(t('ac_no_tax'))}</option>${pr.map(r => `<option value="${esc(r.id)}" ${x.rule_id === r.id ? 'selected' : ''}>${esc(nm(r))}</option>`).join('')}</select></label>
        <label class="field"><span>${esc(t('ac_tax_amount_opt'))}</span><input name="tax_amount" type="number" min="0" step="0.01" value="${esc(x.tax_manual || '')}" placeholder="${esc(t('ac_auto'))}"></label>
      </div>
      <label class="field"><span>${esc(t('ac_method'))}</span><select name="method">${METHODS.map(m => `<option value="${m}" ${x.method === m ? 'selected' : ''}>${esc(t('ac_m_' + m))}</option>`).join('')}</select></label>
      <div class="acrow">
        <label class="field"><span>${esc(t('ac_vendor'))}</span><input name="vendor" value="${esc(x.vendor || '')}" maxlength="120"></label>
        <label class="field"><span>${esc(t('ac_vendor_tax'))}</span><input name="vendor_tax_number" value="${esc(x.vendor_tax_number || '')}" maxlength="30" dir="ltr"></label>
      </div>
      <div class="acrow">
        <label class="field"><span>${esc(t('ac_ref'))}</span><input name="ref_no" value="${esc(x.ref_no || '')}" maxlength="40"></label>
        <label class="field"><span>${esc(t('ac_note'))}</span><input name="note" value="${esc(x.note || '')}" maxlength="300"></label>
      </div>
      <button class="btn primary" ${A.busy ? 'disabled' : ''}>${esc(t('save'))}</button></form>`;
  }

  // ---------- اليومية ----------
  function jrList() {
    const [f, to] = curRange(), key = oid() + f + to;
    lazy(key, A.jrKey, async () => { A.jrKey = key; A.jr = null; try { A.jr = await store.accJournal(oid(), f, to); } catch (e) { A.jr = []; fail(e); } rr(); });
    return `${periodChips('f-per', A.period, true)}
      <div class="shead"><h2>${esc(t('ac_t_journal'))}</h2><button class="btn small primary-s" data-act="f-je-new">+ ${esc(t('ac_manual_entry'))}</button></div>
      ${!A.jr ? `<div class="loading small"><span class="logo big"></span></div>` : A.jr.length ? A.jr.map(e => `<section class="card jentry ${e.reversed_by ? 'rev' : ''}">
        <div class="kv"><span><b>#${esc(e.no)}</b> · ${esc(dshow(e.entry_date))} · <span class="pill">${esc(t('ac_src_' + e.source))}</span> ${esc(e.memo || '')}</span>
        ${(e.source === 'manual' || e.source === 'opening') && !e.reversed_by ? `<button class="btn small ghost" data-act="f-je-rev" data-id="${esc(e.id)}">${esc(t('ac_reverse'))}</button>` : e.reversed_by ? `<small class="muted">${esc(t('ac_reversed'))}</small>` : ''}</div>
        <table class="ktable small"><tbody>${(e.lines || []).map(l => `<tr><td>${esc(l.code)} · ${esc(nm(l))}${l.note ? ` <small class="muted">${esc(l.note)}</small>` : ''}</td><td class="acn">${+l.debit ? esc(money(l.debit)) : ''}</td><td class="acn">${+l.credit ? esc(money(l.credit)) : ''}</td></tr>`).join('')}</tbody></table></section>`).join('')
        : `<div class="card empty">${esc(t('ac_no_moves'))}</div>`}`;
  }
  function jeForm() {
    const j = A.je, list = leaf();
    const d = j.lines.reduce((s, l) => s + (+l.debit || 0), 0), c = j.lines.reduce((s, l) => s + (+l.credit || 0), 0);
    return `<form class="card stack" data-act="f-je-save">
      <div class="shead"><h2>${esc(t('ac_manual_entry'))}</h2><button type="button" class="btn link small" data-act="f-je-close" aria-label="${esc(t('close_btn'))}">✕</button></div>
      <p class="small muted">${esc(t('ac_manual_hint'))}</p>
      <div class="acrow"><label class="field"><span>${esc(t('ac_date'))}</span><input type="date" name="date" value="${esc(j.date)}" required></label>
        <label class="field"><span>${esc(t('ac_memo'))}</span><input name="memo" value="${esc(j.memo)}" maxlength="300" required></label></div>
      ${j.lines.map((l, i) => `<div class="acline je">
        <select name="a${i}" aria-label="${esc(t('ac_account'))}" required><option value="">${esc(t('ac_account'))}</option>${list.map(a => `<option value="${esc(a.id)}" ${l.account_id === a.id ? 'selected' : ''}>${esc(a.code + ' · ' + nm(a))}</option>`).join('')}</select>
        <input name="d${i}" type="number" min="0" step="0.01" value="${esc(l.debit || '')}" placeholder="${esc(t('ac_debit'))}" aria-label="${esc(t('ac_debit'))}" class="acn">
        <input name="c${i}" type="number" min="0" step="0.01" value="${esc(l.credit || '')}" placeholder="${esc(t('ac_credit'))}" aria-label="${esc(t('ac_credit'))}" class="acn">
        ${j.lines.length > 2 ? `<button type="button" class="btn small ghost" data-act="f-je-del" data-i="${i}" aria-label="${esc(t('remove'))}">✕</button>` : '<span></span>'}</div>`).join('')}
      <button type="button" class="btn link small" data-act="f-je-add">+ ${esc(t('ac_add_line'))}</button>
      <div class="kv"><span>${esc(t('ac_debit'))}: <b>${esc(money(d))}</b> · ${esc(t('ac_credit'))}: <b>${esc(money(c))}</b></span>${Math.abs(d - c) > 0.004 ? `<span class="err small">${esc(t('ac_unbalanced', { n: money(Math.abs(d - c)) }))}</span>` : ''}</div>
      <button class="btn primary" ${A.busy ? 'disabled' : ''}>${esc(t('ac_post'))}</button></form>`;
  }
  function readJe(form) {
    const fd = new FormData(form), j = A.je;
    j.date = String(fd.get('date') || today()); j.memo = String(fd.get('memo') || '');
    j.lines = j.lines.map((l, i) => ({ account_id: String(fd.get('a' + i) || ''), debit: String(fd.get('d' + i) || ''), credit: String(fd.get('c' + i) || '') }));
  }

  // ---------- التقارير ----------
  function reports() {
    const [f, to] = curRange(), key = A.rep + oid() + f + to + A.ledAcc;
    const subs = [['tb', 'ac_r_tb'], ['pl', 'ac_r_pl'], ['bs', 'ac_r_bs'], ['tax', 'ac_r_tax'], ['ar', 'ac_r_ar'], ['ledger', 'ac_r_ledger']];
    lazy(key, A.repKey, async () => {
      A.repKey = key; A.repData = null;
      try {
        const o = oid();
        A.repData = A.rep === 'tb' ? await store.accTrialBalance(o, f, to) : A.rep === 'pl' ? await store.accProfitLoss(o, f, to) : A.rep === 'bs' ? await store.accBalanceSheet(o, iso(new Date(new Date(to + 'T12:00:00') - 864e5)))
          : A.rep === 'tax' ? await store.accTaxReturn(o, f, to) : A.rep === 'ar' ? await store.accReceivables(o) : (A.ledAcc ? await store.accLedger(o, A.ledAcc, f, to) : { rows: [], opening: 0, none: true });
      } catch (e) { A.repData = { error: errOf(e) }; }
      rr();
    });
    const d = A.repData;
    let body = !d ? `<div class="loading small"><span class="logo big"></span></div>` : d.error ? `<p class="err">${esc(d.error)}</p>` : '';
    if (d && !d.error) {
      if (A.rep === 'tb') {
        const tot = (k) => d.reduce((s, r) => s + (+r[k] || 0), 0);
        body = d.length ? `<div class="ovx"><table class="ktable"><thead><tr><th>${esc(t('ac_account'))}</th><th>${esc(t('ac_opening'))}</th><th>${esc(t('ac_debit'))}</th><th>${esc(t('ac_credit'))}</th><th>${esc(t('ac_closing'))}</th></tr></thead><tbody>
          ${d.map(r => `<tr><td><button class="linkname" data-act="f-led" data-id="${esc(r.id)}">${esc(r.code)} · ${esc(nm(r))}</button></td><td class="acn">${esc(money(r.opening))}</td><td class="acn">${esc(money(r.debit))}</td><td class="acn">${esc(money(r.credit))}</td><td class="acn"><b>${esc(money(r.closing))}</b></td></tr>`).join('')}
          <tr class="tot"><td>${esc(t('ac_total'))}</td><td></td><td class="acn">${esc(money(tot('debit')))}</td><td class="acn">${esc(money(tot('credit')))}</td><td class="acn">${esc(money(tot('closing')))}</td></tr></tbody></table></div>
          <p class="small muted">${esc(t(Math.abs(tot('closing')) < 0.01 ? 'ac_tb_ok' : 'ac_tb_bad'))}</p>` : `<div class="card empty">${esc(t('ac_no_moves'))}</div>`;
      } else if (A.rep === 'pl') {
        const sec = (ty) => (d.accounts || []).filter(a => a.type === ty).map(a => `<div class="kv"><span>${esc(a.code)} · ${esc(nm(a))}</span><b>${esc(money(a.amount))}</b></div>`).join('');
        body = `<section class="card"><h3>${esc(t('ac_revenue'))}</h3>${sec('revenue') || `<p class="muted small">—</p>`}<div class="kv tot"><span>${esc(t('ac_total'))}</span><b>${esc(money(d.revenue))}</b></div></section>
          <section class="card"><h3>${esc(t('ac_expenses'))}</h3>${sec('expense') || `<p class="muted small">—</p>`}<div class="kv tot"><span>${esc(t('ac_total'))}</span><b>${esc(money(d.expenses))}</b></div></section>
          <section class="card"><div class="kv big"><span>${esc(t(+d.profit < 0 ? 'ac_loss' : 'ac_profit'))}</span><b>${esc(money(d.profit, d.currency))}</b></div></section>`;
      } else if (A.rep === 'bs') {
        const sec = (ty) => (d.accounts || []).filter(a => a.type === ty);
        const sum = (ty) => sec(ty).reduce((s, a) => s + (+a.balance || 0), 0);
        const rows = (ty) => sec(ty).map(a => `<div class="kv"><span>${esc(a.code)} · ${esc(nm(a))}</span><b>${esc(money(a.balance))}</b></div>`).join('');
        const eq = sum('equity') + (+d.retained_earnings || 0);
        body = `<p class="small muted">${esc(t('ac_as_of', { d: dshow(d.as_of) }))}</p>
          <section class="card"><h3>${esc(t('ac_assets'))}</h3>${rows('asset') || '—'}<div class="kv tot"><span>${esc(t('ac_total'))}</span><b>${esc(money(sum('asset')))}</b></div></section>
          <section class="card"><h3>${esc(t('ac_liabilities'))}</h3>${rows('liability') || '—'}<div class="kv tot"><span>${esc(t('ac_total'))}</span><b>${esc(money(sum('liability')))}</b></div></section>
          <section class="card"><h3>${esc(t('ac_equity'))}</h3>${rows('equity')}<div class="kv"><span>${esc(t('ac_earnings'))}</span><b>${esc(money(d.retained_earnings))}</b></div><div class="kv tot"><span>${esc(t('ac_total'))}</span><b>${esc(money(eq))}</b></div></section>
          <p class="small ${Math.abs(sum('asset') - sum('liability') - eq) < 0.01 ? 'muted' : 'err'}">${esc(t(Math.abs(sum('asset') - sum('liability') - eq) < 0.01 ? 'ac_bs_ok' : 'ac_bs_bad'))}</p>`;
      } else if (A.rep === 'tax') {
        body = `<div class="statgrid"><div class="stat"><small>${esc(t('ac_output_tax'))}</small><b>${esc(money(d.output_tax))}</b></div><div class="stat"><small>${esc(t('ac_input_tax'))}</small><b>${esc(money(d.input_tax))}</b></div>
            <div class="stat big"><small>${esc(t('ac_net_payable'))}</small><b>${esc(money(d.net_payable, d.currency))}</b></div>${+d.state_borne ? `<div class="stat"><small>${esc(t('ac_state_tax'))}</small><b>${esc(money(d.state_borne))}</b></div>` : ''}</div>
          <section class="card"><table class="ktable"><thead><tr><th>${esc(t('ac_rule'))}</th><th>${esc(t('ac_base'))}</th><th>${esc(taxLabel())}</th></tr></thead><tbody>
          ${(d.lines || []).map(l => `<tr><td>${esc(nm(l))} <small class="muted">${esc(t('ac_dom_' + l.domain))} · ${esc(t('ac_tr_' + l.treatment))}</small></td><td class="acn">${esc(money(l.base))}</td><td class="acn">${esc(money(l.tax))}</td></tr>`).join('')}
          ${(d.zero_exempt || []).map(l => `<tr><td>${esc(nm(l))} <small class="muted">${esc(t('ac_tr_' + l.treatment))}</small></td><td class="acn">${esc(money(l.base))}</td><td class="acn">0</td></tr>`).join('')}
          </tbody></table></section><p class="small muted">${esc(t('ac_tax_disclaimer'))}</p>`;
      } else if (A.rep === 'ar') {
        body = d.length ? `<div class="card list">${d.map(r => `<div class="kv"><span><button class="linkname" data-act="f-openp" data-id="${esc(r.id)}">${esc(r.full_name)}</button> <small class="muted" dir="ltr">${esc(r.phone || '')}</small><small class="muted"> · ${esc(t('ac_last_paid', { d: dshow(r.last_paid) }))}</small></span><b class="${+r.balance < 0 ? 'pos' : ''}">${esc(money(r.balance))}${+r.balance < 0 ? ' ' + esc(t('ac_advance')) : ''}</b></div>`).join('')}</div>`
          : `<div class="card empty">${esc(t('ac_no_ar'))}</div>`;
      } else {
        let bal = +d.opening || 0;
        body = `<label class="field"><span>${esc(t('ac_account'))}</span><select data-act="f-ledsel" data-noguard><option value="">—</option>${leaf().map(a => `<option value="${esc(a.id)}" ${A.ledAcc === a.id ? 'selected' : ''}>${esc(a.code + ' · ' + nm(a))}</option>`).join('')}</select></label>
          ${d.none ? '' : `<div class="ovx"><table class="ktable"><thead><tr><th>${esc(t('ac_date'))}</th><th>${esc(t('ac_memo'))}</th><th>${esc(t('ac_debit'))}</th><th>${esc(t('ac_credit'))}</th><th>${esc(t('ac_balance'))}</th></tr></thead><tbody>
          <tr><td></td><td>${esc(t('ac_opening'))}</td><td></td><td></td><td class="acn">${esc(money(bal))}</td></tr>
          ${(d.rows || []).map(r => { bal += (+r.debit || 0) - (+r.credit || 0); return `<tr><td>${esc(dshow(r.entry_date))}</td><td>#${esc(r.no)} ${esc(r.memo || '')}${r.patient ? ' · ' + esc(r.patient) : ''}</td><td class="acn">${+r.debit ? esc(money(r.debit)) : ''}</td><td class="acn">${+r.credit ? esc(money(r.credit)) : ''}</td><td class="acn">${esc(money(bal))}</td></tr>`; }).join('')}
          </tbody></table></div>`}`;
      }
    }
    return `<div class="chips filt">${subs.map(([k, l]) => `<button class="chip ${A.rep === k ? 'sel' : ''}" data-act="f-rep" data-v="${k}">${esc(t(l, { tax: taxLabel() }))}</button>`).join('')}</div>
      ${A.rep !== 'ar' ? periodChips('f-per', A.period, true) : ''}
      <div class="btnrow start">${d && !d.error && A.rep !== 'ledger' ? csvBtn(A.rep) : ''}</div>${body}`;
  }
  function exportCsv(k) {
    const d = A.repData; if (!d) return;
    const [f, to] = curRange(), n = 'accounting-' + k + '-' + f + '_' + to;
    if (k === 'tb') return csv(n, [['code', 'account', 'opening', 'debit', 'credit', 'closing']].concat(d.map(r => [r.code, nm(r), r.opening, r.debit, r.credit, r.closing])));
    if (k === 'pl') return csv(n, [['code', 'account', 'type', 'amount']].concat((d.accounts || []).map(a => [a.code, nm(a), a.type, a.amount])).concat([[], ['', 'profit', '', d.profit]]));
    if (k === 'bs') return csv(n, [['code', 'account', 'type', 'balance']].concat((d.accounts || []).map(a => [a.code, nm(a), a.type, a.balance])).concat([['', 'earnings', 'equity', d.retained_earnings]]));
    if (k === 'tax') return csv(n, [['domain', 'rule', 'treatment', 'rate', 'base', 'tax']].concat((d.lines || []).map(l => [l.domain, nm(l), l.treatment, l.rate, l.base, l.tax])).concat((d.zero_exempt || []).map(l => ['sales', nm(l), l.treatment, 0, l.base, 0])).concat([[], ['', 'output', '', '', '', d.output_tax], ['', 'input', '', '', '', d.input_tax], ['', 'net', '', '', '', d.net_payable]]));
    if (k === 'ar') return csv(n, [['patient', 'phone', 'invoiced', 'paid', 'balance', 'last_paid']].concat(d.map(r => [r.full_name, r.phone, r.invoiced, r.paid, r.balance, r.last_paid])));
  }

  // ---------- القواعد ----------
  const condText = (r) => [r.cond_citizen === true ? t('ac_c_citizen', { c: AR ? (ctry().citizen_label_ar || t('ac_citizen')) : (ctry().citizen_label_en || t('ac_citizen')) }) : r.cond_citizen === false ? t('ac_c_noncitizen') : '',
    r.cond_id_verified ? t('ac_c_idv') : '', (r.cond_kinds || []).length ? r.cond_kinds.map(k => t('ac_k_' + k)).join('/') : '', r.cond_track ? t('ac_c_track', { v: r.cond_track }) : '',
    r.wage_ceiling ? t('ac_c_ceiling', { n: nf.format(r.wage_ceiling) }) : ''].filter(Boolean).join(' · ');
  function ruleRow(r, act, canEdit) {
    return `<div class="kv rrow"><span><b>${esc(nm(r))}</b> <span class="pill">${esc(pf.format(r.rate))}%</span> <small class="muted">${esc(t('ac_tr_' + r.treatment))}${r.domain === 'payroll' ? ' · ' + esc(t('ac_party_' + r.party)) : ''}</small>
        <small class="muted d">${esc(condText(r) || t('ac_c_all'))} · ${esc(t('ac_from_d', { d: r.effective_from }))}${r.effective_to ? ' → ' + esc(r.effective_to) : ''}${r.org_id ? ' · ' + esc(t('ac_branch_rule')) : ''}${r.active === false ? ' · ' + esc(t('ac_inactive')) : ''}</small>
        ${r.reference ? `<small class="muted d">${esc(r.reference)}</small>` : ''}</span>
      ${canEdit ? `<span class="btnrow"><button class="btn small ghost" data-act="${act}-edit" data-id="${esc(r.id)}">${esc(t(r.org_id || act === 'f-pa-rule' ? 'ac_edit' : 'ac_override'))}</button>${(r.org_id || act === 'f-pa-rule') ? `<button class="btn small ghost" data-act="${act}-del" data-id="${esc(r.id)}" aria-label="${esc(t('remove'))}">✕</button>` : ''}</span>` : ''}</div>`;
  }
  function rulesView() {
    const sec = (dom) => `<section class="card"><h2>${esc(t('ac_dom_' + dom))}</h2>${rules(dom).length ? rules(dom).map(r => ruleRow(r, 'f-rule', true)).join('') : `<p class="muted small">${esc(t('ac_no_rules'))}</p>`}</section>`;
    return `<p class="small muted">${esc(t('ac_rules_hint', { c: nm(ctry()) }))}</p>
      <div class="btnrow start"><button class="btn small" data-act="f-rule-new">+ ${esc(t('ac_branch_rule_new'))}</button></div>
      ${sec('sales')}${sec('purchase')}${sec('payroll')}`;
  }
  // scope: branch (قاعدة الفرع) أو country (مدير المنصة)
  function ruleForm(r, scope) {
    const dom = r.domain || 'sales', parties = dom === 'sales' ? ['customer'] : dom === 'purchase' ? ['vendor'] : ['employee', 'employer'];
    const tri = (n, v) => `<select name="${n}"><option value="" ${v == null ? 'selected' : ''}>${esc(t('ac_any'))}</option><option value="true" ${v === true ? 'selected' : ''}>${esc(t('yes'))}</option><option value="false" ${v === false ? 'selected' : ''}>${esc(t('no'))}</option></select>`;
    const pre = scope === 'country' ? 'f-pa' : 'f';
    return `<form class="card stack" data-act="${pre}-rule-save">
      <div class="shead"><h2>${esc(t(r.id ? 'ac_edit_rule' : 'ac_new_rule'))}</h2><button type="button" class="btn link small" data-act="${pre}-rule-close" aria-label="${esc(t('close_btn'))}">✕</button></div>
      ${scope === 'branch' && !r.id ? `<p class="small muted">${esc(t('ac_override_hint'))}</p>` : ''}
      <div class="acrow">
        <label class="field"><span>${esc(t('ac_r_code'))}</span><input name="code" value="${esc(r.code || '')}" pattern="[A-Za-z0-9_]{2,40}" dir="ltr" required ${r.id ? 'readonly' : ''}></label>
        <label class="field"><span>${esc(t('ac_r_domain'))}</span><select name="domain" data-act="${pre}-rule-dom" ${r.id ? 'disabled' : ''}>${['sales', 'purchase', 'payroll'].map(d => `<option value="${d}" ${dom === d ? 'selected' : ''}>${esc(t('ac_dom_' + d))}</option>`).join('')}</select></label>
      </div>
      <div class="acrow">
        <label class="field"><span>${esc(t('ac_name_ar'))}</span><input name="name_ar" value="${esc(r.name_ar || '')}" required maxlength="80"></label>
        <label class="field"><span>${esc(t('ac_name_en'))}</span><input name="name_en" value="${esc(r.name_en || '')}" maxlength="80" dir="ltr"></label>
      </div>
      <div class="acrow">
        <label class="field"><span>${esc(t('ac_r_party'))}</span><select name="party">${parties.map(p => `<option value="${p}" ${r.party === p ? 'selected' : ''}>${esc(t('ac_party_' + p))}</option>`).join('')}</select></label>
        <label class="field"><span>${esc(t('ac_r_treatment'))}</span><select name="treatment">${TREAT.filter(x => dom === 'payroll' ? x === 'contribution' : x !== 'contribution').map(x => `<option value="${x}" ${r.treatment === x ? 'selected' : ''}>${esc(t('ac_tr_' + x))}</option>`).join('')}</select></label>
        <label class="field"><span>${esc(t('ac_r_rate'))}</span><input name="rate" type="number" min="0" max="100" step="0.0001" value="${esc(r.rate == null ? '' : r.rate)}" required></label>
      </div>
      <fieldset class="acfs"><legend>${esc(t('ac_r_conditions'))}</legend>
        <div class="acrow">
          <label class="field"><span>${esc(t('ac_r_citizen'))}</span>${tri('cond_citizen', r.cond_citizen)}</label>
          ${dom === 'sales' ? `<label class="field"><span>${esc(t('ac_r_idv'))}</span>${tri('cond_id_verified', r.cond_id_verified)}</label>` : ''}
          ${dom === 'payroll' ? `<label class="field"><span>${esc(t('ac_r_track'))}</span><input name="cond_track" value="${esc(r.cond_track || '')}" placeholder="default / new" dir="ltr" maxlength="20"></label>` : ''}
        </div>
        ${dom !== 'payroll' ? `<div class="chips">${KINDS.map(k => `<label class="chip ck"><input type="checkbox" name="kind_${k}" ${(r.cond_kinds || []).includes(k) ? 'checked' : ''}> ${esc(t('ac_k_' + k))}</label>`).join('')}</div><p class="small muted">${esc(t('ac_r_kinds_hint'))}</p>` : ''}
        ${dom === 'payroll' ? `<div class="acrow"><label class="field"><span>${esc(t('ac_r_base'))}</span><select name="base">${['basic_housing', 'basic', 'gross'].map(b => `<option value="${b}" ${r.base === b ? 'selected' : ''}>${esc(t('ac_base_' + b))}</option>`).join('')}</select></label>
          <label class="field"><span>${esc(t('ac_r_ceiling'))}</span><input name="wage_ceiling" type="number" min="0" step="0.01" value="${esc(r.wage_ceiling || '')}"></label></div>` : ''}
      </fieldset>
      <details class="acadv"><summary>${esc(t('ac_advanced'))}</summary>
        <div class="acrow">
          <label class="field"><span>${esc(t('ac_r_grp'))}</span><input name="grp" value="${esc(r.grp || (dom === 'payroll' ? '' : 'VAT'))}" dir="ltr" maxlength="30"></label>
          <label class="field"><span>${esc(t('ac_r_priority'))}</span><input name="priority" type="number" step="1" value="${esc(r.priority == null ? 100 : r.priority)}"></label>
        </div>
        <div class="acrow">
          <label class="field"><span>${esc(t('ac_r_account'))}</span><select name="account_key">${KEYS.map(k => `<option value="${k}" ${(r.account_key || (dom === 'payroll' ? 'social_payable' : dom === 'purchase' ? 'tax_input' : 'tax_output')) === k ? 'selected' : ''}>${esc(t('ac_key_' + k))}</option>`).join('')}</select></label>
          ${dom === 'payroll' ? `<label class="field"><span>${esc(t('ac_r_expense'))}</span><select name="expense_key"><option value="">—</option>${EXP_KEYS.map(k => `<option value="${k}" ${r.expense_key === k ? 'selected' : ''}>${esc(t('ac_key_' + k))}</option>`).join('')}</select></label>` : ''}
        </div>
        <p class="small muted">${esc(t('ac_r_grp_hint'))}</p>
      </details>
      <div class="acrow">
        <label class="field"><span>${esc(t('ac_r_from'))}</span><input name="effective_from" type="date" value="${esc(r.effective_from && r.effective_from !== '2000-01-01' ? r.effective_from : '')}"></label>
        <label class="field"><span>${esc(t('ac_r_to'))}</span><input name="effective_to" type="date" value="${esc(r.effective_to || '')}"></label>
      </div>
      <label class="field"><span>${esc(t('ac_r_ref'))}</span><input name="reference" value="${esc(r.reference || '')}" maxlength="300"></label>
      <label class="ckrow"><input type="checkbox" name="active" ${r.active === false ? '' : 'checked'}> ${esc(t('ac_r_active'))}</label>
      ${r.id ? `<p class="small muted">${esc(t('ac_r_version_hint'))}</p>` : ''}
      <button class="btn primary" ${A.busy ? 'disabled' : ''}>${esc(t('save'))}</button></form>`;
  }
  function readRule(form, r) {
    const fd = new FormData(form), g = (k) => { const v = fd.get(k); return v == null ? null : String(v).trim(); };
    const tri = (k) => { const v = g(k); return v === 'true' ? true : v === 'false' ? false : null; };
    const dom = r.id ? r.domain : (g('domain') || r.domain || 'sales');
    const p = { code: (g('code') || '').toUpperCase(), name_ar: g('name_ar'), name_en: g('name_en') || g('name_ar'), domain: dom, party: g('party') || (dom === 'sales' ? 'customer' : dom === 'purchase' ? 'vendor' : 'employee'),
      treatment: g('treatment'), rate: +g('rate') || 0, cond_citizen: tri('cond_citizen'), grp: (g('grp') || (dom === 'payroll' ? (g('code') || 'MAIN') : 'VAT')).toUpperCase().replace(/[^A-Z0-9_]/g, '') || 'MAIN',
      priority: +(g('priority') || 100), account_key: g('account_key'), effective_from: g('effective_from') || (r.id ? undefined : '2000-01-01'), effective_to: g('effective_to') || '',
      reference: g('reference') || '', active: fd.get('active') != null };
    if (dom === 'sales') p.cond_id_verified = tri('cond_id_verified');
    if (dom !== 'payroll') p.cond_kinds = KINDS.filter(k => fd.get('kind_' + k) != null);
    if (dom === 'payroll') { p.cond_track = g('cond_track') || ''; p.base = g('base') || 'basic_housing'; p.wage_ceiling = g('wage_ceiling') || ''; p.expense_key = g('expense_key') || ''; }
    if (p.effective_from === undefined) delete p.effective_from;
    return p;
  }

  // ---------- السنوات ----------
  function yearlyCard() {
    const key = oid();
    lazy(key, A.yrKey, async () => { A.yrKey = key; try { A.yr = await store.accYearly(oid()); } catch (e) { A.yr = []; } rr(); });
    const y = A.yr || [];
    if (y.length < 1 || (y.length === 1 && !+y[0].archived_months)) return '';
    return `<section class="card"><h2>${esc(t('ac_yearly'))}</h2><div class="ovx"><table class="ktable"><thead><tr><th>${esc(t('ac_year'))}</th><th>${esc(t('ac_revenue'))}</th><th>${esc(t('ac_expenses'))}</th><th>${esc(t('ac_profit'))}</th></tr></thead><tbody>
      ${y.map(r => `<tr><td>${esc(r.year)}${+r.archived_months ? ` <small class="muted">${esc(t('ac_archived_n', { n: r.archived_months }))}</small>` : ''}</td><td class="acn">${esc(money(r.revenue))}</td><td class="acn">${esc(money(r.expenses))}</td><td class="acn"><b>${esc(money(r.profit))}</b></td></tr>`).join('')}</tbody></table></div></section>`;
  }

  // ---------- نقل بيانات شركة قائمة ----------
  const IM_COLS = {
    opening: { code: ['code', 'account no', 'account_no', 'no', 'رقم', 'رقم الحساب', 'الرقم', 'كود'], name: ['name', 'account', 'account name', 'اسم', 'اسم الحساب', 'الحساب', 'البيان'], type: ['type', 'النوع', 'نوع', 'التصنيف'],
      debit: ['debit', 'dr', 'مدين'], credit: ['credit', 'cr', 'دائن'], balance: ['balance', 'الرصيد', 'رصيد'] },
    receivables: { file_no: ['file', 'file no', 'file_no', 'رقم الملف', 'ملف'], name: ['name', 'patient', 'الاسم', 'اسم', 'المريض', 'اسم المريض'], phone: ['phone', 'mobile', 'جوال', 'الجوال', 'هاتف', 'رقم الجوال'],
      amount: ['amount', 'balance', 'المبلغ', 'الرصيد', 'المتبقي', 'المستحق'] },
    history: { month: ['month', 'date', 'الشهر', 'التاريخ', 'شهر'], revenue: ['revenue', 'income', 'sales', 'الإيرادات', 'الايرادات', 'إيرادات', 'المبيعات'], expenses: ['expenses', 'costs', 'المصروفات', 'مصروفات', 'التكاليف'], note: ['note', 'ملاحظة', 'ملاحظات'] }
  };
  const IM_POS = { opening: ['code', 'name', 'debit', 'credit'], receivables: ['phone', 'name', 'amount'], history: ['month', 'revenue', 'expenses'] };
  const IM_TPL = {
    opening: 'code,name,type,debit,credit\n1100,الصندوق,asset,5000,0\n1110,البنك,asset,20000,0\n1510,جهاز أشعة,asset,80000,0\n2105,قرض بنكي,liability,0,30000\n3100,رأس المال,equity,0,75000',
    get receivables() { const s = window.RafiqPhone ? window.RafiqPhone.sample() : '0501234567'; return 'file_no,name,phone,amount\n,محمد أحمد,' + s + ',1500\n,سارة علي,' + s + ',-200'; },
    history: 'month,revenue,expenses,note\n2024-01,10000,6000,\n2024-02,12000,7000,'
  };
  const AD = '٠١٢٣٤٥٦٧٨٩';
  let EURO = false;   // ملفات بفاصلة منقوطة: النقطة فاصل آلاف والفاصلة كسور (نمط أوروبي)
  const num = (v) => { let x = String(v == null ? '' : v).trim(); if (EURO && /^\(?-?\d{1,3}(\.\d{3})+(,\d+)?\)?-?$/.test(x)) x = x.replace(/\./g, '').replace(',', '.'); else if (EURO && /^-?\d+,\d{1,2}$/.test(x)) x = x.replace(',', '.'); x = x.replace(/[٠-٩]/g, d => AD.indexOf(d)).replace(/٫/g, '.').replace(/[٬,\s]/g, ''); let neg = false; if (/^\(.*\)$/.test(x)) { neg = true; x = x.slice(1, -1); } if (/-$/.test(x)) { neg = true; x = x.slice(0, -1); } const n = parseFloat(x.replace(/[^0-9.\-]/g, '')); return isNaN(n) ? 0 : (neg ? -Math.abs(n) : n); };
  const month = (v) => { const x = String(v || '').trim().replace(/[٠-٩]/g, d => AD.indexOf(d)); let m = x.match(/^(\d{4})[-/.](\d{1,2})/); if (m) return m[1] + '-' + m[2].padStart(2, '0'); m = x.match(/^(\d{1,2})[-/.](\d{4})/); if (m) return m[2] + '-' + m[1].padStart(2, '0'); m = x.match(/^\d{1,2}[-/.](\d{1,2})[-/.](\d{4})/); if (m) return m[2] + '-' + m[1].padStart(2, '0'); return ''; };
  function parseCsv(text) {
    text = String(text || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    const first = text.split('\n').find(l => l.trim()) || '';
    const del = ['\t', ';', ','].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    EURO = del === ';';
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true; else if (ch === del) { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.map(r => r.map(c => c.trim())).filter(r => r.some(c => c));
  }
  function mapRows(kind, raw) {
    if (!raw.length) return { rows: [], cols: [] };
    const al = IM_COLS[kind], h = raw[0].map(c => c.toLowerCase().replace(/[_]/g, ' ').trim());
    const idx = {}; Object.keys(al).forEach(k => { const i = h.findIndex(c => al[k].some(a => c === a || c.startsWith(a + ' ') || c.endsWith(' ' + a))); if (i >= 0) idx[k] = i; });
    let body = raw;
    if (Object.keys(idx).length >= 2) body = raw.slice(1); else { IM_POS[kind].forEach((k, i) => { idx[k] = i; }); }
    const g = (r, k) => idx[k] == null ? '' : (r[idx[k]] || '');
    const rows = body.map(r => {
      if (kind === 'opening') { let d = num(g(r, 'debit')), c = num(g(r, 'credit')); if (idx.debit == null && idx.credit == null && idx.balance != null) { const b = num(g(r, 'balance')); d = b > 0 ? b : 0; c = b < 0 ? -b : 0; } return { code: g(r, 'code'), name: g(r, 'name'), type: g(r, 'type'), debit: d, credit: c }; }
      if (kind === 'receivables') return { file_no: g(r, 'file_no').replace(/\D/g, ''), name: g(r, 'name'), phone: g(r, 'phone').replace(/[٠-٩]/g, d => AD.indexOf(d)), amount: num(g(r, 'amount')) };
      return { month: month(g(r, 'month')), revenue: num(g(r, 'revenue')), expenses: num(g(r, 'expenses')), note: g(r, 'note') };
    }).filter(x => kind === 'opening' ? (x.code || x.debit || x.credit) : kind === 'receivables' ? x.amount : x.month);
    return { rows, cols: Object.keys(idx) };
  }
  function importView() {
    const M = A.im, key = oid(), s = (A.boot || {}).settings || {};
    lazy(key, M.listKey, async () => { M.listKey = key; try { M.list = await store.accImportsList(oid()); } catch (e) { M.list = { imports: [], history: [] }; } rr(); });
    const kinds = [['opening', 'ac_im_opening'], ['receivables', 'ac_im_ar'], ['history', 'ac_im_hist']];
    const rows = M.rows || [];
    let preview = '';
    if (M.rows) {
      if (!rows.length) preview = `<p class="err small">${esc(t('ac_im_empty'))}</p>`;
      else if (M.kind === 'opening') {
        const d = rows.reduce((a, r) => a + (+r.debit || 0), 0), c = rows.reduce((a, r) => a + (+r.credit || 0), 0), known = new Set(accts().map(a => a.code));
        const neu = rows.filter(r => r.code && !known.has(String(r.code).replace(/\D/g, ''))).length;
        preview = `<div class="ovx"><table class="ktable small"><thead><tr><th>${esc(t('ac_code'))}</th><th>${esc(t('ac_account'))}</th><th>${esc(t('ac_debit'))}</th><th>${esc(t('ac_credit'))}</th></tr></thead><tbody>
          ${rows.slice(0, 60).map(r => `<tr><td dir="ltr">${esc(r.code)}</td><td>${esc(r.name)}${r.code && !known.has(String(r.code).replace(/\D/g, '')) ? ` <span class="pill">${esc(t('ac_im_new'))}</span>` : ''}</td><td class="acn">${+r.debit ? esc(money(r.debit)) : ''}</td><td class="acn">${+r.credit ? esc(money(r.credit)) : ''}</td></tr>`).join('')}
          <tr class="tot"><td></td><td>${esc(t('ac_total'))} (${rows.length})</td><td class="acn">${esc(money(d))}</td><td class="acn">${esc(money(c))}</td></tr></tbody></table></div>
          ${Math.abs(d - c) > 0.004 ? `<p class="warnbox small">${esc(t('ac_im_diff', { n: money(Math.abs(d - c)) }))}</p><label class="ckrow"><input type="checkbox" data-act="f-im-opt" data-k="plug" ${M.plug ? 'checked' : ''}> ${esc(t('ac_im_plug'))}</label>` : `<p class="small muted">✓ ${esc(t('ac_im_balanced'))}</p>`}
          ${neu ? `<p class="small muted">${esc(t('ac_im_new_n', { n: neu }))}</p>` : ''}
          <label class="ckrow"><input type="checkbox" data-act="f-im-opt" data-k="lock" ${M.lock ? 'checked' : ''}> ${esc(t('ac_im_lock'))}</label>`;
      } else if (M.kind === 'receivables') {
        const tot = rows.reduce((a, r) => a + (+r.amount || 0), 0);
        preview = `<div class="ovx"><table class="ktable small"><thead><tr><th>${esc(t('ac_patient'))}</th><th>${esc(t('ac_im_phone'))}</th><th>${esc(t('ac_im_file'))}</th><th>${esc(t('ac_balance'))}</th></tr></thead><tbody>
          ${rows.slice(0, 60).map(r => `<tr><td>${esc(r.name)}</td><td dir="ltr">${esc(r.phone)}</td><td>${esc(r.file_no)}</td><td class="acn">${esc(money(r.amount))}</td></tr>`).join('')}
          <tr class="tot"><td>${esc(t('ac_total'))} (${rows.length})</td><td></td><td></td><td class="acn">${esc(money(tot))}</td></tr></tbody></table></div>
          <label class="ckrow"><input type="checkbox" data-act="f-im-opt" data-k="create" ${M.create ? 'checked' : ''}> ${esc(t('ac_im_create'))}</label>
          ${s.revenue_basis !== 'invoice' ? `<p class="warnbox small">${esc(t('ac_im_need_invoice'))}</p>` : ''}`;
      } else {
        preview = `<div class="ovx"><table class="ktable small"><thead><tr><th>${esc(t('ac_month'))}</th><th>${esc(t('ac_revenue'))}</th><th>${esc(t('ac_expenses'))}</th></tr></thead><tbody>
          ${rows.slice(0, 120).map(r => `<tr><td dir="ltr">${esc(r.month)}</td><td class="acn">${esc(money(r.revenue))}</td><td class="acn">${esc(money(r.expenses))}</td></tr>`).join('')}</tbody></table></div>`;
      }
    }
    const res = M.result;
    const L2 = (M.list || { imports: [], history: [] });
    return `<p class="small muted">${esc(t('ac_im_intro'))}</p>
      <div class="chips filt">${kinds.map(([k, l]) => `<button class="chip ${M.kind === k ? 'sel' : ''}" data-act="f-im-kind" data-v="${k}">${esc(t(l))}</button>`).join('')}</div>
      <section class="card stack">
        <p class="small">${esc(t('ac_im_h_' + M.kind))}</p>
        <div class="btnrow wrap start"><button type="button" class="btn small ghost" data-act="f-im-tpl">⬇︎ ${esc(t('ac_im_template'))}</button>
          <label class="btn small">📄 ${esc(t('ac_im_file_btn'))}<input type="file" accept=".csv,.txt,text/csv,text/plain" data-act="f-im-file" data-noguard hidden></label></div>
        <label class="field"><span>${esc(t('ac_im_paste'))}</span><textarea id="acimtxt" rows="5" dir="auto" data-noguard placeholder="${esc(IM_TPL[M.kind].split('\n').slice(0, 2).join('\n'))}">${esc(M.text)}</textarea></label>
        <div class="btnrow start"><button type="button" class="btn small" data-act="f-im-preview">${esc(t('ac_im_preview'))}</button>${M.file ? `<small class="muted">${esc(M.file)}</small>` : ''}</div>
        ${M.kind !== 'history' ? `<label class="field"><span>${esc(t(M.kind === 'opening' ? 'ac_im_asof' : 'ac_im_asof_ar'))}</span><input type="date" id="acimdate" data-noguard value="${esc(M.asOf || iso(new Date(new Date().getFullYear(), 0, 0)))}" max="${esc(today())}"></label>` : ''}
        ${preview}
        ${rows.length ? `<button class="btn primary" data-act="f-im-run" ${A.busy ? 'disabled' : ''}>${esc(t('ac_im_run', { n: rows.length }))}</button>` : ''}
        ${res ? `<div class="okbox"><p class="okmsg">${esc(res.msg)}</p>${(res.missing || []).length ? `<p class="small">${esc(t('ac_im_missing', { n: res.missing.length }))}</p><ul class="small">${res.missing.slice(0, 30).map(x => `<li>${esc(t('ac_im_row', { n: x.row }))}: ${esc(x.name || '')} ${esc(x.phone || '')} ${esc(x.file_no || '')} — ${esc(money(x.amount))}</li>`).join('')}</ul>` : ''}</div>` : ''}
      </section>
      ${(L2.imports || []).length ? `<section class="card"><h2>${esc(t('ac_im_done'))}</h2>${L2.imports.map(i => `<div class="kv"><span><b>${esc(t('ac_im_k_' + i.kind))}</b> · ${esc(t('ac_im_rows', { n: i.rows_count }))}${i.as_of ? ' · ' + esc(dshow(i.as_of)) : ''} <small class="muted">${esc(dshow(i.created_at))}${i.file_name ? ' · ' + esc(i.file_name) : ''}</small></span>
          ${i.entry_id && !i.reversed ? `<button class="btn small ghost" data-act="f-je-rev" data-id="${esc(i.entry_id)}">${esc(t('ac_reverse'))}</button>` : i.reversed ? `<small class="muted">${esc(t('ac_reversed'))}</small>` : ''}</div>`).join('')}</section>` : ''}
      ${(L2.history || []).length ? `<section class="card"><div class="shead"><h2>${esc(t('ac_im_archive'))}</h2><button class="btn small ghost danger" data-act="f-im-hclear">${esc(t('ac_im_hclear'))}</button></div>
          <p class="small muted">${esc(t('ac_im_archive_h'))}</p>
          <div class="ovx"><table class="ktable small"><tbody>${L2.history.map(h => `<tr><td dir="ltr">${esc(String(h.month).slice(0, 7))}</td><td class="acn">${esc(money(h.revenue))}</td><td class="acn">${esc(money(h.expenses))}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`;
  }
  async function imHandle(el) {
    const a = el.dataset.act, M = A.im;
    const txt = document.getElementById('acimtxt'); if (txt) M.text = txt.value;
    const dt = document.getElementById('acimdate'); if (dt) M.asOf = dt.value;
    A.err = ''; A.msg = '';
    if (a === 'f-im-kind') { Object.assign(M, { kind: el.dataset.v, text: '', file: '', rows: null, result: null, plug: false }); return rr(); }
    if (a === 'f-im-tpl') return csv('template-' + M.kind, parseCsv(IM_TPL[M.kind]));
    if (a === 'f-im-preview') { const m = mapRows(M.kind, parseCsv(M.text)); M.rows = m.rows; M.cols = m.cols; M.result = null; return rr(); }
    if (a === 'f-im-opt') { M[el.dataset.k] = el.checked; return; }
    if (a === 'f-im-hclear') {
      if (!window.confirm(t('ac_confirm_delete'))) return;
      busy(true); try { await store.accHistoryClear(oid(), null); M.listKey = ''; A.yrKey = ''; ok(); } catch (e) { fail(e); } return busy(false);
    }
    if (a === 'f-im-run') {
      if (!M.rows || !M.rows.length) return;
      busy(true);
      try {
        let r;
        if (M.kind === 'opening') { r = await store.accImportOpening(oid(), M.asOf, M.rows, M.plug, M.lock, M.file); M.result = { msg: t('ac_im_ok_opening', { n: r.rows, a: r.created_accounts }) }; }
        else if (M.kind === 'receivables') { r = await store.accImportReceivables(oid(), M.asOf, M.rows, M.create, M.file); M.result = { msg: t('ac_im_ok_ar', { n: r.rows, c: r.created_patients }), missing: r.missing }; }
        else { r = await store.accImportHistory(oid(), M.rows, M.file); M.result = { msg: t('ac_im_ok_hist', { n: r.rows, s: r.skipped }) }; }
        M.rows = null; M.text = ''; M.file = ''; M.listKey = ''; A.yrKey = ''; A.plKey = ''; A.jrKey = ''; await boot(true); A.err = '';
      } catch (e) { fail(e); }
      return busy(false);
    }
  }

  // ---------- الربط مع هيئة الزكاة (المرحلة الثانية) ----------
  function zatcaCard(s) {
    if (String(ctry().code || '').toUpperCase() !== 'SA' || A.boot.demo || !canAcc()) return '';
    const Z = A.z, key = oid();
    lazy(key, Z.key, async () => { Z.key = key; Z.data = null; try { Z.data = await store.zatcaStatus(key); } catch (e) { Z.data = { error: errOf(e) }; } rr(); });
    const d = Z.data, egs = (d && d.egs) || {}, mode = (d && d.mode) || s.zatca_mode || 'off', on = mode !== 'off' && egs.status === 'active';
    const cnt = (d && d.counts) || {};
    const envName = (e) => t('ac_zenv_' + e);
    return `<section class="card stack" id="aczatca"><div class="shead"><h2>${esc(t('ac_zatca'))}</h2>${on ? `<span class="pill ${mode === 'production' ? 'ok' : 'wait'}">${esc(envName(mode))}</span>` : ''}</div>
      ${Z.msg ? `<p class="okmsg">${esc(Z.msg)}</p>` : ''}${Z.err ? `<p class="err" role="alert">${esc(Z.err)}</p>` : ''}
      ${!d ? `<div class="loading small"><span class="logo big"></span></div>` : d.error ? `<p class="err">${esc(d.error)}</p>` : on ? `
        <p class="small muted">${esc(t('ac_zatca_on_h'))}</p>
        <div class="kv"><span>${esc(t('ac_z_pending'))}</span><b>${esc(String(cnt.pending || 0))}</b></div>
        <div class="kv"><span>${esc(t('ac_z_reported'))}</span><b>${esc(String((+cnt.reported || 0) + (+cnt.warning || 0)))}</b></div>
        ${+cnt.rejected || +cnt.error ? `<div class="kv"><span>${esc(t('ac_z_rejected'))} / ${esc(t('ac_z_error'))}</span><b>${esc(String((+cnt.rejected || 0) + (+cnt.error || 0)))}</b></div>` : ''}
        ${(d.recent || []).length ? `<details><summary class="small">${esc(t('ac_zatca_issues'))}</summary>${d.recent.map(x => `<div class="kv"><span><b>${esc(x.number)}</b> <span class="pill ${x.zatca_status === 'warning' ? 'wait' : 'bad'}">${esc(t('ac_z_' + x.zatca_status))}</span>
            <small class="muted d" dir="ltr">${esc(zMsgs(x.results))}</small></span></div>`).join('')}</details>` : ''}
        <div class="btnrow start"><button class="btn small primary-s" data-act="f-z-send" ${A.busy ? 'disabled' : ''}>${esc(t('ac_zatca_send'))}</button>
          <button class="btn small ghost" data-act="f-z-refresh">${esc(t('ac_zatca_refresh'))}</button>
          ${Z.offAsk ? `<button class="btn small danger" data-act="f-z-off">${esc(t('ac_zatca_off_yes'))}</button>` : `<button class="btn small ghost" data-act="f-z-offask">${esc(t('ac_zatca_off'))}</button>`}</div>
        ${mode !== 'production' ? `<p class="small muted">${esc(t('ac_zatca_test_h'))}</p>` : ''}` : `
        <p class="small muted">${esc(t('ac_zatca_h'))}</p>
        ${!s.tax_registered ? `<p class="warnbox small">${esc(t('ac_zatca_need_tax'))}</p>` : ''}
        ${egs.status === 'failed' ? `<p class="err small">${esc(t('ac_zatca_failed'))}: <span dir="auto">${esc(egs.error || '')}</span></p>${(egs.checks || []).filter(c => (c.errors || []).length).map(c => `<p class="small muted" dir="ltr">${esc(c.kind)}: ${esc(c.errors.slice(0, 3).join(' | '))}</p>`).join('')}` : ''}
        <form class="stack" data-act="f-z-onboard" data-noguard>
          <label class="field"><span>${esc(t('ac_zatca_env'))}</span><select name="env">${['sandbox', 'simulation', 'production'].map(e => `<option value="${e}" ${(Z.env || 'sandbox') === e ? 'selected' : ''}>${esc(envName(e))}</option>`).join('')}</select></label>
          <label class="field"><span>${esc(t('ac_zatca_otp'))}</span><input name="otp" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" dir="ltr"></label>
          <p class="small muted">${esc(t('ac_zatca_otp_h'))}</p>
          <button class="btn primary" ${A.busy || !s.tax_registered ? 'disabled' : ''}>${esc(A.busy ? t('ac_zatca_working') : t('ac_zatca_connect'))}</button></form>`}
    </section>`;
  }
  const zMsgs = (r) => { r = r || {}; return [].concat(r.errorMessages || [], r.warningMessages || []).slice(0, 3).map(m => (m.code || '') + ': ' + (m.message || '')).join(' | '); };
  // إرسال الفواتير المعلقة في الخلفية بعد الإصدار
  function zatcaKick(inv) {
    const orgId = inv && inv.org_id;
    if (!orgId || inv.zatca_status !== 'pending') return;
    store.zatcaProcess(orgId).then(() => { A.z.key = ''; A.invKey = ''; if (A.pt.pid) ptLoad(orgId); else rr(); }).catch(() => { A.z.key = ''; });
  }

  // ---------- الإعدادات ----------
  function settingsView() {
    const s = (A.boot || {}).settings || {};
    const types = ['asset', 'liability', 'equity', 'revenue', 'expense'];
    return `<form class="card stack" data-act="f-set-save">
      <h2>${esc(t('ac_t_settings'))}</h2>
      <label class="ckrow"><input type="checkbox" name="tax_registered" ${s.tax_registered ? 'checked' : ''}> ${esc(t('ac_tax_registered', { tax: taxLabel() }))}</label>
      <label class="field"><span>${esc(AR ? (ctry().tax_id_label_ar || t('ac_tax_no')) : (ctry().tax_id_label_en || t('ac_tax_no')))}</span><input name="tax_number" value="${esc(s.tax_number || '')}" maxlength="30" dir="ltr"></label>
      <fieldset class="acfs"><legend>${esc(t('ac_basis'))}</legend>
        <label class="ckrow"><input type="radio" name="revenue_basis" value="cash" ${s.revenue_basis !== 'invoice' ? 'checked' : ''} ${s.tax_registered ? 'disabled' : ''}> ${esc(t('ac_basis_cash'))} <small class="muted">${esc(t('ac_basis_cash_h'))}</small></label>
        <label class="ckrow"><input type="radio" name="revenue_basis" value="invoice" ${s.revenue_basis === 'invoice' ? 'checked' : ''}> ${esc(t('ac_basis_invoice'))} <small class="muted">${esc(t('ac_basis_invoice_h'))}</small></label>
        <p class="small muted">${esc(t('ac_basis_switch'))}</p>
      </fieldset>
      <label class="ckrow"><input type="checkbox" name="prices_include_tax" ${s.prices_include_tax ? 'checked' : ''}> ${esc(t('ac_incl'))}</label>
      <div class="acrow">
        <label class="field"><span>${esc(t('ac_prefix'))}</span><input name="invoice_prefix" value="${esc(s.invoice_prefix || 'INV')}" pattern="[A-Za-z0-9-]{1,10}" dir="ltr"></label>
        <label class="field"><span>${esc(t('ac_lock'))}</span><input name="lock_until" type="date" value="${esc(s.lock_until || '')}" max="${esc(iso(new Date(Date.now() - 864e5)))}"></label>
      </div>
      <p class="small muted">${esc(t('ac_lock_hint'))}</p>
      <button class="btn primary" ${A.busy ? 'disabled' : ''}>${esc(t('save'))}</button></form>
      <form class="card stack" data-act="f-seller-save"><h2>${esc(t('ac_seller'))}</h2><p class="small muted">${esc(t('ac_seller_h'))}</p>
        <label class="field"><span>${esc(t('ac_legal_name'))}</span><input name="legal_name" value="${esc(s.legal_name || '')}" maxlength="200"></label>
        <div class="acrow"><label class="field"><span>${esc(t('ac_cr'))}</span><input name="cr_number" value="${esc(s.cr_number || '')}" maxlength="20" dir="ltr"></label>
          <label class="field"><span>${esc(t('ac_bno'))}</span><input name="building_no" value="${esc(s.building_no || '')}" pattern="[0-9]{4}" maxlength="4" dir="ltr"></label></div>
        <div class="acrow"><label class="field"><span>${esc(t('ac_street'))}</span><input name="street" value="${esc(s.street || '')}" maxlength="120"></label>
          <label class="field"><span>${esc(t('ac_district'))}</span><input name="district" value="${esc(s.district || '')}" maxlength="80"></label></div>
        <div class="acrow"><label class="field"><span>${esc(t('ac_city'))}</span><input name="city" value="${esc(s.city || '')}" maxlength="80"></label>
          <label class="field"><span>${esc(t('ac_postal'))}</span><input name="postal_code" value="${esc(s.postal_code || '')}" pattern="[0-9]{5}" maxlength="5" dir="ltr"></label>
          <label class="field"><span>${esc(t('ac_addno'))}</span><input name="additional_no" value="${esc(s.additional_no || '')}" pattern="[0-9]{4}" maxlength="4" dir="ltr"></label></div>
        <button class="btn primary" ${A.busy ? 'disabled' : ''}>${esc(t('save'))}</button></form>
      ${(ctry().code || (A.boot || {}).country_code) === 'SA' ? zatcaCard(s) : ''}
      <section class="card"><div class="shead"><h2>${esc(t('ac_chart'))}</h2>${!A.acctNew ? `<button class="btn link small" data-act="f-acct-new">+ ${esc(t('ac_add_account'))}</button>` : ''}</div>
        ${A.acctNew ? `<form class="stack" data-act="f-acct-save"><div class="acrow">
          <label class="field"><span>${esc(t('ac_code'))}</span><input name="code" pattern="[0-9]{3,8}" required dir="ltr"></label>
          <label class="field"><span>${esc(t('ac_type'))}</span><select name="type">${types.map(x => `<option value="${x}">${esc(t('ac_ty_' + x))}</option>`).join('')}</select></label></div>
          <div class="acrow"><label class="field"><span>${esc(t('ac_name_ar'))}</span><input name="name_ar" required maxlength="80"></label><label class="field"><span>${esc(t('ac_name_en'))}</span><input name="name_en" maxlength="80" dir="ltr"></label></div>
          <div class="btnrow start"><button class="btn small primary-s">${esc(t('save'))}</button><button type="button" class="btn small ghost" data-act="f-acct-close">${esc(t('ac_cancel'))}</button></div></form>` : ''}
        ${types.map(ty => { const l = accts().filter(a => a.type === ty); return l.length ? `<h3>${esc(t('ac_ty_' + ty))}</h3>${l.map(a => `<div class="kv ${a.parent_code ? '' : 'hd'}"><span>${esc(a.code)} · ${esc(nm(a))}</span>${a.key ? '' : `<button class="btn small ghost" data-act="f-acct-off" data-id="${esc(a.id)}">${esc(t('ac_disable'))}</button>`}</div>`).join('')}` : ''; }).join('')}
      </section>`;
  }

  // ================= الأحداث (شاشة المحاسبة) =================
  async function handle(el) {
    const a = el.dataset.act, v = el.dataset.v;
    if (a === 'f-open') { open(null, ''); return; }
    if (a === 'f-tab') { if (window.RafiqDirty) window.RafiqDirty.clear(); A.tab = v; A.msg = ''; A.err = ''; A.ed = null; A.xe = null; A.je = null; A.re = null; return rr(); }
    if (a === 'f-per') { A.period = v; return rr(); }
    if (a === 'f-z-refresh') { A.z.key = ''; A.z.msg = ''; A.z.err = ''; return rr(); }
    if (a === 'f-z-offask') { A.z.offAsk = true; return rr(); }
    if (a === 'f-z-off') { A.z.offAsk = false; busy(true); try { await store.zatcaDisable(oid()); A.z.key = ''; A.z.msg = t('ac_zatca_off_ok'); await boot(true); } catch (e) { A.z.err = errOf(e); } return busy(false); }
    if (a === 'f-z-send') {
      A.z.msg = ''; A.z.err = ''; busy(true);
      try { const r = await store.zatcaProcess(oid()); A.z.msg = r && r.busy ? t('ac_zatca_busy') : t('ac_zatca_sent', { n: (r && r.reported) || 0, r: ((r && r.rejected) || 0) + ((r && r.errors) || 0) }); A.z.key = ''; A.invKey = ''; } catch (e) { A.z.err = errOf(e); }
      return busy(false);
    }
    if (a === 'f-go') { A.tab = v; A.msg = ''; if (el.dataset.r) A.rep = el.dataset.r; if (el.dataset.new) { if (v === 'invoices') A.ed = blankInv(); if (v === 'expenses') A.xe = { method: 'cash' }; } return rr(); }
    if (a === 'f-rep') { A.rep = v; return rr(); }
    if (a === 'f-csv') return exportCsv(v);
    if (a === 'f-led') { A.rep = 'ledger'; A.ledAcc = el.dataset.id; return rr(); }
    if (a === 'f-openp') return app().openPatient && app().openPatient(el.dataset.id);
    // الفواتير
    if (a === 'f-inv-new') { A.ed = blankInv(); A.msg = ''; return rr(); }
    if (a === 'f-inv-open') { await openInvoice(el.dataset.id); return; }
    if (a.startsWith('f-inv-') && A.ed) return invAction(a.slice(2), el, A.ed, (x) => { A.ed = x; }, () => { A.invKey = ''; A.plKey = ''; });
    // المصروفات
    if (a === 'f-exp-new') { A.xe = { method: 'cash' }; return rr(); }
    if (a === 'f-exp-close') { A.xe = null; return rr(); }
    if (a === 'f-exp-edit') { const x = (A.exp || []).find(e => e.id === el.dataset.id); if (x) A.xe = { ...x, tax_manual: x.tax_amount }; return rr(); }
    if (a === 'f-exp-del') {
      if (!window.confirm(t('ac_confirm_delete'))) return;
      busy(true); try { await store.accExpenseDelete(el.dataset.id); A.expKey = ''; A.plKey = ''; ok(); } catch (e) { fail(e); } return busy(false);
    }
    // اليومية
    if (a === 'f-je-new') { A.je = { date: today(), memo: '', lines: [{}, {}] }; return rr(); }
    if (a === 'f-je-close') { A.je = null; return rr(); }
    if (a === 'f-je-add' || a === 'f-je-del') { readJe(el.closest('form')); if (a === 'f-je-add') A.je.lines.push({}); else A.je.lines.splice(+el.dataset.i, 1); return rr(); }
    if (a === 'f-je-rev') {
      if (!window.confirm(t('ac_confirm_reverse'))) return;
      busy(true); try { await store.accEntryReverse(el.dataset.id); A.jrKey = ''; A.plKey = ''; A.im.listKey = ''; A.yrKey = ''; ok(); } catch (e) { fail(e); } return busy(false);
    }
    // القواعد
    if (a === 'f-rule-new') { A.re = { domain: 'sales', party: 'customer', treatment: 'standard', grp: 'VAT', priority: 100 }; return rr(); }
    if (a === 'f-rule-close') { A.re = null; return rr(); }
    if (a === 'f-rule-edit') { const r = rules('sales').concat(rules('purchase'), rules('payroll')).find(x => x.id === el.dataset.id); if (!r) return; A.re = r.org_id ? { ...r } : { ...r, id: null, effective_from: null, reference: '' }; return rr(); }
    if (a === 'f-rule-del') {
      if (!window.confirm(t('ac_confirm_delete'))) return;
      busy(true); try { await store.accRuleDelete(el.dataset.id); await boot(true); ok(); } catch (e) { fail(e); } return busy(false);
    }
    // الإعدادات
    if (a.startsWith('f-im-')) return imHandle(el);
    if (a === 'f-acct-new') { A.acctNew = true; return rr(); }
    if (a === 'f-acct-close') { A.acctNew = false; return rr(); }
    if (a === 'f-acct-off') { busy(true); try { await store.accAccountSave(oid(), el.dataset.id, { active: false }); await boot(true); ok(); } catch (e) { fail(e); } return busy(false); }
  }
  function change(el) {
    const a = el.dataset.act;
    if (a === 'f-ledsel') { A.ledAcc = el.value; return rr(); }
    if (a === 'f-im-opt') { A.im[el.dataset.k] = el.checked; return; }
    if (a === 'f-im-file' && el.files && el.files[0]) {
      const f = el.files[0], M = A.im; if (f.size > 3e6) { A.err = t('ac_im_big'); return rr(); }
      const rd = new FileReader(); rd.onload = () => { M.text = String(rd.result || ''); M.file = f.name; const m = mapRows(M.kind, parseCsv(M.text)); M.rows = m.rows; M.result = null; rr(); }; rd.readAsText(f, 'utf-8'); return;
    }
    if (a === 'f-rule-dom' && A.re && !A.re.id) { readInto(el.closest('form'), A.re); A.re.domain = el.value; A.re.party = el.value === 'sales' ? 'customer' : el.value === 'purchase' ? 'vendor' : 'employee'; A.re.treatment = el.value === 'payroll' ? 'contribution' : 'standard'; A.re.grp = el.value === 'payroll' ? '' : 'VAT'; return rr(); }
    if (a === 'f-pa-rule-dom' && A.pa.re && !A.pa.re.id) { readInto(el.closest('form'), A.pa.re); A.pa.re.domain = el.value; A.pa.re.party = el.value === 'sales' ? 'customer' : el.value === 'purchase' ? 'vendor' : 'employee'; A.pa.re.treatment = el.value === 'payroll' ? 'contribution' : 'standard'; A.pa.re.grp = el.value === 'payroll' ? '' : 'VAT'; return rr(); }
    if (a === 'f-pa-country') { A.pa.code = el.value; A.pa.data = null; A.pa.re = null; return loadCountry(); }
  }
  const readInto = (form, r) => { if (!form) return; const p = readRule(form, r); Object.assign(r, p); };

  async function submit(form) {
    const a = form.dataset.act, fd = new FormData(form);
    if (a === 'f-custom') { A.from = String(fd.get('from')); A.to = String(fd.get('to')); A.plKey = ''; A.expKey = ''; A.jrKey = ''; A.repKey = ''; return rr(); }
    if (a === 'f-inv-save') return invSave(form, A.ed, oid(), () => { A.invKey = ''; });
    if (a === 'f-exp-save') {
      const p = Object.fromEntries(fd.entries()); if (p.tax_amount === '') delete p.tax_amount;
      busy(true); try { await store.accExpenseSave(oid(), A.xe.id, p); A.xe = null; A.expKey = ''; A.plKey = ''; ok(); } catch (e) { fail(e); } return busy(false);
    }
    if (a === 'f-je-save') {
      readJe(form);
      const lines = A.je.lines.filter(l => l.account_id && ((+l.debit || 0) > 0 || (+l.credit || 0) > 0)).map(l => ({ account_id: l.account_id, debit: +l.debit || 0, credit: +l.credit || 0 }));
      busy(true); try { await store.accManualEntry(oid(), A.je.date, A.je.memo, lines); A.je = null; A.jrKey = ''; A.plKey = ''; ok(); } catch (e) { fail(e); } return busy(false);
    }
    if (a === 'f-rule-save') {
      const p = readRule(form, A.re);
      busy(true); try { await store.accRuleSave(A.re.id, p, oid()); A.re = null; await boot(true); ok(); } catch (e) { fail(e); } return busy(false);
    }
    if (a === 'f-set-save') {
      const p = { tax_registered: fd.get('tax_registered') != null, tax_number: String(fd.get('tax_number') || ''), prices_include_tax: fd.get('prices_include_tax') != null,
        revenue_basis: String(fd.get('revenue_basis') || 'invoice'), invoice_prefix: String(fd.get('invoice_prefix') || ''), lock_until: String(fd.get('lock_until') || '') };
      busy(true); try { await store.accSettingsSave(oid(), p); await boot(true); A.plKey = ''; ok(); } catch (e) { fail(e); } return busy(false);
    }
    if (a === 'f-z-onboard') {
      const env = String(fd.get('env') || 'sandbox'), otp = String(fd.get('otp') || '').trim(); A.z.env = env; A.z.msg = ''; A.z.err = '';
      if (env !== 'sandbox' && !/^[0-9]{6}$/.test(otp)) { A.z.err = t('ac_zatca_otp_need'); return rr(); }
      busy(true);
      try { await store.zatcaOnboard(oid(), env, otp); A.z.msg = t('ac_zatca_ok'); A.z.key = ''; await boot(true); } catch (e) { A.z.err = errOf(e); A.z.key = ''; }
      return busy(false);
    }
    if (a === 'f-seller-save') {
      busy(true); try { await store.accSellerSave(oid(), Object.fromEntries(fd.entries())); await boot(true); ok(); } catch (e) { fail(e); } return busy(false);
    }
    if (a === 'f-acct-save') {
      busy(true); try { await store.accAccountSave(oid(), null, Object.fromEntries(fd.entries())); A.acctNew = false; await boot(true); ok(); } catch (e) { fail(e); } return busy(false);
    }
    if (a.startsWith('fp-')) return ptSubmit(form);
    if (a.startsWith('f-pa-')) return paSubmit(form);
    if (a === 'f-co-fx' || a === 'f-co-base') return coSubmit(form);
  }

  // ================= تجميع الشركة =================
  function companyView(company) {
    const C = A.co;
    if (C.branch) return `<button class="btn small ghost" data-act="f-co-back">${esc(t('back'))}</button>` + view();
    const [f, to] = range(C.period), key = company.id + f + to + C.base;
    lazy(key, C.key, async () => { C.key = key; C.data = null; try { C.data = await store.accCompanyReport(company.id, f, to, C.base); } catch (e) { C.data = { error: errOf(e) }; } rr(); });
    const d = C.data;
    const conv = (b) => b.fx == null ? null : (+b.fx);
    const missing = d && !d.error ? [...new Set((d.branches || []).filter(b => b.fx == null).map(b => b.currency))] : [];
    const tot = (k) => d && !d.error ? (d.branches || []).reduce((s, b) => s + (conv(b) == null ? 0 : (+b[k] || 0) * conv(b)), 0) : 0;
    return `<div class="chips filt">${['month', 'last', 'year', 'all'].map(k => `<button class="chip ${C.period === k ? 'sel' : ''}" data-act="f-co-per" data-v="${k}">${esc(t('ac_p_' + k))}</button>`).join('')}</div>
      <form class="acrow" data-act="f-co-base" data-noguard><label class="field"><span>${esc(t('ac_base_cur'))}</span><input name="base" value="${esc(C.base)}" pattern="[A-Za-z]{3}" dir="ltr" maxlength="3"></label><button class="btn small">${esc(t('ac_show'))}</button></form>
      ${!d ? `<div class="loading small"><span class="logo big"></span></div>` : d.error ? `<p class="err">${esc(d.error)}</p>` : `
      <div class="cp-tiles"><div class="cp-tile"><small>${esc(t('ac_revenue'))}</small><b>${esc(money(tot('revenue'), d.base))}</b></div><div class="cp-tile"><small>${esc(t('ac_expenses'))}</small><b>${esc(money(tot('expenses'), d.base))}</b></div>
        <div class="cp-tile"><small>${esc(t('ac_profit'))}</small><b>${esc(money(tot('revenue') - tot('expenses'), d.base))}</b></div></div>
      ${missing.length ? `<form class="card stack" data-act="f-co-fx"><p class="warnbox small">${esc(t('ac_fx_missing', { c: missing.join('، '), b: d.base }))}</p>${missing.map(c => `<label class="field"><span>1 ${esc(c)} = ? ${esc(d.base)}</span><input name="fx_${esc(c)}" type="number" min="0" step="any" required></label>`).join('')}<button class="btn small primary-s">${esc(t('save'))}</button></form>` : ''}
      <div class="card list">${(d.branches || []).map(b => `<div class="kv"><span><b>${esc(b.name)}</b> <small class="muted">${esc(b.currency)}${b.fx != null && b.currency !== d.base ? ' × ' + esc(pf.format(b.fx)) : ''}</small>
          <small class="muted d">${esc(t('ac_revenue'))}: ${esc(money(b.revenue))} · ${esc(t('ac_expenses'))}: ${esc(money(b.expenses))} · ${esc(t('ac_profit'))}: ${esc(money((+b.revenue || 0) - (+b.expenses || 0), b.currency))}</small></span>
        <button class="btn small" data-act="f-co-branch" data-id="${esc(b.id)}" data-name="${esc(b.name)}">${esc(t('ac_open_books'))}</button></div>`).join('') || `<p class="muted small">${esc(t('ac_no_moves'))}</p>`}</div>
      ${(d.accounts || []).length ? `<section class="card"><h2>${esc(t('ac_consolidated', { b: d.base }))}</h2>${d.accounts.map(a => `<div class="kv"><span>${esc(a.code)} · ${esc(nm(a))}</span><b>${esc(money(a.amount))}</b></div>`).join('')}</section>` : ''}`}`;
  }
  async function coHandle(el, company) {
    const a = el.dataset.act, C = A.co;
    if (a === 'f-co-per') { C.period = el.dataset.v; return rr(); }
    if (a === 'f-co-branch') { C.branch = el.dataset.id; open(el.dataset.id, el.dataset.name); A.tab = 'overview'; return rr(); }
    if (a === 'f-co-back') { C.branch = null; open(null, ''); C.key = ''; return rr(); }
    return handle(el);
  }
  async function coSubmit(form) {
    const fd = new FormData(form), C = A.co, comp = (org() || (app().co && app().co()) || {}).company;
    if (form.dataset.act === 'f-co-base') { C.base = String(fd.get('base') || 'SAR').toUpperCase(); C.key = ''; return rr(); }
    busy(true);
    try { for (const [k, v] of fd.entries()) if (k.startsWith('fx_')) await store.accFxSave(comp.id, k.slice(3), +v); C.key = ''; ok(); } catch (e) { fail(e); }
    busy(false);
  }

  // ================= مدير المنصة: الدول والقواعد =================
  async function loadCountries() { try { A.pa.list = await store.accCountries(); if (!A.pa.code && A.pa.list[0]) A.pa.code = A.pa.list[0].code; } catch (e) { A.pa.list = []; } await loadCountry(); }
  async function loadCountry() { if (!A.pa.code) return rr(); try { A.pa.data = await store.accCountryGet(A.pa.code); } catch (e) { A.pa.data = { error: errOf(e) }; } rr(); }
  function platformSection() {
    const P = A.pa;
    if (P.list === null) { P.list = undefined; setTimeout(loadCountries, 0); }
    const c = (P.data || {}).country;
    const cf = (x) => `<form class="stack" data-act="f-pa-country-save">
        <div class="acrow"><label class="field"><span>${esc(t('ac_cc'))}</span><input name="code" value="${esc(x.code || '')}" pattern="[A-Za-z]{2}" maxlength="2" dir="ltr" required ${x.code ? 'readonly' : ''}></label>
          <label class="field"><span>${esc(t('ac_currency'))}</span><input name="currency" value="${esc(x.currency || '')}" pattern="[A-Za-z]{3}" maxlength="3" dir="ltr" required></label></div>
        <div class="acrow"><label class="field"><span>${esc(t('ac_name_ar'))}</span><input name="name_ar" value="${esc(x.name_ar || '')}" required></label><label class="field"><span>${esc(t('ac_name_en'))}</span><input name="name_en" value="${esc(x.name_en || '')}" required dir="ltr"></label></div>
        <div class="acrow"><label class="field"><span>${esc(t('ac_tax_label'))} (ع)</span><input name="tax_label_ar" value="${esc(x.tax_label_ar || '')}"></label><label class="field"><span>${esc(t('ac_tax_label'))} (EN)</span><input name="tax_label_en" value="${esc(x.tax_label_en || '')}" dir="ltr"></label></div>
        <div class="acrow"><label class="field"><span>${esc(t('ac_taxid_label'))} (ع)</span><input name="tax_id_label_ar" value="${esc(x.tax_id_label_ar || '')}"></label><label class="field"><span>${esc(t('ac_taxid_label'))} (EN)</span><input name="tax_id_label_en" value="${esc(x.tax_id_label_en || '')}" dir="ltr"></label></div>
        <div class="acrow"><label class="field"><span>${esc(t('ac_citizen_label'))} (ع)</span><input name="citizen_label_ar" value="${esc(x.citizen_label_ar || '')}"></label><label class="field"><span>${esc(t('ac_citizen_label'))} (EN)</span><input name="citizen_label_en" value="${esc(x.citizen_label_en || '')}" dir="ltr"></label></div>
        <div class="acrow"><label class="field"><span>${esc(t('ac_social_label'))} (ع)</span><input name="social_label_ar" value="${esc(x.social_label_ar || '')}"></label><label class="field"><span>${esc(t('ac_fiscal'))}</span><input name="fiscal_start_month" type="number" min="1" max="12" value="${esc(x.fiscal_start_month || 1)}"></label></div>
        <label class="field"><span>${esc(t('ac_note'))}</span><textarea name="notes" rows="2" maxlength="2000">${esc(x.notes || '')}</textarea></label>
        <label class="ckrow"><input type="checkbox" name="active" ${x.active === false ? '' : 'checked'}> ${esc(t('ac_r_active'))}</label>
        <button class="btn small primary-s">${esc(t('save'))}</button></form>`;
    return `<section class="card" id="acc-countries"><div class="shead"><h2>${esc(t('ac_pa_title'))}</h2><button class="btn link small" data-act="f-pa-newc">+ ${esc(t('ac_pa_add_country'))}</button></div>
      <p class="small muted">${esc(t('ac_pa_hint'))}</p>
      ${A.paMsg ? `<p class="okmsg">${esc(A.paMsg)}</p>` : ''}${A.paErr ? `<p class="err">${esc(A.paErr)}</p>` : ''}
      ${P.newCountry ? cf({}) : ''}
      ${(P.list || []).length ? `<label class="field"><span>${esc(t('ac_country'))}</span><select data-act="f-pa-country" data-noguard>${P.list.map(x => `<option value="${esc(x.code)}" ${P.code === x.code ? 'selected' : ''}>${esc(x.code)} · ${esc(nm(x))}${x.active === false ? ' (' + esc(t('ac_inactive')) + ')' : ''}</option>`).join('')}</select></label>` : ''}
      ${c ? `<details class="acadv"><summary>${esc(t('ac_pa_country_details'))}</summary>${cf(c)}</details>
        <div class="shead"><h3>${esc(t('ac_t_rules'))}</h3><button class="btn link small" data-act="f-pa-rule-new">+ ${esc(t('ac_new_rule'))}</button></div>
        ${P.re ? ruleForm(P.re, 'country') : ''}
        ${['sales', 'purchase', 'payroll'].map(dom => { const l = (P.data.rules || []).filter(r => r.domain === dom); return `<h4>${esc(t('ac_dom_' + dom))}</h4>${l.length ? l.map(r => ruleRow(r, 'f-pa-rule', true)).join('') : `<p class="muted small">${esc(t('ac_no_rules'))}</p>`}`; }).join('')}` : ''}
    </section>`;
  }
  async function paHandle(el) {
    const a = el.dataset.act, P = A.pa; A.paMsg = ''; A.paErr = '';
    if (a === 'f-pa-newc') { P.newCountry = !P.newCountry; return rr(); }
    if (a === 'f-pa-rule-new') { P.re = { country: P.code, domain: 'sales', party: 'customer', treatment: 'standard', grp: 'VAT', priority: 100 }; return rr(); }
    if (a === 'f-pa-rule-close') { P.re = null; return rr(); }
    if (a === 'f-pa-rule-edit') { const r = (P.data.rules || []).find(x => x.id === el.dataset.id); if (r) P.re = { ...r }; return rr(); }
    if (a === 'f-pa-rule-del') {
      if (!window.confirm(t('ac_confirm_delete'))) return;
      try { await store.accRuleDelete(el.dataset.id); A.paMsg = t('xl_saved'); } catch (e) { A.paErr = errOf(e); } return loadCountry();
    }
  }
  async function paSubmit(form) {
    const a = form.dataset.act, fd = new FormData(form), P = A.pa; A.paMsg = ''; A.paErr = '';
    try {
      if (a === 'f-pa-country-save') { const p = Object.fromEntries(fd.entries()); p.active = fd.get('active') != null; p.code = String(p.code || '').toUpperCase(); const c = await store.accCountrySave(p); P.code = c.code; P.newCountry = false; P.list = null; A.paMsg = t('xl_saved'); return rr(); }
      if (a === 'f-pa-rule-save') { const p = readRule(form, P.re); p.country = P.code; await store.accRuleSave(P.re.id, p, null); P.re = null; A.paMsg = t('xl_saved'); return loadCountry(); }
    } catch (e) { A.paErr = errOf(e); rr(); }
  }

  // ================= ملف المريض: الجنسية والفواتير =================
  function patientCard(d, o) {
    const p = d.patient || {}, T = A.pt;
    if (!o || !canBill(o)) return '';
    if (T.pid !== p.id) { Object.assign(T, { pid: p.id, inv: null, ed: null, natOpen: false, msg: '', err: '' }); setTimeout(() => ptLoad(o.id), 0); }
    const country = String(o.country || 'SA').toUpperCase(), citizen = p.nationality && p.nationality === country;
    const natTxt = p.nationality ? regionName(p.nationality) : t('ac_nat_unknown');
    return `<section class="card" id="ptacc"><div class="shead"><h2>${esc(t('ac_pt_title'))}</h2>${!T.ed ? `<button class="btn link small" data-act="fp-inv-new">+ ${esc(t('ac_new_invoice'))}</button>` : ''}</div>
      ${T.msg ? `<p class="okmsg">${esc(T.msg)}</p>` : ''}${T.err ? `<p class="err">${esc(T.err)}</p>` : ''}
      ${T.natOpen ? `<form class="acrow" data-act="fp-nat-save"><label class="field"><span>${esc(t('ac_nationality'))}</span><select name="nat"><option value="">—</option>${[...new Set([country].concat(NATS))].map(c => `<option value="${c}" ${p.nationality === c ? 'selected' : ''}>${esc(regionName(c))}</option>`).join('')}<option value="__" ${p.nationality && !NATS.includes(p.nationality) && p.nationality !== country ? 'selected' : ''}>${esc(t('ac_other'))}</option></select></label>
          <label class="field"><span>${esc(t('ac_other_code'))}</span><input name="code" maxlength="2" pattern="[A-Za-z]{2}" dir="ltr" value="${esc(p.nationality && !NATS.includes(p.nationality) ? p.nationality : '')}"></label>
          <label class="field"><span>${esc(t('ac_nid'))}</span><input name="nid" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" dir="ltr" autocomplete="off" placeholder="${esc(p.national_id ? '••••••' + String(p.national_id).slice(-4) : '')}"></label>
          <label class="ckrow"><input type="checkbox" name="verified" ${p.id_verified_at ? 'checked' : ''}> ${esc(t('ac_id_verified'))}</label>
          <button class="btn small primary-s">${esc(t('save'))}</button><button type="button" class="btn small ghost" data-act="fp-nat-close">${esc(t('ac_cancel'))}</button></form>`
        : `<div class="kv"><span>${esc(t('ac_nationality'))}: <b>${esc(natTxt)}</b>${citizen ? ` <span class="pill ok">${esc(t('ac_citizen'))}</span>` : ''}${p.id_verified_at ? ` <span class="pill ok">✓ ${esc(t('ac_id_verified'))}</span>` : (citizen ? ` <span class="pill wait">${esc(t('ac_id_not_verified'))}</span>` : '')}${p.national_id ? ` <small class="muted" dir="ltr">••••••${esc(String(p.national_id).slice(-4))}</small>` : ''}</span>
          <button class="btn small ghost" data-act="fp-nat-open">${esc(t('ac_edit'))}</button></div>
          ${citizen && !p.id_verified_at ? `<p class="small muted">${esc(t('ac_verify_hint'))}</p>` : ''}${citizen && !p.national_id ? `<p class="small muted">${esc(t('ac_nid_hint'))}</p>` : ''}`}
      ${T.ed ? invEditor(T.ed, 'fp') : T.inv === null ? `<p class="small muted">…</p>` : T.inv.length ? `<div class="list">${T.inv.map(i => `<div class="kv"><span><b>${esc(i.number || t('ac_draft'))}</b> <small class="muted">${esc(dshow(i.issue_date || i.created_at))}</small></span>
          <span class="btnrow"><span class="pill ${i.status === 'issued' ? 'ok' : i.status === 'void' ? 'bad' : ''}">${esc(t('ac_st_' + i.status))}</span><b>${esc(money(i.total, i.currency))}</b><button class="btn small ghost" data-act="fp-inv-open" data-id="${esc(i.id)}">${esc(t('ac_open'))}</button></span></div>`).join('')}</div>`
        : `<p class="small muted">${esc(t('ac_no_invoices'))}</p>`}
    </section>`;
  }
  async function ptLoad(orgId) { const T = A.pt, pid = T.pid; try { const l = await store.accInvoices(orgId, pid); if (T.pid === pid) T.inv = l; } catch (e) { if (T.pid === pid) T.inv = []; } rr(); }
  async function ptHandle(el) {
    const a = el.dataset.act, T = A.pt, o = org(); T.msg = ''; T.err = '';
    const pat = () => { const d = window.RafiqPatients && window.RafiqPatients.state && window.RafiqPatients.state.data; return d && d.patient; };
    if (a === 'fp-nat-open') { T.natOpen = true; return rr(); }
    if (a === 'fp-nat-close') { T.natOpen = false; return rr(); }
    if (a === 'fp-inv-new') { const p = pat() || { id: T.pid }; T.ed = blankInv({ id: p.id, full_name: p.full_name, nationality: p.nationality }); return rr(); }
    if (a === 'fp-inv-open') {
      try { const s = await store.accInvoiceGet(el.dataset.id); T.ed = { ...blankInv({ id: s.patient_id, ...s.patient }), saved: s, note: s.note || '', lines: (s.lines || []).map(l => ({ description: l.description, kind: l.kind, qty: l.qty, unit_price: l.unit_price, discount: l.discount })) }; } catch (e) { T.err = errOf(e); }
      return rr();
    }
    if (a.startsWith('fp-inv-') && T.ed) {
      const r = await invAction(a.slice(3), el, T.ed, (x) => { T.ed = x; }, () => ptLoad(o.id));
      if (A.err) { T.err = A.err; A.err = ''; } if (A.msg) { T.msg = A.msg; A.msg = ''; }
      return r;
    }
  }
  async function ptSubmit(form) {
    const a = form.dataset.act, fd = new FormData(form), T = A.pt, o = org();
    if (a === 'fp-nat-save') {
      let nat = String(fd.get('nat') || ''); if (nat === '__') nat = String(fd.get('code') || '').toUpperCase();
      const nid = String(fd.get('nid') || '').replace(/\D/g, '');
      if (nid && (nid.length !== 10 || (nat === String(o.country || 'SA').toUpperCase() && nid[0] !== '1'))) { T.err = t('ac_nid_bad'); return rr(); }
      try { await store.patientSetNationality(T.pid, nat, fd.get('verified') != null, nid || null); T.natOpen = false; T.msg = t('xl_saved');
        const d = window.RafiqPatients && window.RafiqPatients.state && window.RafiqPatients.state.data; if (d && d.patient) { d.patient.nationality = nat || null; if (nid) d.patient.national_id = nid; d.patient.id_verified_at = fd.get('verified') != null ? (d.patient.id_verified_at || new Date().toISOString()) : null; } }
      catch (e) { T.err = errOf(e); }
      return rr();
    }
    if (a === 'fp-inv-save') { await invSave(form, T.ed, o.id, () => ptLoad(o.id)); if (A.err) { T.err = A.err; A.err = ''; } if (A.msg) { T.msg = A.msg; A.msg = ''; } return rr(); }
  }

  // واجهة عامة
  function route(el) {
    const a = el.dataset.act;
    if (a.startsWith('fp-')) return ptHandle(el);
    if (a.startsWith('f-co-')) { const comp = ((org() || (app().co && app().co()) || {}).company) || {}; return coHandle(el, comp); }
    if (a.startsWith('f-pa-')) return paHandle(el);
    return handle(el);
  }
  window.RafiqAcc = { view, open, handle: route, change, submit, companyView, platformSection, patientCard, canAcc, state: A };
})();
