// لوحة مدير المنصة (لصاحب التطبيق فقط): إحصاءات مجمّعة، المنشآت، الإضافات، قائمة التسويق
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.cur;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const fDate = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { day: 'numeric', month: 'short', year: 'numeric' });
  const nf = new Intl.NumberFormat(window.RAFIQ_I18N.loc);
  const PLANS = ['trial', 'solo', 'complex', 'suspended'];
  const CUR = ['USD', 'SAR', 'EGP', 'AED', 'EUR'];

  const A = { loaded: false, err: '', del: {}, delId: '', delWord: '', ov: null, addons: {}, mk: null, busy: '', msg: '' };
  const CODES = ['scribe', 'auto_reminders', 'xray_ai'];

  async function load(rerender) {
    A.loaded = false; A.err = ''; A.msg = '';
    try {
      let cats;
      let dl; [A.ov, A.mk, dl, cats] = await Promise.all([store.adminOverview(), store.adminMarketingList(), store.adminDeletable().catch(() => []), Promise.all(CODES.map(c => store.addonInfo(c).catch(() => null)))]);
      A.del = {}; (dl || []).forEach(d => { A.del[d.org_id] = d; });
      CODES.forEach((c, k) => {
        const x = Object.assign({ active: false, trial_sessions: 0, plans: [] }, cats[k] || {});
        x.plans = Array.isArray(x.plans) ? x.plans.map(y => ({ ...y })) : [];
        A.addons[c] = x;
      });
      if (window.RafiqMore) await window.RafiqMore.loadAdmin();
    } catch (e) { A.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
    A.loaded = true; rerender();
  }

  function totals() {
    const T = A.ov.totals || {};
    const keys = ['orgs', 'doctors', 'patients', 'patients_month', 'appts_month', 'trial_active', 'trial_ended', 'paid', 'suspended', 'marketing'];
    return `<div class="statgrid">${keys.map(k => `<div class="stat"><b>${esc(nf.format(T[k] || 0))}</b><small>${esc(t('pa_t_' + k))}</small></div>`).join('')}</div>
      <p class="small muted">${esc(t('pa_t_clinics'))}: ${esc(nf.format(T.clinics || 0))} · ${esc(t('pa_t_complexes'))}: ${esc(nf.format(T.complexes || 0))}</p>`;
  }

  function regions() {
    const R = A.ov.by_region || [], C = L.countries || {};
    if (!R.length) return `<p class="muted small">${esc(t('pa_none'))}</p>`;
    return `<div class="tablewrap"><table class="tbl"><thead><tr><th>${esc(t('pa_col_region'))}</th><th>${esc(t('pa_t_orgs'))}</th><th>${esc(t('pa_t_doctors'))}</th><th>${esc(t('pa_t_patients'))}</th><th>${esc(t('pa_t_appts_month'))}</th></tr></thead>
      <tbody>${R.map(r => `<tr><td>${esc((C[r.country] || [r.country_name || r.country || '—'])[0])} · ${esc(r.city)}</td><td>${esc(nf.format(r.orgs))}</td><td>${esc(nf.format(r.doctors))}</td><td>${esc(nf.format(r.patients))}</td><td>${esc(nf.format(r.appts_month))}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function orgs() {
    const O = A.ov.orgs || [], C = L.countries || {};
    if (!O.length) return `<p class="muted small">${esc(t('pa_none'))}</p>`;
    return O.map(o => `<div class="orgrow">
      <div class="cnhead"><b>${esc(o.name)}</b><span class="pill ${o.plan === 'suspended' ? 'dead' : o.plan === 'trial' ? 'pend' : 'ok'}">${esc(t('plan_' + o.plan))}</span></div>
      <p class="small muted">${esc(t('kind_' + o.kind))} · ${esc((C[o.country] || [o.country || '—'])[0])}${o.city ? ' · ' + esc(o.city) : ''} · <span dir="ltr">${esc(o.owner_email || '')}</span></p>
      <p class="small">${esc(t('pa_t_doctors'))} ${esc(nf.format(o.doctors))} · ${esc(t('pa_t_patients'))} ${esc(nf.format(o.patients))} · ${esc(t('pa_t_appts_month'))} ${esc(nf.format(o.appts_month))}</p>
      <p class="small muted">${o.plan === 'trial' ? esc(t('pa_trial_until', { d: fDate.format(new Date(o.trial_ends_at)) })) + ' · ' : ''}${esc(t('pa_last', { d: fDate.format(new Date(o.last_activity || o.created_at)) }))}</p>
      <div class="btnrow wrap start">
        <button class="btn small" data-act="a-extend" data-id="${esc(o.id)}" ${A.busy === o.id ? 'disabled' : ''}>${esc(t('pa_extend'))}</button>
        <select data-act="a-plan" data-id="${esc(o.id)}" aria-label="${esc(t('pa_plan'))}">${PLANS.map(p => `<option value="${p}" ${o.plan === p ? 'selected' : ''}>${esc(t('plan_' + p))}</option>`).join('')}</select>
      </div>${delBox(o)}</div>`).join('');
  }

  function delBox(o) {
    const d = A.del[o.id]; if (!d) return '';
    if (!d.can) return d.has_data ? `<p class="small muted">${esc(t('pa_del_blocked'))}</p>` : '';
    const why = d.requested ? t('pa_del_why_req') : t('pa_del_why_empty');
    if (A.delId !== o.id) return `<div class="btnrow wrap start"><button class="btn small danger" data-act="a-del-open" data-id="${esc(o.id)}">${esc(t('pa_del'))}</button><span class="small muted">${esc(why)}</span></div>`;
    return `<div class="delbox"><p class="small"><b>${esc(t('pa_del_warn', { n: o.name }))}</b></p>
      <label class="field"><span>${esc(t('pa_del_type', { w: t('pa_del_word') }))}</span><input data-act="a-del-word" value="${esc(A.delWord)}" autocomplete="off"></label>
      <div class="btnrow wrap start"><button class="btn small danger" data-act="a-del-do" data-id="${esc(o.id)}" ${A.busy === o.id ? 'disabled' : ''}>${esc(t('pa_del_do'))}</button>
      <button class="btn small" data-act="a-del-cancel">${esc(t('act_cancel'))}</button></div></div>`;
  }

  function addonCard(code) {
    const a = A.addons[code]; if (!a) return '';
    const unitLabel = t('ad_' + code + '_unit', { n: '' }).trim();
    return `<section class="card"><h2>${esc(t('pa_addons'))}: ${esc(t('pa_' + code))}</h2>
      <label class="check"><input type="checkbox" data-act="a-ad-active" data-code="${code}" ${a.active ? 'checked' : ''}><span>${esc(t('pa_active'))}</span></label>
      <label class="field"><span>${esc(t('pa_trial_sessions'))} (${esc(unitLabel)})</span><input type="number" min="0" max="1000" data-act="a-ad-trial" data-code="${code}" value="${esc(a.trial_sessions)}" dir="ltr"></label>
      <p class="small"><b>${esc(t('pa_plans'))}</b></p>
      ${a.plans.map((p, i) => `<div class="planrow">
        <input data-act="a-pl" data-code="${code}" data-i="${i}" data-k="name" value="${esc(p.name || '')}" placeholder="${esc(t('pa_plan_name'))}">
        <input data-act="a-pl" data-code="${code}" data-i="${i}" data-k="price" type="number" min="0" value="${esc(p.price || '')}" placeholder="${esc(t('pa_price'))}" dir="ltr">
        <select data-act="a-pl" data-code="${code}" data-i="${i}" data-k="currency">${CUR.map(c => `<option ${p.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <select data-act="a-pl" data-code="${code}" data-i="${i}" data-k="period"><option value="month" ${p.period !== 'year' ? 'selected' : ''}>${esc(t('sc_per_month'))}</option><option value="year" ${p.period === 'year' ? 'selected' : ''}>${esc(t('sc_per_year'))}</option></select>
        <input data-act="a-pl" data-code="${code}" data-i="${i}" data-k="sessions" type="number" min="0" value="${esc(p.sessions || '')}" placeholder="${esc(unitLabel)}" dir="ltr">
        <button class="btn link danger small" data-act="a-pl-del" data-code="${code}" data-i="${i}" aria-label="${esc(t('remove'))}">✕</button></div>`).join('')}
      <button class="btn link small" data-act="a-pl-add" data-code="${code}">${esc(t('pa_add_plan'))}</button>
      <button class="btn primary block" data-act="a-ad-save" data-code="${code}" ${A.busy === 'addon' + code ? 'disabled' : ''}>${esc(A.msg === 'addon' + code ? t('saved') + ' ✓' : t('save'))}</button>
    </section>`;
  }

  function view() {
    if (!A.loaded) return `<h1>${esc(t('pa_title'))}</h1><div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;
    if (!A.ov) return `<h1>${esc(t('pa_title'))}</h1><p class="err">${esc(A.err || t('err_generic'))}</p>`;
    return `<h1>${esc(t('pa_title'))}</h1>
      <p class="note small">${esc(t('pa_privacy'))}</p>
      ${A.err ? `<p class="err" role="alert">${esc(A.err)}</p>` : ''}
      <section class="card">${totals()}</section>
      <section class="card"><h2>${esc(t('pa_regions'))}</h2>${regions()}</section>
      <section class="card"><h2>${esc(t('pa_orgs'))}</h2>${orgs()}</section>
      ${CODES.map(addonCard).join('')}
      ${window.RafiqMore ? window.RafiqMore.adminExtra() : ''}
      ${window.RafiqOnboard && window.RafiqOnboard.growthSection ? window.RafiqOnboard.growthSection() : ''}
      ${window.RafiqAddons ? window.RafiqAddons.platformSection() : ''}
      ${window.RafiqAcc ? window.RafiqAcc.platformSection() : ''}
      ${window.RafiqExtra ? window.RafiqExtra.platformErrors() : ''}
      <section class="card"><h2>${esc(t('pa_marketing'))} <small class="muted">(${esc(nf.format((A.mk || []).length))})</small></h2>
        <p class="small muted">${esc(t('pa_marketing_hint'))}</p>
        <button class="btn" data-act="a-export" ${(A.mk || []).length ? '' : 'disabled'}>${esc(t('pa_export'))}</button></section>`;
  }

  function exportCsv() {
    const rows = [['name', 'phone', 'country', 'granted_at', 'source']].concat((A.mk || []).map(m => [m.name || '', '+' + m.phone, m.country || '', m.granted_at, m.source]));
    const csv = '﻿' + rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'marketing-optin-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  async function handle(el, ev, rerender) {
    const a = el.dataset.act, i = +el.dataset.i, code = el.dataset.code, AD = A.addons[code];
    const reload = async () => { A.ov = await store.adminOverview(); };
    if (a === 'a-extend') { A.busy = el.dataset.id; A.err = ''; rerender(); try { await store.adminUpdateOrg(el.dataset.id, { extendDays: 14 }); await reload(); } catch (e) { A.err = window.RAFIQ_I18N.err(e.message); } A.busy = ''; return rerender(); }
    if (a === 'a-del-open') { A.delId = el.dataset.id; A.delWord = ''; A.err = ''; return rerender(); }
    if (a === 'a-del-cancel') { A.delId = ''; A.delWord = ''; return rerender(); }
    if (a === 'a-del-word') { A.delWord = el.value; return; }
    if (a === 'a-del-do') {
      A.busy = el.dataset.id; A.err = ''; rerender();
      try { await store.adminDeleteAccount(el.dataset.id, A.delWord); A.delId = ''; A.delWord = ''; A.ov = await store.adminOverview(); const dl = await store.adminDeletable().catch(() => []); A.del = {}; dl.forEach(d => { A.del[d.org_id] = d; }); }
      catch (e) { A.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
      A.busy = ''; return rerender();
    }
    if (a === 'a-plan' && ev.type === 'change') { A.err = ''; try { await store.adminUpdateOrg(el.dataset.id, { plan: el.value }); await reload(); } catch (e) { A.err = window.RAFIQ_I18N.err(e.message); } return rerender(); }
    if (a === 'a-ad-active' && ev.type === 'change') { AD.active = el.checked; A.msg = ''; return; }
    if (a === 'a-ad-trial') { AD.trial_sessions = Math.max(0, Math.min(1000, parseInt(el.value, 10) || 0)); A.msg = ''; return; }
    if (a === 'a-pl') { const k = el.dataset.k; AD.plans[i][k] = (k === 'price' || k === 'sessions') ? (el.value === '' ? null : Number(el.value)) : el.value; A.msg = ''; return; }
    if (a === 'a-pl-add') { AD.plans.push({ name: '', price: null, currency: 'USD', period: 'month', sessions: null }); return rerender(); }
    if (a === 'a-pl-del') { AD.plans.splice(i, 1); return rerender(); }
    if (a === 'a-ad-save') {
      A.busy = 'addon' + code; A.err = ''; rerender();
      try {
        const plans = AD.plans.filter(p => String(p.name || '').trim() && p.price > 0).map(p => ({ name: String(p.name).trim(), price: Number(p.price), currency: p.currency || 'USD', period: p.period === 'year' ? 'year' : 'month', sessions: p.sessions ? Number(p.sessions) : null }));
        await store.adminSaveAddon(code, { active: !!AD.active, trial_sessions: AD.trial_sessions, plans });
        AD.plans = plans; A.msg = 'addon' + code;
      } catch (e) { A.err = window.RAFIQ_I18N.err(e.message); }
      A.busy = ''; return rerender();
    }
    if (a === 'a-export') return exportCsv();
  }

  window.RafiqAdmin = { view, load, handle, state: A };
})();
