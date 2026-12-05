// v20: إدارة الأقسام + بيانات جدول كل الأطباء
(function () {
  const S = window.RafiqStore, I = S._int;
  const E = (m) => new Error(m);
  const BASE_AR = () => (((window.RAFIQ_I18N || {}).ar || {}).specialties) || {};

  // اسم القسم الظاهر: الاسم المخصّص أولاً، ثم اسم التخصص بلغة الواجهة
  S.depLabel = function (d) {
    if (!d) return '';
    const L = (window.RAFIQ_I18N || {}).cur || {};
    if (d.custom_name) return d.custom_name;
    if (d.specialty === 'other' && d.name && d.name !== BASE_AR().other) return d.name;
    return (L.specialties || {})[d.specialty] || d.name || d.specialty || '';
  };

  const Demo = {
    _m() { return I.mem(); },
    async listDepartments() { return ((this._m().org || {}).departments || []).map(d => ({ ...d })); },
    async deptSave(id, specialty, name) {
      const o = this._m().org; if (!o || !o.me.roles.includes('admin')) throw E('هذه العملية للمدير فقط');
      name = String(name || '').trim() || null;
      if (name && (name.length < 2 || name.length > 60)) throw E('اسم القسم بين حرفين و٦٠ حرفاً');
      const label = (d) => S.depLabel(d);
      if (id) {
        const d = o.departments.find(x => x.id === id); if (!d) throw E('القسم غير موجود');
        if (!name && d.specialty === 'other') throw E('اكتب اسم التخصص');
        if (name && o.departments.some(x => x.id !== id && label(x) === name)) throw E('هذا القسم موجود بالفعل');
        d.custom_name = name; d.name = name || undefined; I.save(); return id;
      }
      if (o.kind === 'clinic') throw E('العيادة لها تخصص واحد مثبّت');
      if (!S.SPECIALTY_CODES.includes(specialty)) throw E('تخصص غير معروف');
      if (specialty === 'other' && !name) throw E('اكتب اسم التخصص');
      const nd = { id: I.rid(), specialty, custom_name: name, name: name || undefined };
      if (o.departments.some(x => label(x) === label(nd))) throw E('هذا القسم موجود بالفعل');
      if (o.departments.length >= 40) throw E('عدد الأقسام كبير جداً');
      o.departments.push(nd); I.save(); return nd.id;
    },
    async deptDelete(id) {
      const m = this._m(), o = m.org; if (!o || !o.me.roles.includes('admin')) throw E('هذه العملية للمدير فقط');
      if (o.departments.length <= 1) throw E('لا يمكن حذف القسم الوحيد');
      const members = (await S.listMembers()).filter(x => x.active && x.department_id === id);
      if (members.length) throw E('انقل أعضاء القسم إلى قسم آخر أولاً');
      o.departments = o.departments.filter(x => x.id !== id); I.save();
    },
    async boardData(fromIso, toIso) {
      const m = this._m(), o = m.org || {}, me = (o.me || {}).user_id;
      // التجريبي: أوقات العمل مشتركة لكل الأطباء (كما في حساب المواعيد المتاحة)
      const docs = (await S.listDoctors()).map(d => d.user_id); if (!docs.includes(me)) docs.push(me);
      const avail = [].concat(...docs.map(id => (m.availability || []).map(r => ({ ...r, doctor_id: id }))));
      const closed = (m.closed || []).filter(c => c.starts_at < toIso && c.ends_at > fromIso).map(c => ({ ...c, doctor_id: c.doctor_id || me }));
      return { avail, closed };
    }
  };

  const Supa = {
    async listDepartments() {
      const { c, org } = await S._me();
      const { data, error } = await c.from('departments').select('id, specialty, name, custom_name').eq('org_id', org.id).order('created_at');
      if (error) throw error; return data || [];
    },
    async deptSave(id, specialty, name) {
      const { c, org } = await S._me();
      const { data, error } = await c.rpc('dept_save', { p_org: org.id, p_id: id || null, p_specialty: specialty || null, p_name: name || null });
      if (error) throw new Error(error.message); return data;
    },
    async deptDelete(id) {
      const { c, org } = await S._me();
      const { error } = await c.rpc('dept_delete', { p_org: org.id, p_id: id });
      if (error) throw new Error(error.message);
    },
    async boardData(fromIso, toIso) {
      const { c, org } = await S._me();
      const [a, cl] = await Promise.all([
        c.from('availability').select('doctor_id,weekday,start_time,end_time,slot_minutes').eq('org_id', org.id),
        c.from('closed_slots').select('id,doctor_id,starts_at,ends_at,reason').eq('org_id', org.id).lt('starts_at', toIso).gt('ends_at', fromIso)
      ]);
      if (a.error) throw a.error; if (cl.error) throw cl.error;
      return {
        avail: (a.data || []).map(r => ({ ...r, start_time: String(r.start_time).slice(0, 5), end_time: String(r.end_time).slice(0, 5) })),
        closed: cl.data || []
      };
    }
  };
  Object.assign(S, I.isDemo ? Demo : Supa);
})();
