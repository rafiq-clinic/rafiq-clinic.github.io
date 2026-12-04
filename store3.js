// ميزات v16: الحظر، الباقة المجانية، الاستيراد والتصدير، نسب الأطباء، قائمة الانتظار، صفحة العيادة،
// الوصفات والتقارير، المتابعة بعد الإجراء، المخزون، لوحة الأداء، الإحالات
(function () {
  const S = window.RafiqStore, I = S._int;
  const nowIso = () => new Date().toISOString();
  const E = (m) => new Error(m);
  const num = (x) => Math.round(Number(x || 0) * 100) / 100;
  const digits = (p) => String(p || '').replace(/\D/g, '');

  // ---------------- الوضع التجريبي ----------------
  const Demo = {
    _m() { return I.mem(); },
    _pt(id) { return (this._m().patients || []).find(p => p.id === id); },
    _o() { return this._m().org || {}; },
    _arr(k) { const m = this._m(); return (m[k] = m[k] || []); },
    async setPatientBlock(pid, on, reason) { const p = this._pt(pid); if (!p) return; p.blocked_at = on ? nowIso() : null; p.blocked_reason = on ? (reason || null) : null; I.save(); },
    async planUsage() {
      const o = this._o(), m = this._m(), m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
      const plan = o.plan === 'trial' && new Date(o.trial_ends_at) < new Date() ? 'free' : (o.plan || 'trial');
      return { plan, limit: m.freeLimit || 30, used: (m.patients || []).filter(p => !p.imported && p.created_at && new Date(p.created_at) >= m0).length };
    },
    async importPatients(rows) {
      const m = this._m(); m.patients = m.patients || []; let ins = 0, dup = 0, bad = 0;
      for (const r of rows) {
        const nm = String(r.name || '').trim().slice(0, 80); let ph = digits(r.phone);
        if (ph.startsWith('0')) ph = '966' + ph.slice(1);
        if (nm.length < 2 || ph.length < 8 || ph.length > 15) { bad++; continue; }
        if (m.patients.some(p => p.phone === ph)) { dup++; continue; }
        m.patients.push({ id: I.rid(), full_name: nm, phone: ph, birth_year: /^\d{4}$/.test(String(r.birth_year || '')) ? +r.birth_year : null, sex: /^(m|male|ذكر)$/i.test(r.sex || '') ? 'm' : /^(f|female|أنثى|انثى)$/i.test(r.sex || '') ? 'f' : null, imported: true, created_at: nowIso() });
        ins++;
      }
      I.save(); return { inserted: ins, duplicates: dup, invalid: bad, over_limit: 0 };
    },
    async exportAll() { const m = this._m(); return { exported_at: nowIso(), org: m.org, patients: m.patients || [], appointments: m.appointments || [], intakes: m.intakes || [], notes: m.notes || [], consents: m.consents || [], cases: m.cases || [], plans: m.plans || [], payments: m.payments || [], lab_orders: m.labs || [], medical_docs: m.docs || [], followups: m.followups || [], inventory: m.inventory || [], reviews: m.reviews || [] }; },
    async setCommission(uid, pct) { const o = this._o(); if (o.me && o.me.user_id === uid) { o.me.commission_pct = pct; I.save(); } },
    async commissionReport(from, to) {
      const o = this._o(); const pays = (this._m().payments || []).filter(p => p.paid_at >= from && p.paid_at < to);
      const col = pays.reduce((s, p) => s + p.amount, 0), pct = o.me.commission_pct == null ? null : o.me.commission_pct;
      return [{ doctor_id: o.me.user_id, name: o.me.display_name, pct, collected: num(col), payments: pays.length, due: num(col * (pct || 0) / 100) }];
    },
    async listWaitlist() { return this._arr('waitlist').filter(w => !w.closed_at).slice().sort((a, b) => a.created_at.localeCompare(b.created_at)); },
    async addWaitlist(x) { let ph = digits(x.phone); if (ph.startsWith('0')) ph = '966' + ph.slice(1); if (String(x.full_name || '').trim().length < 2 || ph.length < 8) throw E('الاسم ورقم الجوال مطلوبان'); this._arr('waitlist').push({ id: I.rid(), full_name: x.full_name.trim(), phone: ph, doctor_id: x.doctor_id || null, note: x.note || null, source: x.source || 'staff', created_at: nowIso() }); I.save(); },
    async updateWaitlist(id, patch) { const w = this._arr('waitlist').find(x => x.id === id); if (w) { Object.assign(w, patch); I.save(); } },
    async deleteWaitlist(id) { const m = this._m(); m.waitlist = (m.waitlist || []).filter(x => x.id !== id); I.save(); },
    async joinWaitlist(slug, doctorId, name, phone, note) {
      let ph = digits(phone); if (ph.startsWith('0')) ph = '966' + ph.slice(1);
      if ((this._m().patients || []).some(p => p.phone === ph && p.blocked_at)) throw E('تعذّر الحجز عبر الإنترنت، يرجى التواصل مع العيادة');
      if (this._arr('waitlist').some(w => w.phone === ph && !w.closed_at)) return { ok: true };
      return this.addWaitlist({ full_name: name, phone, doctor_id: doctorId, note, source: 'public' }).then(() => ({ ok: true }));
    },
    async clinicPage(slug) {
      const o = this._o(); if (!o || o.booking_slug !== slug) return null; const rv = this._arr('reviews');
      return { name: o.name, city: o.city, country: o.country, phone: o.public_phone, address: o.address, about: o.about, maps_url: o.maps_url, booking_slug: o.booking_slug, kind: o.kind, whatsapp: o.wa_number || null,
        doctors: [{ name: o.me.display_name, specialty: (o.departments[0] || {}).specialty }], specialties: o.departments.map(d => d.specialty),
        services: (this._m().types || []).map(t => ({ name: t.name, minutes: t.minutes })),
        rating: { avg: rv.length ? Math.round(rv.reduce((s, r) => s + r.rating, 0) / rv.length * 10) / 10 : null, count: rv.length },
        reviews: rv.filter(r => r.rating >= 4 && r.comment).slice(-6).reverse().map(r => ({ rating: r.rating, comment: r.comment, name: String((this._pt(r.patient_id) || {}).full_name || '?').charAt(0) + '.', at: r.created_at })) };
    },
    async listDocs(pid) { return this._arr('docs').filter(d => d.patient_id === pid).slice().reverse(); },
    async addDoc(pid, x) { const d = { id: I.rid(), patient_id: pid, doctor_id: this._o().me.user_id, kind: x.kind, content: x.content, lang: x.lang || 'ar', doc_no: 'MD-' + new Date().getFullYear() + '-' + I.rid().slice(0, 6).toUpperCase(), created_at: nowIso() }; this._arr('docs').push(d); I.save(); return d; },
    async getDoc(id) { const d = this._arr('docs').find(x => x.id === id); if (!d) return null; const o = this._o(); return { ...d, patient: this._pt(d.patient_id), org: { name: o.name, city: o.city, public_phone: o.public_phone, address: o.address }, doctor: o.me.display_name }; },
    async listFollowups(pid, opts) {
      let l = this._arr('followups'); if (pid) l = l.filter(f => f.patient_id === pid);
      if (opts && opts.upto) l = l.filter(f => f.due_date <= opts.upto && (!f.answered_at || f.flagged));
      return l.slice().sort((a, b) => a.due_date.localeCompare(b.due_date)).map(f => ({ ...f, patients: { full_name: (this._pt(f.patient_id) || {}).full_name, phone: (this._pt(f.patient_id) || {}).phone } }));
    },
    async addFollowups(pid, list) { for (const x of list) this._arr('followups').push({ id: I.rid(), patient_id: pid, doctor_id: this._o().me.user_id, title: x.title, due_date: x.due_date, token: I.rid() + I.rid(), sent_at: null, answered_at: null, answers: null, flagged: false, created_at: nowIso() }); I.save(); },
    async markFollowupSent(id) { const f = this._arr('followups').find(x => x.id === id); if (f) { f.sent_at = nowIso(); I.save(); } },
    async deleteFollowup(id) { const m = this._m(); m.followups = (m.followups || []).filter(x => x.id !== id); I.save(); },
    async followupInfo(token) {
      const f = this._arr('followups').find(x => x.token === token); if (!f) return null; const o = this._o();
      const today = S.localDate(new Date()), tmr = S.localDate(new Date(Date.now() + 864e5));
      return { org: o.name, doctor: o.me.display_name, patient_first_name: String((this._pt(f.patient_id) || {}).full_name || '').split(' ')[0], title: f.title, answered: !!f.answered_at, open: !f.answered_at && f.due_date <= tmr && f.due_date > S.localDate(new Date(Date.now() - 14 * 864e5)), phone: o.public_phone, _t: today };
    },
    async followupAnswer(token, a) {
      const f = this._arr('followups').find(x => x.token === token); if (!f || f.answered_at) throw E('الرابط غير صالح أو منتهي');
      const pain = parseInt(a.pain, 10); if (!(pain >= 0 && pain <= 10)) throw E('اختر درجة الألم');
      const ans = { pain, bleeding: !!a.bleeding, swelling: ['none', 'better', 'same', 'worse'].includes(a.swelling) ? a.swelling : 'none', fever: !!a.fever, note: String(a.note || '').slice(0, 500) };
      f.answers = ans; f.answered_at = nowIso(); f.flagged = pain >= 7 || ans.bleeding || ans.swelling === 'worse' || ans.fever; I.save(); return { ok: true, flagged: f.flagged };
    },
    async listInventory() { return this._arr('inventory').slice().sort((a, b) => a.name.localeCompare(b.name)); },
    async saveInventory(x) {
      if (!String(x.name || '').trim()) throw E('أكمل الخانات المطلوبة');
      const l = this._arr('inventory'), row = { name: x.name.trim(), unit: x.unit || null, qty: num(x.qty), min_qty: num(x.min_qty), expiry: x.expiry || null, note: x.note || null, updated_at: nowIso() };
      if (x.id) Object.assign(l.find(i => i.id === x.id) || {}, row); else l.push({ id: I.rid(), ...row }); I.save();
    },
    async deleteInventory(id) { const m = this._m(); m.inventory = (m.inventory || []).filter(x => x.id !== id); I.save(); },
    async adjustInventory(id, d) { const i = this._arr('inventory').find(x => x.id === id); if (i) { i.qty = Math.max(0, num(i.qty + d)); i.updated_at = nowIso(); I.save(); return i.qty; } },
    async orgKpis(from, to) {
      const m = this._m(), ap = (m.appointments || []).filter(a => a.starts_at >= from && a.starts_at < to), pl = (m.plans || []).filter(p => p.created_at >= from && p.created_at < to);
      const pays = (m.payments || []).filter(p => p.paid_at >= from && p.paid_at < to), rv = (m.reviews || []).filter(r => r.created_at >= from && r.created_at < to);
      const rev = num(pays.reduce((s, p) => s + p.amount, 0));
      return { appts: ap.length, done: ap.filter(a => a.status === 'done').length, no_show: ap.filter(a => a.status === 'no_show').length, cancelled: ap.filter(a => a.status === 'cancelled').length,
        confirmed: ap.filter(a => a.confirmed_at).length, new_patients: (m.patients || []).filter(p => p.created_at >= from && p.created_at < to).length,
        plans_sent: pl.filter(p => ['sent', 'accepted'].includes(p.status)).length, plans_accepted: pl.filter(p => p.status === 'accepted').length,
        accepted_value: num(pl.filter(p => p.status === 'accepted').reduce((s, p) => s + p.total, 0)), revenue: rev,
        rating: rv.length ? Math.round(rv.reduce((s, r) => s + r.rating, 0) / rv.length * 10) / 10 : null,
        by_doctor: [{ name: m.org.me.display_name, appts: ap.length, done: ap.filter(a => a.status === 'done').length, no_show: ap.filter(a => a.status === 'no_show').length, revenue: rev }] };
    },
    async myReferrals() { const o = this._o(); o.referral_code = o.referral_code || I.rid().slice(0, 8); I.save(); return { code: o.referral_code, count: 0, paid: 0 }; },
    async setReferral() { return false; },
    async adminReferrals() { return []; },
    async getSetting(k) { return k === 'free_new_patients_month' ? (this._m().freeLimit || 30) : null; },
    async setSetting(k, v) { if (k === 'free_new_patients_month') { this._m().freeLimit = +v; I.save(); } }
  };

  // ---------------- Supabase ----------------
  const ok = (r) => { if (r.error) throw r.error; return r.data; };
  const cl = () => I.client();
  const Supa = {
    async setPatientBlock(pid, on, reason) { const c = await cl(); ok(await c.rpc('set_patient_block', { p_patient: pid, p_on: !!on, p_reason: reason || null })); },
    async planUsage() { const c = await cl(); return ok(await c.rpc('plan_usage')); },
    async importPatients(rows) {
      const c = await cl(); const out = { inserted: 0, duplicates: 0, invalid: 0, over_limit: 0 };
      for (let i = 0; i < rows.length; i += 1000) {
        const r = ok(await c.rpc('import_patients', { p_rows: rows.slice(i, i + 1000) }));
        for (const k in out) out[k] += Number(r[k] || 0);
      }
      return out;
    },
    async exportAll() {
      const { c, org } = await S._me();
      const all = async (t, cols) => { let rows = [], from = 0; for (;;) { const d = ok(await c.from(t).select(cols || '*').eq('org_id', org.id).range(from, from + 999)); rows = rows.concat(d || []); if (!d || d.length < 1000) break; from += 1000; } return rows; };
      const safe = async (t, cols) => { try { return await all(t, cols); } catch (e) { return []; } };
      const [patients, appointments, payments, plans, labs, consents, cases, docs, followups, inventory, reviews] = await Promise.all([
        safe('patients'), safe('appointments'), safe('payments'), safe('treatment_plans'), safe('lab_orders'),
        safe('consents', 'id,patient_id,doc_no,procedure_name,tooth,body_snapshot,signed_at,signer_name,lang,created_at'), safe('cases', '*, case_steps(*)'), safe('medical_docs'), safe('followups'), safe('inventory_items'), safe('reviews')]);
      const ids = patients.map(p => p.id);
      const byPatients = async (t) => { let rows = []; for (let i = 0; i < ids.length; i += 200) { try { rows = rows.concat(ok(await c.from(t).select('*').in('patient_id', ids.slice(i, i + 200))) || []); } catch (e) {} } return rows; };
      const [intakes, notes] = await Promise.all([byPatients('intake_responses'), byPatients('visit_notes')]);
      return { exported_at: nowIso(), org: { id: org.id, name: org.name, country: org.country, city: org.city }, patients, appointments, intakes, notes, consents, cases, plans, payments, lab_orders: labs, medical_docs: docs, followups, inventory, reviews };
    },
    async setCommission(uid, pct) { const { c, org } = await S._me(); ok(await c.from('org_members').update({ commission_pct: pct === '' || pct == null ? null : Number(pct) }).eq('org_id', org.id).eq('user_id', uid)); },
    async commissionReport(from, to) { const c = await cl(); return ok(await c.rpc('commission_report', { p_from: from, p_to: to })) || []; },
    async listWaitlist() { const { c, org } = await S._me(); return ok(await c.from('waitlist').select('*').eq('org_id', org.id).is('closed_at', null).order('created_at')) || []; },
    async addWaitlist(x) {
      const { c, org } = await S._me(); let ph = digits(x.phone);
      if (String(x.full_name || '').trim().length < 2 || ph.length < 8) throw E('الاسم ورقم الجوال مطلوبان');
      const cc = ((window.RAFIQ_I18N.ar.countries || {})[org.country] || [])[1];
      if (ph.startsWith('00')) ph = ph.slice(2); else if (ph.startsWith('0') && cc) ph = cc + ph.slice(1);
      ok(await c.from('waitlist').insert({ org_id: org.id, full_name: x.full_name.trim(), phone: ph, doctor_id: x.doctor_id || null, note: x.note || null, source: 'staff' }));
    },
    async updateWaitlist(id, patch) { const c = await cl(); ok(await c.from('waitlist').update(patch).eq('id', id)); },
    async deleteWaitlist(id) { const c = await cl(); ok(await c.from('waitlist').delete().eq('id', id)); },
    async joinWaitlist(slug, doctorId, name, phone, note) { const c = await cl(); return ok(await c.rpc('public_join_waitlist', { p_slug: slug, p_doctor: doctorId || null, p_name: name, p_phone: phone, p_note: note || null })); },
    async clinicPage(slug) { const c = await cl(); return ok(await c.rpc('public_clinic_page', { p_slug: slug })); },
    async listDocs(pid) { const c = await cl(); return ok(await c.from('medical_docs').select('*').eq('patient_id', pid).order('created_at', { ascending: false })) || []; },
    async addDoc(pid, x) { const c = await cl(); const { data: p } = await c.from('patients').select('org_id').eq('id', pid).single(); return ok(await c.from('medical_docs').insert({ org_id: p.org_id, patient_id: pid, kind: x.kind, content: x.content, lang: x.lang || 'ar' }).select().single()); },
    async getDoc(id) {
      const c = await cl(); const d = ok(await c.from('medical_docs').select('*, patients(full_name,phone,birth_year,sex,file_no), organizations(name,city,public_phone,address)').eq('id', id).maybeSingle());
      if (!d) return null; const { data: m } = await c.from('org_members').select('display_name').eq('org_id', d.org_id).eq('user_id', d.doctor_id).maybeSingle();
      return { ...d, patient: d.patients, org: d.organizations, doctor: m ? m.display_name : '' };
    },
    async listFollowups(pid, opts) {
      const { c, org } = await S._me();
      let q = c.from('followups').select('*, patients(full_name,phone)').eq('org_id', org.id).order('due_date');
      if (pid) q = q.eq('patient_id', pid);
      if (opts && opts.upto) q = q.lte('due_date', opts.upto).or('answered_at.is.null,flagged.eq.true').gte('due_date', S.localDate(new Date(Date.now() - 14 * 864e5)));
      return ok(await q) || [];
    },
    async addFollowups(pid, list) { const c = await cl(); const { data: p } = await c.from('patients').select('org_id').eq('id', pid).single(); ok(await c.from('followups').insert(list.map(x => ({ org_id: p.org_id, patient_id: pid, title: x.title, due_date: x.due_date })))); },
    async markFollowupSent(id) { const c = await cl(); ok(await c.from('followups').update({ sent_at: nowIso() }).eq('id', id)); },
    async deleteFollowup(id) { const c = await cl(); ok(await c.from('followups').delete().eq('id', id)); },
    async followupInfo(token) { const c = await cl(); return ok(await c.rpc('public_followup_info', { p_token: token })); },
    async followupAnswer(token, a) { const c = await cl(); return ok(await c.rpc('public_followup_answer', { p_token: token, p_answers: a })); },
    async listInventory() { const { c, org } = await S._me(); return ok(await c.from('inventory_items').select('*').eq('org_id', org.id).order('name')) || []; },
    async saveInventory(x) {
      if (!String(x.name || '').trim()) throw E('أكمل الخانات المطلوبة');
      const { c, org } = await S._me(); const row = { name: x.name.trim(), unit: x.unit || null, qty: num(x.qty), min_qty: num(x.min_qty), expiry: x.expiry || null, note: x.note || null, updated_at: nowIso() };
      if (x.id) ok(await c.from('inventory_items').update(row).eq('id', x.id)); else ok(await c.from('inventory_items').insert({ ...row, org_id: org.id }));
    },
    async deleteInventory(id) { const c = await cl(); ok(await c.from('inventory_items').delete().eq('id', id)); },
    async adjustInventory(id, d) { const c = await cl(); return ok(await c.rpc('inventory_adjust', { p_item: id, p_delta: d })); },
    async orgKpis(from, to) { const c = await cl(); return ok(await c.rpc('org_kpis', { p_from: from, p_to: to })); },
    async myReferrals() { const c = await cl(); return ok(await c.rpc('my_referrals')); },
    async setReferral(code) { const c = await cl(); return ok(await c.rpc('set_referral', { p_code: code })); },
    async adminReferrals() { const c = await cl(); return ok(await c.rpc('admin_referrals')) || []; },
    async getSetting(k) { const c = await cl(); const d = ok(await c.from('platform_settings').select('value').eq('key', k).maybeSingle()); return d ? d.value : null; },
    async setSetting(k, v) { const c = await cl(); ok(await c.from('platform_settings').upsert({ key: k, value: v, updated_at: nowIso() })); }
  };

  Object.assign(S, I.isDemo ? Demo : Supa);
})();
