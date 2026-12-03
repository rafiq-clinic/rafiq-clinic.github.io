// طبقة البيانات: نفس الواجهة للوضع التجريبي (على الجهاز) ولـ Supabase
(function () {
  const SPECIALTY_CODES = ['dental','dermatology','internal','pediatrics','obgyn','ophthalmology','ent','orthopedics','psychiatry','nutrition','physio','other'];
  const cfg = window.RAFIQ_CONFIG || {};
  const isDemo = !(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);

  const localDate = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  // ---------- الوضع التجريبي ----------
  const KEY = 'rafiq_demo_v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} };
  const rid = () => Math.random().toString(36).slice(2, 12);
  let mem = load();

  const Demo = {
    isDemo: true,
    async session() { return mem.user || null; },
    async sendCode(email) { mem.pendingEmail = email; save(mem); },
    async verifyCode(email, code) {
      if (String(code).trim() !== '123456') throw new Error('code');
      mem.user = { id: mem.userId || (mem.userId = rid()), email }; save(mem); return mem.user;
    },
    async signOut() { delete mem.user; save(mem); },
    async myOrg() { return mem.user && mem.org && mem.org.owner_id === mem.user.id ? mem.org : null; },
    async createOrganization({ kind, name, specialties, displayName, country, city, license }) {
      if (!mem.user) throw new Error('auth');
      if (mem.org) throw new Error('لديك حساب مسجّل بالفعل');
      if (kind === 'clinic' && specialties.length !== 1) throw new Error('العيادة لها تخصص واحد فقط');
      const now = Date.now();
      mem.org = {
        id: rid(), kind, name, country, city, license_no: license, owner_id: mem.user.id,
        booking_slug: rid(), plan: 'trial', trial_ends_at: new Date(now + 14 * 864e5).toISOString(),
        locked_at: new Date(now).toISOString(),
        departments: specialties.map(s => ({ id: rid(), specialty: s })),
        me: { user_id: mem.user.id, display_name: displayName, roles: kind === 'clinic' ? ['admin','doctor'] : ['admin'] }
      };
      save(mem); return mem.org;
    },
    async resetAll() { mem = {}; save(mem); },
    async onAuth() {},
    // ----- المواعيد (تجريبي) -----
    async getAvailability() { return (mem.availability || []).slice(); },
    async saveAvailability(rows) { mem.availability = rows.map(r => ({ ...r, id: rid() })); save(mem); },
    async getTypes() { return (mem.types || []).slice(); },
    async saveTypes(list) { mem.types = list.map(t => ({ id: t.id || rid(), name: t.name, minutes: +t.minutes, public: true })); save(mem); return mem.types; },
    async listAppointments(fromIso, toIso) {
      return (mem.appointments || []).filter(a => a.starts_at >= fromIso && a.starts_at < toIso)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
        .map(a => ({ ...a, patients: (mem.patients || []).find(p => p.id === a.patient_id) || {}, appointment_types: (mem.types || []).find(t => t.id === a.type_id) || null }));
    },
    async setAppointmentStatus(id, status) { const a = (mem.appointments || []).find(x => x.id === id); if (a) { a.status = status; save(mem); } },
    async bookingInfo(slug) {
      const o = mem.org; if (!o || o.booking_slug !== slug) return null;
      return { org: { id: o.id, name: o.name, city: o.city, kind: o.kind },
        departments: o.departments.map(d => ({ id: d.id, specialty: d.specialty })),
        doctors: o.me.roles.includes('doctor') ? [{ id: mem.user ? mem.user.id : mem.userId, name: o.me.display_name, department_id: o.departments[0] && o.departments[0].id }] : [],
        types: (mem.types || []).map(t => ({ id: t.id, name: t.name, minutes: t.minutes })) };
    },
    async freeSlots(doctorId, dateStr) {
      const [y, m, d] = dateStr.split('-').map(Number); const day = new Date(y, m - 1, d);
      const taken = (mem.appointments || []).filter(a => a.status !== 'cancelled');
      const out = [];
      for (const r of (mem.availability || []).filter(r => r.weekday === day.getDay())) {
        const [sh, sm] = r.start_time.split(':').map(Number), [eh, em] = r.end_time.split(':').map(Number);
        for (let t = sh * 60 + sm; t + r.slot_minutes <= eh * 60 + em; t += r.slot_minutes) {
          const s = new Date(y, m - 1, d, 0, t), e = new Date(s.getTime() + r.slot_minutes * 6e4);
          if (s > new Date() && !taken.some(a => new Date(a.starts_at) < e && new Date(a.ends_at) > s)) out.push(s.toISOString());
        }
      }
      return out.sort();
    },
    async book({ slug, doctorId, startsAt, name, phone, typeId }) {
      const free = await this.freeSlots(doctorId, localDate(new Date(startsAt)));
      if (!free.includes(startsAt)) throw new Error('هذا الوقت لم يعد متاحاً، اختر وقتاً آخر');
      mem.patients = mem.patients || []; mem.appointments = mem.appointments || [];
      let p = mem.patients.find(x => x.phone === phone.replace(/\s/g, ''));
      const first = !p;
      if (!p) { p = { id: rid(), full_name: name.trim(), phone: phone.replace(/\s/g, '') }; mem.patients.push(p); }
      const t = (mem.types || []).find(x => x.id === typeId);
      const mins = t ? t.minutes : ((mem.availability || [])[0] || {}).slot_minutes || 30;
      const a = { id: rid(), patient_id: p.id, type_id: typeId || null, starts_at: startsAt, ends_at: new Date(new Date(startsAt).getTime() + mins * 6e4).toISOString(), status: 'booked', source: 'qr', public_token: rid() };
      mem.appointments.push(a); save(mem);
      return { appointment_id: a.id, token: a.public_token, first_visit: first };
    },
    // ----- الاستبيان وملف المريض (تجريبي) -----
    async intakeInfo(token) {
      const a = (mem.appointments || []).find(x => x.public_token === token); if (!a) return null;
      const p = (mem.patients || []).find(x => x.id === a.patient_id) || {};
      const intakes = mem.intakes || [];
      return { org: mem.org.name, patient_first_name: (p.full_name || '').split(' ')[0], starts_at: a.starts_at, doctor: mem.org.me.display_name,
        specialty: (mem.org.departments[0] || {}).specialty, first_visit: !intakes.some(i => i.patient_id === p.id),
        already_done: intakes.some(i => i.appointment_id === a.id), open: ['booked', 'arrived'].includes(a.status) };
    },
    async submitIntake(token, answers) {
      const a = (mem.appointments || []).find(x => x.public_token === token);
      if (!a || !['booked', 'arrived'].includes(a.status)) throw new Error('الرابط غير صالح أو منتهي');
      mem.intakes = mem.intakes || [];
      const kind = mem.intakes.some(i => i.patient_id === a.patient_id) ? 'followup' : 'first';
      mem.intakes.push({ id: rid(), patient_id: a.patient_id, appointment_id: a.id, kind, answers, created_at: new Date().toISOString() });
      a.status = 'ready'; save(mem);
    },
    async listPatients(q) {
      q = (q || '').trim();
      return (mem.patients || []).map((p, i) => ({ ...p, file_no: p.file_no || i + 1 }))
        .filter(p => !q || p.full_name.includes(q) || p.phone.includes(q) || String(p.file_no) === q).reverse();
    },
    async getPatient(id) {
      const ps = await this.listPatients(''); const p = ps.find(x => x.id === id); if (!p) return null;
      const by = (arr) => (arr || []).filter(x => x.patient_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at));
      return { patient: p, intakes: by(mem.intakes), notes: by(mem.notes), files: by(mem.files).map(f => ({ ...f, url: f.data })),
        appointments: (mem.appointments || []).filter(a => a.patient_id === id).sort((a, b) => b.starts_at.localeCompare(a.starts_at)) };
    },
    async addNote(patientId, n) { mem.notes = mem.notes || []; mem.notes.push({ id: rid(), patient_id: patientId, ...n, created_at: new Date().toISOString() }); save(mem); },
    async uploadFile(patientId, blob, meta) {
      const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
      mem.files = mem.files || []; mem.files.push({ id: rid(), patient_id: patientId, kind: meta.kind, label: meta.label, tooth: meta.tooth, mime: blob.type, data, created_at: new Date().toISOString() });
      try { save(mem); localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { mem.files.pop(); throw new Error('مساحة الوضع التجريبي ممتلئة'); }
    }
  };

  // ---------- Supabase ----------
  let sb = null;
  async function client() {
    if (sb) return sb;
    if (!window.supabase) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        s.onload = res; s.onerror = rej; document.head.appendChild(s);
      });
    }
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    return sb;
  }

  const Supa = {
    isDemo: false,
    async session() { const c = await client(); const { data } = await c.auth.getSession(); return data.session ? data.session.user : null; },
    async sendCode(email) { const c = await client(); const { error } = await c.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.href.split('#')[0].split('?')[0] } }); if (error) throw error; },
    async onAuth(cb) { const c = await client(); c.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN') cb(); }); },
    async verifyCode(email, code) { const c = await client(); const { data, error } = await c.auth.verifyOtp({ email, token: String(code).trim(), type: 'email' }); if (error) throw new Error('code'); return data.user; },
    async signOut() { const c = await client(); await c.auth.signOut(); },
    async myOrg() {
      const c = await client();
      const { data: u } = await c.auth.getUser(); if (!u.user) return null;
      const { data: m } = await c.from('org_members').select('roles, display_name, org_id').eq('user_id', u.user.id).limit(1).maybeSingle();
      if (!m) return null;
      const { data: org } = await c.from('organizations').select('*').eq('id', m.org_id).single();
      const { data: deps } = await c.from('departments').select('id, specialty').eq('org_id', m.org_id);
      return { ...org, departments: deps || [], me: { user_id: u.user.id, display_name: m.display_name, roles: m.roles } };
    },
    async createOrganization({ kind, name, specialties, displayName, country, city, license }) {
      const c = await client();
      const { error } = await c.rpc('create_organization', {
        p_kind: kind, p_name: name, p_specialties: specialties, p_display_name: displayName,
        p_country: country || null, p_city: city || null, p_license: license || null
      });
      if (error) throw new Error(error.message);
      return this.myOrg();
    },
    async resetAll() {},
    // ----- المواعيد -----
    async _me() { const c = await client(); const { data } = await c.auth.getUser(); if (!data.user) throw new Error('auth'); const org = await this.myOrg(); return { c, uid: data.user.id, org }; },
    async getAvailability() { const { c, uid } = await this._me(); const { data, error } = await c.from('availability').select('weekday,start_time,end_time,slot_minutes').eq('doctor_id', uid).order('weekday').order('start_time'); if (error) throw error; return (data || []).map(r => ({ ...r, start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5) })); },
    async saveAvailability(rows) {
      const { c, uid, org } = await this._me();
      let r = await c.from('availability').delete().eq('doctor_id', uid); if (r.error) throw r.error;
      if (rows.length) { r = await c.from('availability').insert(rows.map(x => ({ ...x, org_id: org.id, doctor_id: uid }))); if (r.error) throw r.error; }
    },
    async getTypes() { const { c, org } = await this._me(); const { data, error } = await c.from('appointment_types').select('id,name,minutes').eq('org_id', org.id).order('minutes'); if (error) throw error; return data || []; },
    async saveTypes(list) {
      const { c, org } = await this._me();
      const keep = list.filter(t => t.id).map(t => t.id);
      const old = await this.getTypes();
      const del = old.filter(t => !keep.includes(t.id)).map(t => t.id);
      if (del.length) { const r = await c.from('appointment_types').delete().in('id', del); if (r.error) throw r.error; }
      for (const t of list) {
        const row = { name: t.name, minutes: +t.minutes, org_id: org.id, department_id: (org.departments[0] || {}).id || null, public: true };
        const r = t.id ? await c.from('appointment_types').update(row).eq('id', t.id) : await c.from('appointment_types').insert(row);
        if (r.error) throw r.error;
      }
      return this.getTypes();
    },
    async listAppointments(fromIso, toIso) {
      const { c, org } = await this._me();
      const { data, error } = await c.from('appointments').select('id,patient_id,public_token,starts_at,ends_at,status,source,patients(full_name,phone),appointment_types(name)')
        .eq('org_id', org.id).gte('starts_at', fromIso).lt('starts_at', toIso).order('starts_at');
      if (error) throw error; return data || [];
    },
    async setAppointmentStatus(id, status) { const c = await client(); const { error } = await c.from('appointments').update({ status }).eq('id', id); if (error) throw error; },
    async bookingInfo(slug) { const c = await client(); const { data, error } = await c.rpc('public_booking_info', { p_slug: slug }); if (error) throw error; return data; },
    async freeSlots(doctorId, dateStr) { const c = await client(); const { data, error } = await c.rpc('public_free_slots', { p_doctor: doctorId, p_date: dateStr }); if (error) throw error; return (data || []).map(x => new Date(x).toISOString()).sort(); },
    async book({ slug, doctorId, startsAt, name, phone, typeId }) {
      const c = await client();
      const { data, error } = await c.rpc('public_book', { p_slug: slug, p_doctor: doctorId, p_starts_at: startsAt, p_full_name: name, p_phone: phone, p_type: typeId || null });
      if (error) throw new Error(error.message); return data;
    },
    // ----- الاستبيان وملف المريض -----
    async intakeInfo(token) { const c = await client(); const { data, error } = await c.rpc('public_intake_info', { p_token: token }); if (error) throw error; return data; },
    async submitIntake(token, answers) { const c = await client(); const { error } = await c.rpc('public_submit_intake', { p_token: token, p_answers: answers }); if (error) throw new Error(error.message); },
    async listPatients(q) {
      const { c, org } = await this._me();
      let qy = c.from('patients').select('id,file_no,full_name,phone,birth_year,sex,created_at').eq('org_id', org.id).order('created_at', { ascending: false }).limit(50);
      q = (q || '').trim().replace(/[,()%]/g, '');
      if (q) qy = /^\d+$/.test(q) && q.length < 7 ? qy.or(`file_no.eq.${q},phone.ilike.%${q}%`) : qy.or(`full_name.ilike.%${q}%,phone.ilike.%${q}%`);
      const { data, error } = await qy; if (error) throw error; return data || [];
    },
    async getPatient(id) {
      const c = await client();
      const [p, i, n, f, a] = await Promise.all([
        c.from('patients').select('*').eq('id', id).maybeSingle(),
        c.from('intake_responses').select('*').eq('patient_id', id).order('created_at', { ascending: false }),
        c.from('visit_notes').select('*').eq('patient_id', id).order('created_at', { ascending: false }),
        c.from('patient_files').select('*').eq('patient_id', id).order('created_at', { ascending: false }),
        c.from('appointments').select('id,starts_at,status,appointment_types(name)').eq('patient_id', id).order('starts_at', { ascending: false })
      ]);
      if (p.error) throw p.error; if (!p.data) return null;
      const files = f.data || [];
      if (files.length) {
        const { data: urls } = await c.storage.from('patient-files').createSignedUrls(files.map(x => x.storage_path), 3600);
        (urls || []).forEach((u, k) => { files[k].url = u.signedUrl; });
      }
      return { patient: p.data, intakes: i.data || [], notes: n.data || [], files, appointments: a.data || [] };
    },
    async addNote(patientId, n) {
      const { c, uid, org } = await this._me();
      const { error } = await c.from('visit_notes').insert({ ...n, patient_id: patientId, org_id: org.id, doctor_id: uid });
      if (error) throw new Error(error.message);
    },
    async uploadFile(patientId, blob, meta) {
      const { c, uid, org } = await this._me();
      const ext = (blob.type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '');
      const path = `${org.id}/${patientId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await c.storage.from('patient-files').upload(path, blob, { contentType: blob.type, upsert: false });
      if (up.error) throw new Error(up.error.message);
      const { error } = await c.from('patient_files').insert({ org_id: org.id, patient_id: patientId, storage_path: path, kind: meta.kind, label: meta.label || null, tooth: meta.tooth || null, uploaded_by: uid });
      if (error) throw new Error(error.message);
    }
  };

  window.RafiqStore = Object.assign(isDemo ? Demo : Supa, { SPECIALTY_CODES, localDate });
})();
