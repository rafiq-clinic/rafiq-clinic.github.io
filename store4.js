// ميزات v17: أرقام واتساب الرسمية، الرقم الثاني للمريض، رابط استقبال المجمع
(function () {
  const S = window.RafiqStore, I = S._int;
  const nowIso = () => new Date().toISOString();
  const E = (m) => new Error(m);
  const digits = (p) => String(p || '').replace(/\D/g, '');
  const normPh = (p) => { let d = digits(p); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '966' + d.slice(1); if (/^5\d{8}$/.test(d)) d = '966' + d; return d; };
  const okPhone = (d) => d.length >= 8 && d.length <= 15;
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : I.rid());

  // ---------------- الوضع التجريبي ----------------
  const Demo = {
    _m() { return I.mem(); },
    _o() { return this._m().org || {}; },
    _links() { const m = this._m(); return (m.extLinks = m.extLinks || []); },
    _byToken(tk) { const l = this._links().find(x => x.token === tk && !x.revoked_at); if (!l) throw E('الرابط غير صالح أو تم إيقافه'); return l; },
    _manage(tk) { const l = this._byToken(tk); if (l.mode !== 'manage') throw E('هذا الرابط للعرض فقط'); return l; },
    async setWaNumber(scope, number, confirm) {
      const o = this._o(); let v = null;
      if (String(number || '').trim()) { if (!confirm) throw E('يجب تأكيد أن الرقم سيكون الرقم الرسمي'); v = normPh(number); if (!okPhone(v)) throw E('رقم الجوال غير صحيح'); }
      if (scope === 'org') o.wa_number = v; else o.me.wa_number = v;
      I.save(); return v;
    },
    async savePhone2(pid, phone2, label) {
      const p = (this._m().patients || []).find(x => x.id === pid); if (!p) return;
      const v = String(phone2 || '').trim() ? normPh(phone2) : null;
      if (v && !okPhone(v)) throw E('رقم الجوال غير صحيح');
      p.phone2 = v; p.phone2_label = v ? (String(label || '').trim() || null) : null; I.save(); return p;
    },
    async listExtLinks() { return this._links().slice().sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async saveExtLink(x) {
      const L = this._links();
      if (String(x.label || '').trim().length < 2) throw E('اكتب اسماً للرابط');
      const ph = String(x.reception_phone || '').trim() ? normPh(x.reception_phone) : null;
      if (ph && !okPhone(ph)) throw E('رقم الجوال غير صحيح');
      const f = { label: x.label.trim(), mode: x.mode === 'manage' ? 'manage' : 'view', reception_phone: ph, show_phone: !!x.show_phone, notify_hours: x.notify_hours || null };
      let l = x.id && L.find(y => y.id === x.id);
      if (l) Object.assign(l, f);
      else {
        if (L.filter(y => !y.revoked_at && y.doctor_id === (x.doctor_id || this._o().me.user_id)).length >= 5) throw E('الحد الأقصى ٥ روابط فعّالة لكل طبيب');
        l = { id: I.rid(), token: uuid(), doctor_id: x.doctor_id || this._o().me.user_id, created_at: nowIso(), revoked_at: null, last_seen_at: null, ...f }; L.push(l);
      }
      I.save(); return l;
    },
    async extLinkAction(id, action) {
      const m = this._m(), l = this._links().find(x => x.id === id); if (!l) return null;
      if (action === 'revoke') l.revoked_at = nowIso();
      else if (action === 'rotate') { l.token = uuid(); l.revoked_at = null; }
      else if (action === 'delete') { m.extLinks = this._links().filter(x => x.id !== id); I.save(); return null; }
      I.save(); return l;
    },
    async extView(tk, fromDate, days) {
      const l = this._byToken(tk), m = this._m(), o = this._o();
      l.last_seen_at = nowIso(); I.save();
      const from = fromDate ? new Date(fromDate + 'T00:00:00') : (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
      const to = new Date(from.getTime() + (days || 7) * 864e5), fI = from.toISOString(), tI = to.toISOString();
      const pt = (id) => (m.patients || []).find(p => p.id === id) || {};
      return {
        org: o.name, doctor: o.me && o.me.display_name, label: l.label, mode: l.mode, tz: o.timezone || 'Asia/Riyadh', country: o.country,
        whatsapp: (o.me && o.me.wa_number) || o.wa_number || null, now: nowIso(),
        types: (m.types || []).map(t => ({ id: t.id, name: t.name, minutes: t.minutes })),
        appointments: (m.appointments || []).filter(a => a.status !== 'cancelled' && a.starts_at >= fI && a.starts_at < tI).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
          .map(a => ({ id: a.id, starts_at: a.starts_at, ends_at: a.ends_at, status: a.status, name: a.booked_name || pt(a.patient_id).full_name, phone: l.show_phone ? pt(a.patient_id).phone : null,
            type: ((m.types || []).find(t => t.id === a.type_id) || {}).name || null, mine: a.ext_link_id === l.id, source: a.source })),
        closed: (m.closed || []).filter(c => c.starts_at < tI && c.ends_at > fI).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
          .map(c => ({ id: c.id, starts_at: c.starts_at, ends_at: c.ends_at, reason: c.ext_link_id === l.id ? c.reason : null, mine: c.ext_link_id === l.id }))
      };
    },
    async extSlots(tk, dateStr) {
      this._manage(tk); const o = this._o();
      const all = await S.freeSlots(o.me.user_id, dateStr);
      const cl = this._m().closed || [];
      return all.filter(s => !cl.some(c => c.starts_at <= s && c.ends_at > s));
    },
    _free(s, e) {
      const m = this._m();
      return !(m.appointments || []).some(a => !['cancelled', 'no_show'].includes(a.status) && a.starts_at < e && a.ends_at > s)
        && !(m.closed || []).some(c => c.starts_at < e && c.ends_at > s);
    },
    async extBook(tk, x) {
      const l = this._manage(tk), m = this._m(), o = this._o();
      const ph = normPh(x.phone), nm = String(x.name || '').trim();
      if (nm.length < 2 || !okPhone(ph)) throw E('الاسم ورقم الجوال مطلوبان');
      const ty = (m.types || []).find(t => t.id === x.typeId);
      const min = ty ? ty.minutes : (+x.minutes || 30);
      if (min < 5 || min > 240) throw E('المدة غير صحيحة');
      const s = new Date(x.startsAt); if (isNaN(s) || s < new Date(Date.now() - 3e5)) throw E('هذا الوقت لم يعد متاحاً، اختر وقتاً آخر');
      const sI = s.toISOString(), eI = new Date(s.getTime() + min * 6e4).toISOString();
      if (!this._free(sI, eI)) throw E('هذا الوقت لم يعد متاحاً، اختر وقتاً آخر');
      m.patients = m.patients || [];
      let p = m.patients.find(q => q.phone === ph);
      if (!p) { p = { id: I.rid(), file_no: m.patients.length + 1, full_name: nm, phone: ph, created_at: nowIso() }; m.patients.push(p); }
      const a = { id: I.rid(), patient_id: p.id, doctor_id: o.me.user_id, type_id: ty ? ty.id : null, starts_at: sI, ends_at: eI, status: 'booked', source: 'external', booked_name: nm, ext_link_id: l.id, public_token: uuid(), created_at: nowIso() };
      (m.appointments = m.appointments || []).push(a); I.save(); return { appointment_id: a.id };
    },
    async extCancel(tk, id) {
      const l = this._manage(tk), a = (this._m().appointments || []).find(x => x.id === id && x.ext_link_id === l.id && x.status === 'booked');
      if (!a) throw E('لا يمكن إلغاء هذا الموعد من هذا الرابط'); a.status = 'cancelled'; I.save();
    },
    async extClose(tk, s, e, reason) {
      const l = this._manage(tk), m = this._m(), S1 = new Date(s), E1 = new Date(e);
      if (isNaN(S1) || isNaN(E1) || E1 <= S1 || E1 - S1 > 864e5 || E1 < new Date()) throw E('الوقت غير صحيح');
      const c = { id: I.rid(), doctor_id: this._o().me.user_id, starts_at: S1.toISOString(), ends_at: E1.toISOString(), reason: String(reason || '').trim().slice(0, 120) || null, ext_link_id: l.id };
      (m.closed = m.closed || []).push(c); I.save(); return c.id;
    },
    async extReopen(tk, id) {
      const l = this._manage(tk), m = this._m(), n = (m.closed || []).length;
      m.closed = (m.closed || []).filter(c => !(c.id === id && c.ext_link_id === l.id));
      if (m.closed.length === n) throw E('لا يمكن فتح هذا الوقت من هذا الرابط'); I.save();
    }
  };

  // ---------------- Supabase ----------------
  const ok = (r) => { if (r.error) throw r.error; return r.data; };
  const cl = () => I.client();
  const Supa = {
    async setWaNumber(scope, number, confirm) { const c = await cl(); return ok(await c.rpc('set_wa_number', { p_scope: scope, p_number: number || '', p_confirm: !!confirm })); },
    async savePhone2(pid, phone2, label) {
      const c = await cl(); const v = String(phone2 || '').trim();
      if (v && digits(v).length < 8) throw E('رقم الجوال غير صحيح');
      return ok(await c.from('patients').update({ phone2: v || null, phone2_label: v ? (String(label || '').trim() || null) : null }).eq('id', pid).select('phone2,phone2_label').single());
    },
    async listExtLinks() { const { c, org } = await S._me(); return ok(await c.from('external_links').select('*').eq('org_id', org.id).order('created_at', { ascending: false })) || []; },
    async saveExtLink(x) {
      const { c, uid } = await S._me();
      return ok(await c.rpc('ext_link_save', { p_id: x.id || null, p_doctor: x.doctor_id || uid, p_label: x.label || '', p_mode: x.mode === 'manage' ? 'manage' : 'view', p_phone: x.reception_phone || '', p_show_phone: !!x.show_phone, p_notify_hours: x.notify_hours || null }));
    },
    async extLinkAction(id, action) { const c = await cl(); return ok(await c.rpc('ext_link_action', { p_id: id, p_action: action })); },
    async extView(tk, fromDate, days) { const c = await cl(); return ok(await c.rpc('public_ext_view', { p_token: tk, p_from: fromDate || null, p_days: days || 7 })); },
    async extSlots(tk, dateStr) { const c = await cl(); return (ok(await c.rpc('public_ext_slots', { p_token: tk, p_date: dateStr })) || []).map(x => new Date(x).toISOString()).sort(); },
    async extBook(tk, x) { const c = await cl(); return ok(await c.rpc('public_ext_book', { p_token: tk, p_starts_at: x.startsAt, p_minutes: +x.minutes || 30, p_full_name: x.name, p_phone: x.phone, p_type: x.typeId || null })); },
    async extCancel(tk, id) { const c = await cl(); ok(await c.rpc('public_ext_cancel', { p_token: tk, p_appt: id })); },
    async extClose(tk, s, e, reason) { const c = await cl(); return ok(await c.rpc('public_ext_close', { p_token: tk, p_starts: s, p_ends: e, p_reason: reason || '' })); },
    async extReopen(tk, id) { const c = await cl(); ok(await c.rpc('public_ext_reopen', { p_token: tk, p_closed: id })); }
  };

  Object.assign(S, I.isDemo ? Demo : Supa);
})();
