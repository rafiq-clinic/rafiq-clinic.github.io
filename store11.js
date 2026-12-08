// v25: الموارد البشرية
(function () {
  const S = window.RafiqStore, I = S._int;
  const E = (m) => new Error(m);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dayDiff = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  const r2 = (n) => Math.round(n * 100) / 100;

  // حساب سطر الراتب (يُستخدم في المعاينة وفي الوضع التجريبي، ويطابق حساب الخادم)
  function payLine(l, daysInMonth) {
    const fixed = (+l.basic || 0) + (+l.housing || 0) + (+l.transport || 0) + (+l.other || 0);
    const gross = fixed + (+l.additions || 0);
    const ded = r2(fixed / 30 * Math.min(+l.unpaid_days || 0, daysInMonth || 31)) + r2(((+l.basic || 0) + (+l.housing || 0)) * (+l.gosi_pct || 0) / 100) + (+l.deductions || 0);
    return { ...l, gross: r2(gross), total_deductions: r2(ded), net: r2(gross - ded) };
  }
  S.hrPayLine = payLine;

  const Demo = {
    _m() { return I.mem(); },
    _h() { const m = this._m(); m.hr = m.hr || { emps: [], docs: [], att: [], leaves: [], pay: {}, set: { gosi_saudi_pct: 0, gosi_nonsaudi_pct: 0, checkin_grace_min: 15 } }; return m.hr; },
    _can() { const r = ((this._m().org || {}).me || {}).roles || []; if (!r.includes('admin') && !r.includes('hr')) throw E('هذه الصفحة للموارد البشرية أو المدير'); },
    _used(id) { const y = new Date().getFullYear(); return this._h().leaves.filter(l => l.employee_id === id && l.type === 'annual' && l.status === 'approved' && +l.from.slice(0, 4) === y).reduce((s, l) => s + l.days, 0); },
    _emp(e, full) {
      const h = this._h(), a = h.att.find(x => x.employee_id === e.id && x.day === today());
      const o = { ...e, annual_used: this._used(e.id), docs: h.docs.filter(d => d.employee_id === e.id).map(d => ({ ...d, number: full ? d.number : null })), today: a ? { in: a.in, out: a.out } : null };
      if (!full) ['id_number', 'basic_salary', 'housing', 'transport', 'other_allow', 'bank_name', 'iban', 'notes'].forEach(k => delete o[k]);
      return o;
    },
    async hrList() {
      this._can(); const h = this._h(), members = await S.listMembers();
      return { employees: h.emps.map(e => this._emp(e, true)).sort((a, b) => (a.status > b.status) - (a.status < b.status) || a.full_name.localeCompare(b.full_name)),
        unlinked_members: members.filter(m => m.active && !h.emps.some(e => e.user_id === m.user_id)).map(m => ({ user_id: m.user_id, name: m.display_name, roles: m.roles })),
        settings: h.set, pending_leaves: h.leaves.filter(l => l.status === 'pending').length,
        expiring: h.docs.filter(d => d.expiry_date && dayDiff(today(), d.expiry_date) <= 60).length };
    },
    async hrSaveEmployee(id, p) {
      this._can(); const h = this._h(); if (String(p.full_name || '').trim().length < 2) throw E('اكتب اسم الموظف');
      const iban = String(p.iban || '').replace(/\s/g, '').toUpperCase(); if (iban && !/^[A-Z]{2}[0-9A-Z]{10,32}$/.test(iban)) throw E('رقم الآيبان غير صحيح');
      let e = id && h.emps.find(x => x.id === id); if (id && !e) throw E('الموظف غير موجود');
      if (!e) { e = { id: I.rid(), created_at: new Date().toISOString() }; h.emps.push(e); }
      Object.assign(e, { ...p, full_name: p.full_name.trim(), iban: iban || null, basic_salary: +p.basic_salary || 0, housing: +p.housing || 0, transport: +p.transport || 0, other_allow: +p.other_allow || 0,
        annual_leave_days: p.annual_leave_days === '' || p.annual_leave_days == null ? 21 : +p.annual_leave_days, weekly_off: p.weekly_off || [5], status: p.status || 'active', terminated_at: p.status === 'terminated' ? (p.terminated_at || today()) : null });
      I.save(); return e.id;
    },
    async hrImportMembers() {
      this._can(); const h = this._h(), members = await S.listMembers(); let n = 0;
      const title = (r) => r.includes('doctor') ? 'طبيب' : r.includes('reception') ? 'استقبال' : r.includes('lab') ? 'فني مختبر' : r.includes('hr') ? 'موارد بشرية' : 'إداري';
      for (const m of members) if (m.active && !h.emps.some(e => e.user_id === m.user_id)) { h.emps.push({ id: I.rid(), user_id: m.user_id, full_name: m.display_name, job_title: title(m.roles), department_id: m.department_id || null, basic_salary: 0, housing: 0, transport: 0, other_allow: 0, annual_leave_days: 21, weekly_off: [5], status: 'active', contract_type: 'full' }); n++; }
      I.save(); return n;
    },
    async hrDocSave(emp, id, p) { this._can(); const h = this._h(); let d = id && h.docs.find(x => x.id === id); if (!d) { d = { id: I.rid(), employee_id: emp }; h.docs.push(d); } Object.assign(d, { kind: p.kind || 'other', number: p.number || null, issue_date: p.issue_date || null, expiry_date: p.expiry_date || null, note: p.note || null }); I.save(); return d.id; },
    async hrDocDelete(id) { this._can(); const h = this._h(); h.docs = h.docs.filter(d => d.id !== id); I.save(); },
    async hrExpiring(days) { this._can(); const h = this._h(); return h.docs.filter(d => d.expiry_date && dayDiff(today(), d.expiry_date) <= (days || 60)).map(d => ({ ...d, name: (h.emps.find(e => e.id === d.employee_id) || {}).full_name, days_left: dayDiff(today(), d.expiry_date) })).sort((a, b) => a.days_left - b.days_left); },
    async hrTracks() { return { rules: false, tracks: {}, options: [] }; },
    async hrSetTrack() {}, async hrRulesMode() {},
    async hrSaveSettings(s) { this._can(); Object.assign(this._h().set, { gosi_saudi_pct: +s.gosi_saudi_pct || 0, gosi_nonsaudi_pct: +s.gosi_nonsaudi_pct || 0, checkin_grace_min: +s.checkin_grace_min || 0 }); I.save(); },
    _myEmp() { const uid = this._m().org.me.user_id; return this._h().emps.find(e => e.user_id === uid && e.status === 'active'); },
    async hrCheck(kind) {
      const e = this._myEmp(); if (!e) throw E('لا يوجد لك ملف موظف في هذا الفرع، تواصل مع الموارد البشرية');
      const h = this._h(); let a = h.att.find(x => x.employee_id === e.id && x.day === today());
      if (kind === 'in') { if (a && a.in) throw E('سجّلت حضورك اليوم مسبقاً'); if (!a) { a = { id: I.rid(), employee_id: e.id, day: today(), source: 'self' }; h.att.push(a); } a.in = new Date().toISOString(); }
      else { if (!a || !a.in) throw E('سجّل الحضور أولاً'); if (a.out) throw E('سجّلت انصرافك اليوم مسبقاً'); a.out = new Date().toISOString(); }
      I.save(); return { in: a.in, out: a.out || null };
    },
    async hrAttendance(from, to) {
      this._can(); const h = this._h();
      return h.att.filter(a => a.day >= from && a.day <= to).map(a => { const e = h.emps.find(x => x.id === a.employee_id) || {}; let late = null;
        if (e.shift_start && a.in) { const d = new Date(a.in), [hh, mm] = e.shift_start.split(':').map(Number); late = Math.max(0, d.getHours() * 60 + d.getMinutes() - (hh * 60 + mm) - (h.set.checkin_grace_min || 0)); }
        return { ...a, late_min: late }; });
    },
    async hrAttSet(emp, day, tin, tout, note) {
      this._can(); if (day > today()) throw E('لا يمكن تسجيل حضور ليوم قادم'); if (tin && tout && tout < tin) throw E('وقت الانصراف قبل الحضور');
      const h = this._h(); h.att = h.att.filter(a => !(a.employee_id === emp && a.day === day));
      if (tin || tout) h.att.push({ id: I.rid(), employee_id: emp, day, in: tin ? new Date(day + 'T' + tin).toISOString() : null, out: tout ? new Date(day + 'T' + tout).toISOString() : null, source: 'manual', note: note || null });
      I.save();
    },
    async hrLeaveRequest(emp, type, from, to, note) {
      const h = this._h(); const me = this._myEmp(); emp = emp || (me && me.id); if (!emp) throw E('لا يوجد لك ملف موظف في هذا الفرع، تواصل مع الموارد البشرية');
      if (!from || !to || to < from) throw E('تاريخ الإجازة غير صحيح');
      if (h.leaves.some(l => l.employee_id === emp && ['pending', 'approved'].includes(l.status) && l.from <= to && l.to >= from)) throw E('توجد إجازة أخرى في نفس الفترة');
      const l = { id: I.rid(), employee_id: emp, type, from, to, days: dayDiff(from, to) + 1, status: 'pending', note: note || null, created_at: new Date().toISOString() };
      h.leaves.push(l); I.save(); return l.id;
    },
    async hrLeaveDecide(id, status, note) { const l = this._h().leaves.find(x => x.id === id); if (!l) throw E('الطلب غير موجود'); if (status !== 'cancelled') { this._can(); if (l.status !== 'pending') throw E('تمت معالجة هذا الطلب'); } l.status = status; l.decision_note = note || null; I.save(); },
    async hrLeaves(status) { this._can(); const h = this._h(); return h.leaves.filter(l => !status || l.status === status).map(l => { const e = h.emps.find(x => x.id === l.employee_id) || {}; return { ...l, name: e.full_name, balance: l.type === 'annual' ? (e.annual_leave_days || 0) - this._used(e.id) : null }; }).sort((a, b) => b.from.localeCompare(a.from)); },
    async myHr() {
      const e = this._myEmp(); if (!e) return null; const h = this._h(), m0 = today().slice(0, 8) + '01';
      return { ...this._emp(e, false), leaves: h.leaves.filter(l => l.employee_id === e.id).slice().reverse(), month: h.att.filter(a => a.employee_id === e.id && a.day >= m0).slice().reverse() };
    },
    async hrPayrollGet(month) {
      const r = ((this._m().org || {}).me || {}).roles || []; if (!r.includes('admin') && !r.includes('hr')) throw E('مسير الرواتب للموارد البشرية أو المالية');
      const h = this._h(), m = month.slice(0, 7) + '-01'; if (h.pay[m]) return { ...h.pay[m], saved: true };
      const me = new Date(+m.slice(0, 4), +m.slice(5, 7), 0), mEnd = m.slice(0, 8) + String(me.getDate()).padStart(2, '0');
      return { month: m, status: 'new', saved: false, lines: h.emps.filter(e => e.status === 'active').map(e => ({ employee_id: e.id, name: e.full_name, job_title: e.job_title, iban: e.iban, bank_name: e.bank_name, is_saudi: !!e.is_saudi,
        basic: e.basic_salary || 0, housing: e.housing || 0, transport: e.transport || 0, other: e.other_allow || 0,
        unpaid_days: h.leaves.filter(l => l.employee_id === e.id && l.status === 'approved' && l.type === 'unpaid' && l.from <= mEnd && l.to >= m).reduce((s, l) => s + dayDiff(l.from > m ? l.from : m, l.to < mEnd ? l.to : mEnd) + 1, 0),
        gosi_pct: e.is_saudi ? h.set.gosi_saudi_pct : h.set.gosi_nonsaudi_pct, additions: 0, deductions: 0, note: null })) };
    },
    async hrPayrollSave(month, lines, approve) {
      this._can(); const h = this._h(), m = month.slice(0, 7) + '-01'; if (h.pay[m] && h.pay[m].status === 'approved') throw E('المسير معتمد ولا يمكن تعديله');
      const dim = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), out = lines.map(l => payLine(l, dim));
      const sum = (k) => r2(out.reduce((s, l) => s + l[k], 0));
      h.pay[m] = { month: m, status: approve ? 'approved' : 'draft', lines: out, totals: { gross: sum('gross'), deductions: sum('total_deductions'), net: sum('net'), count: out.length }, approved_at: approve ? new Date().toISOString() : null };
      I.save(); return { ...h.pay[m], saved: true };
    },
    async hrPayrollReopen(month) { const r = this._m().org.me.roles; if (!r.includes('admin')) throw E('إعادة فتح المسير للمدير فقط'); const p = this._h().pay[month.slice(0, 7) + '-01']; if (p) { p.status = 'draft'; I.save(); } },
    async hrCompanySummary() { const o = this._m().org, l = await this.hrList(); return [{ org_id: o.id, name: o.name, city: o.city, employees: l.employees.filter(e => e.status === 'active').length, present_today: l.employees.filter(e => e.today && e.today.in).length, on_leave: 0, pending_leaves: l.pending_leaves, expiring: l.expiring, payroll: l.employees.reduce((s, e) => s + (+e.basic_salary || 0) + (+e.housing || 0) + (+e.transport || 0) + (+e.other_allow || 0), 0) }]; },
    async hrCompanyExpiring(days) { return (await this.hrExpiring(days)).map(d => ({ ...d, branch: this._m().org.name, org_id: this._m().org.id })); }
  };

  const ok = (r) => { if (r.error) throw E(r.error.message); return r.data; };
  // p_org: الفرع الحالي، أو فرع اختاره عضو إدارة الشركة من صفحة الشركة
  let forced = null;
  S.hrSetOrg = (id) => { forced = id || null; };
  const Supa = {
    async _ho() { const c = await I.client(); if (forced) return { c, id: forced }; const x = await S._me(); return { c, id: x.org.id }; },
    async hrList() { const { c, id } = await this._ho(); return ok(await c.rpc('hr_list', { p_org: id })); },
    async hrSaveEmployee(eid, p) { const { c, id } = await this._ho(); return ok(await c.rpc('hr_save_employee', { p_org: id, p_id: eid || null, p })); },
    async hrImportMembers() { const { c, id } = await this._ho(); return ok(await c.rpc('hr_import_members', { p_org: id })); },
    async hrDocSave(emp, did, p) { const { c, id } = await this._ho(); return ok(await c.rpc('hr_doc_save', { p_org: id, p_emp: emp, p_id: did || null, p })); },
    async hrDocDelete(did) { const { c, id } = await this._ho(); ok(await c.rpc('hr_doc_delete', { p_org: id, p_id: did })); },
    async hrExpiring(days) { const { c, id } = await this._ho(); return ok(await c.rpc('hr_expiring', { p_org: id, p_days: days || 60 })) || []; },
    async hrTracks() { const { c, id } = await this._ho(); return ok(await c.rpc('hr_tracks', { p_org: id })); },
    async hrSetTrack(emp, track) { const { c, id } = await this._ho(); ok(await c.rpc('hr_set_track', { p_org: id, p_emp: emp, p_track: track || null })); },
    async hrRulesMode(on) { const { c, id } = await this._ho(); ok(await c.rpc('hr_rules_mode', { p_org: id, p_on: !!on })); },
    async hrSaveSettings(s) { const { c, id } = await this._ho(); ok(await c.rpc('hr_save_settings', { p_org: id, p_gosi_s: +s.gosi_saudi_pct || 0, p_gosi_n: +s.gosi_nonsaudi_pct || 0, p_grace: +s.checkin_grace_min || 0 })); },
    async hrCheck(kind) { const x = await S._me(); return ok(await x.c.rpc('hr_check', { p_org: x.org.id, p_kind: kind })); },
    async hrAttendance(from, to) { const { c, id } = await this._ho(); return ok(await c.rpc('hr_attendance', { p_org: id, p_from: from, p_to: to })) || []; },
    async hrAttSet(emp, day, tin, tout, note) { const { c, id } = await this._ho(); ok(await c.rpc('hr_att_set', { p_org: id, p_emp: emp, p_day: day, p_in: tin || null, p_out: tout || null, p_note: note || null })); },
    async hrLeaveRequest(emp, type, from, to, note) { const x = emp ? await this._ho() : await S._me().then(y => ({ c: y.c, id: y.org.id })); return ok(await x.c.rpc('hr_leave_request', { p_org: x.id, p_emp: emp || null, p_type: type, p_from: from, p_to: to, p_note: note || null })); },
    async hrLeaveDecide(lid, status, note, self) { const x = self ? await S._me().then(y => ({ c: y.c, id: y.org.id })) : await this._ho(); ok(await x.c.rpc('hr_leave_decide', { p_org: x.id, p_id: lid, p_status: status, p_note: note || null })); },
    async hrLeaves(status) { const { c, id } = await this._ho(); return ok(await c.rpc('hr_leaves_list', { p_org: id, p_status: status || null })) || []; },
    async myHr() { const x = await S._me(); return ok(await x.c.rpc('my_hr', { p_org: x.org.id })); },
    async hrPayrollGet(month) { const { c, id } = await this._ho(); return ok(await c.rpc('hr_payroll_get', { p_org: id, p_month: month })); },
    async hrPayrollSave(month, lines, approve) { const { c, id } = await this._ho(); return ok(await c.rpc('hr_payroll_save', { p_org: id, p_month: month, p_lines: lines, p_approve: !!approve })); },
    async hrPayrollReopen(month) { const { c, id } = await this._ho(); ok(await c.rpc('hr_payroll_reopen', { p_org: id, p_month: month })); },
    async hrCompanySummary() { const o = await S.myOrg(); const c = await I.client(); return ok(await c.rpc('hr_company_summary', { p_company: o.company.id })) || []; },
    async hrCompanyExpiring(days) { const o = await S.myOrg(); const c = await I.client(); return ok(await c.rpc('hr_company_expiring', { p_company: o.company.id, p_days: days || 60 })) || []; }
  };
  Object.assign(S, I.isDemo ? Demo : Supa);
})();
