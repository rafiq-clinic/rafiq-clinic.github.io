// ميزات النمو للطاقم: خطة العلاج بالسعر، المدفوعات، المعمل، شرح الإجراء، ملف الحالة،
// التذكير والتأكيد، طلب التقييم، المالية، متابعة المرضى، التقييمات، الإعدادات، والإضافات المدفوعة المقفلة
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const tIn = (lang, k, v) => { const X = I18.pack(lang || 'ar'); let s = X[k] != null ? X[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fDate = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const fShort = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short' });
  const fDT = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const phoneOf = (p) => window.RafiqPatients && window.RafiqPatients.intlPhone ? window.RafiqPatients.intlPhone(p) : String(p || '').replace(/\D/g, '');
  const wa = (phone, text) => window.RafiqChan.url(phone, text);
  const first = (n) => String(n || '').trim().split(/\s+/)[0];
  const roles = (org) => (org && org.me && org.me.roles) || [];
  const isDoc = (org) => roles(org).includes('doctor'), isAdmin = (org) => roles(org).includes('admin'), isRec = (org) => roles(org).includes('reception');
  const isDental = (org) => (org.departments || []).some(d => d.specialty === 'dental');
  const CURS = ['SAR', 'EGP', 'AED', 'KWD', 'QAR', 'BHD', 'OMR', 'JOD', 'IQD', 'MAD', 'TND', 'DZD', 'LYD', 'TRY', 'PKR', 'INR', 'MYR', 'IDR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'];
  const CC_CUR = { SA: 'SAR', EG: 'EGP', AE: 'AED', KW: 'KWD', QA: 'QAR', BH: 'BHD', OM: 'OMR', JO: 'JOD', IQ: 'IQD', MA: 'MAD', TN: 'TND', DZ: 'DZD', LY: 'LYD', TR: 'TRY', PK: 'PKR', IN: 'INR', MY: 'MYR', ID: 'IDR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', DE: 'EUR', FR: 'EUR' };
  const orgCur = (org) => CC_CUR[(org && org.country) || ''] || 'USD';
  const curName = (c, lang) => (!c || c === 'SAR') ? (lang ? I18.pack(lang).cur_sar : t('cur_sar')) : c;
  const money = (n, c, lang) => { const v = Number(n || 0); return new Intl.NumberFormat(lang === 'en' ? 'en-GB' : I18.loc, { maximumFractionDigits: 2 }).format(v) + ' ' + curName(c, lang); };
  const LANGS = { ar: 'العربية', en: 'English' };

  const G = {
    view: null, err: '', busy: '', msg: '', ask: '', ctx: null,
    cat: {}, adOpen: {}, adMsg: {},
    fin: { period: 'month', rows: null }, rc: { months: 6, rows: null }, lab: { tab: 'open', rows: null }, rv: null, st: { url: '' },
    f: { pid: null, plans: null, pays: null, bal: null, labs: null, pe: null, payOpen: false, labOpen: false, ex: 'implant', exLang: I18.lang },
    rem: { open: false }
  };

  // ---------------- الإضافات المدفوعة المقفلة (نفس فكرة المساعد الصوتي) ----------------
  async function loadCat(code) { if (G.cat[code] === undefined) { G.cat[code] = null; try { G.cat[code] = await store.addonInfo(code); } catch (e) { G.cat[code] = null; } } }
  function addonPanel(code, icon) {
    const c = G.cat[code] || { active: false, plans: [], trial_sessions: 0 };
    const plans = Array.isArray(c.plans) ? c.plans : [], open = !!G.adOpen[code];
    // جمع عربي: من ٣ إلى ١٠ بصيغة الجمع (٥ صور، ١١ صورة)
    const unit = (n) => t('ad_' + code + (n >= 3 && n <= 10 ? '_unit_pl' : '_unit'), { n });
    return `<button class="scribebtn ${c.active ? 'live' : ''}" data-act="g-ad" data-code="${code}" aria-expanded="${open}"><span class="mic" aria-hidden="true">${icon}</span><span>${esc(t('ad_' + code + '_btn'))}</span>${c.active ? '' : `<span class="soon">🔒 ${esc(t('sc_soon'))}</span>`}</button>
      ${open ? `<div class="scribeinfo">
        <b>${esc(t('ad_' + code + '_title'))}</b>
        <ul>${(L['ad_' + code + '_f'] || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <h3 class="sc_h">${esc(t('sc_prices'))}</h3>
        ${plans.length ? `<div class="plans">${plans.map(p => `<div class="plan"><b>${esc(p.name)}</b><span class="pr">${esc(p.price)} ${esc(curName(p.currency))}</span><small>${esc(t(p.period === 'year' ? 'sc_per_year' : 'sc_per_month'))}${p.sessions ? ' · ' + esc(unit(p.sessions)) : ''}</small></div>`).join('')}</div>`
          : `<p class="small muted">${esc(t('sc_prices_soon'))}</p>`}
        ${c.trial_sessions ? `<p class="small">${esc(t('ad_trial', { u: unit(c.trial_sessions) }))}</p>` : ''}
        ${c.active ? `<button class="btn ok block" data-act="g-ad-start" data-code="${code}">${esc(t('sc_start'))}</button>${G.adMsg[code] ? `<p class="small muted">${esc(G.adMsg[code])}</p>` : ''}`
          : `<p class="small muted">${esc(t('sc_note'))}</p>`}
      </div>` : ''}`;
  }

  // ---------------- لوحة التحكم ----------------
  function modules(org) {
    const out = [['money', 'm_finance', 'g-open', 'finance'], ['bell', 'm_recall', 'g-open', 'recall']];
    if (isDental(org) && (isDoc(org) || isAdmin(org) || isRec(org))) out.push(['lab', 'm_lab', 'g-open', 'lab']);
    if (isDoc(org) || isAdmin(org)) out.push(['star', 'm_reviews', 'g-open', 'reviews']);
    if (isAdmin(org)) out.push(['gear', 'm_settings', 'g-open', 'settings']);
    return out;
  }

  // ---------------- ملف المريض ----------------
  async function loadFile(pid, rerender) {
    Object.assign(G.f, { pid, changes: [], plans: null, pays: null, bal: null, labs: null, pe: null, payOpen: false, labOpen: false });
    G.err = ''; G.ask = '';
    await Promise.all([
      store.listPlans(pid).then(x => { G.f.plans = x; }).catch(() => { G.f.plans = []; }),
      store.listPlanChanges(pid).then(x => { G.f.changes = x; }).catch(() => { G.f.changes = []; }),
      store.listPayments(pid).then(x => { G.f.pays = x; }).catch(() => { G.f.pays = []; }),
      store.balance(pid).then(x => { G.f.bal = x; }).catch(() => { G.f.bal = null; }),
      store.listLab(pid).then(x => { G.f.labs = x; }).catch(() => { G.f.labs = []; }),
      loadCat('xray_ai')
    ]);
    if (G.f.pid === pid) rerender();
  }

  function caseFileBtn(d, org) {
    if (!isDoc(org)) return '';
    return `<a class="btn small block cfbtn" href="case-file.html?p=${encodeURIComponent(d.patient.id)}">📄 ${esc(t('cfile_btn'))}</a>`;
  }
  function xrayPanel(org) { return isDoc(org) && isDental(org) ? addonPanel('xray_ai', '🩻') : ''; }

  function planEditor(org) {
    const e = G.f.pe;
    const sub = e.items.reduce((s, x) => s + (Number(x.price) || 0) * (Number(x.qty) || 1), 0);
    return `<form data-act="g-plan" class="stack note-form" novalidate>
      ${e.change ? `<p class="note">${esc(e.title)}</p>` : `<label class="field"><span>${esc(t('tp_name'))}</span><input name="title" data-act="g-pe" data-k="title" value="${esc(e.title)}" placeholder="${esc(t('tp_name_ph'))}" required></label>`}
      ${e.change ? '' : `<div class="frow2">
        <label class="field"><span>${esc(t('tp_lang'))}</span><select data-act="g-pe" data-k="lang">${Object.keys(LANGS).map(l => `<option value="${l}" ${e.lang === l ? 'selected' : ''}>${LANGS[l]}</option>`).join('')}</select></label>
        <label class="field"><span>${esc(t('tp_currency'))}</span><select data-act="g-pe" data-k="currency">${CURS.map(c => `<option ${e.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      </div>`}
      <datalist id="gprocs">${(I18.pack(e.lang).tp_procs || []).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="pitems">
        <div class="pitem phead2"><span>${esc(t('tp_tooth'))}</span><span>${esc(t('tp_proc'))}</span><span>${esc(t('tp_price'))}</span><span>${esc(t('tp_qty'))}</span><span></span></div>
        ${e.items.map((x, i) => `<div class="pitem">
          <input data-act="g-pe" data-k="tooth" data-i="${i}" value="${esc(x.tooth || '')}" inputmode="numeric" dir="ltr" aria-label="${esc(t('tp_tooth'))}">
          <input data-act="g-pe" data-k="procedure" data-i="${i}" value="${esc(x.procedure || '')}" list="gprocs" aria-label="${esc(t('tp_proc'))}">
          <input data-act="g-pe" data-k="price" data-i="${i}" value="${esc(x.price === '' || x.price == null ? '' : x.price)}" type="number" min="0" step="any" inputmode="decimal" dir="ltr" aria-label="${esc(t('tp_price'))}">
          <input data-act="g-pe" data-k="qty" data-i="${i}" value="${esc(x.qty || 1)}" type="number" min="1" inputmode="numeric" dir="ltr" aria-label="${esc(t('tp_qty'))}">
          <button type="button" class="btn link danger small" data-act="g-pe-del" data-i="${i}" aria-label="${esc(t('tp_delete'))}">✕</button></div>`).join('')}
        <button type="button" class="btn link small" data-act="g-pe-add">${esc(t('tp_add_item'))}</button>
      </div>
      <div class="frow2">
        <label class="field"><span>${esc(t('tp_discount'))}</span><input data-act="g-pe" data-k="discount" type="number" min="0" step="any" inputmode="decimal" dir="ltr" value="${esc(e.discount || '')}"></label>
        <div class="field"><span>${esc(t('tp_total'))}</span><b class="ptotal" id="gpe-total">${esc(money(Math.max(0, sub - (Number(e.discount) || 0)), e.currency))}</b></div>
      </div>
      <label class="field"><span>${esc(t('tp_install'))}</span><input data-act="g-pe" data-k="installments" value="${esc(e.installments || '')}" placeholder="${esc(t('tp_install_ph'))}"></label>
      <label class="field"><span>${esc(t('tp_notes'))}</span><textarea data-act="g-pe" data-k="notes" rows="2">${esc(e.notes || '')}</textarea></label>
      ${e.change ? `<label class="field"><span>${esc(t('pc_reason'))}</span><input data-act="g-pe" data-k="reason" maxlength="300" value="${esc(e.reason || '')}" placeholder="${esc(t('pc_reason_ph'))}"></label>` : ''}
      ${G.err ? `<p class="err" role="alert">${esc(G.err)}</p>` : ''}
      <div class="btnrow"><button class="btn primary" ${G.busy === 'plan' ? 'disabled' : ''}>${esc(G.busy === 'plan' ? t('saving') : t(e.change ? 'pc_submit' : 'tp_save'))}</button><button type="button" class="btn" data-act="g-pe-close">${esc(t('back'))}</button></div>
    </form>`;
  }
  function changeLink(c, p) { return base() + 'plan-change.html?t=' + encodeURIComponent(c.token) + '&lang=' + (p.lang || 'ar'); }
  function planLink(p) { return base() + 'plan.html?t=' + encodeURIComponent(p.token) + '&lang=' + (p.lang || 'ar'); }
  function plansView(d, org) {
    const ps = G.f.plans;
    const fn = first(d.patient.full_name);
    return `<section class="card" id="g-plans">
      <div class="shead"><h2>${esc(t('gp_title'))}</h2>${!G.f.pe ? `<button class="btn link small" data-act="g-pe-new">${esc(t('tp_new'))}</button>` : ''}</div>
      ${G.f.pe ? planEditor(org) : ''}
      ${ps === null ? `<p class="muted small">${esc(t('loading'))}</p>` : !ps.length ? (!G.f.pe ? `<p class="muted small">${esc(t('gp_none'))}</p>` : '') : ps.map(p => {
        const done = p.items.filter(x => x.done).length;
        const msg = tIn(p.lang, 'wa_plan', { name: fn, org: org.name, link: planLink(p) });
        const chs = (G.f.changes || []).filter(c => c.plan_id === p.id), pend = chs.find(c => c.status === 'pending'), decided = chs.filter(c => c.status === 'approved' || c.status === 'rejected');
        return `<div class="planitem st-${esc(p.status)}">
          <div class="cnhead"><b>${esc(p.title)}</b><span class="pill ${p.status === 'accepted' ? 'ok' : p.status === 'sent' ? 'wait' : ''}">${esc(t('tp_st_' + p.status))}</span></div>
          <p class="small muted">${esc(fDate.format(new Date(p.created_at)))} · <b class="money">${esc(money(p.total, p.currency))}</b>${p.status === 'accepted' ? ' · ' + esc(t('tp_items_done', { d: done, n: p.items.length })) : ''}</p>
          ${p.status === 'accepted' ? `<ul class="pchecks">${p.items.map((x, i) => `<li><label class="check"><input type="checkbox" data-act="g-pdone" data-id="${esc(p.id)}" data-i="${i}" ${x.done ? 'checked' : ''}><span>${x.tooth ? esc(t('tooth_n', { n: x.tooth })) + ' · ' : ''}${esc(x.procedure)}${x.qty > 1 ? ' ×' + esc(x.qty) : ''}</span></label></li>`).join('')}</ul>`
            : `<p class="small">${p.items.map(x => (x.tooth ? x.tooth + ' ' : '') + x.procedure).map(esc).join(L.sep)}</p>`}
          ${pend ? `<div class="note"><b>${esc(t('pc_pending'))}</b><br><small>${esc(t('pc_new_total'))}: <b class="money">${esc(money(pend.new_total, p.currency))}</b>${pend.reason ? ' · ' + esc(pend.reason) : ''}</small>
            <div class="btnrow wrap"><a class="btn small wa" href="${esc(wa(d.patient.phone, tIn(p.lang, 'wa_pchange', { name: fn, org: org.name, link: changeLink(pend, p) })))}" target="_blank" rel="noopener">${esc(t('pc_send'))}</a><button class="btn small link danger" data-act="g-pccancel" data-id="${esc(pend.id)}">${esc(t('pc_cancel'))}</button></div></div>` : ''}
          ${decided.length ? `<details class="small"><summary>${esc(t('pc_hist'))} (${decided.length})</summary><ul>${decided.map(c => `<li>${esc(fDate.format(new Date(c.decided_at)))} · ${esc(money(c.old_total, p.currency))} ← ${esc(money(c.new_total, p.currency))}${c.status === 'rejected' ? ' · ' + esc(t('pc_rejected')) : ''}</li>`).join('')}</ul></details>` : ''}
          <div class="btnrow wrap">
            ${p.status === 'draft' || p.status === 'sent' ? `<a class="btn small wa" href="${esc(wa(d.patient.phone, msg))}" target="_blank" rel="noopener" data-act="g-psend" data-id="${esc(p.id)}">${esc(t('tp_send'))}</a>` : ''}
            ${p.status !== 'draft' ? `<a class="btn small" href="${esc(planLink(p))}" target="_blank" rel="noopener">${esc(t('gp_view'))}</a>` : ''}
            ${p.status === 'accepted' && !pend ? `<button class="btn small ghost" data-act="g-pchg" data-id="${esc(p.id)}">${esc(t('pc_edit'))}</button>` : ''}
            ${p.status === 'accepted' ? `<a class="btn small" href="plan-doc.html?id=${encodeURIComponent(p.id)}" target="_blank" rel="noopener">${esc(t('pc_print'))}</a>` : ''}
            ${p.status === 'draft' || p.status === 'sent' ? `<button class="btn small ghost" data-act="g-pedit" data-id="${esc(p.id)}">${esc(t('gp_edit'))}</button>` : ''}
            ${p.status === 'draft' ? `<button class="btn small link danger" data-act="g-pdel" data-id="${esc(p.id)}">${esc(G.ask === 'del' + p.id ? t('tp_confirm') : t('tp_delete'))}</button>` : ''}
            ${p.status === 'sent' ? `<button class="btn small link danger" data-act="g-pcancel" data-id="${esc(p.id)}">${esc(G.ask === 'can' + p.id ? t('tp_confirm') : t('tp_cancel'))}</button>` : ''}
          </div></div>`;
      }).join('')}
    </section>`;
  }

  function payView(d, org) {
    const b = G.f.bal, pays = G.f.pays || [], cur = (b && b.currency) || orgCur(org);
    const fn = first(d.patient.full_name);
    return `<section class="card" id="g-pay">
      <div class="shead"><h2>${esc(t('py_title'))}</h2>${!G.f.payOpen ? `<button class="btn link small" data-act="g-pay-open">${esc(t('py_add'))}</button>` : ''}</div>
      ${b && (b.accepted_total > 0 || b.paid > 0) ? `<div class="balgrid">
        <div><small>${esc(t('py_accepted'))}</small><b>${esc(money(b.accepted_total, cur))}</b></div>
        <div><small>${esc(t('py_paid'))}</small><b>${esc(money(b.paid, cur))}</b></div>
        <div class="${b.balance > 0 ? 'due' : 'clear'}"><small>${esc(t('py_balance'))}</small><b>${esc(money(b.balance, cur))}</b></div></div>` : ''}
      ${G.f.payOpen ? `<form data-act="g-pay" class="stack note-form" novalidate>
        <div class="frow2">
          <label class="field"><span>${esc(t('py_amount'))}</span><input name="amount" type="number" min="0" step="any" inputmode="decimal" dir="ltr" required></label>
          <label class="field"><span>${esc(t('py_method'))}</span><select name="method">${Object.keys(L.py_methods).map(k => `<option value="${k}">${esc(L.py_methods[k])}</option>`).join('')}</select></label>
        </div>
        <label class="field"><span>${esc(t('py_note'))}</span><input name="note" maxlength="300"></label>
        ${G.err && G.busy !== 'plan' ? `<p class="err" role="alert">${esc(G.err)}</p>` : ''}
        <div class="btnrow"><button class="btn primary" ${G.busy === 'pay' ? 'disabled' : ''}>${esc(G.busy === 'pay' ? t('saving') : t('save'))}</button><button type="button" class="btn" data-act="g-pay-close">${esc(t('back'))}</button></div>
      </form>` : ''}
      ${pays.length ? pays.map(p => {
        const rc = t('wa_receipt', { org: org.name, amount: money(p.amount, cur), name: fn, d: fDate.format(new Date(p.paid_at)), balance: money(b ? b.balance : 0, cur) });
        return `<div class="payrow"><div><b class="money">${esc(money(p.amount, cur))}</b> <small class="muted">${esc(L.py_methods[p.method] || p.method)} · ${esc(fDT.format(new Date(p.paid_at)))}</small>${p.note ? `<small class="muted2">${esc(p.note)}</small>` : ''}</div>
          <div class="btnrow"><a class="btn small wa" href="${esc(wa(d.patient.phone, rc))}" target="_blank" rel="noopener">${esc(t('py_receipt'))}</a>${isAdmin(org) ? `<button class="btn small link danger" data-act="g-paydel" data-id="${esc(p.id)}">${esc(G.ask === 'pay' + p.id ? t('tp_confirm') : '✕')}</button>` : ''}</div></div>`;
      }).join('') : (!G.f.payOpen ? `<p class="muted small">${esc(t('py_none'))}</p>` : '')}
    </section>`;
  }

  function labStatus(x) {
    const overdue = x.status === 'sent' && x.due_at && x.due_at < store.localDate(new Date());
    return `<span class="pill ${x.status === 'fitted' ? 'ok' : x.status === 'remake' || overdue ? 'bad' : x.status === 'received' ? 'wait' : ''}">${esc(L.lb_st[x.status] || x.status)}${overdue ? ' · ' + esc(t('lb_overdue')) : ''}</span>`;
  }
  function labActs(x) {
    const nx = x.status === 'sent' ? [['received', 'lb_act_received']] : x.status === 'received' ? [['fitted', 'lb_act_fitted'], ['remake', 'lb_act_remake']] : x.status === 'remake' ? [['received', 'lb_act_received']] : [];
    return nx.map(([s, k]) => `<button class="btn small ${s === 'remake' ? 'ghost' : ''}" data-act="g-labst" data-id="${esc(x.id)}" data-v="${s}">${esc(t(k))}</button>`).join('');
  }
  function labRow(x, withName) {
    return `<div class="labrow"><div><b>${esc(x.work)}</b>${x.tooth ? ' · ' + esc(t('tooth_n', { n: x.tooth })) : ''}${x.shade ? ' · ' + esc(x.shade) : ''}
      <small class="muted">${withName && x.patients ? `<button class="linkname" data-act="g-openp" data-id="${esc(x.patient_id)}">${esc(x.patients.full_name)}</button> · ` : ''}${esc(x.lab_name)}${x.due_at ? ' · ' + esc(t('lb_due_d', { d: fShort.format(new Date(x.due_at + 'T12:00:00')) })) : ''}</small>
      ${x.note ? `<small class="muted2">${esc(x.note)}</small>` : ''}</div>
      <div class="side">${labStatus(x)}<div class="btnrow">${Array.isArray(x.stages) && x.stages.length ? '' : labActs(x)}</div></div>
      ${window.RafiqDLab ? `<div class="labx">${window.RafiqDLab.orderExtra(x)}</div>` : ''}</div>`;
  }
  function labView(d, org) {
    if (!isDental(org)) return '';
    const ls = G.f.labs || [];
    const names = Array.from(new Set(ls.map(x => x.lab_name)));
    return `<section class="card" id="g-lab">
      <div class="shead"><h2>${esc(t('lb_title'))}</h2>${!G.f.labOpen ? `<button class="btn link small" data-act="g-lab-open">${esc(t('lb_new'))}</button>` : ''}</div>
      ${G.f.labOpen ? `<form data-act="g-lab" class="stack note-form" novalidate>
        <datalist id="glabs">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        <label class="field"><span>${esc(t('lb_lab'))} <b class="req">*</b></span><input name="lab_name" list="glabs" required maxlength="120" value="${esc(names[names.length - 1] || '')}"></label>
        <label class="field"><span>${esc(t('lb_work'))} <b class="req">*</b></span><input name="work" required maxlength="300" placeholder="${esc(t('lb_work_ph'))}"></label>
        <div class="frow2"><label class="field"><span>${esc(t('tp_tooth'))}</span><input name="tooth" dir="ltr" maxlength="40"></label>
          <label class="field"><span>${esc(t('lb_shade'))}</span><input name="shade" dir="ltr" maxlength="20"></label></div>
        <div class="frow2"><label class="field"><span>${esc(t('lb_due'))}</span><input name="due_at" type="date" dir="ltr"></label>
          <label class="field"><span>${esc(t('lb_cost'))}</span><input name="cost" type="number" min="0" step="any" inputmode="decimal" dir="ltr"></label></div>
        <label class="field"><span>${esc(t('lb_note'))}</span><input name="note" maxlength="500"></label>
        ${window.RafiqDLab ? window.RafiqDLab.formExtra() : ''}
        ${G.err ? `<p class="err" role="alert">${esc(G.err)}</p>` : ''}
        <div class="btnrow"><button class="btn primary" ${G.busy === 'lab' ? 'disabled' : ''}>${esc(G.busy === 'lab' ? t('saving') : t('save'))}</button><button type="button" class="btn" data-act="g-lab-close">${esc(t('back'))}</button></div>
      </form>` : ''}
      ${ls.length ? ls.map(x => labRow(x, false)).join('') : (!G.f.labOpen ? `<p class="muted small">${esc(t('lb_none'))}</p>` : '')}
    </section>`;
  }

  function explainView(d, org) {
    const X = window.RAFIQ_EXPLAIN; if (!X || !isDental(org)) return '';
    const keys = Object.keys(X), k = X[G.f.ex] ? G.f.ex : keys[0], lg = G.f.exLang;
    const link = base() + 'explain.html?p=' + k + '&lang=' + lg;
    const msg = tIn(lg, 'wa_explain', { name: first(d.patient.full_name), proc: X[k][lg].t, org: org.name, link });
    return `<section class="card" id="g-ex">
      <h2>${esc(t('exp_title'))}</h2><p class="small muted">${esc(t('ex_hint'))}</p>
      <div class="frow2"><select data-act="g-ex" aria-label="${esc(t('exp_title'))}">${keys.map(x => `<option value="${x}" ${x === k ? 'selected' : ''}>${esc(X[x][I18.lang] ? X[x][I18.lang].t : X[x].ar.t)}</option>`).join('')}</select>
        <select data-act="g-exlang" aria-label="${esc(t('tp_lang'))}">${Object.keys(LANGS).map(l => `<option value="${l}" ${lg === l ? 'selected' : ''}>${LANGS[l]}</option>`).join('')}</select></div>
      <div class="btnrow"><a class="btn small wa" href="${esc(wa(d.patient.phone, msg))}" target="_blank" rel="noopener">${esc(t('ex_send'))}</a><a class="btn small" href="${esc(link)}" target="_blank" rel="noopener">${esc(t('ex_preview'))}</a></div>
    </section>`;
  }

  function medSections(d, org) { return isDoc(org) ? plansView(d, org) + labView(d, org) + explainView(d, org) : ''; }
  function paySection(d, org) { return payView(d, org); }

  // ---------------- المواعيد: التذكير، التأكيد، طلب التقييم ----------------
  function tzKey(org, date) { return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: org.timezone || undefined }).format(date); }
  function tomorrowList(appts, org) {
    const k = tzKey(org, new Date(Date.now() + 864e5));
    return (appts || []).filter(a => a.status === 'booked' && tzKey(org, new Date(a.starts_at)) === k);
  }
  function remindBar(appts, org) {
    loadCat('auto_reminders');
    const list = tomorrowList(appts, org);
    const fT = new Intl.DateTimeFormat(I18.loc, { hour: 'numeric', minute: '2-digit', timeZone: org.timezone || undefined });
    const when = new Intl.DateTimeFormat(I18.loc, { weekday: 'long', hour: 'numeric', minute: '2-digit', timeZone: org.timezone || undefined });
    return `<button class="btn block remindbtn" data-act="g-rem" aria-expanded="${G.rem.open}">🔔 ${esc(t('rm_btn', { n: list.length }))}</button>
      ${G.rem.open ? `<div class="card remind">
        <h3>${esc(t('rm_title'))}</h3><p class="small muted">${esc(t('rm_hint'))}</p>
        ${list.length ? list.map(a => {
          const p = a.patients || {};
          const msg = t('wa_remind', { name: first(a.booked_name || p.full_name), org: org.name, when: when.format(new Date(a.starts_at)), link: base() + 'confirm.html?t=' + encodeURIComponent(a.public_token) });
          return `<div class="remrow"><span><b>${esc(fT.format(new Date(a.starts_at)))}</b> ${esc(p.full_name)}${a.confirmed_at ? ` <span class="pill ok">${esc(t('st_confirmed'))}</span>` : ''}</span>
            <a class="btn small wa" href="${esc(wa(p.phone, msg))}" target="_blank" rel="noopener" data-act="g-remind" data-id="${esc(a.id)}">${esc(a.reminded_at ? t('rm_sent') : t('rm_send'))}</a></div>`;
        }).join('') : `<p class="muted small">${esc(t('rm_none'))}</p>`}
        ${addonPanel('auto_reminders', '🤖')}
      </div>` : ''}`;
  }
  function rowBadges(a) {
    return ((a.patients || {}).blocked_at ? `<span class="pill bad">⛔ ${esc(t('bk_short'))}</span>` : '') + (a.confirmed_at && a.status !== 'cancelled' ? `<span class="pill ok">${esc(t('st_confirmed'))}</span>` : '')
      + (a.cancelled_by_patient ? `<span class="pill bad">${esc(t('st_cancel_patient'))}</span>` : '')
      + (a.reminded_at && !a.confirmed_at && a.status === 'booked' ? `<span class="pill">${esc(t('st_reminded'))}</span>` : '');
  }
  function rowActions(a, org) {
    if (a.status !== 'done' || !a.public_token) return '';
    const p = a.patients || {};
    const msg = t('wa_review', { org: org.name, name: first(a.booked_name || p.full_name), link: base() + 'review.html?t=' + encodeURIComponent(a.public_token) });
    return `<a class="btn small wa" href="${esc(wa(p.phone, msg))}" target="_blank" rel="noopener" data-act="g-revreq" data-id="${esc(a.id)}">${esc(a.review_requested_at ? t('rv_asked') : t('rv_ask'))}</a>`;
  }

  // ---------------- الشاشات المستقلة ----------------
  function periodRange(k) {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    if (k === 'today') return [d, new Date(d.getTime() + 864e5)];
    const m0 = new Date(d.getFullYear(), d.getMonth(), 1);
    if (k === 'last') return [new Date(d.getFullYear(), d.getMonth() - 1, 1), m0];
    return [m0, new Date(d.getFullYear(), d.getMonth() + 1, 1)];
  }
  function viewFinance(org) {
    const rows = G.fin.rows, cur = orgCur(org);
    const tot = (rows || []).reduce((s, r) => s + Number(r.amount), 0);
    const by = {}; (rows || []).forEach(r => { by[r.method] = (by[r.method] || 0) + Number(r.amount); });
    return `<h1>${esc(t('fn_title'))}</h1>
      <div class="chips filt">${['today', 'month', 'last'].map(k => `<button class="chip ${G.fin.period === k ? 'sel' : ''}" data-act="g-fper" data-v="${k}">${esc(t('fn_' + k))}</button>`).join('')}</div>
      ${!isAdmin(org) && !isRec(org) ? `<p class="note small">${esc(t('fn_mine_note'))}</p>` : ''}
      ${rows === null ? `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>` : `
      <div class="statgrid">
        <div class="stat big"><small>${esc(t('fn_total'))}</small><b>${esc(money(tot, cur))}</b></div>
        <div class="stat"><small>${esc(t('fn_count'))}</small><b>${esc(rows.length)}</b></div>
        ${Object.keys(L.py_methods).filter(k => by[k]).map(k => `<div class="stat"><small>${esc(L.py_methods[k])}</small><b>${esc(money(by[k], cur))}</b></div>`).join('')}
      </div>
      <div class="card list">${rows.length ? rows.map(r => `<div class="payrow"><div><b class="money">${esc(money(r.amount, cur))}</b> <small class="muted">${esc(L.py_methods[r.method] || r.method)} · ${esc(fDT.format(new Date(r.paid_at)))}</small></div>
        <button class="linkname" data-act="g-openp" data-id="${esc(r.patient_id)}">${esc(r.patients && r.patients.full_name || '')}</button></div>`).join('') : `<p class="muted small">${esc(t('py_none'))}</p>`}</div>`}
      ${window.RafiqMore ? window.RafiqMore.commissionView(org) : ''}
      ${G.err ? `<p class="err">${esc(G.err)}</p>` : ''}`;
  }
  function viewRecall(org) {
    const rows = G.rc.rows;
    const link = base() + 'book.html?s=' + (org.me && org.me.booking_slug && isDoc(org) && org.kind === 'complex' ? org.me.booking_slug : org.booking_slug);
    return `<h1>${esc(t('rcl_title'))}</h1><p class="muted">${esc(t('rc_hint'))}</p>
      <label class="field inline"><span>${esc(t('rc_months'))}</span><select data-act="g-rcm">${[3, 6, 9, 12].map(n => `<option value="${n}" ${G.rc.months === n ? 'selected' : ''}>${esc(t('rc_m', { n }))}</option>`).join('')}</select></label>
      ${rows === null ? `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>` : rows.length ? `<div class="card list">${rows.map(r => {
        const msg = t(r.reason === 'plan' ? 'wa_recall_plan' : 'wa_recall_check', { name: first(r.full_name), org: org.name, link });
        return `<div class="recrow"><div><button class="linkname" data-act="g-openp" data-id="${esc(r.id)}">${esc(r.full_name)}</button>
          <small class="${r.reason === 'plan' ? 'warn' : 'muted'}">${esc(r.reason === 'plan' ? t('rc_plan', { n: r.pending_items }) : t('rc_checkup', { d: r.last_visit ? fDate.format(new Date(r.last_visit)) : '—' }))}</small></div>
          <div class="btnrow"><a class="btn small wa" href="${esc(wa(r.phone, msg))}" target="_blank" rel="noopener">${esc(t('rc_send'))}</a><button class="btn small ghost" data-act="g-rcdone" data-id="${esc(r.id)}">${esc(t('rc_done'))}</button></div></div>`;
      }).join('')}</div>` : `<div class="card empty">${esc(t('rc_none'))}</div>`}
      ${G.err ? `<p class="err">${esc(G.err)}</p>` : ''}`;
  }
  function viewLab(org) {
    const rows = G.lab.rows;
    const open = (rows || []).filter(x => x.status === 'sent' || x.status === 'received' || x.status === 'remake');
    const closed = (rows || []).filter(x => x.status === 'fitted');
    const list = G.lab.tab === 'open' ? open : closed;
    return `<h1>${esc(t('lb_title'))}</h1>
      <div class="tabs" role="tablist">${[['open', 'lb_open', open.length], ['closed', 'lb_closed', closed.length]].map(([k, l, n]) => `<button role="tab" aria-selected="${G.lab.tab === k}" class="${G.lab.tab === k ? 'on' : ''}" data-act="g-labtab" data-v="${k}">${esc(t(l))} (${n})</button>`).join('')}</div>
      ${rows === null ? `<div class="loading small" aria-busy="true"><span class="logo big"></span></div>` : list.length ? `<div class="card list">${list.map(x => labRow(x, true)).join('')}</div>` : `<div class="card empty">${esc(t('lb_none'))}</div>`}
      ${G.err ? `<p class="err">${esc(G.err)}</p>` : ''}`;
  }
  const stars = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  function viewReviews(org) {
    const rows = G.rv;
    if (rows === null) return `<h1>${esc(t('rv_title'))}</h1><div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;
    const avg = rows.length ? rows.reduce((s, r) => s + r.rating, 0) / rows.length : 0;
    const dist = [5, 4, 3, 2, 1].map(n => [n, rows.filter(r => r.rating === n).length]);
    return `<h1>${esc(t('rv_title'))}</h1>
      ${isAdmin(org) && !org.google_review_url ? `<p class="note small">${esc(t('rv_need_url'))}</p>` : ''}
      ${rows.length ? `<div class="card rvsum"><div><b class="rvavg">${esc(avg.toFixed(1))}</b><span class="stars" aria-hidden="true">${stars(Math.round(avg))}</span><small class="muted">${esc(t('rv_count', { n: rows.length }))}</small></div>
        <div class="rvdist">${dist.map(([n, c]) => `<div><span>${n}★</span><i style="width:${rows.length ? Math.round(c / rows.length * 100) : 0}%"></i><small>${c}</small></div>`).join('')}</div></div>
      <div class="card list">${rows.map(r => `<div class="rvrow ${r.rating <= 3 ? 'low' : ''}"><div><span class="stars">${stars(r.rating)}</span> <small class="muted">${esc(fDate.format(new Date(r.created_at)))}</small></div>
        ${r.comment ? `<p>${esc(r.comment)}</p>` : ''}
        <small>${r.patients ? `<button class="linkname" data-act="g-openp" data-id="${esc(r.patient_id)}">${esc(r.patients.full_name)}</button>` : ''}${r.rating <= 3 ? ` · <b class="warn">${esc(t('rv_low'))}</b>` : ''}</small></div>`).join('')}</div>`
      : `<div class="card empty">${esc(t('rv_none'))}</div>`}`;
  }
  const STABS = ['general', 'comm', 'security', 'data', 'addons'];
  function viewSettings(org) {
    const admin = (org.me.roles || []).includes('admin');
    const tab = admin ? (STABS.includes(G.stab) ? G.stab : 'general') : '';
    const review = `<form data-act="g-settings" class="card stack" novalidate>
        <label class="field"><span>${esc(t('st_review'))}</span><input name="url" type="url" dir="ltr" placeholder="https://g.page/r/..." value="${esc(org.google_review_url || '')}"><small class="muted2">${esc(t('st_review_hint'))}</small></label>
        ${G.err ? `<p class="err" role="alert">${esc(G.err)}</p>` : ''}
        <button class="btn primary" ${G.busy === 'st' ? 'disabled' : ''}>${esc(G.busy === 'st' ? t('saving') : G.msg === 'st' ? t('saved') + ' ✓' : t('save'))}</button>
      </form>`;
    const pk = window.RafiqAccount ? window.RafiqAccount.settingsCard() : '';
    if (!admin) return `<h1>${esc(t('st_title'))}</h1>${review}${pk}`;
    const extra = window.RafiqMore ? window.RafiqMore.settingsExtra(org, tab) : '';
    return `<h1>${esc(t('st_title'))}</h1>
      <div class="tabs stabs" role="tablist">${STABS.map(k => `<button type="button" role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-act="g-stab" data-v="${k}">${esc(t('st_tab_' + k))}</button>`).join('')}</div>
      ${tab === 'comm' ? extra + review : tab === 'security' ? extra + pk : tab === 'general' && window.RafiqMods ? window.RafiqMods.settingsCard(org) + extra : extra}`;
  }
  function view(org) {
    if (G.view === 'finance') return viewFinance(org);
    if (G.view === 'recall') return viewRecall(org);
    if (G.view === 'lab') return viewLab(org);
    if (G.view === 'reviews') return viewReviews(org);
    if (G.view === 'settings') return viewSettings(org);
    return '';
  }
  async function load(v, org, rerender) {
    G.view = v; G.err = ''; G.msg = ''; G.ask = '';
    try {
      if (v === 'finance') { G.fin.rows = null; rerender(); const [a, b] = periodRange(G.fin.period); G.fin.rows = await store.paymentsRange(a.toISOString(), b.toISOString()); if (window.RafiqMore) await window.RafiqMore.loadCommission(a.toISOString(), b.toISOString(), org); }
      else if (v === 'recall') { G.rc.rows = null; rerender(); G.rc.rows = await store.recallList(G.rc.months); }
      else if (v === 'lab') { G.lab.rows = null; rerender(); G.lab.rows = await store.listLab(null); }
      else if (v === 'reviews') { G.rv = null; rerender(); G.rv = await store.listReviews(); }
    } catch (e) { G.err = I18.err(e.message) || t('err_generic'); if (v === 'finance') G.fin.rows = []; if (v === 'recall') G.rc.rows = []; if (v === 'lab') G.lab.rows = []; if (v === 'reviews') G.rv = []; }
    rerender();
  }

  // ---------------- الأحداث ----------------
  const reloadFile = async (rerender) => { if (G.f.pid) await loadFile(G.f.pid, rerender); };
  function updTotal() {
    const e = G.f.pe, el = document.getElementById('gpe-total'); if (!e || !el) return;
    const sub = e.items.reduce((s, x) => s + (Number(x.price) || 0) * (Math.max(1, parseInt(x.qty, 10) || 1)), 0);
    el.textContent = money(Math.max(0, sub - (Number(e.discount) || 0)), e.currency);
  }
  async function handle(el, ev, ctx) {
    const a = el.dataset.act, id = el.dataset.id, rr = ctx.rerender, org = ctx.org;
    const isField = el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA';
    // حقول المحرر: تُحدّث بدون إعادة رسم حتى لا تُغلق لوحة المفاتيح
    if (a === 'g-pe') {
      if (ev.type === 'click') return;
      const k = el.dataset.k, i = el.dataset.i;
      if (i != null) G.f.pe.items[+i][k] = el.value; else G.f.pe[k] = el.value;
      if (k === 'lang' && ev.type === 'change') return rr();
      return updTotal();
    }
    if (isField && ev.type === 'click' && a !== 'g-pdone') return;
    if (a === 'g-open') return ctx.go && ctx.go(el.dataset.v);
    if (a === 'g-stab') { G.stab = el.dataset.v; G.err = ''; rr(); return window.scrollTo(0, 0); }
    if (a === 'g-openp') return window.RafiqApp.openPatient(id);
    if (a === 'g-ad') { G.adOpen[el.dataset.code] = !G.adOpen[el.dataset.code]; return rr(); }
    if (a === 'g-ad-start') { G.adMsg[el.dataset.code] = t('sc_pay_soon'); return rr(); }
    // خطة العلاج
    if (a === 'g-pe-new') { G.err = ''; G.f.pe = { title: '', items: [{ tooth: '', procedure: '', price: '', qty: 1 }], discount: '', currency: orgCur(org), installments: '', notes: '', lang: I18.lang }; rr(); const f = document.querySelector('form[data-act="g-plan"] input[name="title"]'); if (f) f.focus(); return; }
    if (a === 'g-pedit') { const p = (G.f.plans || []).find(x => x.id === id); if (!p) return; G.err = ''; G.f.pe = { id: p.id, title: p.title, items: p.items.map(x => ({ tooth: x.tooth || '', procedure: x.procedure, price: x.price, qty: x.qty || 1 })), discount: p.discount || '', currency: p.currency, installments: p.installments || '', notes: p.notes || '', lang: p.lang || 'ar' }; rr(); const s = document.getElementById('g-plans'); if (s) s.scrollIntoView({ block: 'start' }); return; }
    if (a === 'g-pchg') { const p = (G.f.plans || []).find(x => x.id === id); if (!p) return; G.err = ''; G.f.pe = { id: p.id, change: true, title: p.title, items: p.items.map(x => ({ tooth: x.tooth || '', procedure: x.procedure, price: x.price, qty: x.qty || 1, done: !!x.done })), discount: p.discount || '', currency: p.currency, installments: p.installments || '', notes: p.notes || '', lang: p.lang || 'ar', reason: '' }; rr(); const s = document.getElementById('g-plans'); if (s) s.scrollIntoView({ block: 'start' }); return; }
    if (a === 'g-pccancel') { try { await store.cancelPlanChange(id); } catch (e) { G.err = I18.err(e.message); } return reloadFile(rr); }
    if (a === 'g-pe-close') { G.f.pe = null; G.err = ''; return rr(); }
    if (a === 'g-pe-add') { G.f.pe.items.push({ tooth: '', procedure: '', price: '', qty: 1 }); return rr(); }
    if (a === 'g-pe-del') { G.f.pe.items.splice(+el.dataset.i, 1); if (!G.f.pe.items.length) G.f.pe.items.push({ tooth: '', procedure: '', price: '', qty: 1 }); return rr(); }
    if (a === 'g-psend') { const p = (G.f.plans || []).find(x => x.id === id); if (p && p.status === 'draft') { try { await store.setPlanStatus(id, 'sent'); p.status = 'sent'; } catch (e) { G.err = I18.err(e.message); } setTimeout(rr, 50); } return; }
    if (a === 'g-pdel' || a === 'g-pcancel') {
      const key = (a === 'g-pdel' ? 'del' : 'can') + id;
      if (G.ask !== key) { G.ask = key; return rr(); }
      G.ask = ''; try { if (a === 'g-pdel') await store.deletePlan(id); else await store.setPlanStatus(id, 'cancelled'); } catch (e) { G.err = I18.err(e.message); }
      return reloadFile(rr);
    }
    if (a === 'g-pdone' && ev.type === 'change') { try { await store.setPlanItemDone(id, +el.dataset.i, el.checked); } catch (e) { G.err = I18.err(e.message); } return reloadFile(rr); }
    // المدفوعات
    if (a === 'g-pay-open') { G.f.payOpen = true; G.err = ''; rr(); const f = document.querySelector('form[data-act="g-pay"] input[name="amount"]'); if (f) f.focus(); return; }
    if (a === 'g-pay-close') { G.f.payOpen = false; G.err = ''; return rr(); }
    if (a === 'g-paydel') { if (G.ask !== 'pay' + id) { G.ask = 'pay' + id; return rr(); } G.ask = ''; try { await store.deletePayment(id); } catch (e) { G.err = I18.err(e.message); } return reloadFile(rr); }
    // المعمل
    if (a === 'g-lab-open') { G.f.labOpen = true; G.err = ''; return rr(); }
    if (a === 'g-lab-close') { G.f.labOpen = false; G.err = ''; return rr(); }
    if (a === 'g-labst') {
      const patch = { status: el.dataset.v }; if (el.dataset.v === 'received') patch.received_at = store.localDate(new Date());
      try { await store.updateLab(id, patch); } catch (e) { G.err = I18.err(e.message); }
      if (G.view === 'lab' && ctx.inModule) return load('lab', org, rr);
      return reloadFile(rr);
    }
    if (a === 'g-labtab') { G.lab.tab = el.dataset.v; return rr(); }
    // الشرح
    if (a === 'g-ex' && ev.type === 'change') { G.f.ex = el.value; return rr(); }
    if (a === 'g-exlang' && ev.type === 'change') { G.f.exLang = el.value; return rr(); }
    // التذكير وطلب التقييم (الرابط يفتح واتساب، ونسجّل الإرسال)
    if (a === 'g-rem') { G.rem.open = !G.rem.open; if (G.rem.open) await loadCat('auto_reminders'); return rr(); }
    if (a === 'g-remind' || a === 'g-revreq') {
      const field = a === 'g-remind' ? 'reminded_at' : 'review_requested_at';
      const ap = ((window.RafiqSched && window.RafiqSched.state.appts) || []).find(x => x.id === id);
      if (ap) ap[field] = new Date().toISOString();
      store.markAppt(id, field).catch(() => {}); setTimeout(rr, 50); return;
    }
    // الشاشات
    if (a === 'g-fper') { G.fin.period = el.dataset.v; return load('finance', org, rr); }
    if (a === 'g-rcm' && ev.type === 'change') { G.rc.months = +el.value; return load('recall', org, rr); }
    if (a === 'g-rcdone') { try { await store.markRecallContacted(id); G.rc.rows = (G.rc.rows || []).filter(r => r.id !== id); } catch (e) { G.err = I18.err(e.message); } return rr(); }
  }

  async function submit(form, ctx) {
    const a = form.dataset.act, fd = new FormData(form), rr = ctx.rerender;
    G.err = '';
    if (a === 'g-plan') {
      const e = G.f.pe;
      const items = e.items.filter(x => String(x.procedure || '').trim() && x.price !== '' && Number(x.price) >= 0)
        .map(x => ({ tooth: String(x.tooth || '').trim(), procedure: String(x.procedure).trim(), price: Number(x.price), qty: Math.max(1, parseInt(x.qty, 10) || 1), ...(x.done ? { done: true } : {}) }));
      if (!String(e.title || '').trim() || !items.length) { G.err = t('tp_need'); return rr(); }
      G.busy = 'plan'; rr();
      try { if (e.change) await store.proposePlanChange(e.id, { items, discount: Number(e.discount) || 0, installments: String(e.installments || '').trim(), notes: String(e.notes || '').trim(), reason: String(e.reason || '').trim() }); else await store.savePlan(G.f.pid, { id: e.id, title: e.title.trim(), items, discount: Number(e.discount) || 0, currency: e.currency, installments: String(e.installments || '').trim(), notes: String(e.notes || '').trim(), lang: e.lang }); G.f.pe = null; }
      catch (x) { G.err = I18.err(x.message) || t('err_generic'); }
      G.busy = ''; if (!G.err) return reloadFile(rr); return rr();
    }
    if (a === 'g-pay') {
      const amount = Number(fd.get('amount'));
      if (!(amount > 0)) { G.err = t('err_required'); return rr(); }
      G.busy = 'pay'; rr();
      try { await store.addPayment(G.f.pid, { amount, method: fd.get('method'), note: String(fd.get('note') || '').trim() }); G.f.payOpen = false; }
      catch (x) { G.err = I18.err(x.message) || t('err_generic'); }
      G.busy = ''; if (!G.err) return reloadFile(rr); return rr();
    }
    if (a === 'g-lab') {
      const x = { lab_name: String(fd.get('lab_name') || '').trim(), work: String(fd.get('work') || '').trim(), tooth: String(fd.get('tooth') || '').trim(), shade: String(fd.get('shade') || '').trim(),
        due_at: fd.get('due_at') || null, cost: fd.get('cost') || null, note: String(fd.get('note') || '').trim() };
      if (!x.lab_name || !x.work) {
        // لا نعيد الرسم: نُبرز الحقل الفارغ نفسه ونذهب إليه حتى لا يضيع ما اختير من ملفات
        const nm = !x.lab_name ? 'lab_name' : 'work';
        form.querySelectorAll('.ferr').forEach(e => e.remove());
        const inp = form.querySelector('input[name="' + nm + '"]');
        if (inp) {
          inp.setAttribute('aria-invalid', 'true');
          const m = document.createElement('p'); m.className = 'err small ferr'; m.setAttribute('role', 'alert');
          m.textContent = t(nm === 'lab_name' ? 'lb_need_lab' : 'lb_need_work');
          inp.insertAdjacentElement('afterend', m);
          inp.addEventListener('input', () => { inp.removeAttribute('aria-invalid'); m.remove(); }, { once: true });
          inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (_) {} }, 350);
        }
        return;
      }
      const DL = window.RafiqDLab; if (DL) x.stages = DL.stagesFromForm();
      const files = form.querySelector('input[name="dl_files"]') ? Array.from(form.querySelector('input[name="dl_files"]').files || []) : [];
      G.busy = 'lab'; rr();
      try {
        const nid = await store.addLab(G.f.pid, x); G.f.labOpen = false; if (DL) DL.resetForm();
        if (DL && nid && files.length) { DL.state.open[nid] = true; const u = await DL.uploadFiles(nid, files); if (u && u.errs && u.errs.length) { G.busy = ''; await reloadFile(rr); G.err = u.errs.join(' · '); return rr(); } }
      } catch (e) { G.err = I18.err(e.message) || t('err_generic'); }
      G.busy = ''; if (!G.err) return reloadFile(rr); return rr();
    }
    if (a === 'g-settings') {
      const url = String(fd.get('url') || '').trim();
      G.busy = 'st'; G.msg = ''; rr();
      try { await store.saveOrgSettings({ google_review_url: url || null }); ctx.org.google_review_url = url || null; G.msg = 'st'; } catch (e) { G.err = I18.err(e.message) || t('err_generic'); }
      G.busy = ''; return rr();
    }
  }

  window.RafiqGrowth = { reload: () => (G.view === 'lab' && G.lab.rows ? load('lab', null, () => window.RafiqApp && window.RafiqApp.rerender()) : reloadFile(() => window.RafiqApp && window.RafiqApp.rerender())), state: G, modules, view, load, loadFile, caseFileBtn, xrayPanel, medSections, paySection, remindBar, rowBadges, rowActions, handle, submit, money, orgCur };
})();
