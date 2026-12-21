// ميزات النمو: التذكير والتأكيد، خطة العلاج، المدفوعات، المتابعة، المعمل، التقييمات
(function () {
  const S = window.RafiqStore, I = S._int;
  const nowIso = () => new Date().toISOString();
  const E = (m) => new Error(m);
  const num = (x) => Math.round(Number(x || 0) * 100) / 100;

  // ---------------- الوضع التجريبي ----------------
  const Demo = {
    _m() { return I.mem(); },
    _ap(token) { return (this._m().appointments || []).find(a => a.public_token === token); },
    _first(p) { return String((p && p.full_name) || '').split(' ')[0]; },
    _pt(id) { return (this._m().patients || []).find(p => p.id === id); },
    _org() { return this._m().org || {}; },
    // التذكير والتأكيد
    async apptInfo(token) {
      const a = this._ap(token); if (!a) return null; const o = this._org();
      const ty = (this._m().types || []).find(t => t.id === a.type_id);
      return { org: o.name, doctor: o.me && o.me.display_name, booking_slug: o.booking_slug, patient_first_name: this._first(this._pt(a.patient_id)),
        starts_at: a.starts_at, type: ty ? ty.name : null, status: a.status, confirmed: !!a.confirmed_at, can_change: a.status === 'booked' && new Date(a.starts_at) > new Date(), whatsapp: (o.me && o.me.wa_number) || o.wa_number || null };
    },
    async apptRespond(token, action) {
      const a = this._ap(token); if (!a) throw E('الرابط غير صالح أو منتهي');
      if (a.status !== 'booked' || new Date(a.starts_at) <= new Date()) throw E('لا يمكن تعديل هذا الموعد الآن، تواصل مع العيادة');
      if (action === 'confirm') a.confirmed_at = a.confirmed_at || nowIso(); else if (action === 'cancel') { a.status = 'cancelled'; a.cancelled_by_patient = true; } else throw E('إجراء غير صحيح');
      I.save(); return this.apptInfo(token);
    },
    async markAppt(id, field) { const a = (this._m().appointments || []).find(x => x.id === id); if (a) { a[field] = nowIso(); I.save(); } },
    // خطة العلاج
    _norm(pl) {
      pl.items = (pl.items || []).map(e => ({ tooth: String(e.tooth || '').slice(0, 20), procedure: e.procedure, price: num(e.price), qty: Math.max(1, parseInt(e.qty, 10) || 1), done: !!e.done }));
      if (pl.items.some(e => !e.procedure || e.price < 0)) throw E('بند غير صحيح في الخطة');
      pl.total = Math.max(0, num(pl.items.reduce((s, e) => s + e.price * e.qty, 0) - num(pl.discount))); return pl;
    },
    async listPlans(pid) { return (this._m().plans || []).filter(x => x.patient_id === pid).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(x => ({ ...x, items: x.items.map(e => ({ ...e })) })); },
    async savePlan(pid, x) {
      const m = this._m(); m.plans = m.plans || [];
      if (x.id) {
        const pl = m.plans.find(p => p.id === x.id); if (!pl) throw E('غير مصرح');
        if (pl.accepted_at) throw E('الخطة الموقّعة لا يمكن تعديلها');
        Object.assign(pl, { title: x.title, items: x.items, discount: num(x.discount), currency: x.currency || 'SAR', notes: x.notes || null, installments: x.installments || null, lang: x.lang || 'ar' });
        this._norm(pl); I.save(); return pl;
      }
      const pl = this._norm({ id: I.rid(), patient_id: pid, doctor_id: this._org().me.user_id, title: x.title, items: x.items, discount: num(x.discount), currency: x.currency || 'SAR',
        notes: x.notes || null, installments: x.installments || null, lang: x.lang || 'ar', status: 'draft', token: I.rid() + I.rid(), sign_expires_at: new Date(Date.now() + 30 * 864e5).toISOString(),
        sign_attempts: 0, created_at: nowIso() });
      m.plans.push(pl); I.save(); return pl;
    },
    async setPlanStatus(id, status) { const pl = (this._m().plans || []).find(p => p.id === id); if (!pl) return; if (pl.accepted_at && status !== 'cancelled') throw E('الخطة الموقّعة لا يمكن تعديلها'); pl.status = status; I.save(); },
    async setPlanItemDone(id, idx, done) { const pl = (this._m().plans || []).find(p => p.id === id); if (pl && pl.items[idx]) { pl.items[idx].done = !!done; I.save(); } },
    async deletePlan(id) { const m = this._m(); const pl = (m.plans || []).find(p => p.id === id); if (pl && pl.accepted_at) throw E('الخطة الموقّعة لا يمكن تعديلها'); m.plans = (m.plans || []).filter(p => p.id !== id); I.save(); },
    async proposePlanChange(planId, x) {
      const m = this._m(); m.planChanges = m.planChanges || [];
      const pl = (m.plans || []).find(p => p.id === planId); if (!pl || !pl.accepted_at || pl.status !== 'accepted') throw E('تعديل الخطة بموافقة المريض متاح للخطط الموقّعة فقط');
      const items = (x.items || []).map(e => ({ tooth: String(e.tooth || ''), procedure: e.procedure, price: num(e.price), qty: Math.max(1, parseInt(e.qty, 10) || 1), done: !!e.done }));
      if (!items.length || items.some(e => !e.procedure || e.price < 0)) throw E('بند غير صحيح في الخطة');
      m.planChanges.forEach(c => { if (c.plan_id === planId && c.status === 'pending') c.status = 'cancelled'; });
      const nt = Math.max(0, num(items.reduce((s, e) => s + e.price * e.qty, 0) - num(x.discount)));
      const c = { id: I.rid(), plan_id: planId, patient_id: pl.patient_id, token: I.rid() + I.rid(), status: 'pending', old_items: pl.items.map(e => ({ ...e })), old_discount: pl.discount, old_total: pl.total, old_notes: pl.notes, old_installments: pl.installments,
        new_items: items, new_discount: num(x.discount), new_total: nt, new_notes: x.notes || null, new_installments: x.installments || null, reason: x.reason || null, attempts: 0, created_at: nowIso(), decided_at: null, signer_name: null };
      m.planChanges.push(c); I.save(); return { id: c.id, token: c.token, new_total: nt };
    },
    async cancelPlanChange(id) { const c = (this._m().planChanges || []).find(x => x.id === id); if (c && c.status === 'pending') { c.status = 'cancelled'; I.save(); } },
    async listPlanChanges(pid) { return (this._m().planChanges || []).filter(x => x.patient_id === pid).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async planChangeInfo(token) {
      const c = (this._m().planChanges || []).find(x => x.token === token); if (!c) return null; const pl = (this._m().plans || []).find(p => p.id === c.plan_id);
      return { org: this._org().name, patient_first_name: this._first(this._pt(c.patient_id)), title: pl.title, currency: pl.currency, lang: pl.lang, reason: c.reason, status: c.status, open: c.status === 'pending' && c.attempts < 5,
        old_items: c.old_items, old_discount: c.old_discount, old_total: c.old_total, new_items: c.new_items, new_discount: c.new_discount, new_total: c.new_total, new_installments: c.new_installments, new_notes: c.new_notes, decided_at: c.decided_at };
    },
    async decidePlanChange(token, approve, name, last4) {
      const c = (this._m().planChanges || []).find(x => x.token === token); if (!c || c.status !== 'pending') throw E('انتهت صلاحية هذا الطلب');
      const ph = String(this._pt(c.patient_id).phone).replace(/\D/g, '');
      if (String(name || '').trim().length < 3 || ph.slice(-4) !== String(last4 || '')) { c.attempts++; I.save(); throw E('تحقق من الاسم وآخر ٤ أرقام من جوالك'); }
      if (approve) { const pl = (this._m().plans || []).find(p => p.id === c.plan_id); Object.assign(pl, { items: c.new_items.map(e => ({ ...e })), discount: c.new_discount, total: c.new_total, notes: c.new_notes, installments: c.new_installments }); }
      Object.assign(c, { status: approve ? 'approved' : 'rejected', decided_at: nowIso(), signer_name: name.trim() }); I.save(); return { ok: true, status: c.status };
    },
    async planHistory(token) { const pl = (this._m().plans || []).find(p => p.token === token); if (!pl) return []; return (this._m().planChanges || []).filter(c => c.plan_id === pl.id && c.status === 'approved').sort((a, b) => a.decided_at.localeCompare(b.decided_at)); },
    async getPlanDoc(id) {
      const m = this._m(), pl = (m.plans || []).find(p => p.id === id); if (!pl) return null;
      return { plan: pl, changes: (m.planChanges || []).filter(c => c.plan_id === id && c.status === 'approved').sort((a, b) => a.decided_at.localeCompare(b.decided_at)), patient: this._pt(pl.patient_id), org: this._org() };
    },
    async getPlan(id) { return (this._m().plans || []).find(p => p.id === id) || null; },
    async planInfo(token) {
      const pl = (this._m().plans || []).find(p => p.token === token && ['sent', 'accepted'].includes(p.status)); if (!pl) return null; const o = this._org();
      return { org: o.name, doctor: o.me && o.me.display_name, patient_first_name: this._first(this._pt(pl.patient_id)), title: pl.title, items: pl.items.map(({ done, ...e }) => e),
        discount: pl.discount, total: pl.total, currency: pl.currency, notes: pl.notes, installments: pl.installments, lang: pl.lang, accepted: !!pl.accepted_at, accepted_at: pl.accepted_at,
        open: pl.status === 'sent' && !pl.accepted_at && new Date(pl.sign_expires_at) > new Date() && pl.sign_attempts < 5 };
    },
    async acceptPlan(token, { signature, name, last4 }) {
      const pl = (this._m().plans || []).find(p => p.token === token);
      if (!pl || pl.status !== 'sent' || pl.accepted_at) throw E('الرابط غير صالح أو منتهي');
      if (pl.sign_attempts >= 5) throw E('تم إيقاف الرابط بعد محاولات خاطئة، اطلب رابطاً جديداً من العيادة');
      const ph = String(this._pt(pl.patient_id).phone).replace(/\D/g, '');
      if (ph.slice(-4) !== String(last4 || '').replace(/\D/g, '')) { pl.sign_attempts++; I.save(); throw E('آخر ٤ أرقام من الجوال غير صحيحة'); }
      if (!signature || signature.length < 200) throw E('التوقيع مطلوب');
      if (String(name || '').trim().length < 3) throw E('اكتب اسمك');
      Object.assign(pl, { status: 'accepted', accepted_at: nowIso(), signature, signer_name: name.trim() }); I.save(); return { ok: true };
    },
    // المدفوعات
    async listPayments(pid) { return (this._m().payments || []).filter(x => x.patient_id === pid).sort((a, b) => b.paid_at.localeCompare(a.paid_at)); },
    async addPayment(pid, x) {
      if (!(num(x.amount) > 0)) throw E('اكتب المبلغ');
      const m = this._m(); (m.payments = m.payments || []).push({ id: I.rid(), patient_id: pid, plan_id: x.plan_id || null, amount: num(x.amount), method: x.method || 'cash', note: x.note || null, paid_at: nowIso(), received_by: this._org().me.user_id });
      I.save();
    },
    async deletePayment(id) { const m = this._m(); m.payments = (m.payments || []).filter(p => p.id !== id); I.save(); },
    async balance(pid) {
      const acc = (this._m().plans || []).filter(p => p.patient_id === pid && p.status === 'accepted');
      const a = num(acc.reduce((s, p) => s + p.total, 0)), pd = num((this._m().payments || []).filter(p => p.patient_id === pid).reduce((s, p) => s + p.amount, 0));
      return { accepted_total: a, paid: pd, balance: num(a - pd), currency: (acc[0] || {}).currency || 'SAR' };
    },
    async paymentsRange(fromIso, toIso) {
      return (this._m().payments || []).filter(p => p.paid_at >= fromIso && p.paid_at < toIso).sort((a, b) => b.paid_at.localeCompare(a.paid_at))
        .map(p => ({ ...p, patients: { full_name: (this._pt(p.patient_id) || {}).full_name } }));
    },
    // المتابعة
    async recallList(months) {
      const m = this._m(), cut = Date.now() - (months || 6) * 30.44 * 864e5, now = Date.now();
      return (m.patients || []).map(p => {
        const ap = (m.appointments || []).filter(a => a.patient_id === p.id);
        const last = ap.filter(a => a.status === 'done').map(a => a.starts_at).sort().pop() || null;
        const upcoming = ap.some(a => ['booked', 'arrived', 'ready', 'in_room'].includes(a.status) && new Date(a.starts_at).getTime() > now - 2 * 36e5);
        const pending = (m.plans || []).filter(x => x.patient_id === p.id && x.status === 'accepted').reduce((s, x) => s + x.items.filter(e => !e.done).length, 0);
        const contacted = p.recall_contacted_at && new Date(p.recall_contacted_at).getTime() > now - 30 * 864e5;
        return { id: p.id, full_name: p.full_name, phone: p.phone, last_visit: last, pending_items: pending, reason: pending ? 'plan' : 'checkup', _ok: !upcoming && !contacted && (pending > 0 || (last && new Date(last).getTime() < cut)) };
      }).filter(x => x._ok).sort((a, b) => b.pending_items - a.pending_items);
    },
    async markRecallContacted(pid) { const p = this._pt(pid); if (p) { p.recall_contacted_at = nowIso(); I.save(); } },
    // المعمل
    async listLab(pid) {
      return (this._m().labs || []).filter(x => !pid || x.patient_id === pid).sort((a, b) => (a.due_at || '9').localeCompare(b.due_at || '9'))
        .map(x => ({ ...x, patients: { full_name: (this._pt(x.patient_id) || {}).full_name } }));
    },
    async addLab(pid, x) {
      if (!String(x.lab_name || '').trim() || !String(x.work || '').trim()) throw E('أكمل الخانات المطلوبة');
      const m = this._m(); (m.labs = m.labs || []).push({ id: I.rid(), patient_id: pid, doctor_id: this._org().me.user_id, lab_name: x.lab_name.trim(), work: x.work.trim(), tooth: x.tooth || null, shade: x.shade || null,
        sent_at: S.localDate(new Date()), due_at: x.due_at || null, received_at: null, status: 'sent', cost: x.cost ? num(x.cost) : null, note: x.note || null, stages: Array.isArray(x.stages) ? x.stages : [], created_at: nowIso() });
      I.save(); return m.labs[m.labs.length - 1].id;
    },
    async updateLab(id, patch) { const l = (this._m().labs || []).find(x => x.id === id); if (l) { Object.assign(l, patch); I.save(); } },
    async deleteLab(id) { const m = this._m(); m.labs = (m.labs || []).filter(x => x.id !== id); I.save(); },
    // التقييمات
    async reviewInfo(token) {
      const q0 = (this._m().revreqs || []).find(x => x.token === token);
      if (q0) { const o = this._org(), done = (this._m().reviews || []).some(r => r.request_token === token); return { org: o.name, doctor: o.me && o.me.display_name, patient_first_name: this._first(this._pt(q0.patient_id)), open: !done, done }; }
      const a = this._ap(token); if (!a) return null; const o = this._org(); const done = (this._m().reviews || []).some(r => r.appointment_id === a.id);
      return { org: o.name, doctor: o.me && o.me.display_name, patient_first_name: this._first(this._pt(a.patient_id)), open: a.status === 'done' && !done, done };
    },
    async submitReview(token, rating, comment) {
      const q0 = (this._m().revreqs || []).find(x => x.token === token);
      if (q0) {
        const m = this._m(); if ((m.reviews || []).some(r => r.request_token === token)) throw E('تم إرسال تقييمك من قبل، شكراً لك');
        if (!(rating >= 1 && rating <= 5)) throw E('اختر التقييم');
        (m.reviews = m.reviews || []).push({ id: I.rid(), request_token: token, patient_id: q0.patient_id, doctor_id: q0.doctor_id, rating, comment: (comment || '').trim() || null, created_at: nowIso() });
        I.save(); return { ok: true, google_url: rating >= 4 ? (this._org().google_review_url || null) : null };
      }
      const a = this._ap(token); if (!a || a.status !== 'done') throw E('الرابط غير صالح أو منتهي');
      const m = this._m(); if ((m.reviews || []).some(r => r.appointment_id === a.id)) throw E('تم إرسال تقييمك من قبل، شكراً لك');
      if (!(rating >= 1 && rating <= 5)) throw E('اختر التقييم');
      (m.reviews = m.reviews || []).push({ id: I.rid(), appointment_id: a.id, patient_id: a.patient_id, doctor_id: a.doctor_id, rating, comment: (comment || '').trim() || null, created_at: nowIso() });
      I.save(); return { ok: true, google_url: rating >= 4 ? (this._org().google_review_url || null) : null };
    },
    async reviewRequest(pid) {
      const m = this._m(); m.revreqs = m.revreqs || [];
      let q = m.revreqs.find(x => x.patient_id === pid && !(m.reviews || []).some(r => r.request_token === x.token));
      if (!q) { q = { token: I.rid(), patient_id: pid, doctor_id: (this._org().me || {}).user_id, created_at: nowIso() }; m.revreqs.push(q); I.save(); }
      return q.token;
    },
    async listReviews() { return (this._m().reviews || []).slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).map(r => ({ ...r, patients: { full_name: (this._pt(r.patient_id) || {}).full_name } })); },
    async saveOrgSettings(patch) {
      if (patch.google_review_url && !/^https:\/\//.test(patch.google_review_url)) throw E('الرابط يجب أن يبدأ بـ https://');
      Object.assign(this._org(), patch); I.save();
    }
  };

  // ---------------- Supabase ----------------
  const ok = (r) => { if (r.error) throw r.error; return r.data; };
  const Supa = {
    async apptInfo(token) { const c = await I.client(); return ok(await c.rpc('public_appt_info', { p_token: token })); },
    async apptRespond(token, action) { const c = await I.client(); return ok(await c.rpc('public_appt_respond', { p_token: token, p_action: action })); },
    async markAppt(id, field) { const c = await I.client(); ok(await c.from('appointments').update({ [field]: nowIso() }).eq('id', id)); },
    async listPlans(pid) { const c = await I.client(); return ok(await c.from('treatment_plans').select('*').eq('patient_id', pid).order('created_at', { ascending: false })) || []; },
    async savePlan(pid, x) {
      const c = await I.client();
      const row = { title: x.title, items: x.items, discount: num(x.discount), currency: x.currency || 'SAR', notes: x.notes || null, installments: x.installments || null, lang: x.lang || 'ar' };
      if (x.id) return ok(await c.from('treatment_plans').update(row).eq('id', x.id).select().single());
      const { data: p } = await c.from('patients').select('org_id').eq('id', pid).single();
      return ok(await c.from('treatment_plans').insert({ ...row, patient_id: pid, org_id: p.org_id }).select().single());
    },
    async setPlanStatus(id, status) { const c = await I.client(); ok(await c.from('treatment_plans').update({ status }).eq('id', id)); },
    async setPlanItemDone(id, idx, done) {
      const c = await I.client(); const pl = ok(await c.from('treatment_plans').select('items').eq('id', id).single());
      const items = pl.items.slice(); if (!items[idx]) return; items[idx] = { ...items[idx], done: !!done };
      ok(await c.from('treatment_plans').update({ items }).eq('id', id));
    },
    async deletePlan(id) { const c = await I.client(); ok(await c.from('treatment_plans').delete().eq('id', id)); },
    async proposePlanChange(planId, x) {
      const c = await I.client();
      return ok(await c.rpc('propose_plan_change', { p_plan: planId, p_items: x.items, p_discount: num(x.discount), p_notes: x.notes || null, p_installments: x.installments || null, p_reason: x.reason || null }));
    },
    async cancelPlanChange(id) { const c = await I.client(); ok(await c.rpc('cancel_plan_change', { p_id: id })); },
    async listPlanChanges(pid) { const c = await I.client(); return ok(await c.from('plan_changes').select('*').eq('patient_id', pid).order('created_at', { ascending: false })) || []; },
    async planChangeInfo(token) { const c = await I.client(); return ok(await c.rpc('public_plan_change_info', { p_token: token })); },
    async decidePlanChange(token, approve, name, last4) {
      const c = await I.client(); const d = ok(await c.rpc('public_decide_plan_change', { p_token: token, p_approve: !!approve, p_name: name, p_last4: last4 }));
      if (d && d.error) throw E(d.error); return d;
    },
    async planHistory(token) { const c = await I.client(); return ok(await c.rpc('public_plan_history', { p_token: token })) || []; },
    async getPlanDoc(id) {
      const c = await I.client(); const plan = ok(await c.from('treatment_plans').select('*').eq('id', id).maybeSingle()); if (!plan) return null;
      const [changes, patient, org] = await Promise.all([
        c.from('plan_changes').select('*').eq('plan_id', id).eq('status', 'approved').order('decided_at', { ascending: true }).then(ok),
        c.from('patients').select('full_name,phone,birth_year').eq('id', plan.patient_id).maybeSingle().then(ok),
        c.from('organizations').select('name,city,address,public_phone').eq('id', plan.org_id).maybeSingle().then(ok)]);
      return { plan, changes: changes || [], patient: patient || {}, org: org || {} };
    },
    async getPlan(id) { const c = await I.client(); return ok(await c.from('treatment_plans').select('*').eq('id', id).maybeSingle()); },
    async planInfo(token) { const c = await I.client(); return ok(await c.rpc('public_plan_info', { p_token: token })); },
    async acceptPlan(token, { signature, name, last4 }) {
      const c = await I.client(); const d = ok(await c.rpc('public_accept_plan', { p_token: token, p_signature: signature, p_signer_name: name, p_phone_last4: last4 }));
      if (d && d.error) throw E(d.error); return d;
    },
    async listPayments(pid) { const c = await I.client(); return ok(await c.from('payments').select('*').eq('patient_id', pid).order('paid_at', { ascending: false })) || []; },
    async addPayment(pid, x) {
      if (!(num(x.amount) > 0)) throw E('اكتب المبلغ');
      const c = await I.client(); const { data: p } = await c.from('patients').select('org_id').eq('id', pid).single();
      const { data: sd } = await c.auth.getSession(); const uid = sd && sd.session ? sd.session.user.id : null; if (!uid) throw E('auth');
      ok(await c.from('payments').insert({ org_id: p.org_id, patient_id: pid, plan_id: x.plan_id || null, amount: num(x.amount), method: x.method || 'cash', note: x.note || null, received_by: uid }));
    },
    async deletePayment(id) { const c = await I.client(); ok(await c.from('payments').delete().eq('id', id)); },
    async balance(pid) { const c = await I.client(); return ok(await c.rpc('patient_balance', { p_patient: pid })); },
    async paymentsRange(fromIso, toIso) {
      const { c, org } = await S._me();
      return ok(await c.from('payments').select('*, patients(full_name)').eq('org_id', org.id).gte('paid_at', fromIso).lt('paid_at', toIso).order('paid_at', { ascending: false }).limit(1000)) || [];
    },
    async recallList(months) { const c = await I.client(); return ok(await c.rpc('recall_list', { p_months: months || 6 })) || []; },
    async markRecallContacted(pid) { const c = await I.client(); ok(await c.rpc('mark_recall_contacted', { p_patient: pid })); },
    async listLab(pid) {
      const { c, org } = await S._me();
      let q = c.from('lab_orders').select('*, patients(full_name)').eq('org_id', org.id).order('due_at', { ascending: true, nullsFirst: false }).limit(300);
      if (pid) q = q.eq('patient_id', pid);
      return ok(await q) || [];
    },
    async addLab(pid, x) {
      if (!String(x.lab_name || '').trim() || !String(x.work || '').trim()) throw E('أكمل الخانات المطلوبة');
      const c = await I.client(); const { data: p } = await c.from('patients').select('org_id').eq('id', pid).single();
      const r = ok(await c.from('lab_orders').insert({ org_id: p.org_id, patient_id: pid, lab_name: x.lab_name.trim(), work: x.work.trim(), tooth: x.tooth || null, shade: x.shade || null,
        due_at: x.due_at || null, cost: x.cost ? num(x.cost) : null, note: x.note || null, stages: Array.isArray(x.stages) ? x.stages : [] }).select('id').single());
      return r && r.id;
    },
    async updateLab(id, patch) { const c = await I.client(); ok(await c.from('lab_orders').update(patch).eq('id', id)); },
    async deleteLab(id) { const c = await I.client(); ok(await c.from('lab_orders').delete().eq('id', id)); },
    async reviewInfo(token) { const c = await I.client(); return ok(await c.rpc('public_review_info', { p_token: token })); },
    async submitReview(token, rating, comment) { const c = await I.client(); return ok(await c.rpc('public_submit_review', { p_token: token, p_rating: rating, p_comment: comment || '' })); },
    async reviewRequest(pid) { const c = await I.client(); return ok(await c.rpc('staff_review_request', { p_patient: pid })); },
    async listReviews() { const { c, org } = await S._me(); return ok(await c.from('reviews').select('*, patients(full_name)').eq('org_id', org.id).order('created_at', { ascending: false }).limit(300)) || []; },
    async saveOrgSettings(patch) {
      if (patch.google_review_url && !/^https:\/\//.test(patch.google_review_url)) throw E('الرابط يجب أن يبدأ بـ https://');
      const { c, org } = await S._me(); ok(await c.from('organizations').update(patch).eq('id', org.id));
    }
  };

  Object.assign(S, I.isDemo ? Demo : Supa);
})();
