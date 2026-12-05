// v22: قوالب متدرّجة — المنصة ← الشركة ← الفرع
(function () {
  const S = window.RafiqStore, I = S._int;
  const E = (m) => new Error(m);
  const baseConsents = S.listConsentTemplates, baseCases = S.listCaseTemplates;

  // ---------------- الوضع التجريبي ----------------
  const Demo = {
    _m() { return I.mem(); },
    _st() { const m = this._m(); m.tpl = m.tpl || { consent: [], case: [], hides: [] }; return m.tpl; },
    async _platform(kind) {
      const rows = kind === 'consent' ? await baseConsents.call(S) : await baseCases.call(S);
      return rows.map(r => ({ id: r.id, name: r.procedure_name || r.name, body: r.body, steps: r.steps, lang: r.lang || 'ar', specialty: 'dental', source: 'platform' }));
    },
    _canEdit(scope) {
      const m = this._m(), o = m.org || {}, r = (o.me || {}).roles || [];
      if (scope === 'company') { if (!m.company) throw E('هذه العملية للمالك أو المدير التنفيذي فقط'); return; }
      if (!r.includes('admin') && !r.includes('doctor')) throw E('تعديل القوالب للمدير أو الطبيب');
    },
    async tplList(kind, scope) {
      const st = this._st(), m = this._m(), plat = await this._platform(kind);
      const coHidden = new Set(st.hides.filter(h => h.scope === 'company' && h.kind === kind).map(h => h.id));
      const orgHidden = new Set(st.hides.filter(h => h.scope === 'org' && h.kind === kind).map(h => h.id));
      const company = st[kind].filter(x => x.scope === 'company' && x.active !== false).map(x => ({ ...x, source: 'company' }));
      if (scope === 'company') return company.concat(plat.map(x => ({ ...x, hidden: coHidden.has(x.id) })));
      const own = st[kind].filter(x => x.scope === 'org' && x.active !== false).map(x => ({ ...x, source: 'branch' }));
      return own.concat(m.company ? company : []).concat(plat.filter(x => !coHidden.has(x.id))).map(x => ({ ...x, hidden: orgHidden.has(x.id) }));
    },
    async tplSave(kind, scope, d) {
      this._canEdit(scope); const st = this._st();
      const name = String(d.name || '').trim(); if (name.length < 2) throw E('اكتب اسم القالب');
      if (kind === 'consent' && String(d.body || '').trim().length < 20) throw E('نص الإقرار قصير جداً');
      if (kind === 'case' && (!(d.steps || []).length || d.steps.some(s => String(s.title || '').trim().length < 2 || !(+s.offset_days >= 0)))) throw E('كل خطوة تحتاج عنواناً وعدد أيام بين ٠ و٣٦٥٠');
      if (d.id) { const x = st[kind].find(y => y.id === d.id && y.scope === scope); if (!x) throw E('لا يمكن تعديل هذا القالب هنا، انسخه أولاً'); Object.assign(x, { name, specialty: d.specialty, lang: d.lang, body: d.body, steps: d.steps }); I.save(); return x.id; }
      const x = { id: I.rid(), scope, name, specialty: d.specialty || 'dental', lang: d.lang || 'ar', body: d.body, steps: d.steps, active: true };
      st[kind].unshift(x);
      if (d.replaces) st.hides.push({ scope, kind, id: d.replaces });
      I.save(); return x.id;
    },
    async tplDelete(kind, scope, id) { this._canEdit(scope); const x = this._st()[kind].find(y => y.id === id && y.scope === scope); if (!x) throw E('لا يمكن حذف هذا القالب هنا'); x.active = false; I.save(); },
    async tplHide(kind, scope, id, hidden) {
      this._canEdit(scope); const st = this._st();
      st.hides = st.hides.filter(h => !(h.scope === scope && h.kind === kind && h.id === id));
      if (hidden) st.hides.push({ scope, kind, id }); I.save();
    },
    async setTemplatePolicy(policy) { const m = this._m(); if (!m.company) throw E('هذه العملية للمالك أو المدير التنفيذي فقط'); m.company.branch_templates = policy; I.save(); },
    async pushTypes(types) {
      const m = this._m(); if (!m.company) throw E('هذه العملية للمالك أو المدير التنفيذي فقط');
      m.types = m.types || []; let n = 0;
      for (const t of types) if (!m.types.some(x => x.name.trim().toLowerCase() === t.name.trim().toLowerCase())) { m.types.push({ id: I.rid(), name: t.name.trim(), minutes: +t.minutes, public: true }); n++; }
      I.save(); return n;
    },
    async listConsentTemplates() { return (await this.tplList('consent', 'org')).filter(x => !x.hidden).map(x => ({ id: x.id, procedure_name: x.name, body: x.body, lang: x.lang, specialty: x.specialty })); },
    async listCaseTemplates() { return (await this.tplList('case', 'org')).filter(x => !x.hidden).map(x => ({ id: x.id, name: x.name, steps: x.steps, lang: x.lang, specialty: x.specialty })); }
  };

  // ---------------- النسخة الحقيقية ----------------
  const ok = (r) => { if (r.error) throw E(r.error.message); return r.data; };
  const Supa = {
    async _scope(scope) { const o = await S.myOrg(); if (!o || o.company_only && scope !== 'company') throw E('auth'); if (scope === 'company') { if (!o.company) throw E('ليست لديك صلاحية على هذه الشركة'); return o.company.id; } return o.id; },
    async tplList(kind, scope) {
      const c = await I.client(), id = await this._scope(scope);
      const rows = scope === 'company' ? ok(await c.rpc('templates_for_company', { p_company: id, p_kind: kind })) : ok(await c.rpc('templates_for_org', { p_org: id, p_kind: kind, p_manage: true }));
      return rows || [];
    },
    async tplSave(kind, scope, d) {
      const c = await I.client(), id = await this._scope(scope);
      return ok(await c.rpc('tpl_save', { p_kind: kind, p_scope: scope, p_scope_id: id, p_id: d.id || null, p_name: d.name, p_specialty: d.specialty, p_lang: d.lang || 'ar',
        p_body: kind === 'consent' ? d.body : null, p_steps: kind === 'case' ? d.steps : null, p_replaces: d.replaces || null }));
    },
    async tplDelete(kind, scope, tid) { const c = await I.client(), id = await this._scope(scope); ok(await c.rpc('tpl_delete', { p_kind: kind, p_scope: scope, p_scope_id: id, p_id: tid })); },
    async tplHide(kind, scope, tid, hidden) { const c = await I.client(), id = await this._scope(scope); ok(await c.rpc('tpl_hide', { p_kind: kind, p_scope: scope, p_scope_id: id, p_template: tid, p_hidden: !!hidden })); },
    async setTemplatePolicy(policy) { const c = await I.client(), id = await this._scope('company'); ok(await c.rpc('company_set_template_policy', { p_company: id, p_policy: policy })); if (S.dropOrgCache) S.dropOrgCache(); },
    async pushTypes(types) { const c = await I.client(), id = await this._scope('company'); return ok(await c.rpc('company_push_types', { p_company: id, p_types: types, p_branches: null })); },
    async listConsentTemplates() {
      const c = await I.client(), id = await this._scope('org');
      return (ok(await c.rpc('templates_for_org', { p_org: id, p_kind: 'consent', p_manage: false })) || []).map(x => ({ id: x.id, procedure_name: x.name, body: x.body, lang: x.lang, specialty: x.specialty, source: x.source }));
    },
    async listCaseTemplates() {
      const c = await I.client(), id = await this._scope('org');
      return (ok(await c.rpc('templates_for_org', { p_org: id, p_kind: 'case', p_manage: false })) || []).map(x => ({ id: x.id, name: x.name, steps: x.steps, lang: x.lang, specialty: x.specialty, source: x.source }));
    }
  };
  Object.assign(S, I.isDemo ? Demo : Supa);
})();
