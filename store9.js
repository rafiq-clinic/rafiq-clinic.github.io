// v23: نظام المختبر والتحاليل
(function () {
  const S = window.RafiqStore, I = S._int;
  const E = (m) => new Error(m);
  const nowIso = () => new Date().toISOString();

  // إشارة النتيجة: N طبيعي، L منخفض، H مرتفع، LL/HH حرج، A غير طبيعي (اختيار)
  function labRange(c, sex) {
    const pick = (a, b) => (c[a] != null ? c[a] : c[b]);
    const lo = sex === 'f' ? pick('lo_f', 'lo') : sex === 'm' ? pick('lo_m', 'lo') : c.lo;
    const hi = sex === 'f' ? pick('hi_f', 'hi') : sex === 'm' ? pick('hi_m', 'hi') : c.hi;
    return { lo: lo == null ? null : +lo, hi: hi == null ? null : +hi };
  }
  function labFlag(c, v, sex) {
    v = String(v == null ? '' : v).trim(); if (!v) return null;
    const t = c.t || 'num';
    if (t === 'num') {
      if (!/^[<>]?\s*-?\d+([.,]\d+)?$/.test(v)) return 'X';
      const n = +v.replace(/[<>\s]/g, '').replace(',', '.'); const r = labRange(c, sex);
      if (c.cl != null && n < +c.cl) return 'LL'; if (c.ch != null && n > +c.ch) return 'HH';
      if (r.lo != null && n < r.lo) return 'L'; if (r.hi != null && n > r.hi) return 'H'; return 'N';
    }
    if (t === 'choice') { if (c.opts && !c.opts.includes(v)) return 'X'; return c.ref && v !== c.ref ? 'A' : 'N'; }
    return null;
  }
  S.labFlag = labFlag; S.labRange = labRange;

  // دليل مختصر للوضع التجريبي (نفس بنية دليل المنصة)
  const DEMO_TESTS = [
    ['CBC', 'صورة دم كاملة', 'Complete blood count (CBC)', 'hematology', 'blood', [
      { k: 'wbc', n: 'WBC', na: 'كريات الدم البيضاء', u: '10^9/L', t: 'num', lo: 4, hi: 11, cl: 2, ch: 30 },
      { k: 'hgb', n: 'Hemoglobin', na: 'الهيموجلوبين', u: 'g/dL', t: 'num', lo_m: 13.5, hi_m: 17.5, lo_f: 12, hi_f: 15.5, lo: 12, hi: 17.5, cl: 7, ch: 20 },
      { k: 'plt', n: 'Platelets', na: 'الصفائح الدموية', u: '10^9/L', t: 'num', lo: 150, hi: 400, cl: 20, ch: 1000 }]],
    ['FBS', 'سكر صائم', 'Fasting blood glucose', 'diabetes', 'serum', [{ k: 'fbs', n: 'Fasting glucose', na: 'سكر صائم', u: 'mg/dL', t: 'num', lo: 70, hi: 99, cl: 40, ch: 450 }]],
    ['HBA1C', 'السكر التراكمي', 'HbA1c', 'diabetes', 'blood', [{ k: 'a1c', n: 'HbA1c', na: 'السكر التراكمي', u: '%', t: 'num', lo: 4, hi: 5.6 }]],
    ['LIPID', 'دهون الدم', 'Lipid profile', 'lipids', 'serum', [{ k: 'tc', n: 'Total cholesterol', na: 'الكوليسترول الكلي', u: 'mg/dL', t: 'num', hi: 200 }, { k: 'ldl', n: 'LDL', na: 'الكوليسترول الضار', u: 'mg/dL', t: 'num', hi: 100 }]],
    ['TSH', 'هرمون الغدة الدرقية TSH', 'TSH', 'thyroid', 'serum', [{ k: 'tsh', n: 'TSH', na: 'الهرمون المنبه للدرقية', u: 'mIU/L', t: 'num', lo: 0.4, hi: 4 }]],
    ['VITD', 'فيتامين د', 'Vitamin D (25-OH)', 'vitamins', 'serum', [{ k: 'vitd', n: '25-OH Vitamin D', na: 'فيتامين د', u: 'ng/mL', t: 'num', lo: 30, hi: 100 }]],
    ['HBSAG', 'التهاب الكبد ب (HBsAg)', 'HBsAg', 'serology', 'serum', [{ k: 'hbsag', n: 'HBsAg', na: 'المستضد السطحي لفيروس ب', t: 'choice', opts: ['Negative', 'Positive'], ref: 'Negative' }]],
    ['UA', 'تحليل بول كامل', 'Urinalysis', 'urine', 'urine', [{ k: 'ph', n: 'pH', na: 'الحموضة', t: 'num', lo: 4.5, hi: 8 }, { k: 'prot', n: 'Protein', na: 'البروتين', t: 'choice', opts: ['Negative', 'Trace', '+', '++', '+++'], ref: 'Negative' }, { k: 'notes', n: 'Other findings', na: 'ملاحظات أخرى', t: 'text' }]]
  ].map((x, i) => ({ id: 'lt' + i, code: x[0], name_ar: x[1], name_en: x[2], category: x[3], specimen: x[4], components: x[5], tat_hours: 24, sort: i, own: false }));

  const roles = (o) => (o && o.me && o.me.roles) || [];
  const has = (o, ...r) => roles(o).some(x => r.includes(x));
  const hasLab = (o) => Array.isArray(o.modules) ? o.modules.includes('lab') : ((o.departments || []).some(d => d.specialty === 'lab') || has(o, 'lab'));

  const Demo = {
    _m() { return I.mem(); },
    _lst() { const m = this._m(); m.lab = m.lab || { org: {}, own: [], reqs: [] }; return m.lab; },
    async labCatalog(all) {
      const st = this._lst();
      const list = DEMO_TESTS.concat(st.own.filter(x => x.active !== false)).map(t => { const s = st.org[t.id] || {}; return { ...t, components: s.components || t.components, custom_ranges: !!s.components, price: s.price == null ? null : s.price, enabled: s.enabled !== false, own: !!t.own }; });
      return all ? list : list.filter(x => x.enabled);
    },
    async labTestSave(d) {
      const o = this._m().org; if (!has(o, 'admin', 'lab')) throw E('إعداد التحاليل للمدير أو فني المختبر');
      const st = this._lst(); const base = DEMO_TESTS.find(x => x.id === d.id);
      if (base) { st.org[d.id] = { enabled: d.enabled !== false, price: d.price == null || d.price === '' ? null : +d.price, components: d.components || null }; I.save(); return d.id; }
      if (!d.components || !d.components.length) throw E('أضف مكوّناً واحداً على الأقل (حتى ٤٠)');
      if (!/^[A-Za-z0-9_.\-]{1,20}$/.test(d.code || '')) throw E('رمز التحليل: حروف إنجليزية وأرقام فقط');
      if (String(d.name_ar || '').trim().length < 2 || String(d.name_en || '').trim().length < 2) throw E('اكتب اسم التحليل بالعربية والإنجليزية');
      let t = st.own.find(x => x.id === d.id);
      if (!t) { if ((await this.labCatalog(true)).some(x => x.code.toLowerCase() === d.code.toLowerCase())) throw E('رمز التحليل مستخدم'); t = { id: I.rid(), own: true, sort: 500 }; st.own.push(t); }
      Object.assign(t, { code: d.code, name_ar: d.name_ar.trim(), name_en: d.name_en.trim(), category: d.category || 'other', specimen: d.specimen || 'blood', components: d.components, tat_hours: +d.tat_hours || 24, active: true });
      st.org[t.id] = { enabled: d.enabled !== false, price: d.price == null || d.price === '' ? null : +d.price }; I.save(); return t.id;
    },
    async labTestDelete(id) { const t = this._lst().own.find(x => x.id === id); if (!t) throw E('يمكن حذف التحاليل الخاصة فقط، وتحاليل المنصة تُوقف'); t.active = false; I.save(); },
    _ljson(r) {
      const m = this._m(), p = (m.patients || []).find(x => x.id === r.patient_id) || {};
      return { ...r, patient: { id: p.id, name: p.full_name, file_no: p.file_no || 1, phone: p.phone, sex: p.sex, birth_year: p.birth_year }, items: r.items.map(i => ({ ...i })) };
    },
    async labCreate(patientId, tests, priority, note) {
      const m = this._m(), o = m.org; if (!hasLab(o)) throw E('أضف قسم المختبر والتحاليل أولاً من الإعدادات');
      if (!tests.length) throw E('اختر تحليلاً واحداً على الأقل');
      const cat = await this.labCatalog(false), items = cat.filter(t => tests.includes(t.id));
      if (items.length !== tests.length) throw E('تحليل غير متاح في هذا المختبر');
      const r = { id: I.rid(), request_no: 'LB-' + new Date().toISOString().slice(2, 4) + new Date().toISOString().slice(5, 7) + '-' + I.rid().slice(0, 6).toUpperCase(), status: 'requested', priority: priority || 'routine', note: note || null,
        patient_id: patientId, doctor: has(o, 'doctor') ? o.me.display_name : null, created_at: nowIso(), share_token: I.rid() + I.rid(), amendments: [],
        items: items.map(t => ({ id: I.rid(), code: t.code, name_ar: t.name_ar, name_en: t.name_en, category: t.category, specimen: t.specimen, components: t.components, price: t.price, status: 'pending', results: {}, abnormal: false, critical: false })) };
      r.total = r.items.reduce((s, i) => s + (+i.price || 0), 0);
      this._lst().reqs.unshift(r); I.save(); return r.id;
    },
    async labWalkin(d) {
      const m = this._m(); const ph = String(d.phone || '').replace(/\D/g, ''); if (ph.length < 8) throw E('رقم الجوال غير صحيح');
      if (String(d.name || '').trim().length < 2) throw E('اكتب اسم المريض');
      let p = (m.patients || []).find(x => String(x.phone).replace(/\D/g, '').endsWith(ph.slice(-9)));
      if (!p) { p = { id: I.rid(), full_name: d.name.trim(), phone: ph, sex: d.sex || null, birth_year: d.birth_year || null, file_no: (m.patients || []).length + 1, created_at: nowIso() }; (m.patients = m.patients || []).push(p); }
      return this.labCreate(p.id, d.tests, d.priority, d.note);
    },
    async labWorklist(tab, q) {
      q = String(q || '').trim().toLowerCase();
      const ok = (r) => tab === 'open' ? ['requested', 'collected', 'in_progress'].includes(r.status) : tab === 'done' ? r.status === 'completed' : tab === 'cancelled' ? r.status === 'cancelled' : true;
      return this._lst().reqs.filter(ok).map(r => this._ljson(r)).filter(r => !q || (r.patient.name || '').toLowerCase().includes(q) || String(r.patient.phone || '').includes(q.replace(/\D/g, '') || '§') || r.request_no.toLowerCase().includes(q))
        .sort((a, b) => (b.priority === 'urgent') - (a.priority === 'urgent') || b.created_at.localeCompare(a.created_at));
    },
    async labPatient(pid) { return this._lst().reqs.filter(r => r.patient_id === pid).map(r => this._ljson(r)); },
    async labGet(id) { const r = this._lst().reqs.find(x => x.id === id); if (!r) throw E('غير مصرح'); return this._ljson(r); },
    _lr(id) { const r = this._lst().reqs.find(x => x.id === id); if (!r) throw E('غير مصرح'); return r; },
    async labCollect(id) { const r = this._lr(id); if (r.status !== 'requested') throw E('تم استلام العينة مسبقاً'); r.status = 'collected'; r.collected_at = nowIso(); I.save(); },
    async labSaveResults(itemId, values, note) {
      const r = this._lst().reqs.find(x => x.items.some(i => i.id === itemId)); if (!r) throw E('غير مصرح');
      if (['completed', 'cancelled'].includes(r.status)) throw E('الطلب مغلق، أعد فتحه لتعديل النتائج');
      if (r.status === 'requested') throw E('استلم العينة أولاً');
      const it = r.items.find(i => i.id === itemId), p = (this._m().patients || []).find(x => x.id === r.patient_id) || {};
      const res = {}; let ab = false, cr = false, n = 0;
      for (const c of it.components) {
        const v = String(values[c.k] == null ? '' : values[c.k]).trim(); if (!v) continue; n++;
        const f = labFlag(c, v, p.sex);
        if (f === 'X') throw E((c.t || 'num') === 'num' ? 'النتيجة يجب أن تكون رقماً: ' + c.n : 'اختر من القائمة: ' + c.n);
        if (['L', 'H', 'A', 'LL', 'HH'].includes(f)) ab = true; if (['LL', 'HH'].includes(f)) cr = true;
        res[c.k] = { v, f };
      }
      if (!n) throw E('أدخل نتيجة واحدة على الأقل');
      Object.assign(it, { results: res, abnormal: ab, critical: cr, note: note || null, status: 'resulted', resulted_at: nowIso() });
      if (r.status === 'collected') r.status = 'in_progress'; I.save(); return { abnormal: ab, critical: cr, results: res };
    },
    async labVerify(id) { const r = this._lr(id); if (!['collected', 'in_progress'].includes(r.status)) throw E('لا يمكن اعتماد هذا الطلب الآن'); if (r.items.some(i => i.status !== 'resulted')) throw E('أدخل نتائج كل التحاليل قبل الاعتماد'); Object.assign(r, { status: 'completed', completed_at: nowIso(), verified_by: this._m().org.me.display_name }); I.save(); },
    async labReopen(id, reason) { const r = this._lr(id); if (r.status !== 'completed') throw E('الطلب غير معتمد'); if (String(reason || '').trim().length < 3) throw E('اكتب سبب التعديل'); r.amendments.push({ at: nowIso(), by: this._m().org.me.display_name, reason: reason.trim() }); Object.assign(r, { status: 'in_progress', completed_at: null, verified_by: null }); I.save(); },
    async labCancel(id, reason) { const r = this._lr(id); if (['completed', 'cancelled'].includes(r.status)) throw E('لا يمكن إلغاء هذا الطلب'); r.status = 'cancelled'; r.cancel_reason = reason || null; I.save(); },
    async publicLabReport() { return { ok: false, reason: 'demo' }; }
  };

  const ok = (r) => { if (r.error) throw E(r.error.message); return r.data; };
  const Supa = {
    async _lo() { const x = await S._me(); return { c: x.c, id: x.org.id }; },
    async labCatalog(all) { const { c, id } = await this._lo(); return ok(await c.rpc('lab_catalog', { p_org: id, p_all: !!all })) || []; },
    async labTestSave(d) {
      const { c, id } = await this._lo();
      return ok(await c.rpc('lab_test_save', { p_org: id, p_id: d.id || null, p_code: d.code || null, p_name_ar: d.name_ar || null, p_name_en: d.name_en || null,
        p_category: d.category || null, p_specimen: d.specimen || null, p_components: d.components || null, p_price: d.price === '' || d.price == null ? null : +d.price,
        p_tat: d.tat_hours ? +d.tat_hours : null, p_enabled: d.enabled !== false }));
    },
    async labTestDelete(tid) { const { c, id } = await this._lo(); ok(await c.rpc('lab_test_delete', { p_org: id, p_id: tid })); },
    async labCreate(pid, tests, priority, note) { const { c, id } = await this._lo(); return ok(await c.rpc('lab_create_request', { p_org: id, p_patient: pid, p_tests: tests, p_priority: priority || 'routine', p_note: note || null, p_doctor: null })); },
    async labWalkin(d) { const { c, id } = await this._lo(); return ok(await c.rpc('lab_create_walkin', { p_org: id, p_name: d.name, p_phone: d.phone, p_sex: d.sex || null, p_birth_year: d.birth_year ? +d.birth_year : null, p_tests: d.tests, p_priority: d.priority || 'routine', p_note: d.note || null })); },
    async labWorklist(tab, q) { const { c, id } = await this._lo(); return ok(await c.rpc('lab_worklist', { p_org: id, p_tab: tab, p_q: q || null, p_limit: 150 })) || []; },
    async labPatient(pid) { const c = await I.client(); return ok(await c.rpc('lab_patient_requests', { p_patient: pid })) || []; },
    async labGet(rid) { const c = await I.client(); return ok(await c.rpc('lab_get', { p_request: rid })); },
    async labCollect(rid) { const c = await I.client(); ok(await c.rpc('lab_collect', { p_request: rid })); },
    async labSaveResults(item, values, note) { const c = await I.client(); return ok(await c.rpc('lab_save_results', { p_item: item, p_values: values, p_note: note || null })); },
    async labVerify(rid) { const c = await I.client(); ok(await c.rpc('lab_verify', { p_request: rid })); },
    async labReopen(rid, reason) { const c = await I.client(); ok(await c.rpc('lab_reopen', { p_request: rid, p_reason: reason })); },
    async labCancel(rid, reason) { const c = await I.client(); ok(await c.rpc('lab_cancel', { p_request: rid, p_reason: reason || null })); },
    async publicLabReport(token, last4) { const c = await I.client(); return ok(await c.rpc('public_lab_report', { p_token: token, p_last4: last4 || null })); }
  };
  Object.assign(S, I.isDemo ? Demo : Supa);
  S.orgHasLab = hasLab;
})();
