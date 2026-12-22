// v24: شريط النسخة التجريبية، الإضافات الذكية (المجمع/الطبيب)، البلاغات والاقتراحات، وإدارتها لمدير المنصة
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const errOf = (e) => I18.err(e && e.message) || t('err_generic');
  const org = () => (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || null;
  const roles = (o) => (o && o.me && o.me.roles) || [];
  const fDate = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const fWhen = new Intl.DateTimeFormat(I18.loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const CODES = ['scribe', 'xray_ai'];
  const ls = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };

  const Q = { fb: { open: false, kind: 'bug', msg: '', err: '', sent: false, busy: false, mine: null },
    ad: null, adBusy: false, adErr: '', adMsg: '', req: null, mineReq: null,
    pa: { beta: null, reqs: null, fbs: null, fbF: 'new', grant: {}, msg: '', err: '',
      an: { title: '', body: '', aud: null, list: null, confirm: null, busy: false, prog: '', msg: '', err: '' } } };

  // ---------- شريط النسخة التجريبية ----------
  function betaBanner(o) {
    if (o && o.beta === undefined && store.betaInfo) { o.beta = null; store.betaInfo().then(x => { if (store.applyBeta) store.applyBeta(o, x); else o.beta = x; rr(); }).catch(() => {}); }
    const b = o && o.beta; if (!b || !b.active || !b.beta_until || ls.get('beta_hide')) return '';
    const end = new Date(b.beta_until + 'T23:59:59'), days = Math.max(0, Math.ceil((end - Date.now()) / 864e5));
    const fu = b.founder_until ? new Date(b.founder_until + 'T23:59:59') : end;
    return `<div class="card betabar" role="status"><div><b>🚀 ${esc(t('bt_title', { d: fDate.format(end) }))}</b>
      <p class="small">${esc(t('bt_body', { n: days }))}${b.founder_discount_pct ? ' ' + esc(t('bt_founder', { p: b.founder_discount_pct, d: fDate.format(fu) })) : ''}</p></div>
      <div class="btnrow"><button class="btn small" data-act="q-fb-open">💬 ${esc(t('fb_btn'))}</button><button class="btn small ghost" data-act="q-beta-hide" aria-label="${esc(t('dp_cancel'))}">✕</button></div></div>`;
  }

  // ---------- البلاغات والاقتراحات ----------
  function feedback() {
    if (!org() && !(window.RafiqApp.co && window.RafiqApp.co())) return '';
    const f = Q.fb;
    // v45: لا زر عائم؛ البلاغات تُفتح من «حسابي ← الدعم والمساعدة» ومن شريط النسخة التجريبية
    const fab = replyToast();
    if (!f.open) return fab;
    if (f.mine === null) { f.mine = undefined; store.myFeedback().then(x => { f.mine = x; rr(); }).catch(() => { f.mine = []; rr(); }); }
    return fab + `<div class="fbsheet" role="dialog" aria-modal="true" aria-label="${esc(t('fb_title'))}"><div class="fbpanel card">
      <div class="shead"><h2>${esc(t('fb_title'))}</h2><button class="btn link small" data-act="q-fb-close" aria-label="${esc(t('dp_cancel'))}">✕</button></div>
      ${f.sent ? `<p class="okmsg">${esc(t('fb_sent'))}</p>` : ''}
      <form class="stack k17" data-act="q-fb-send" novalidate>
        <div class="bd-seg" role="group">${['bug', 'idea', 'question'].map(k => `<button type="button" class="${f.kind === k ? 'on' : ''}" data-act="q-fb-kind" data-v="${k}" aria-pressed="${f.kind === k}">${esc(t('fb_k_' + k))}</button>`).join('')}</div>
        <label><span>${esc(t('fb_msg'))}</span><textarea name="msg" rows="5" maxlength="2000" placeholder="${esc(t('fb_ph_' + f.kind))}">${esc(f.msg)}</textarea></label>
        <p class="small muted">${esc(t('fb_note'))}</p>
        ${f.err ? `<p class="err" role="alert">${esc(f.err)}</p>` : ''}
        <button class="btn primary" ${f.busy ? 'disabled' : ''}>${esc(f.busy ? t('saving') : t('fb_send'))}</button>
      </form>
      ${f.mine && f.mine.length ? `<h3 class="dayh">${esc(t('fb_mine'))}</h3><div class="list">${f.mine.map(x => `<div class="fbitem"><div class="kv"><span><b>${esc(t('fb_k_' + x.kind))}</b> <small class="muted">${esc(fWhen.format(new Date(x.created_at)))}</small></span><span class="lb-st st-${x.status === 'done' ? 'completed' : x.status === 'seen' ? 'collected' : 'requested'}">${esc(t('fb_s_' + x.status))}</span></div>
        <p class="small">${esc(x.message)}</p>${x.reply ? `<p class="small fbreply">↩ ${esc(x.reply)}</p>` : ''}</div>`).join('')}</div>` : ''}
    </div></div>`;
  }

  // v82: إشعار المستخدم بوصول رد على بلاغه (كان الرد يُحفظ ولا يراه إلا إذا فتح نافذة البلاغات بنفسه)
  const lsP = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const seenKey = 'fb_reply_seen';
  const replySig = (x) => x.id + ':' + String(x.reply || '').length + ':' + (x.updated_at || '');
  const seenSet = () => { try { return JSON.parse(lsP.get(seenKey) || '[]'); } catch (e) { return []; } };
  const R = { at: 0, busy: false, n: 0, items: [] };
  function checkReplies(force) {
    if (R.busy || (!force && Date.now() - R.at < 10 * 60 * 1000)) return;
    R.busy = true; R.at = Date.now();
    store.myFeedback().then(list => {
      const seen = seenSet();
      R.items = (list || []).filter(x => x.reply && !seen.includes(replySig(x)));
      const n = R.items.length; const ch = n !== R.n; R.n = n; R.busy = false; if (ch) rr();
    }).catch(() => { R.busy = false; });
  }
  function markRepliesSeen() {
    if (!R.items.length) return;
    const seen = seenSet().concat(R.items.map(replySig)).slice(-200);
    lsP.set(seenKey, JSON.stringify(seen)); R.items = []; R.n = 0;
  }
  function replyToast() {
    checkReplies(false);
    if (!R.n || Q.fb.open) return '';
    return `<div class="fbtoast card" role="status"><span>📩 ${esc(t('fb_reply_new', { n: R.n }))}</span>
      <div class="btnrow"><button class="btn small primary" data-act="q-fb-open">${esc(t('fb_reply_view'))}</button><button class="btn small ghost" data-act="q-fb-toast-x" aria-label="${esc(t('dp_cancel'))}">✕</button></div></div>`;
  }

  // v84: تنبيه مدير المنصة بوصول بلاغ أو اقتراح جديد (يُفحص كل دقيقتين)
  const AD = { at: 0, busy: false, items: [], n: 0 };
  const adSeenKey = 'fb_admin_seen';
  const isAdmin = () => { const o = org(); const v = window.RafiqApp && window.RafiqApp.view && window.RafiqApp.view(); return !!((o && o.platform_admin) || v === 'platform'); };
  function checkAdmin(force) {
    if (!isAdmin() || AD.busy || (!force && Date.now() - AD.at < 2 * 60 * 1000)) return;
    AD.busy = true; AD.at = Date.now();
    store.adminFeedback('new').then(list => {
      const seen = lsP.get(adSeenKey) || '';
      AD.items = (list || []).filter(x => !seen || String(x.created_at) > seen);
      const n = AD.items.length, ch = n !== AD.n; AD.n = n; AD.busy = false;
      const onPlat = window.RafiqApp.view && window.RafiqApp.view() === 'platform';
      if (ch && onPlat && Q.pa) Q.pa.fbs = null; // حدّث القائمة المفتوحة
      if (ch) rr();
    }).catch(() => { AD.busy = false; });
  }
  function markAdminSeen() {
    const max = AD.items.reduce((m, x) => (String(x.created_at) > m ? String(x.created_at) : m), lsP.get(adSeenKey) || '');
    if (max) lsP.set(adSeenKey, max); AD.items = []; AD.n = 0;
  }
  function adminAlert() {
    checkAdmin(false);
    if (!AD.n) return '';
    const k = AD.items[0] || {};
    return `<div class="fbtoast adtoast card" role="status"><span>🔔 ${esc(t('pb_new_fb', { n: AD.n }))}<small class="muted">${esc((k.org || k.name || '') + (k.message ? ' — ' + String(k.message).slice(0, 60) : ''))}</small></span>
      <div class="btnrow"><button class="btn small primary" data-act="q-ad-open">${esc(t('pb_new_view'))}</button><button class="btn small ghost" data-act="q-ad-x" aria-label="${esc(t('dp_cancel'))}">✕</button></div></div>`;
  }

  // v85: رسالة المنصة لكل المشتركين — تظهر مرة واحدة لكل عضو
  const AN = { at: 0, busy: false, item: null, ref: undefined, copied: false };
  const anKey = 'ann_seen';
  const anSeen = () => { try { return JSON.parse(lsP.get(anKey) || '[]'); } catch (e) { return []; } };
  function checkAnn() {
    if (AN.busy || !store.latestAnnouncement || Date.now() - AN.at < 10 * 60 * 1000) return;
    AN.busy = true; AN.at = Date.now();
    store.latestAnnouncement().then(a => {
      AN.busy = false;
      const it = a && !anSeen().includes(a.id) ? a : null;
      if ((it && it.id) !== (AN.item && AN.item.id)) { AN.item = it; rr(); }
    }).catch(() => { AN.busy = false; });
  }
  const shortName = (n) => { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return (/^(د\.?|dr\.?|أ\.?|م\.?)$/i.test(w[0] || '') ? w.slice(0, 2) : w.slice(0, 1)).join(' '); };
  const annLink = () => (AN.ref ? location.origin + location.pathname.replace(/[^/]*$/, '') + 'index.html?ref=' + encodeURIComponent(AN.ref) : '');
  function annFill(txt) {
    const o = org() || {}, me = o.me || {}, link = annLink(), nm = shortName(me.display_name) || o.name || '';
    return String(txt || '').split('\n').filter(l => link || !l.includes('{link}')).join('\n').replace(/\{name\}/g, nm).replace(/\{link\}/g, link).replace(/[ \t]+([،,])/g, '$1');
  }
  const linkify = (txt) => esc(txt).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" dir="ltr">$1</a>').replace(/\n/g, '<br>');
  function annSheet() {
    checkAnn();
    const a = AN.item; if (!a || Q.fb.open || (window.RafiqSec && window.RafiqSec.active()) || (window.RafiqTour && window.RafiqTour.active && window.RafiqTour.active())) return '';
    if (AN.ref === undefined) { AN.ref = null; const o = org(); if (o && (o.me && (o.me.roles || []).includes('admin')) && store.myReferrals) store.myReferrals().then(r => { AN.ref = (r && r.code) || null; if (AN.ref) rr(); }).catch(() => {}); }
    const link = annLink(), wa = link ? 'https://wa.me/?text=' + encodeURIComponent(t('rf_msg', { link })) : '';
    return `<div class="accsheet noprint" id="annsheet"><div class="sheet annsheet" role="dialog" aria-modal="true" aria-labelledby="ann-h">
      <div class="sechead"><span class="secbadge" aria-hidden="true">📣</span><h2 id="ann-h">${esc(annFill(a.title))}</h2></div>
      <div class="annbody">${linkify(annFill(a.body))}</div>
      ${link ? `<div class="btnrow"><button class="btn small" data-act="q-ann-copy">🔗 ${esc(AN.copied ? t('an_copied') : t('an_invite'))}</button><a class="btn small wa" href="${esc(wa)}" target="_blank" rel="noopener">${esc(t('rf_share'))}</a></div>` : ''}
      <div class="btnrow"><button class="btn" data-act="q-ann-fb">💬 ${esc(t('an_fb'))}</button><button class="btn primary" data-act="q-ann-x">${esc(t('an_ok'))}</button></div></div></div>`;
  }
  function annDone() { const s = anSeen(); if (AN.item && !s.includes(AN.item.id)) { s.push(AN.item.id); lsP.set(anKey, JSON.stringify(s.slice(-30))); } AN.item = null; AN.copied = false; }

  // ---------- الإضافات الذكية (الإعدادات) ----------
  function accessChip(a) {
    if (!a) return '';
    if (!a.active && (a.source === 'org' || a.source === 'doctor')) return `<span class="adchip ${a.source === 'org' ? 'org' : 'own'}">${esc(t(a.source === 'org' ? 'ax_by_org' : 'ax_personal'))} · ${esc(t('ax_until', { d: fDate.format(new Date(a.ends_at)) }))}</span> <span class="adchip soon">${esc(t('ax_soon'))}</span>`;
    if (!a.active) return `<span class="adchip soon">${esc(t('ax_soon'))}${a.source === 'trial' ? ' · ' + esc(t('ax_trial_left', { n: a.left })) : ''}</span>`;
    if (a.source === 'org') return `<span class="adchip org">${esc(t('ax_by_org'))} · ${esc(t('ax_until', { d: fDate.format(new Date(a.ends_at)) }))}${a.left != null ? ' · ' + esc(t('ax_left', { n: a.left })) : ''}</span>`;
    if (a.source === 'doctor') return `<span class="adchip own">${esc(t('ax_personal'))} · ${esc(t('ax_until', { d: fDate.format(new Date(a.ends_at)) }))}</span>`;
    if (a.source === 'trial') return `<span class="adchip trial">${esc(t('ax_trial_left', { n: a.left }))}</span>`;
    return `<span class="adchip none">${esc(t('ax_none'))}</span>`;
  }
  function addonsCard(o) {
    if (!o) return '';
    const admin = roles(o).includes('admin'), doc = roles(o).includes('doctor');
    if (!admin && !doc) return '';
    if (Q.ad === null) { Q.ad = undefined; load(o); }
    const d = Q.ad;
    let html = `<section class="card stack k17" id="addons"><h2>✨ ${esc(t('ax_title'))}</h2><p class="small muted">${esc(t('ax_hint'))}</p>`;
    if (!d) return html + `<p class="small muted">${esc(t('b_loading'))}</p></section>`;
    const names = { scribe: t('ax_scribe'), xray_ai: t('ax_xray') };
    if (d.mine) {
      html += `<h3 class="dayh">${esc(t('ax_mine'))}</h3><div class="list">${CODES.map(c => `<div class="kv"><span><b>${esc(names[c])}</b></span>${accessChip(d.mine[c])}</div>`).join('')}</div>`;
    }
    if (admin && d.overview) {
      const ov = d.overview;
      html += `<h3 class="dayh">${esc(t('ax_doctors'))}</h3>${ov.doctors.length ? `<div class="adtable"><div class="adrow adh"><span>${esc(t('cp_k_doctors'))}</span>${CODES.map(c => `<span>${esc(names[c])}</span>`).join('')}</div>
        ${ov.doctors.map(x => `<div class="adrow"><span><b>${esc(x.name)}</b></span>${CODES.map(c => `<span>${accessChip(x.access && x.access[c])}</span>`).join('')}</div>`).join('')}</div>` : `<p class="small muted">${esc(t('bd_no_doctors'))}</p>`}`;
      const reqs = (ov.requests || []).filter(r => r.status === 'new');
      if (reqs.length) html += `<p class="small">⏳ ${esc(t('ax_pending', { n: reqs.length }))}</p>`;
    }
    const r = Q.req;
    if (r) {
      html += `<form class="stack adreq" data-act="q-req-send" novalidate><h3>${esc(t(r.payer === 'org' ? 'ax_req_org' : 'ax_req_me'))}</h3>
        <div class="row2"><label><span>${esc(t('ax_addon'))}</span><select name="code">${CODES.map(c => `<option value="${c}" ${r.code === c ? 'selected' : ''}>${esc(names[c])}</option>`).join('')}</select></label>
        ${r.payer === 'org' ? `<label><span>${esc(t('ax_for'))}</span><select name="target"><option value="">${esc(t('ax_all_doctors'))}</option>${((d.overview || {}).doctors || []).map(x => `<option value="${esc(x.user_id)}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}</div>
        <div class="row2"><label><span>${esc(t('ax_plan'))}</span><select name="plan"><option value="">${esc(t('ax_plan_any'))}</option>${(((d.catalog || []).find(c => c.code === r.code) || {}).plans || []).map(p => `<option>${esc(p.name)}</option>`).join('')}</select></label>
        <label><span>${esc(t('ax_contact'))}</span><input name="contact" dir="ltr" maxlength="80" placeholder="${esc(window.RafiqPhone.ph())}"></label></div>
        <label><span>${esc(t('ax_note'))}</span><input name="note" maxlength="300"></label>
        <p class="small muted">${esc(t('ax_req_hint'))}</p>
        ${Q.adErr ? `<p class="err">${esc(Q.adErr)}</p>` : ''}
        <div class="btnrow start"><button class="btn primary" ${Q.adBusy ? 'disabled' : ''}>${esc(t('ax_send'))}</button><button type="button" class="btn ghost" data-act="q-req-x">${esc(t('dp_cancel'))}</button></div></form>`;
    } else {
      html += `<div class="btnrow start">${admin ? `<button class="btn small primary" data-act="q-req" data-v="org">${esc(t('ax_req_org'))}</button>` : ''}${doc ? `<button class="btn small" data-act="q-req" data-v="doctor">${esc(t('ax_req_me'))}</button>` : ''}</div>`;
    }
    if (Q.adMsg) html += `<p class="okmsg">${esc(Q.adMsg)}</p>`;
    if (d.myReqs && d.myReqs.length) html += `<h3 class="dayh">${esc(t('ax_my_reqs'))}</h3><div class="list">${d.myReqs.map(x => `<div class="kv"><span>${esc(names[x.code] || x.code)} <small class="muted">${esc(fWhen.format(new Date(x.created_at)))}</small>${x.admin_note ? ` <small>— ${esc(x.admin_note)}</small>` : ''}</span><span class="small">${esc(t('ax_rs_' + x.status))}</span></div>`).join('')}</div>`;
    return html + `<p class="small muted">${esc(t('ax_rules'))}</p></section>`;
  }
  async function load(o) {
    const admin = roles(o).includes('admin'), doc = roles(o).includes('doctor');
    const out = {};
    try {
      const jobs = [];
      if (doc) jobs.push(Promise.all(CODES.map(c => store.addonAccess(c).catch(() => null))).then(x => { out.mine = Object.fromEntries(CODES.map((c, i) => [c, x[i]])); }));
      if (admin) jobs.push(store.orgAddonOverview().then(x => { out.overview = x; out.catalog = x.catalog; }));
      else jobs.push(Promise.all(CODES.map(c => store.addonInfo(c))).then(x => { out.catalog = x; }));
      if (doc) jobs.push(store.myAddonRequests().then(x => { out.myReqs = x; }).catch(() => {}));
      await Promise.all(jobs);
    } catch (e) { Q.adErr = errOf(e); }
    Q.ad = out; rr();
  }

  // ---------- مدير المنصة ----------
  function platformSection() {
    const P = Q.pa;
    if (P.beta === null) { P.beta = undefined; store.betaInfo().then(x => { P.beta = x || {}; rr(); }).catch(() => { P.beta = {}; rr(); }); }
    if (P.reqs === null) { P.reqs = undefined; store.adminAddonRequests('new').then(x => { P.reqs = x; rr(); }).catch(() => { P.reqs = []; rr(); }); }
    if (P.fbs === null) { P.fbs = undefined; store.adminFeedback(P.fbF === 'all' ? null : P.fbF).then(x => { P.fbs = x; rr(); }).catch(() => { P.fbs = []; rr(); }); }
    const b = P.beta || {}, names = { scribe: t('ax_scribe'), xray_ai: t('ax_xray') };
    const N = P.an;
    if (N.aud === null) { N.aud = undefined; (store.adminAnnounceAudience ? store.adminAnnounceAudience() : Promise.resolve(null)).then(x => { N.aud = x || {}; rr(); }).catch(() => { N.aud = {}; rr(); }); }
    if (N.list === null) { N.list = undefined; (store.adminAnnouncements ? store.adminAnnouncements() : Promise.resolve([])).then(x => { N.list = x || []; rr(); }).catch(() => { N.list = []; rr(); }); }
    const aud = N.aud || {};
    const annSec = `<section class="card stack pbann"><h2>📣 ${esc(t('an_title'))}</h2><p class="small muted">${esc(t('an_hint'))}</p>
      ${aud.members != null ? `<p class="small"><b>${esc(t('an_aud', { m: aud.members, e: aud.emails }))}</b></p>` : ''}
      <button type="button" class="btn small ghost" data-act="q-pa-ann-tpl">✍️ ${esc(t('an_tpl'))}</button>
      <button type="button" class="btn small ghost" data-act="q-pa-ann-tpl2">🆕 ${esc(t('an_tpl2'))}</button>
      <label><span>${esc(t('an_t'))}</span><input name="an_title" maxlength="140" value="${esc(N.title)}"></label>
      <label><span>${esc(t('an_b'))}</span><textarea name="an_body" maxlength="5000">${esc(N.body)}</textarea></label>
      ${N.confirm ? `<div class="anconfirm" role="alert"><b>${esc(t('an_confirm', { via: t('an_via_' + N.confirm) }))}</b>${N.confirm !== 'app' && aud.emails != null ? `<small class="muted">${esc(t('an_aud', { m: aud.members, e: aud.emails }))}</small>` : ''}
        <div class="btnrow"><button class="btn primary" data-act="q-pa-ann-go" ${N.busy ? 'disabled' : ''}>${esc(t('an_go'))}</button><button class="btn ghost" data-act="q-pa-ann-cancel">${esc(t('an_cancel'))}</button></div></div>`
      : `<div class="btnrow pbsend"><small class="muted">${esc(t('pb_send_via'))}</small>${[['app', '📲'], ['mail', '📧'], ['both', '📲📧']].map(([k, ic]) => `<button class="btn small ${k === 'both' ? 'primary' : ''}" data-act="q-pa-ann-send" data-v="${k}" ${N.busy ? 'disabled' : ''}>${ic} ${esc(t('pb_send_' + k))}</button>`).join('')}</div>`}
      ${N.prog ? `<p class="small" role="status">${esc(N.prog)}</p>` : ''}${N.msg ? `<p class="okmsg">${esc(N.msg)}</p>` : ''}${N.err ? `<p class="err">${esc(N.err)}</p>` : ''}
      ${(N.list || []).length ? `<h3 class="small">${esc(t('an_past'))}</h3>${(N.list || []).map(x => `<div class="pbannrow"><span><b>${esc(x.title)}</b><br><small class="muted">${esc(fWhen.format(new Date(x.created_at)))} · ${x.in_app ? (x.active ? esc(t('an_app_only')) : esc(t('an_offd'))) : ''}${x.mailed ? ' · ' + esc(t('an_mailed', { n: x.mailed, t: x.audience })) : ''}</small></span>
        <span class="btnrow">${x.mailed && x.mailed < x.audience ? `<button class="btn small" data-act="q-pa-ann-resume" data-id="${esc(x.id)}" ${N.busy ? 'disabled' : ''}>📧 ${esc(t('an_resume'))}</button>` : ''}${x.in_app && x.active ? `<button class="btn small ghost" data-act="q-pa-ann-off" data-id="${esc(x.id)}">${esc(t('an_off'))}</button>` : ''}</span></div>`).join('')}` : ''}
    </section>`;
    return `<section class="card stack k17"><h2>🚀 ${esc(t('pb_title'))}</h2><p class="small muted">${esc(t('pb_hint'))}</p>
      <form class="stack" data-act="q-pa-beta" novalidate><div class="row2">
        <label><span>${esc(t('pb_until'))}</span><input type="date" name="until" value="${esc(b.beta_until || '')}"></label>
        <label><span>${esc(t('pb_discount'))}</span><input type="number" name="disc" min="0" max="90" value="${esc(b.founder_discount_pct ?? 0)}"></label></div>
        <label><span>${esc(t('pb_founder_until'))}</span><input type="date" name="fu" value="${esc(b.founder_until || '')}"></label>
        <button class="btn primary">${esc(t('save'))}</button></form>
      ${P.msg ? `<p class="okmsg">${esc(P.msg)}</p>` : ''}${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}
    </section>
    ${annSec}
    <section class="card stack k17"><h2>✨ ${esc(t('pb_reqs'))} <small class="muted">(${(P.reqs || []).length})</small></h2><p class="small muted">${esc(t('pb_reqs_hint'))}</p>
      ${(P.reqs || []).length ? (P.reqs || []).map(r => { const g = P.grant[r.id] || {}; return `<div class="pbreq"><div><b>${esc(names[r.code] || r.code)}</b> · ${esc(t(r.payer === 'org' ? 'pb_payer_org' : 'pb_payer_doc'))} · ${esc(r.org || '')}${r.city ? ' (' + esc(r.city) + ')' : ''}
          <div class="small muted">${esc(r.target_name ? t('ax_for') + ': ' + r.target_name : (r.payer === 'org' ? t('ax_all_doctors') : ''))} · ${esc(r.requested_by || '')} <span dir="ltr">${esc(r.email || '')}</span> ${r.contact ? '· <span dir="ltr">' + esc(r.contact) + '</span>' : ''} · ${esc(fWhen.format(new Date(r.created_at)))}</div>
          ${r.plan_name ? `<div class="small">${esc(t('ax_plan'))}: ${esc(r.plan_name)}</div>` : ''}${r.note ? `<div class="small">${esc(r.note)}</div>` : ''}</div>
          <div class="pbgrant"><input type="number" min="1" max="1100" data-act="q-pa-g" data-id="${esc(r.id)}" data-k="days" value="${esc(g.days || 30)}" aria-label="${esc(t('pb_days'))}"><small>${esc(t('pb_days'))}</small>
            <input type="number" min="1" data-act="q-pa-g" data-id="${esc(r.id)}" data-k="sessions" value="${esc(g.sessions || '')}" placeholder="∞" aria-label="${esc(t('pb_sessions'))}"><small>${esc(t('pb_sessions'))}</small>
            <button class="btn small ok" data-act="q-pa-grant" data-id="${esc(r.id)}">${esc(t('pb_grant'))}</button><button class="btn small ghost" data-act="q-pa-reject" data-id="${esc(r.id)}">${esc(t('pb_reject'))}</button></div></div>`; }).join('') : `<p class="small muted">${esc(t('pb_no_reqs'))}</p>`}
    </section>
    <section class="card stack"><h2>💬 ${esc(t('pb_fb'))} <small class="muted">(${(P.fbs || []).length})</small></h2>
      <div class="chips">${['new', 'seen', 'done', 'all'].map(s => `<button class="chip ${P.fbF === s ? 'sel' : ''}" data-act="q-pa-fbf" data-v="${s}">${esc(t(s === 'all' ? 'tp_lang_all' : 'fb_s_' + s))}</button>`).join('')}</div>
      ${(P.fbs || []).map(f => `<div class="pbfb"><div class="kv"><span><b>${esc(t('fb_k_' + f.kind))}</b> · ${esc(f.org || '—')} · ${esc(f.name || '')} <small class="muted" dir="ltr">${esc(f.email || '')}</small></span><small class="muted">${esc(fWhen.format(new Date(f.created_at)))}${f.page ? ' · ' + esc(f.page) : ''}${f.ver ? ' · v' + esc(f.ver) : ''}</small></div>
        <p class="small">${esc(f.message)}</p>
        <div class="pbgrant"><input data-act="q-pa-reply" data-id="${esc(f.id)}" value="${esc(f.reply || '')}" placeholder="${esc(t('pb_reply'))}" maxlength="1000">
          ${['seen', 'done'].map(s => `<button class="btn small ${f.status === s ? 'ok' : 'ghost'}" data-act="q-pa-fbset" data-id="${esc(f.id)}" data-v="${s}">${esc(t('fb_s_' + s))}</button>`).join('')}</div>
        <div class="btnrow pbsend"><small class="muted">${esc(t('pb_send_via'))}</small>${[['app', '📲'], ['mail', '📧'], ['both', '📲📧']].map(([k, ic]) => `<button class="btn small ${k === 'both' ? 'primary' : ''}" data-act="q-pa-send" data-id="${esc(f.id)}" data-v="${k}" ${k !== 'app' && !f.email ? 'disabled' : ''}>${ic} ${esc(t('pb_send_' + k))}</button>`).join('')}</div>
        ${f.reply ? `<small class="muted">${esc(f.in_app === false ? t('pb_sent_mailonly') : t('pb_sent_app'))}${f.mailed_at ? ' · 📧 ' + esc(t('pb_mailed_s')) + ' ' + esc(fWhen.format(new Date(f.mailed_at))) : ''}</small>` : ''}</div>`).join('') || `<p class="small muted">${esc(t('pb_no_fb'))}</p>`}
    </section>`;
  }

  // v85: إرسال رسالة المنصة (مدير المنصة)
  function annRead() { const N = Q.pa.an, ti = document.querySelector('.pbann [name=an_title]'), bo = document.querySelector('.pbann [name=an_body]'); if (ti) N.title = ti.value; if (bo) N.body = bo.value; }
  async function annMailLoop(annId) {
    const N = Q.pa.an; let sent = 0, total = null;
    try {
      for (let i = 0; i < 40; i++) {
        const r = await store.announceMail(annId) || {};
        sent += r.sent || 0; if (total == null) total = sent + (r.remaining || 0);
        N.prog = t('an_sending', { s: sent, t: total }); rr();
        if (!r.remaining || !r.sent) break;
      }
      N.msg = (N.msg ? N.msg + ' · ' : '') + t('an_done_mail', { n: sent }); N.prog = '';
    } catch (e) { N.prog = ''; N.err = e && e.message === 'rate' ? t('an_rate', { n: sent, r: e.remaining != null ? e.remaining : '—' }) : t('an_fail') + (e && e.message === 'mail_not_configured' ? ' — ' + t('pb_mail_nokey') : ''); }
  }
  async function annAdmin(a, v, id) {
    const N = Q.pa.an; annRead();
    if (a === 'q-pa-ann-tpl2') { N.title = t('an_tpl2_t'); N.body = t('an_tpl2_b'); N.msg = N.err = ''; return rr(); }
    if (a === 'q-pa-ann-tpl') { N.title = t('an_tpl_t'); N.body = t('an_tpl_b'); N.msg = N.err = ''; return rr(); }
    if (a === 'q-pa-ann-cancel') { N.confirm = null; return rr(); }
    if (a === 'q-pa-ann-send') { N.msg = N.err = ''; if (N.title.trim().length < 2 || N.body.trim().length < 5) { N.err = t('an_empty'); return rr(); } N.confirm = v; return rr(); }
    if (a === 'q-pa-ann-off') { try { await store.adminAnnounceOff(id); } catch (e) { N.err = errOf(e); } N.list = null; return rr(); }
    if (a === 'q-pa-ann-resume') { if (N.busy) return; N.busy = true; N.msg = N.err = ''; rr(); await annMailLoop(id); N.busy = false; N.list = null; return rr(); }
    if (a === 'q-pa-ann-go') {
      if (N.busy) return; const via = N.confirm; N.busy = true; N.msg = N.err = ''; rr();
      try {
        const annId = await store.adminAnnounce(N.title.trim(), N.body.trim(), via !== 'mail');
        N.confirm = null; if (via !== 'mail') N.msg = t('an_done_app');
        if (via !== 'app') await annMailLoop(annId);
        if (!N.err) { N.title = ''; N.body = ''; }
      } catch (e) { N.err = errOf(e); }
      N.busy = false; N.list = null; return rr();
    }
  }

  // ---------- الأحداث ----------
  async function handle(el) {
    const a = el.dataset.act, v = el.dataset.v, id = el.dataset.id;
    if (a === 'q-beta-hide') { ls.set('beta_hide', '1'); return rr(); }
    if (a === 'q-ad-x') { markAdminSeen(); return rr(); }
    if (a === 'q-ad-open') { markAdminSeen(); Q.pa.fbF = 'new'; Q.pa.fbs = null; if (window.RafiqApp.view && window.RafiqApp.view() === 'platform') { rr(); const s = document.querySelector('.pbfb'); if (s) s.scrollIntoView({ block: 'center' }); return; } const root = document.getElementById('app') || document.querySelector('[data-root]') || document.body.firstElementChild; const b = document.createElement('button'); b.dataset.act = 'open-platform'; b.hidden = true; root.appendChild(b); b.click(); b.remove(); return; }
    if (a === 'q-ann-x') { annDone(); return rr(); }
    if (a === 'q-ann-fb') { annDone(); Object.assign(Q.fb, { open: true, sent: false, err: '', mine: null }); rr(); const ta = document.querySelector('.fbsheet textarea'); if (ta) ta.focus(); return; }
    if (a === 'q-ann-copy') { const l = annLink(); try { await navigator.clipboard.writeText(l); } catch (x) { const i = document.createElement('textarea'); i.value = l; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); } catch (y) {} i.remove(); } AN.copied = true; return rr(); }
    if (a && a.startsWith('q-pa-ann')) return annAdmin(a, v, id);
    if (a === 'q-fb-toast-x') { markRepliesSeen(); return rr(); }
    if (a === 'q-fb-open') { markRepliesSeen(); Object.assign(Q.fb, { open: true, sent: false, err: '', mine: null }); rr(); const ta = document.querySelector('.fbsheet textarea'); if (ta) ta.focus(); return; }
    if (a === 'q-fb-close') { Q.fb.open = false; return rr(); }
    if (a === 'q-fb-kind') { const ta = document.querySelector('.fbsheet textarea'); if (ta) Q.fb.msg = ta.value; Q.fb.kind = v; return rr(); }
    if (a === 'q-req') { Q.req = { payer: v, code: 'scribe' }; Q.adErr = ''; Q.adMsg = ''; return rr(); }
    if (a === 'q-req-x') { Q.req = null; return rr(); }
    const P = Q.pa;
    if (a === 'q-pa-fbf') { P.fbF = v; P.fbs = null; return rr(); }
    if (a === 'q-pa-grant') {
      const r = (P.reqs || []).find(x => x.id === id); if (!r) return; const g = P.grant[id] || {};
      el.disabled = true;
      try { await store.adminGrantAddon({ code: r.code, payer: r.payer, org: r.org_id, user: r.target_user, days: g.days || 30, sessions: g.sessions || null, plan: r.plan_name, request: r.id }); P.msg = t('pb_granted'); P.reqs = null; }
      catch (e) { P.err = errOf(e); }
      return rr();
    }
    if (a === 'q-pa-reject') { try { await store.adminCloseRequest(id, 'rejected', null); P.reqs = null; } catch (e) { P.err = errOf(e); } return rr(); }
    if (a === 'q-pa-fbset') {
      const reply = (document.querySelector(`[data-act=q-pa-reply][data-id="${id}"]`) || {}).value || '';
      P.msg = ''; P.err = '';
      try { await store.adminFeedbackUpdate(id, v, reply); P.fbs = null; } catch (e) { P.err = errOf(e); }
      return rr();
    }
    // v82: إرسال الرد — داخل المنصة، أو بالإيميل، أو الاثنين
    if (a === 'q-pa-send') {
      const reply = ((document.querySelector(`[data-act=q-pa-reply][data-id="${id}"]`) || {}).value || '').trim();
      const prev = (P.fbs || []).find(x => x.id === id) || {};
      P.msg = ''; P.err = '';
      if (!reply) { P.err = t('pb_reply_empty'); return rr(); }
      el.disabled = true;
      try {
        await store.adminFeedbackReply(id, reply, v !== 'mail');
        const done = [];
        if (v !== 'mail') done.push(t('pb_done_app'));
        if (v !== 'app') {
          try { const r = await store.feedbackMail(id); done.push(t('pb_mailed', { e: (r && r.to) || prev.email || '' })); }
          catch (e) { P.err = t('pb_mail_fail') + (e && e.message === 'mail_not_configured' ? ' — ' + t('pb_mail_nokey') : e && e.message === 'no_email' ? ' — ' + t('pb_mail_noemail') : ''); }
        }
        P.msg = done.join(' · '); P.fbs = null;
      } catch (e) { P.err = errOf(e); }
      return rr();
    }
  }
  document.addEventListener('input', (e) => {
    const el = e.target; if (!el || !el.dataset) return;
    if ((el.name === 'an_title' || el.name === 'an_body') && el.closest('.pbann')) { Q.pa.an[el.name === 'an_title' ? 'title' : 'body'] = el.value; return; }
    if (el.dataset.act === 'q-pa-g') { const g = Q.pa.grant[el.dataset.id] = Q.pa.grant[el.dataset.id] || {}; g[el.dataset.k] = el.value ? +el.value : null; }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && Q.fb.open) { Q.fb.open = false; rr(); } });
  document.addEventListener('change', (e) => { const el = e.target; if (el && el.name === 'code' && el.closest('form[data-act=q-req-send]') && Q.req) { Q.req.code = el.value; rr(); } });

  async function submit(form) {
    const a = form.dataset.act, fd = new FormData(form);
    if (a === 'q-fb-send') {
      const f = Q.fb; f.msg = String(fd.get('msg') || ''); f.err = '';
      if (f.msg.trim().length < 5) { f.err = t('fb_err'); return rr(); }
      f.busy = true; rr();
      try { const fid = await store.sendFeedback(f.kind, f.msg.trim(), (window.RafiqApp.view && window.RafiqApp.view()) || ''); f.msg = ''; f.sent = true; f.mine = null; if (fid && store.feedbackNotify) store.feedbackNotify(fid).catch(() => {}); }
      catch (e) { f.err = errOf(e); }
      f.busy = false; return rr();
    }
    if (a === 'q-req-send') {
      const r = Q.req; Q.adErr = ''; Q.adBusy = true; rr();
      try { await store.addonRequest({ code: fd.get('code'), payer: r.payer, target: fd.get('target') || null, plan: fd.get('plan') || null, note: fd.get('note') || null, contact: fd.get('contact') || null }); Q.req = null; Q.adMsg = t('ax_sent'); Q.ad = null; }
      catch (e) { Q.adErr = errOf(e); }
      Q.adBusy = false; return rr();
    }
    if (a === 'q-pa-beta') {
      const P = Q.pa; P.err = ''; P.msg = '';
      try { await store.adminSetBeta(fd.get('until') || null, fd.get('disc'), fd.get('fu') || null); P.msg = t('saved'); P.beta = null; const o = org(); if (o) { o.beta = undefined; } } catch (e) { P.err = errOf(e); }
      return rr();
    }
  }

  window.RafiqAddons = { betaBanner, feedback, adminAlert, annSheet, addonsCard, platformSection, handle, submit, state: Q };
})();
