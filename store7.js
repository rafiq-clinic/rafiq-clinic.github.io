// v21: الشركات والفروع — اختيار الفرع، لوحة المجموعة، أعضاء الإدارة، الملف المشترك
(function () {
  const S = window.RafiqStore, I = S._int;
  const E = (m) => new Error(m);
  const PREF = 'rafiq_org';
  const ls = { get() { try { return localStorage.getItem(PREF) || ''; } catch (e) { return ''; } }, set(v) { try { v ? localStorage.setItem(PREF, v) : localStorage.removeItem(PREF); } catch (e) {} } };
  S.setBranch = (id) => { ls.set(id); if (S.dropOrgCache) S.dropOrgCache(); };
  const ROLES = ['ceo', 'cfo', 'supervisor', 'finance', 'accounting', 'hr'];
  S.COMPANY_ROLES = ROLES;

  // ---------------- الوضع التجريبي ----------------
  const origDemoMyOrg = S.myOrg;
  const Demo = {
    _m() { return I.mem(); },
    async myOrg() {
      const o = await origDemoMyOrg.call(S); if (!o) return o;
      const m = this._m();
      o.company = m.company ? { ...m.company, roles: ['owner'] } : null;
      o.company_id = m.company ? m.company.id : null;
      o.branches = [{ org_id: o.id, name: o.name, city: o.city, kind: o.kind }]; // التجريبي: الفروع الأخرى للعرض فقط
      return o;
    },
    async createCompany(name, scope) { cache = null;
      const m = this._m(), o = m.org; if (!o || o.owner_id !== (m.user || {}).id) throw E('أنشئ حساب العيادة أو المجمع أولاً');
      if (m.company) throw E('لديك شركة بالفعل');
      if (!['shared', 'separate'].includes(scope)) throw E('اختر طريقة ملف المريض');
      if (String(name || '').trim().length < 2) throw E('اكتب اسم الشركة');
      m.company = { id: I.rid(), name: String(name).trim(), patient_scope: scope, created_at: new Date().toISOString() };
      m.cmembers = [{ user_id: o.me.user_id, display_name: o.me.display_name, roles: ['owner'], branch_ids: null, active: true, created_at: new Date().toISOString() }];
      m.branches = []; m.cinvites = []; I.save(); return m.company.id;
    },
    async createBranch({ kind, name, specialties, city }) { cache = null;
      const m = this._m(); if (!m.company) throw E('ليست لديك صلاحية على هذه الشركة');
      name = String(name || '').trim(); if (name.length < 2) throw E('اكتب اسم الفرع');
      if (!specialties || !specialties.length) throw E('اختر تخصصاً واحداً على الأقل');
      if (kind === 'clinic' && specialties.length !== 1) throw E('العيادة لها تخصص واحد فقط');
      if ([m.org.name].concat((m.branches || []).map(b => b.name)).some(n => n.trim().toLowerCase() === name.toLowerCase())) throw E('يوجد فرع بنفس الاسم');
      const b = { id: I.rid(), kind, name, city: String(city || '').trim() || null, specialties, created_at: new Date().toISOString() };
      (m.branches = m.branches || []).push(b); I.save(); return b.id;
    },
    async companyOverview(fromIso, toIso) {
      const m = this._m(), o = m.org; if (!m.company) throw E('ليست لديك صلاحية على هذه الشركة');
      const inR = (x) => x >= fromIso && x < toIso;
      const ap = (m.appointments || []).filter(a => inR(a.starts_at));
      const docs = (await S.listMembers()).filter(x => x.active && x.roles.includes('doctor')).length;
      const cur = { id: o.id, name: o.name, city: o.city, kind: o.kind, plan: o.plan, doctors: docs, staff: (await S.listMembers()).length,
        appts: ap.length, done: ap.filter(a => a.status === 'done').length, no_show: ap.filter(a => a.status === 'no_show').length, cancelled: ap.filter(a => a.status === 'cancelled').length,
        new_patients: (m.patients || []).filter(p => inR(p.created_at || '')).length,
        revenue: (m.payments || []).filter(p => inR(p.paid_at || p.created_at || '')).reduce((s, p) => s + (+p.amount || 0), 0),
        payments: (m.payments || []).filter(p => inR(p.paid_at || p.created_at || '')).length };
      const stubs = (m.branches || []).map(b => ({ id: b.id, name: b.name, city: b.city, kind: b.kind, plan: o.plan, doctors: 0, staff: 0, appts: 0, done: 0, no_show: 0, cancelled: 0, new_patients: 0, revenue: 0, payments: 0 }));
      return { company: { id: m.company.id, name: m.company.name, patient_scope: m.company.patient_scope }, roles: ['owner'], money: true, ops: true, branches: [cur].concat(stubs).sort((a, b) => a.name.localeCompare(b.name)) };
    },
    async companyStaff() {
      const m = this._m(), o = m.org;
      return { branch_staff: (await S.listMembers()).map(x => ({ branch_id: o.id, branch: o.name, user_id: x.user_id, name: x.display_name, roles: x.roles, active: x.active, since: x.created_at || m.company.created_at, department_id: x.department_id })),
        management: (m.cmembers || []).map(x => ({ ...x, name: x.display_name, since: x.created_at })) };
    },
    async companyInvites() { return (this._m().cinvites || []).filter(i => !i.revoked && !i.used_at && i.expires_at > new Date().toISOString()).slice().reverse(); },
    async companyInviteCreate(role, branches, note) {
      const m = this._m(); if (!ROLES.includes(role)) throw E('دور غير صحيح');
      if (role === 'supervisor' && !(branches || []).length) throw E('اختر فرعاً واحداً على الأقل للمشرف');
      const i = { id: I.rid(), token: I.rid() + I.rid(), role, branch_ids: role === 'supervisor' ? branches : null, note: note || null, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 7 * 864e5).toISOString() };
      (m.cinvites = m.cinvites || []).push(i); I.save(); return i.token;
    },
    async companyInviteRevoke(id) { const i = (this._m().cinvites || []).find(x => x.id === id); if (i) { i.revoked = true; I.save(); } },
    async companyInviteInfo() { return null; },
    async acceptCompanyInvite() { throw E('الانضمام بالدعوة يعمل في النسخة الحقيقية فقط'); },
    async companyMemberUpdate(userId, roles, branches, active) { cache = null;
      const m = this._m(), x = (m.cmembers || []).find(y => y.user_id === userId); if (!x) throw E('العضو غير موجود');
      if (x.roles.includes('owner') && (!roles.includes('owner') || !active)) throw E('لا يمكن تعديل صلاحيات المالك أو إيقافه');
      if (roles.includes('supervisor') && !(branches || []).length) throw E('اختر فرعاً واحداً على الأقل للمشرف');
      Object.assign(x, { roles, branch_ids: roles.includes('supervisor') ? branches : null, active }); I.save();
    },
    async patientHistory() { return []; }
  };

  // ---------------- النسخة الحقيقية ----------------
  let cache = null; // نتيجة myOrg تبقى حتى الخروج أو تبديل الفرع، وتُحدَّث في الخلفية
  S.dropOrgCache = () => { cache = null; };
  // v44: هوية المستخدم من الجلسة المحفوظة على الجهاز (بلا طلب شبكة)؛ قاعدة البيانات تتحقق من الصلاحية في كل طلب
  const sessUser = async (c) => { const { data } = await c.auth.getSession(); return data && data.session ? data.session.user : null; };
  S._sessUser = async () => sessUser(await I.client());
  const Supa = {
    // myOrg دائماً حديث؛ والعمليات الداخلية (_me) تستخدم آخر نتيجة فوراً وتحدّثها في الخلفية إن مرّت دقيقة
    async myOrg() {
      if (cache && cache.pending) return cache.p;
      const prev = cache && !cache.pending ? cache : null;
      const p = this._myOrg(); cache = { t: Date.now(), p, pending: true, prev };
      p.then(() => { if (cache && cache.p === p) { cache.pending = false; cache.prev = null; } }, () => { if (cache && cache.p === p) cache = prev; });
      return p;
    },
    async _me() {
      const c = await I.client();
      const u = await sessUser(c); if (!u) throw E('auth');
      let o;
      if (cache && !cache.pending) { o = await cache.p; if (Date.now() - cache.t > 60000) S.myOrg().catch(() => {}); }
      else if (cache && cache.pending && cache.prev) o = await cache.prev.p;
      else o = await S.myOrg();
      if (o && o.me && o.me.user_id && o.me.user_id !== u.id) { cache = null; o = await S.myOrg(); }
      if (!o || o.company_only) throw E('auth');
      return { c, uid: u.id, org: o };
    },
    async _myOrg() {
      const c = await I.client();
      const user = await sessUser(c); if (!user) return null;
      const u = { user };
      // v44: الطلبات المستقلة تعمل معاً بدل واحد بعد الآخر
      const [mr, cmr, pa] = await Promise.all([
        c.from('org_members').select('roles, display_name, org_id, department_id, booking_slug, active, wa_number, via_company, organizations(name, city, kind, company_id)').eq('user_id', u.user.id),
        c.from('company_members').select('company_id, roles, display_name, branch_ids, active').eq('user_id', u.user.id).eq('active', true).limit(1).maybeSingle(),
        S.amIPlatformAdmin().catch(() => false)
      ]);
      const list = mr.data || [], cm = cmr.data;
      const coId = (cm && cm.company_id) || ((list.find(x => x.active && x.organizations && x.organizations.company_id) || {}).organizations || {}).company_id;
      const coP = coId ? c.from('companies').select('id, name, patient_scope, owner_id, branch_templates').eq('id', coId).maybeSingle() : Promise.resolve({ data: null });
      const mkCompany = (co) => co ? { ...co, roles: cm && cm.company_id === co.id ? cm.roles : [], branch_ids: cm ? cm.branch_ids : null, display_name: cm ? cm.display_name : null } : null;
      const active = list.filter(x => x.active && x.organizations);
      if (!active.length) {
        const company = mkCompany((await coP).data);
        if (company && company.roles.length) return { company_only: true, company, me: { user_id: u.user.id, display_name: company.display_name, roles: [] }, platform_admin: pa };
        if (list.length) return { inactive: true };
        return null;
      }
      const pref = ls.get(), m = active.find(x => x.org_id === pref) || active.find(x => !x.via_company) || active[0];
      const [coR, orgR, depR] = await Promise.all([
        coP,
        c.from('organizations').select('*').eq('id', m.org_id).single(),
        c.from('departments').select('id, specialty, name, custom_name').order('created_at').eq('org_id', m.org_id)
      ]);
      const company = mkCompany(coR.data), org = orgR.data, deps = depR.data;
      return { ...org, departments: deps || [], company,
        branches: active.map(x => ({ org_id: x.org_id, name: x.organizations.name, city: x.organizations.city, kind: x.organizations.kind })).sort((a, b) => a.name.localeCompare(b.name)),
        me: { user_id: u.user.id, display_name: m.display_name, roles: m.roles, department_id: m.department_id, booking_slug: m.booking_slug, wa_number: m.wa_number || null, via_company: !!m.via_company },
        platform_admin: pa };
    },
    async _co() { const o = await S.myOrg(); if (!o || !o.company) throw E('ليست لديك صلاحية على هذه الشركة'); return { c: await I.client(), co: o.company, org: o }; },
    async createCompany(name, scope) { const c = await I.client(); const { data, error } = await c.rpc('create_company', { p_name: name, p_scope: scope, p_display_name: null }); if (error) throw E(error.message); return data; },
    async createBranch({ kind, name, specialties, city }) { const { c, co } = await this._co(); const { data, error } = await c.rpc('create_branch', { p_company: co.id, p_kind: kind, p_name: name, p_specialties: specialties, p_city: city || null }); if (error) throw E(error.message); return data; },
    async companyOverview(fromIso, toIso) { const { c, co } = await this._co(); const { data, error } = await c.rpc('company_overview', { p_company: co.id, p_from: fromIso, p_to: toIso }); if (error) throw E(error.message); return data; },
    async companyStaff() { const { c, co } = await this._co(); const { data, error } = await c.rpc('company_staff', { p_company: co.id }); if (error) throw E(error.message); return data; },
    async companyInvites() { const { c, co } = await this._co(); const { data, error } = await c.from('company_invites').select('id, token, role, branch_ids, note, created_at, expires_at').eq('company_id', co.id).is('used_at', null).eq('revoked', false).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }); if (error) throw error; return data || []; },
    async companyInviteCreate(role, branches, note) { const { c, co } = await this._co(); const { data, error } = await c.rpc('company_invite_create', { p_company: co.id, p_role: role, p_branches: branches && branches.length ? branches : null, p_note: note || null }); if (error) throw E(error.message); return data; },
    async companyInviteRevoke(id) { const c = await I.client(); const { error } = await c.rpc('company_invite_revoke', { p_id: id }); if (error) throw E(error.message); },
    async companyInviteInfo(token) { const c = await I.client(); const { data, error } = await c.rpc('public_company_invite_info', { p_token: token }); if (error) return null; return data; },
    async acceptCompanyInvite(token, name) { cache = null; const c = await I.client(); const { data, error } = await c.rpc('accept_company_invite', { p_token: token, p_display_name: name }); if (error) throw E(error.message); return data; },
    async companyMemberUpdate(userId, roles, branches, active) { const { c, co } = await this._co(); const { error } = await c.rpc('company_member_update', { p_company: co.id, p_user: userId, p_roles: roles, p_branches: branches && branches.length ? branches : null, p_active: !!active }); if (error) throw E(error.message); },
    async patientHistory(phone) { const { c, org } = await this._co().catch(() => ({})); if (!org || !org.company || org.company.patient_scope !== 'shared') return []; const { data, error } = await c.rpc('company_patient_history', { p_org: org.id, p_phone: phone }); if (error) return []; return data || []; }
  };
  Object.assign(S, I.isDemo ? Demo : Supa);
})();
