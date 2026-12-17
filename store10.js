// v24: النسخة التجريبية العامة، الإضافات الذكية لكل طبيب، البلاغات والاقتراحات
(function () {
  const S = window.RafiqStore, I = S._int;
  const E = (m) => new Error(m);
  const nowIso = () => new Date().toISOString();
  const VER = '25';
  let betaP = null;

  // تمديد تاريخ التجربة حتى نهاية النسخة التجريبية العامة
  function applyBeta(o, b) {
    if (!o || !b) return o;
    o.beta = b;
    if (b.active && b.beta_until && o.plan === 'trial') {
      const end = new Date(b.beta_until + 'T23:59:59');
      if (!o.trial_ends_at || end > new Date(o.trial_ends_at)) o.trial_ends_at = end.toISOString();
    }
    return o;
  }
  S.applyBeta = applyBeta;
  const baseMyOrg = S.myOrg;
  S.myOrg = async function () {
    const [o, b] = await Promise.all([baseMyOrg.apply(this, arguments), S.betaInfo().catch(() => null)]);
    return o && !o.inactive && !o.company_only ? applyBeta(o, b) : o;
  };

  const Demo = {
    _m() { return I.mem(); },
    async betaInfo() {
      const m = this._m() || {};
      if (!m.beta) { const d = new Date(); d.setDate(d.getDate() + 60); m.beta = { beta_until: d.toISOString().slice(0, 10), founder_discount_pct: 30, founder_until: null }; I.save(); }
      return { ...m.beta, active: new Date(m.beta.beta_until + 'T23:59:59') > new Date() };
    },
    _ad() { const m = this._m(); m.ad = m.ad || { subs: [], usage: [], reqs: [] }; return m.ad; },
    async _cat() { const out = {}; for (const c of ['scribe', 'xray_ai']) out[c] = await S.addonInfo(c); return out; },
    _access(uid, code, cat) {
      const ad = this._ad(), o = this._m().org, now = nowIso();
      const sub = ad.subs.find(s => s.code === code && s.payer === 'org' && (!s.user_id || s.user_id === uid) && s.ends_at > now)
        || ad.subs.find(s => s.code === code && s.payer === 'doctor' && s.user_id === uid && s.ends_at > now);
      if (sub) { const used = ad.usage.filter(u => u.sub === sub.id && u.uid === uid).length; if (!sub.sessions || used < sub.sessions) return { source: sub.payer, ends_at: sub.ends_at, left: sub.sessions ? sub.sessions - used : null, active: cat.active }; }
      const tu = ad.usage.filter(u => u.uid === uid && u.code === code && u.source === 'trial').length;
      if ((cat.trial_sessions || 0) > tu) return { source: 'trial', left: cat.trial_sessions - tu, trial_total: cat.trial_sessions, active: cat.active };
      return { source: 'none', trial_total: cat.trial_sessions || 0, active: cat.active, _o: o && o.id };
    },
    async addonAccess(code) { const cat = (await this._cat())[code]; return this._access(this._m().org.me.user_id, code, cat); },
    async addonConsume(code) {
      const cat = (await this._cat())[code], uid = this._m().org.me.user_id, a = this._access(uid, code, cat);
      if (!a.active) throw E('هذه الإضافة غير متاحة بعد'); if (a.source === 'none') throw E('انتهى رصيد التجربة المجانية، فعّل الاشتراك للمتابعة');
      this._ad().usage.push({ uid, code, source: a.source, at: nowIso() }); I.save(); return this._access(uid, code, cat);
    },
    async orgAddonOverview() {
      const cat = await this._cat(), docs = (await S.listMembers()).filter(x => x.active && x.roles.includes('doctor')), ad = this._ad();
      return { catalog: Object.values(cat).map(c => ({ code: c.code, active: c.active, trial_sessions: c.trial_sessions, plans: c.plans })),
        doctors: docs.map(d => ({ user_id: d.user_id, name: d.display_name, access: Object.fromEntries(Object.keys(cat).map(k => [k, this._access(d.user_id, k, cat[k])])) })),
        subscriptions: ad.subs.filter(s => s.payer === 'org'), requests: ad.reqs.slice().reverse() };
    },
    async addonRequest(d) {
      const o = this._m().org; if (d.payer === 'org' && !o.me.roles.includes('admin')) throw E('طلب التفعيل للمجمع من صلاحية المدير');
      this._ad().reqs.push({ id: I.rid(), code: d.code, payer: d.payer, target_user: d.payer === 'doctor' ? o.me.user_id : (d.target || null), plan_name: d.plan || null, note: d.note || null, contact: d.contact || null, status: 'new', created_at: nowIso(), org: o.name, requested_by: o.me.display_name });
      I.save();
    },
    async myAddonRequests() { const uid = this._m().org.me.user_id; return this._ad().reqs.filter(r => r.payer === 'doctor' && r.target_user === uid).slice().reverse(); },
    async adminSetBeta(until, discount, founderUntil) { const m = this._m(); m.beta = { beta_until: until, founder_discount_pct: +discount || 0, founder_until: founderUntil || null }; I.save(); },
    async adminAddonRequests(status) { return this._ad().reqs.filter(r => !status || r.status === status).slice().reverse().map(r => ({ ...r, org_id: this._m().org.id, target_name: r.target_user ? ((S._int.mem().org.me.user_id === r.target_user) ? S._int.mem().org.me.display_name : '') : null })); },
    async adminGrantAddon(d) {
      const ad = this._ad(); const ends = new Date(Date.now() + (+d.days || 30) * 864e5).toISOString();
      ad.subs.push({ id: I.rid(), code: d.code, payer: d.payer, org_id: d.payer === 'org' ? d.org : null, user_id: d.user || null, ends_at: ends, sessions: d.sessions ? +d.sessions : null, plan_name: d.plan || null });
      if (d.request) { const r = ad.reqs.find(x => x.id === d.request); if (r) r.status = 'done'; }
      I.save();
    },
    async adminCloseRequest(id, status, note) { const r = this._ad().reqs.find(x => x.id === id); if (r) { r.status = status; r.admin_note = note || null; I.save(); } },
    async sendFeedback(kind, msg, page) {
      if (String(msg || '').trim().length < 5) throw E('اكتب التفاصيل (٥ أحرف على الأقل)');
      const m = this._m(); (m.feedback = m.feedback || []).push({ id: I.rid(), kind, message: msg.trim(), page, status: 'new', created_at: nowIso(), org: (m.org || {}).name, name: ((m.org || {}).me || {}).display_name, ver: VER }); I.save();
    },
    async feedbackNotify() { return true; },
    // v85: رسائل المنصة لكل المشتركين
    async latestAnnouncement() { const a = (this._m().ann || []).filter(x => x.active && x.in_app); return a[a.length - 1] || null; },
    async adminAnnounceAudience() { return { members: 1, emails: 1 }; },
    async adminAnnounce(title, body, inApp) { const m = this._m(); m.ann = m.ann || []; const a = { id: I.rid(), title: String(title).trim(), body: String(body).trim(), in_app: inApp !== false, active: true, created_at: nowIso(), mailed: 0 }; m.ann.push(a); I.save(); return a.id; },
    async adminAnnouncements() { return (this._m().ann || []).slice().reverse().map(a => ({ ...a, audience: 1 })); },
    async adminAnnounceOff(id) { const a = (this._m().ann || []).find(x => x.id === id); if (a) { a.active = false; I.save(); } },
    async announceMail(id) { const a = (this._m().ann || []).find(x => x.id === id); if (a) { a.mailed = 1; I.save(); } return { ok: true, sent: a ? 1 : 0, remaining: 0, demo: true }; },
    async myFeedback() { return ((this._m().feedback) || []).slice().reverse().map(f => ({ ...f, reply: f.in_app === false ? null : f.reply })); },
    async adminFeedbackReply(id, reply, inApp) { if (!String(reply || '').trim()) throw new Error('اكتب الرد أولاً'); const f = (this._m().feedback || []).find(x => x.id === id); if (f) { f.reply = String(reply).trim(); f.in_app = inApp !== false; f.status = 'done'; f.updated_at = nowIso(); I.save(); } },
    async adminFeedback(status) { return ((this._m().feedback) || []).filter(f => !status || f.status === status).slice().reverse(); },
    async adminFeedbackUpdate(id, status, reply) { const f = (this._m().feedback || []).find(x => x.id === id); if (f) { f.status = status; f.reply = reply || null; f.updated_at = nowIso(); I.save(); } },
    async feedbackMail(id) { const f = (this._m().feedback || []).find(x => x.id === id); if (f) { f.mailed_at = nowIso(); I.save(); } return { ok: true, demo: true }; }
  };

  const ok = (r) => { if (r.error) throw E(r.error.message); return r.data; };
  const Supa = {
    async betaInfo() {
      if (!betaP) { betaP = I.client().then(c => c.rpc('public_beta_info')).then(ok); betaP.catch(() => { betaP = null; }); setTimeout(() => { betaP = null; }, 10 * 60 * 1000); }
      return betaP;
    },
    async addonAccess(code) { const { c, org } = await S._me(); return ok(await c.rpc('addon_access', { p_org: org.id, p_code: code })); },
    async addonConsume(code) { const { c, org } = await S._me(); return ok(await c.rpc('addon_consume', { p_org: org.id, p_code: code })); },
    async orgAddonOverview() { const { c, org } = await S._me(); return ok(await c.rpc('org_addon_overview', { p_org: org.id })); },
    async addonRequest(d) { const { c, org } = await S._me(); return ok(await c.rpc('addon_request', { p_org: org.id, p_code: d.code, p_payer: d.payer, p_target: d.target || null, p_plan: d.plan || null, p_note: d.note || null, p_contact: d.contact || null })); },
    async myAddonRequests() { const { c, uid } = await S._me(); return ok(await c.from('addon_requests').select('id,code,payer,status,plan_name,admin_note,created_at').eq('requested_by', uid).eq('payer', 'doctor').order('created_at', { ascending: false }).limit(20)) || []; },
    async adminSetBeta(until, discount, founderUntil) { const c = await I.client(); ok(await c.rpc('admin_set_beta', { p_until: until || null, p_discount: discount === '' || discount == null ? 0 : +discount, p_founder_until: founderUntil || null })); betaP = null; },
    async adminAddonRequests(status) { const c = await I.client(); return ok(await c.rpc('admin_addon_requests', { p_status: status || null })) || []; },
    async adminGrantAddon(d) { const c = await I.client(); return ok(await c.rpc('admin_grant_addon', { p_code: d.code, p_payer: d.payer, p_org: d.org || null, p_user: d.user || null, p_days: +d.days, p_sessions: d.sessions ? +d.sessions : null, p_plan: d.plan || null, p_note: d.note || null, p_request: d.request || null })); },
    async adminCloseRequest(id, status, note) { const c = await I.client(); ok(await c.rpc('admin_close_request', { p_id: id, p_status: status, p_note: note || null })); },
    async sendFeedback(kind, msg, page) { const c = await I.client(); return ok(await c.rpc('send_feedback', { p_kind: kind, p_message: msg, p_page: page || null, p_ua: navigator.userAgent.slice(0, 300), p_ver: VER })); },
    async myFeedback() { const c = await I.client(); return ok(await c.from('feedback').select('id,kind,message,status,admin_reply,reply_in_app,created_at,updated_at').order('created_at', { ascending: false }).limit(30)).map(f => ({ ...f, reply: f.reply_in_app === false ? null : f.admin_reply })); },
    async adminFeedback(status) { const c = await I.client(); return ok(await c.rpc('admin_feedback', { p_status: status || null })) || []; },
    async adminFeedbackUpdate(id, status, reply) { const c = await I.client(); ok(await c.rpc('admin_feedback_update', { p_id: id, p_status: status, p_reply: reply || null })); },
    async adminFeedbackReply(id, reply, inApp) { const c = await I.client(); ok(await c.rpc('admin_feedback_reply', { p_id: id, p_reply: reply, p_in_app: inApp !== false })); },
    async latestAnnouncement() { const c = await I.client(); const { data, error } = await c.from('announcements').select('id,title,body,created_at').order('created_at', { ascending: false }).limit(1); if (error) throw error; const a = (data || [])[0]; return a && Date.now() - new Date(a.created_at) < 60 * 864e5 ? a : null; },
    async adminAnnounceAudience() { const c = await I.client(); return ok(await c.rpc('admin_announce_audience')); },
    async adminAnnounce(title, body, inApp) { const c = await I.client(); return ok(await c.rpc('admin_announce', { p_title: title, p_body: body, p_in_app: inApp !== false })); },
    async adminAnnouncements() { const c = await I.client(); return ok(await c.rpc('admin_announcements')) || []; },
    async adminAnnounceOff(id) { const c = await I.client(); ok(await c.rpc('admin_announce_off', { p_id: id })); },
    async announceMail(id) { const c = await I.client(); const { data, error } = await c.functions.invoke('broadcast-mail', { body: { id } }); if (error) { let code = 'server', j = {}; try { j = await error.context.json(); code = j.error || code; } catch (e) {} const x = new Error(code); x.code = code; x.remaining = j.remaining; throw x; } return data; },
    async feedbackNotify(id) { const c = await I.client(); await c.functions.invoke('feedback-notify', { body: { id } }); },
    async feedbackMail(id) { const c = await I.client(); const { data, error } = await c.functions.invoke('feedback-mail', { body: { id, lang: (window.RAFIQ_I18N || {}).lang === 'en' ? 'en' : 'ar' } }); if (error) { let code = 'server'; try { code = (await error.context.json()).error || code; } catch (e) {} const x = new Error(code); x.code = code; throw x; } return data; },
  };
  Object.assign(S, I.isDemo ? Demo : Supa);
  // في التجريبي myOrg الأصلية متزامنة الشكل؛ نعيد التغليف بعد الدمج
  const wrapped = S.myOrg;
  if (I.isDemo) S.myOrg = async function () { const o = await baseMyOrg.apply(S, arguments); return o ? applyBeta(o, await S.betaInfo()) : o; };
  else S.myOrg = wrapped;
})();
