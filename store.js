// طبقة البيانات: نفس الواجهة للوضع التجريبي (على الجهاز) ولـ Supabase
(function () {
  const SPECIALTY_CODES = ['dental','dermatology','internal','pediatrics','obgyn','ophthalmology','ent','orthopedics','psychiatry','nutrition','physio','general','family','lab','radiology','cardiology','surgery','urology','neurology','cosmetic','pharmacy','emergency','other'];
  const cfg = window.RAFIQ_CONFIG || {};
  const isDemo = !(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);

  const localDate = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  const DEMO_CONSENTS_EN = [['Tooth extraction', 'I confirm that the dentist explained the condition of the tooth, that the recommended treatment is extraction, the alternatives, and possible complications such as pain, swelling, bleeding, dry socket and numbness.']];
  const DEMO_CONSENTS = [["خلع سن", "أقرّ بأن الطبيب شرح لي حالة السن المذكور وأن العلاج المقترح هو خلعه، والبدائل، والمضاعفات المحتملة مثل الألم والتورم والنزيف والسنخ الجاف والتنميل."], ["زراعة سن", "أقرّ بأن الطبيب شرح لي مراحل الزراعة والبدائل والمضاعفات المحتملة ومنها عدم التحام الزرعة، وأن النجاح يعتمد على التزامي بالنظافة والمتابعة."], ["علاج عصب", "أقرّ بأن الطبيب شرح لي علاج العصب والبدائل والمضاعفات المحتملة، وأوصاني بتغطية السن بتاج عند الحاجة."]];
  const DEMO_CASES = [["زراعة سن", [["زراعة الدعامة", 0], ["فك الخياطة ومتابعة الجرح", 10], ["فترة الالتحام", 11], ["تركيب مشكّل اللثة", 90], ["أخذ المقاسات", 104], ["تركيب التاج النهائي", 118]]], ["علاج عصب وتاج", [["فتح العصب وتنظيف القنوات", 0], ["حشو القنوات", 7], ["تجهيز السن وأخذ المقاس", 14], ["تركيب التاج", 28]]]];

  // نفس منطق norm_phone_cc في قاعدة البيانات: أرقام دولية (مفتاح الدولة + الرقم)
  function normPhone(p, cc) {
    const C = ((window.RAFIQ_I18N || {}).ar || {}).countries || {};
    const dial = (C[cc || 'SA'] || C.SA || ['', '966'])[1];
    const raw = String(p || ''); let d = raw.replace(/\D/g, '');
    if (/^\s*\+/.test(raw)) return d;
    if (d.startsWith('00')) return d.slice(2);
    if (d.startsWith(dial) && d.length >= dial.length + 8) return d;
    if (d.startsWith('0')) return dial + d.slice(1);
    if (d.length >= 7 && d.length <= 10) return dial + d;
    return d;
  }

  // v72: الجوال حسب دولة المنشأة (لا افتراض للسعودية)
  const TZ_CC = { 'Asia/Riyadh': 'SA', 'Africa/Cairo': 'EG', 'Asia/Dubai': 'AE', 'Asia/Kuwait': 'KW', 'Asia/Qatar': 'QA', 'Asia/Bahrain': 'BH', 'Asia/Muscat': 'OM', 'Asia/Amman': 'JO', 'Asia/Baghdad': 'IQ', 'Asia/Beirut': 'LB', 'Asia/Damascus': 'SY', 'Asia/Gaza': 'PS', 'Asia/Hebron': 'PS', 'Asia/Aden': 'YE', 'Africa/Khartoum': 'SD', 'Africa/Tripoli': 'LY', 'Africa/Tunis': 'TN', 'Africa/Algiers': 'DZ', 'Africa/Casablanca': 'MA', 'Africa/Nouakchott': 'MR', 'Europe/Istanbul': 'TR', 'Asia/Karachi': 'PK', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Jakarta': 'ID', 'Europe/London': 'GB', 'Europe/Berlin': 'DE', 'Europe/Paris': 'FR' };
  // مثال رقم محلي لكل دولة (للتلميح داخل الحقول فقط)
  const PH_EX = { SA: '05xxxxxxxx', EG: '01xxxxxxxxx', AE: '05xxxxxxxx', KW: 'xxxxxxxx', QA: 'xxxxxxxx', BH: 'xxxxxxxx', OM: '9xxxxxxx', JO: '07xxxxxxxx', IQ: '07xxxxxxxxx', LB: '0x xxxxxx', SY: '09xxxxxxxx', PS: '05xxxxxxxx', YE: '7xxxxxxxx', SD: '09xxxxxxxx', LY: '09xxxxxxxx', TN: 'xxxxxxxx', DZ: '0xxxxxxxxx', MA: '06xxxxxxxx', TR: '05xxxxxxxxx', PK: '03xxxxxxxxx', GB: '07xxxxxxxxx' };
  const PH_SAMPLE = { SA: '0501234567', EG: '01012345678' };
  function guessCC() { try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; if (TZ_CC[z]) return TZ_CC[z]; } catch (e) {} return 'SA'; }
  function curCC() { try { const o = window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org(); if (o && o.country) return String(o.country).toUpperCase(); } catch (e) {} return window.__orgCC || guessCC(); }
  window.RafiqPhone = {
    cc: curCC, guess: guessCC,
    norm: (p, cc) => {
      if (!cc) { let o = null; try { o = window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org(); } catch (e) {}
        const d = String(p || '').replace(/\D/g, '');
        if (!(o && o.country) && !window.__orgCC) { if (/^05\d{8}$/.test(d)) cc = 'SA'; else if (/^01[0125]\d{8}$/.test(d)) cc = 'EG'; } }
      return normPhone(p, cc || curCC());
    },
    ph: (cc) => { cc = cc || curCC(); if (PH_EX[cc]) return PH_EX[cc]; const C = ((window.RAFIQ_I18N || {}).ar || {}).countries || {}; return '+' + ((C[cc] || [])[1] || '') + ' …'; },
    sample: (cc) => PH_SAMPLE[cc || curCC()] || ('+' + ((((window.RAFIQ_I18N || {}).ar || {}).countries || {})[cc || curCC()] || ['', '1'])[1] + '1234567')
  };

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
    passkeySupported() { return false; },
    async myOrg() { if (mem.org) mem.org.platform_admin = !!mem.platformAdmin; return mem.user && mem.org && mem.org.owner_id === mem.user.id ? mem.org : null; },
    async createOrganization({ kind, name, specialties, displayName, country, city, license }) {
      if (!mem.user) throw new Error('auth');
      if (mem.org) throw new Error('لديك حساب مسجّل بالفعل');
      if (kind === 'clinic' && specialties.length !== 1) throw new Error('العيادة لها تخصص واحد فقط'); if (specialties.some(x => x === 'other' || (String(x).startsWith('other:') && String(x).slice(6).trim().length < 2))) throw new Error('اكتب اسم التخصص');
      const now = Date.now();
      mem.org = {
        id: rid(), kind, name, country: country || 'SA', city, license_no: license, owner_id: mem.user.id,
        booking_slug: rid(), plan: 'trial', trial_ends_at: new Date(now + 14 * 864e5).toISOString(),
        locked_at: new Date(now).toISOString(),
        departments: specialties.map(s => String(s).startsWith('other:') ? { id: rid(), specialty: 'other', name: s.slice(6).trim(), custom_name: s.slice(6).trim() } : { id: rid(), specialty: s }),
        me: { user_id: mem.user.id, display_name: displayName, roles: kind === 'clinic' ? ['admin','doctor'] : ['admin'] }
      };
      mem.org.me.booking_slug = mem.org.booking_slug; if (kind === 'clinic') mem.org.me.department_id = mem.org.departments[0].id;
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
    async approveAppointment(id, minutes) { const a = (mem.appointments || []).find(x => x.id === id); if (a) { a.status = 'booked'; a.ends_at = new Date(new Date(a.starts_at).getTime() + minutes * 6e4).toISOString(); save(mem); } },
    async setBookingApproval(on) { mem.org.booking_approval = !!on; save(mem); },
    async bookingInfo(slug) {
      const o = mem.org; if (!o || o.booking_slug !== slug) return null;
      return { org: { id: o.id, name: o.name, city: o.city, kind: o.kind },
        departments: o.departments.map(d => ({ id: d.id, specialty: d.specialty, name: d.custom_name || d.name })),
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
    async book({ slug, doctorId, startsAt, name, phone, typeId, _staff, marketing }) {
      const free = await this.freeSlots(doctorId, localDate(new Date(startsAt)));
      if (!free.includes(startsAt)) throw new Error('هذا الوقت لم يعد متاحاً، اختر وقتاً آخر');
      mem.patients = mem.patients || []; mem.appointments = mem.appointments || [];
      const ph = normPhone(phone, mem.org.country);
      let p = mem.patients.find(x => x.phone === ph);
      const first = !p;
      if (!p) { p = { id: rid(), full_name: name.trim(), phone: ph, created_at: new Date().toISOString() }; mem.patients.push(p); }
      else if (!_staff && p.blocked_at) throw new Error('تعذّر الحجز عبر الإنترنت، يرجى التواصل مع العيادة');
      else if (!_staff && mem.appointments.filter(a => a.patient_id === p.id && new Date(a.starts_at) > new Date() && ['booked', 'arrived', 'ready'].includes(a.status)).length >= 3) throw new Error('لديك ٣ مواعيد قادمة بالفعل. للمزيد تواصل مع العيادة');
      const t = (mem.types || []).find(x => x.id === typeId);
      const mins = t ? t.minutes : ((mem.availability || [])[0] || {}).slot_minutes || 30;
      const a = { id: rid(), patient_id: p.id, type_id: typeId || null, starts_at: startsAt, ends_at: new Date(new Date(startsAt).getTime() + mins * 6e4).toISOString(), status: !_staff && mem.org.booking_approval ? 'pending' : 'booked', source: _staff ? 'staff' : 'qr', doctor_id: doctorId, public_token: rid(), booked_name: name.trim() };
      mem.appointments.push(a);
      if (marketing && !(mem.marketing || []).some(m => m.phone === ph && !m.withdrawn_at)) (mem.marketing = mem.marketing || []).push({ phone: ph, name: name.trim(), country: mem.org.country, granted_at: new Date().toISOString(), source: 'booking' });
      save(mem);
      return { appointment_id: a.id, token: a.public_token, first_visit: first };
    },
    // ----- الاستبيان وملف المريض (تجريبي) -----
    async intakeInfo(token) {
      const a = (mem.appointments || []).find(x => x.public_token === token); if (!a) return null;
      const p = (mem.patients || []).find(x => x.id === a.patient_id) || {};
      const intakes = mem.intakes || [];
      return { org: mem.org.name, patient_first_name: (a.booked_name || p.full_name || '').split(' ')[0], starts_at: a.starts_at, doctor: mem.org.me.display_name,
        specialty: (mem.org.departments[0] || {}).specialty, first_visit: !intakes.some(i => i.patient_id === p.id),
        already_done: intakes.some(i => i.appointment_id === a.id), open: ['booked', 'arrived'].includes(a.status) };
    },
    async intakeInfoP(ptoken) {
      const p = (mem.patients || []).find(x => x.intake_token === ptoken); if (!p || !mem.org) return null;
      const intakes = mem.intakes || [];
      return { org: mem.org.name, patient_first_name: (p.full_name || '').split(' ')[0], starts_at: null, doctor: null, specialty: (mem.org.departments[0] || {}).specialty,
        first_visit: !intakes.some(i => i.patient_id === p.id), already_done: false, open: true };
    },
    async submitIntakeP(ptoken, answers) {
      const p = (mem.patients || []).find(x => x.intake_token === ptoken); if (!p) throw new Error('الرابط غير صالح أو منتهي');
      mem.intakes = mem.intakes || [];
      mem.intakes.push({ id: rid(), org_id: mem.org.id, patient_id: p.id, appointment_id: null, kind: mem.intakes.some(i => i.patient_id === p.id) ? 'followup' : 'first', answers, created_at: new Date().toISOString() });
      save(mem);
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
        .filter(p => !q || p.full_name.includes(q) || p.phone.includes(/^\d{7,}$/.test(q) ? q.replace(/^0+/, '') : q) || String(p.file_no) === q || (p.legacy_no && String(p.legacy_no).includes(q)) || (mem.extras || []).some(x => x.patient_id === p.id && x.value.includes(q))).reverse();
    },
    async getPatient(id) {
      const ps = await this.listPatients(''); const p = ps.find(x => x.id === id); if (!p) return null;
      const by = (arr) => (arr || []).filter(x => x.patient_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at));
      return { patient: p, intakes: by(mem.intakes), notes: by(mem.notes), files: by(mem.files).map(f => ({ ...f, url: f.data })),
        appointments: (mem.appointments || []).filter(a => a.patient_id === id).sort((a, b) => b.starts_at.localeCompare(a.starts_at)),
        consents: by(mem.consents), cases: by(mem.cases).map(c => ({ ...c, case_steps: c.case_steps.slice().sort((a, b) => a.position - b.position) })) };
    },
    async listApptNotes(ids) { const m = mem.anotes || {}; const o = {}; (ids || []).forEach(i => { if (m[i]) o[i] = m[i]; }); return o; },
    async saveApptNote(apptId, note) { mem.anotes = mem.anotes || {}; note = String(note || '').trim().slice(0, 2000); if (note) mem.anotes[apptId] = note; else delete mem.anotes[apptId]; save(mem); },
    async listExtras(patientId) { return (mem.extras || []).filter(x => x.patient_id === patientId); },
    async addExtra(patientId, label, value) {
      label = String(label || '').trim(); value = String(value || '').trim();
      if (!label || !value) throw new Error('extra_empty');
      mem.extras = mem.extras || [];
      if (mem.extras.filter(x => x.patient_id === patientId).length >= 20) throw new Error('extra_limit');
      mem.extras.push({ id: rid(), patient_id: patientId, label: label.slice(0, 60), value: value.slice(0, 500), created_at: new Date().toISOString() }); save(mem);
    },
    async delExtra(id) { mem.extras = (mem.extras || []).filter(x => x.id !== id); save(mem); },
    async addNote(patientId, n) { mem.notes = mem.notes || []; mem.notes.push({ id: rid(), patient_id: patientId, ...n, created_at: new Date().toISOString() }); save(mem); },
    async uploadFile(patientId, blob, meta) {
      const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
      mem.files = mem.files || []; mem.files.push({ id: rid(), patient_id: patientId, kind: meta.kind, label: meta.label, tooth: meta.tooth, mime: blob.type, data, created_at: new Date().toISOString() });
      try { save(mem); localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { mem.files.pop(); throw new Error('مساحة الوضع التجريبي ممتلئة'); }
    },
    async deleteFile(id) { mem.files = (mem.files || []).filter(x => x.id !== id); save(mem); },
    // ----- الإقرارات وتتبع الحالة (تجريبي) -----
    async listConsentTemplates() { return DEMO_CONSENTS.map((x, i) => ({ id: 'ct' + i, procedure_name: x[0], body: x[1], lang: 'ar' })).concat(DEMO_CONSENTS_EN.map((x, i) => ({ id: 'cte' + i, procedure_name: x[0], body: x[1], lang: 'en' }))); },
    async listCaseTemplates() { return DEMO_CASES.map((x, i) => ({ id: 'cs' + i, name: x[0], steps: x[1].map(([title, offset_days]) => ({ title, offset_days })) })); },
    async createConsent(patientId, c) {
      mem.consents = mem.consents || [];
      const row = { id: rid(), patient_id: patientId, procedure_name: c.procedure_name, body_snapshot: c.body, tooth: c.tooth || null, lang: c.lang === 'en' ? 'en' : 'ar', doc_no: 'CN-' + new Date().getFullYear() + '-' + rid().slice(0, 6).toUpperCase(), sign_token: rid() + rid(), signed_at: null, created_at: new Date().toISOString(), sign_attempts: 0, sign_expires_at: new Date(Date.now() + 7 * 864e5).toISOString() };
      mem.consents.push(row); save(mem); return row;
    },
    async getConsent(id) {
      const c = (mem.consents || []).find(x => x.id === id); if (!c) return null;
      const p = (mem.patients || []).find(x => x.id === c.patient_id) || {};
      return { ...c, patient: p, org: { name: mem.org.name, city: mem.org.city }, doctor: mem.org.me.display_name };
    },
    async consentInfo(token) {
      const c = (mem.consents || []).find(x => x.sign_token === token); if (!c) return null;
      const p = (mem.patients || []).find(x => x.id === c.patient_id) || {};
      return { org: mem.org.name, doctor: mem.org.me.display_name, patient_first_name: (p.full_name || '').split(' ')[0], procedure: c.procedure_name, tooth: c.tooth, body: c.body_snapshot, doc_no: c.doc_no, signed: !!c.signed_at, signed_at: c.signed_at, open: !c.signed_at && !(c.sign_expires_at && new Date(c.sign_expires_at) < new Date()) };
    },
    async signConsent(token, { signature, name, last4, ack }) {
      const c = (mem.consents || []).find(x => x.sign_token === token);
      if (!c || c.signed_at) throw new Error('رابط التوقيع غير صالح أو منتهي');
      if (c.sign_expires_at && new Date(c.sign_expires_at) < new Date()) throw new Error('رابط التوقيع غير صالح أو منتهي');
      if (c.sign_attempts >= 5) throw new Error('تم إيقاف الرابط بعد محاولات خاطئة، اطلب رابطاً جديداً من العيادة');
      const p = (mem.patients || []).find(x => x.id === c.patient_id) || {};
      if (String(p.phone || '').replace(/\D/g, '').slice(-4) !== String(last4).replace(/\D/g, '')) { c.sign_attempts++; save(mem); throw new Error('آخر ٤ أرقام من الجوال غير صحيحة'); }
      Object.assign(c, { signature_data: signature, signer_name: name, ack, signed_at: new Date().toISOString(), verified_method: 'link_phone', signer_phone: '••••' + String(p.phone).slice(-4) });
      save(mem); return { doc_no: c.doc_no, signed_at: c.signed_at };
    },
    async renewConsentLink(id) { const c = (mem.consents || []).find(x => x.id === id); Object.assign(c, { sign_expires_at: new Date(Date.now() + 7 * 864e5).toISOString(), sign_attempts: 0 }); save(mem); },
    async createCase(patientId, { title, tooth, steps, shared }) {
      mem.cases = mem.cases || []; const today = Date.now();
      const cs = { id: rid(), patient_id: patientId, title, tooth: tooth || null, shared_with_patient: !!shared, status: 'active', created_at: new Date().toISOString(),
        case_steps: steps.map((st, i) => ({ id: rid(), position: i + 1, title: st.title, kind: 'step', status: 'pending', due_date: st.offset_days != null ? new Date(today + st.offset_days * 864e5).toISOString().slice(0, 10) : null, note: null })) };
      mem.cases.push(cs); save(mem); return cs;
    },
    async setStepStatus(caseId, stepId, done) { const cs = (mem.cases || []).find(c => c.id === caseId); const st = cs && cs.case_steps.find(x => x.id === stepId); if (st) { st.status = done ? 'done' : 'pending'; st.done_at = done ? new Date().toISOString() : null; save(mem); } },
    async addCaseStep(caseId, { title, kind, position, note }) { const cs = (mem.cases || []).find(c => c.id === caseId); cs.case_steps.push({ id: rid(), position, title, kind, status: kind === 'event' ? 'done' : 'pending', note: note || null, done_at: kind === 'event' ? new Date().toISOString() : null }); save(mem); },
    async updateCase(caseId, patch) { const cs = (mem.cases || []).find(c => c.id === caseId); Object.assign(cs, patch); save(mem); },
    // ----- فريق العمل (تجريبي: مستخدم واحد، الدعوات تُحفظ ولا يمكن قبولها هنا) -----
    async listMembers() { const o = mem.org; return [{ user_id: o.me.user_id, display_name: o.me.display_name, roles: o.me.roles, department_id: o.me.department_id || null, active: true, booking_slug: o.booking_slug, is_owner: true, commission_pct: o.me.commission_pct == null ? null : o.me.commission_pct }].concat(mem.members || []); },
    async listDoctors() { return (await this.listMembers()).filter(m => m.active && m.roles.includes('doctor')); },
    async updateMember(userId, patch) {
      const o = mem.org;
      if (userId === o.me.user_id) { if (patch.active === false) throw new Error('لا يمكن إيقاف مالك الحساب'); if (patch.roles) { if (o.kind === 'complex' && patch.roles.includes('doctor') && !(patch.department_id || o.me.department_id)) throw new Error('اختر قسم الطبيب'); o.me.roles = patch.roles; } if ('department_id' in patch) o.me.department_id = patch.department_id; save(mem); return; }
      const m = (mem.members || []).find(x => x.user_id === userId); if (m) { Object.assign(m, patch); save(mem); }
    },
    async listInvites() { const now = new Date().toISOString(); return (mem.invites || []).filter(i => !i.revoked && !i.used_at && i.expires_at > now); },
    async createInvite({ role, department_id }) {
      if (mem.org.kind === 'clinic' && role === 'doctor') throw new Error('العيادة الفردية لطبيب واحد؛ لإضافة أطباء يلزم حساب مجمّع');
      if (mem.org.kind === 'complex' && role === 'doctor' && !department_id) throw new Error('اختر قسم الطبيب');
      const inv = { id: rid(), token: rid() + rid(), role, department_id: role === 'doctor' ? department_id : null, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 7 * 864e5).toISOString(), revoked: false, used_at: null };
      (mem.invites = mem.invites || []).push(inv); save(mem); return inv;
    },
    async revokeInvite(id) { const i = (mem.invites || []).find(x => x.id === id); if (i) { i.revoked = true; save(mem); } },
    async inviteInfo(token) { const i = (mem.invites || []).find(x => x.token === token); if (!i || !mem.org) return null; const d = (mem.org.departments || []).find(x => x.id === i.department_id); return { org: mem.org.name, kind: mem.org.kind, role: i.role, department: d ? d.specialty : null, valid: !i.revoked && !i.used_at && i.expires_at > new Date().toISOString() }; },
    async acceptInvite() { throw new Error('الانضمام بالدعوة يعمل في النسخة الحقيقية فقط'); },
    async staffWalkin({ doctorId, name, phone, typeId }) { return this._demoWalkin(doctorId, name, phone, typeId); },
    async walkinJoin({ doctorId, name, phone, typeId }) { return this._demoWalkin(doctorId, name, phone, typeId); },
    async setWalkin(orgId, enabled, max, assign) { mem.org.walkin_enabled = !!enabled; mem.org.walkin_max = max; if (assign) mem.org.walkin_assign = assign; save(mem); },
    async setOrgModules(orgId, mods) { mem.org.modules = mods.slice(); save(mem); },
    async teamNotes(pid) { return (mem.teamNotes || []).filter(n => n.patient_id === pid).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async addTeamNote(orgId, pid, body) {
      const r = mem.org.me.roles || [], role = ['doctor', 'nurse', 'reception', 'admin'].find(x => r.includes(x)) || 'other';
      const n = { id: rid(), org_id: orgId, patient_id: pid, body, author_id: mem.org.me.user_id, author_name: mem.org.me.display_name, author_role: role, created_at: new Date().toISOString() };
      mem.teamNotes = (mem.teamNotes || []).concat([n]); save(mem); return n;
    },
    async delTeamNote(id) { mem.teamNotes = (mem.teamNotes || []).filter(n => n.id !== id); save(mem); },
    async patientClearLegacy(id) { const p = (mem.patients || []).find(x => x.id === id); if (p) { delete p.legacy_no; save(mem); } },
    async patientSetExtra({ patientId, phone, doctorId, legacy, nid, birth, sex, note }) {
      const ps = mem.patients || []; const n = String(phone || '').replace(/\D/g, '').replace(/^0+/, '');
      const p = patientId ? ps.find(x => x.id === patientId) : ps.slice().reverse().find(x => String(x.phone || '').replace(/\D/g, '').replace(/^0+/, '').endsWith(n.slice(-9)));
      if (!p) throw new Error('غير موجود');
      if (legacy) p.legacy_no = String(legacy).trim().slice(0, 40); if (nid) p.national_id = String(nid).replace(/\s/g, ''); if (birth) p.birth_year = +birth; if (sex === 'm' || sex === 'f') p.sex = sex;
      save(mem); if (note) await this.addTeamNote(mem.org.id, p.id, String(note).slice(0, 2000)); return p.id;
    },
    async walkinCfg(slug) { const o = mem.org; if (!o || o.booking_slug !== slug) return null; return { enabled: o.walkin_enabled !== false, assign: o.walkin_assign || 'choose', fixed: false }; },
    async _demoWalkin(doctorId, name, phone, typeId) {
      if (!name || name.trim().length < 2 || String(phone || '').replace(/\D/g, '').length < 8) throw new Error('bad_data');
      if (mem.org.walkin_enabled === false) throw new Error('walkin_off');
      mem.patients = mem.patients || []; mem.appointments = mem.appointments || [];
      const today = new Date().toDateString(), q = mem.appointments.filter(a => a.is_walkin && new Date(a.starts_at).toDateString() === today);
      const waiting = q.filter(x => ['arrived', 'ready'].includes(x.status));
      const ph = normPhone(phone, mem.org.country);
      let p = mem.patients.find(x => x.phone === ph);
      if (!p) { p = { id: rid(), full_name: name.trim(), phone: ph, created_at: new Date().toISOString() }; mem.patients.push(p); }
      const ex = waiting.find(a => a.patient_id === p.id);
      if (ex) return { token: ex.public_token, queue_no: ex.queue_no, ahead: waiting.filter(x => x.queue_no < ex.queue_no).length, again: true };
      const t = (mem.types || []).find(x => x.id === typeId), mins = t ? t.minutes : 15, now = new Date();
      const a = { id: rid(), patient_id: p.id, type_id: t ? t.id : null, starts_at: now.toISOString(), ends_at: new Date(now.getTime() + mins * 6e4).toISOString(), status: 'arrived', source: 'staff', public_token: rid(), is_walkin: true, queue_no: q.length + 1 };
      mem.appointments.push(a); save(mem);
      return { token: a.public_token, queue_no: a.queue_no, ahead: waiting.length };
    },
    async staffBook({ doctorId, startsAt, name, phone, typeId }) { return this.book({ slug: mem.org.booking_slug, doctorId, startsAt, name, phone, typeId, _staff: true }); },
    async portalMarketingStatus(token, dev) { const p = this._pauth(token, dev); return (mem.marketing || []).some(m => m.phone === p.phone && !m.withdrawn_at); },
    async portalMarketing(token, dev, on) {
      const p = this._pauth(token, dev); mem.marketing = mem.marketing || [];
      if (on) { if (!mem.marketing.some(m => m.phone === p.phone && !m.withdrawn_at)) mem.marketing.push({ phone: p.phone, name: p.full_name, country: mem.org.country, granted_at: new Date().toISOString(), source: 'portal' }); }
      else mem.marketing.forEach(m => { if (m.phone === p.phone && !m.withdrawn_at) m.withdrawn_at = new Date().toISOString(); });
      save(mem); return on;
    },
    // ----- مدير المنصة (تجريبي: منشأة واحدة) -----
    async amIPlatformAdmin() { return !!mem.platformAdmin; },
    async adminOverview() {
      const o = mem.org, m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
      const pats = mem.patients || [], aps = mem.appointments || [];
      const docs = (await this.listMembers()).filter(x => x.active && x.roles.includes('doctor')).length;
      const C = ((window.RAFIQ_I18N || {}).ar || {}).countries || {};
      const live = (mem.marketing || []).filter(m => !m.withdrawn_at);
      return {
        totals: { orgs: 1, clinics: o.kind === 'clinic' ? 1 : 0, complexes: o.kind === 'complex' ? 1 : 0, doctors: docs, staff: (await this.listMembers()).length,
          patients: pats.length, patients_month: pats.length, appts_month: aps.filter(a => !a.created_at || new Date(a.created_at) >= m0).length,
          trial_active: o.plan === 'trial' && new Date(o.trial_ends_at) > new Date() ? 1 : 0, trial_ended: o.plan === 'trial' && new Date(o.trial_ends_at) <= new Date() ? 1 : 0,
          paid: ['solo', 'complex'].includes(o.plan) ? 1 : 0, suspended: o.plan === 'suspended' ? 1 : 0, marketing: new Set(live.map(m => m.phone)).size },
        by_region: [{ country: o.country, country_name: (C[o.country] || [o.country])[0], city: o.city || '—', orgs: 1, doctors: docs, patients: pats.length, appts_month: aps.length }],
        orgs: [{ id: o.id, name: o.name, kind: o.kind, country: o.country, city: o.city, plan: o.plan, trial_ends_at: o.trial_ends_at, created_at: o.locked_at, members: 1, doctors: docs, patients: pats.length, appts_month: aps.length, last_activity: o.locked_at, owner_email: (mem.user || {}).email }]
      };
    },
    async adminDeletable() { return []; },
    async adminDeleteAccount() { throw new Error('acc_demo'); },
    async adminUpdateOrg(id, { plan, extendDays }) { const o = mem.org; if (plan) o.plan = plan; if (extendDays) o.trial_ends_at = new Date(Math.max(Date.now(), new Date(o.trial_ends_at).getTime()) + extendDays * 864e5).toISOString(); save(mem); },
    async adminSaveAddon(code, patch) { mem.addons = mem.addons || {}; mem.addons[code] = Object.assign({ code, active: false, trial_sessions: 5, plans: [] }, mem.addons[code] || {}, patch); save(mem); },
    async adminMarketingList() { const seen = new Set(); return (mem.marketing || []).filter(m => !m.withdrawn_at && !seen.has(m.phone) && seen.add(m.phone)); },
    async addonInfo(code) { return Object.assign({ code, active: false, trial_sessions: 5, plans: [] }, (mem.addons || {})[code] || {}); },
    // ----- بوابة المريض (تجريبي) -----
    _pp(id) { const p = (mem.patients || []).find(x => x.id === id); if (p && !p.portal_token) { p.portal_token = rid() + rid(); p.portal_attempts = 0; save(mem); } return p; },
    async portalLink(patientId) { return this._pp(patientId).portal_token; },
    async resetPortalLink(patientId) { const p = this._pp(patientId); p.portal_token = rid() + rid(); p.portal_attempts = 0; mem.portalDevices = (mem.portalDevices || []).filter(d => d.patient_id !== p.id); save(mem); return p.portal_token; },
    async portalLogin(token, last4) {
      const p = (mem.patients || []).find(x => x.portal_token === token); if (!p) throw new Error('الرابط غير صالح. اطلب رابطاً جديداً من العيادة');
      if (p.portal_attempts >= 5) throw new Error('تم إيقاف الرابط بعد محاولات خاطئة، اطلب رابطاً جديداً من العيادة');
      if (String(p.phone).replace(/\D/g, '').slice(-4) !== String(last4).replace(/\D/g, '')) { p.portal_attempts++; save(mem); throw new Error('آخر ٤ أرقام من الجوال غير صحيحة'); }
      p.portal_attempts = 0; const k = rid() + rid(); (mem.portalDevices = mem.portalDevices || []).push({ patient_id: p.id, device_key: k }); save(mem); return k;
    },
    _pauth(token, dev) { const p = (mem.patients || []).find(x => x.portal_token === token); if (!p || !(mem.portalDevices || []).some(d => d.patient_id === p.id && d.device_key === dev)) throw new Error('portal_auth'); return p; },
    async portalData(token, dev) {
      const p = this._pauth(token, dev), now = Date.now(), doc = mem.org.me.display_name;
      const typ = (id) => ((mem.types || []).find(t => t.id === id) || {}).name || null;
      const ix = mem.intakes || [];
      return {
        patient: { first_name: p.full_name.split(' ')[0], file_no: p.file_no },
        org: { name: mem.org.name, city: mem.org.city, booking_slug: mem.org.booking_slug },
        appointments: (mem.appointments || []).filter(a => a.patient_id === p.id && a.status !== 'cancelled').sort((a, b) => a.starts_at.localeCompare(b.starts_at))
          .map(a => ({ starts_at: a.starts_at, status: a.status, type: typ(a.type_id), doctor: doc, intake_done: ix.some(i => i.appointment_id === a.id),
            intake_token: new Date(a.starts_at).getTime() > now - 3 * 36e5 && ['booked', 'arrived'].includes(a.status) ? a.public_token : null })),
        notes: (mem.notes || []).filter(n => n.patient_id === p.id && n.share_with_patient && (n.note_for_patient || n.next_session_note))
          .sort((a, b) => b.created_at.localeCompare(a.created_at)).map(n => ({ created_at: n.created_at, note: n.note_for_patient || null, next: n.next_session_note || null, doctor: doc })),
        cases: (mem.cases || []).filter(c => c.patient_id === p.id && c.shared_with_patient).map(c => ({ title: c.title, tooth: c.tooth, status: c.status,
          steps: c.case_steps.slice().sort((a, b) => a.position - b.position).map(s => ({ title: s.title, kind: s.kind, status: s.status, due_date: s.due_date, done_at: s.done_at, note: s.note })) })),
        consents: (mem.consents || []).filter(c => c.patient_id === p.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
          .map(c => ({ id: c.id, procedure: c.procedure_name, tooth: c.tooth, doc_no: c.doc_no, signed_at: c.signed_at, created_at: c.created_at, sign_token: c.signed_at ? null : c.sign_token }))
      };
    },
    async portalConsent(token, dev, id) { const p = this._pauth(token, dev); const c = (mem.consents || []).find(x => x.id === id && x.patient_id === p.id && x.signed_at); return c ? this.getConsent(id) : null; },
    async portalLogout() {}
  };

  // ---------- Supabase ----------
  let sb = null, sbP = null;
  // v44: وعد واحد مشترك حتى لا تُحمَّل المكتبة أو يُنشأ العميل مرتين عند تزامن الطلبات الأولى
  function client() {
    if (sb) return Promise.resolve(sb);
    if (!sbP) sbP = (async () => {
      if (!window.supabase) {
        // إصدار مثبّت مع تحقق من سلامة الملف، ومصدر بديل إذا تعذّر الأول
        const load = (src) => new Promise((res, rej) => {
          const s = document.createElement('script');
          s.src = src; s.integrity = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV'; s.crossOrigin = 'anonymous';
          s.onload = res; s.onerror = rej; document.head.appendChild(s);
        });
        await load('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js').catch(() => load('https://unpkg.com/@supabase/supabase-js@2.120.0/dist/umd/supabase.js'));
      }
      sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { experimental: { passkey: true } } });
      return sb;
    })().catch((e) => { sbP = null; throw e; });
    return sbP;
  }

  const Supa = {
    isDemo: false,
    async session() { const c = await client(); const { data } = await c.auth.getSession(); return data.session ? data.session.user : null; },
    async sendCode(email) { const c = await client(); const { error } = await c.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.href.split('#')[0].split('?')[0] } }); if (error) throw error; },
    async onAuth(cb) { const c = await client(); c.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN') cb(); }); },
    async verifyCode(email, code) { const c = await client(); const { data, error } = await c.auth.verifyOtp({ email, token: String(code).trim(), type: 'email' }); if (error) throw new Error('code'); return data.user; },
    async signOut() { const c = await client(); await c.auth.signOut(); },
    // v27: الدخول بالبصمة / Face ID (Passkeys) — الرمز عبر البريد يبقى طريقة احتياطية
    passkeySupported() { return !!(window.PublicKeyCredential && navigator.credentials && location.hostname.endsWith('smartclinichq.com')); },
    async passkeySignIn() { const c = await client(); if (!c.auth.signInWithPasskey) throw new Error('pk'); const { data, error } = await c.auth.signInWithPasskey(); if (error) throw new Error('pk'); return data.user; },
    async passkeyRegister() { const c = await client(); if (!c.auth.registerPasskey) throw new Error('pk'); const { error } = await c.auth.registerPasskey(); if (error) throw new Error('pk'); return true; },
    async passkeyList() { const c = await client(); if (!c.auth.passkey || !c.auth.passkey.list) return []; const { data } = await c.auth.passkey.list(); return data || []; },
    async passkeyDelete(id) { const c = await client(); const { error } = await c.auth.passkey.delete({ passkeyId: id }); if (error) throw new Error('pk'); return true; },
    async myOrg() {
      const c = await client();
      const { data: u } = await c.auth.getUser(); if (!u.user) return null;
      const { data: m } = await c.from('org_members').select('roles, display_name, org_id, department_id, booking_slug, active, wa_number').eq('user_id', u.user.id).order('active', { ascending: false }).limit(1).maybeSingle();
      if (!m) return null;
      if (!m.active) return { inactive: true };
      const { data: org } = await c.from('organizations').select('*').eq('id', m.org_id).single();
      const { data: deps } = await c.from('departments').select('id, specialty, name, custom_name').order('created_at').eq('org_id', m.org_id);
      return { ...org, departments: deps || [], me: { user_id: u.user.id, display_name: m.display_name, roles: m.roles, department_id: m.department_id, booking_slug: m.booking_slug, wa_number: m.wa_number || null }, platform_admin: await this.amIPlatformAdmin() };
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
      const { data, error } = await c.from('appointments').select('id,patient_id,doctor_id,public_token,starts_at,ends_at,status,source,booked_name,confirmed_at,reminded_at,cancelled_by_patient,review_requested_at,room,room_ready_at,called_at,is_walkin,queue_no,patients(full_name,phone,phone2,phone2_label,blocked_at),appointment_types(name)')
        .eq('org_id', org.id).gte('starts_at', fromIso).lt('starts_at', toIso).order('starts_at');
      if (error) throw error; return data || [];
    },
    async setAppointmentStatus(id, status) { const c = await client(); const { error } = await c.from('appointments').update({ status }).eq('id', id); if (error) throw error; },
    async approveAppointment(id, minutes) {
      const c = await client();
      const { data: a, error: e1 } = await c.from('appointments').select('starts_at,status').eq('id', id).maybeSingle();
      if (e1) throw e1; if (!a || a.status !== 'pending') throw new Error('err_generic');
      const m = Math.min(Math.max(parseInt(minutes, 10) || 30, 5), 480);
      const { error } = await c.from('appointments').update({ status: 'booked', ends_at: new Date(new Date(a.starts_at).getTime() + m * 6e4).toISOString() }).eq('id', id).eq('status', 'pending');
      if (error) throw new Error(error.message);
    },
    async setBookingApproval(on) { const c = await client(); const { error } = await c.rpc('set_booking_approval', { p_on: !!on }); if (error) throw new Error(error.message); },
    async bookingInfo(slug) { const c = await client(); const { data, error } = await c.rpc('public_booking_info', { p_slug: slug }); if (error) throw error; return data; },
    async freeSlots(doctorId, dateStr) { const c = await client(); const { data, error } = await c.rpc('public_free_slots', { p_doctor: doctorId, p_date: dateStr }); if (error) throw error; return (data || []).map(x => new Date(x).toISOString()).sort(); },
    async book({ slug, doctorId, startsAt, name, phone, typeId, marketing }) {
      const c = await client();
      const { data, error } = await c.rpc('public_book', { p_slug: slug, p_doctor: doctorId, p_starts_at: startsAt, p_full_name: name, p_phone: phone, p_type: typeId || null, p_marketing: !!marketing });
      if (error) throw new Error(error.message); return data;
    },
    // ----- الاستبيان وملف المريض -----
    async intakeInfo(token) { const c = await client(); const { data, error } = await c.rpc('public_intake_info', { p_token: token }); if (error) throw error; return data; },
    async submitIntake(token, answers) { const c = await client(); const { error } = await c.rpc('public_submit_intake', { p_token: token, p_answers: answers }); if (error) throw new Error(error.message); },
    // v46: تحديث لحظي للمواعيد — إشعار فقط، والبيانات تُجلب بالطلب العادي الخاضع للصلاحيات
    async rtAppointments(orgId, cb) {
      const c = await client(); if (!c.channel) return null;
      return c.channel('appts-' + orgId).on('postgres_changes', { event: '*', schema: 'public', table: 'appointments', filter: 'org_id=eq.' + orgId }, () => { try { cb(); } catch (e) {} }).subscribe();
    },
    async rtOff(ch) { try { const c = await client(); await c.removeChannel(ch); } catch (e) {} },
    // v46: شعار العيادة (يُصغَّر في المتصفح قبل الرفع، ويُخزَّن في مجلد المنشأة)
    logoUrl(path) { return path ? cfg.SUPABASE_URL + '/storage/v1/object/public/org-logos/' + String(path).split('/').map(encodeURIComponent).join('/') : ''; },
    async orgLogoSet(orgId, blob) {
      const c = await client(); const path = orgId + '/logo-' + Date.now() + '.png';
      const up = await c.storage.from('org-logos').upload(path, blob, { contentType: 'image/png', cacheControl: '31536000', upsert: false });
      if (up.error) throw new Error(up.error.message);
      const { data: old } = await c.from('organizations').select('logo_path').eq('id', orgId).maybeSingle();
      const { error } = await c.rpc('org_set_logo', { p_org: orgId, p_path: path }); if (error) throw new Error(error.message);
      if (old && old.logo_path && old.logo_path !== path) c.storage.from('org-logos').remove([old.logo_path]).catch(() => {});
      return path;
    },
    async orgLogoRemove(orgId) {
      const c = await client(); const { data: old } = await c.from('organizations').select('logo_path').eq('id', orgId).maybeSingle();
      const { error } = await c.rpc('org_set_logo', { p_org: orgId, p_path: null }); if (error) throw new Error(error.message);
      if (old && old.logo_path) c.storage.from('org-logos').remove([old.logo_path]).catch(() => {});
    },
    async orgBrand(slug) { const c = await client(); const { data, error } = await c.rpc('public_org_brand', { p_slug: slug }); if (error) return null; return data; },
    async intakeInfoP(ptoken, dep) { const c = await client(); const a = { p_token: ptoken }; if (/^[0-9a-f-]{36}$/i.test(dep || '')) a.p_dep = dep; const { data, error } = await c.rpc('public_intake_info_p', a); if (error) throw error; return data; },
    async submitIntakeP(ptoken, answers) { const c = await client(); const { error } = await c.rpc('public_submit_intake_p', { p_token: ptoken, p_answers: answers }); if (error) throw new Error(error.message); },
    async listPatients(q) {
      const { c, org } = await this._me();
      let qy = c.from('patients').select('id,file_no,legacy_no,full_name,phone,phone2,phone2_label,birth_year,sex,created_at,blocked_at').eq('org_id', org.id).order('created_at', { ascending: false }).limit(50);
      q = (q || '').trim().replace(/[,()%]/g, '');
      const qp = /^\d{7,}$/.test(q) ? q.replace(/^0+/, '') : q;
      if (q) {
        if (/^\d+$/.test(q) && q.length < 7) qy = qy.or(`file_no.eq.${q},phone.ilike.%${q}%,legacy_no.eq.${q}`);
        else {
          // بحث موحّد: الاسم/الجوال + عناوين الحالات والإجراءات (تحترم صلاحيات القراءة؛ أي فشل يتجاهل)
          let ids = [];
          try {
            const [a, b, x] = await Promise.all([
              c.from('cases').select('patient_id').eq('org_id', org.id).ilike('title', `%${q}%`).limit(50),
              c.from('consents').select('patient_id').eq('org_id', org.id).ilike('procedure_name', `%${q}%`).limit(50),
              c.from('patient_extra').select('patient_id').eq('org_id', org.id).ilike('value', `%${q}%`).limit(50)
            ]);
            ids = [...new Set([...(a.data || []), ...(b.data || []), ...(x.data || [])].map(r => r.patient_id).filter(Boolean))];
          } catch (e) { ids = []; }
          qy = qy.or(`full_name.ilike.%${q}%,phone.ilike.%${qp}%,legacy_no.ilike.%${q}%` + (ids.length ? `,id.in.(${ids.join(',')})` : ''));
        }
      }
      const { data, error } = await qy; if (error) throw error; return data || [];
    },
    async getPatient(id) {
      const c = await client();
      const [p, i, n, f, a, cn, cs] = await Promise.all([
        c.from('patients').select('*').eq('id', id).maybeSingle(),
        c.from('intake_responses').select('*').eq('patient_id', id).order('created_at', { ascending: false }),
        c.from('visit_notes').select('*').eq('patient_id', id).order('created_at', { ascending: false }),
        c.from('patient_files').select('*').eq('patient_id', id).order('created_at', { ascending: false }),
        c.from('appointments').select('id,starts_at,status,appointment_types(name)').eq('patient_id', id).order('starts_at', { ascending: false }),
        c.from('consents').select('id,doc_no,sign_token,procedure_name,tooth,signed_at,signer_name,created_at,sign_expires_at,sign_attempts,lang').eq('patient_id', id).order('created_at', { ascending: false }),
        c.from('cases').select('*, case_steps(*)').eq('patient_id', id).order('created_at', { ascending: false })
      ]);
      if (p.error) throw p.error; if (!p.data) return null;
      const files = f.data || [];
      if (files.length) {
        const { data: urls } = await c.storage.from('patient-files').createSignedUrls(files.map(x => x.storage_path), 3600);
        (urls || []).forEach((u, k) => { files[k].url = u.signedUrl; });
      }
      return { patient: p.data, intakes: i.data || [], notes: n.data || [], files, appointments: a.data || [], consents: cn.data || [],
        cases: (cs.data || []).map(x => ({ ...x, case_steps: (x.case_steps || []).sort((u, v) => u.position - v.position) })) };
    },
    async listApptNotes(ids) {
      if (!ids || !ids.length) return {};
      const c = await client();
      const { data, error } = await c.from('appointment_notes').select('appointment_id,note').in('appointment_id', ids);
      if (error) throw error; const o = {}; (data || []).forEach(r => { o[r.appointment_id] = r.note; }); return o;
    },
    async saveApptNote(apptId, note) {
      const c = await client(); note = String(note || '').trim().slice(0, 2000);
      if (!note) { const { error } = await c.from('appointment_notes').delete().eq('appointment_id', apptId); if (error) throw new Error(error.message); return; }
      const { error } = await c.from('appointment_notes').upsert({ appointment_id: apptId, note }, { onConflict: 'appointment_id' });
      if (error) throw new Error(error.message);
    },
    async listExtras(patientId) {
      const c = await client();
      const { data, error } = await c.from('patient_extra').select('id,patient_id,label,value,created_at').eq('patient_id', patientId).order('created_at', { ascending: true });
      if (error) throw error; return data || [];
    },
    async addExtra(patientId, label, value) {
      const { c, org } = await this._me();
      label = String(label || '').trim(); value = String(value || '').trim();
      if (!label || !value) throw new Error('extra_empty');
      const { error } = await c.from('patient_extra').insert({ org_id: org.id, patient_id: patientId, label: label.slice(0, 60), value: value.slice(0, 500) });
      if (error) throw new Error(error.message);
    },
    async delExtra(id) { const c = await client(); const { error } = await c.from('patient_extra').delete().eq('id', id); if (error) throw new Error(error.message); },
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
    },
    async deleteFile(id) {
      const c = await client();
      const { data: f, error: e1 } = await c.from('patient_files').select('id, storage_path').eq('id', id).maybeSingle();
      if (e1) throw new Error(e1.message); if (!f) return;
      if (f.storage_path) { const r = await c.storage.from('patient-files').remove([f.storage_path]); if (r.error) throw new Error(r.error.message); }
      const { error } = await c.from('patient_files').delete().eq('id', id);
      if (error) throw new Error(error.message);
    },
    // ----- الإقرارات وتتبع الحالة -----
    async listConsentTemplates() {
      const { c, org } = await this._me(); const specs = org.departments.map(d => d.specialty);
      const { data, error } = await c.from('consent_templates').select('id,procedure_name,body,specialty,org_id,lang').eq('active', true).in('specialty', specs).order('procedure_name');
      if (error) throw error; return data || [];
    },
    async listCaseTemplates() {
      const { c, org } = await this._me(); const specs = org.departments.map(d => d.specialty);
      const { data, error } = await c.from('case_templates').select('id,name,steps,specialty,lang').in('specialty', specs).order('name');
      if (error) throw error; return data || [];
    },
    async createConsent(patientId, x) {
      const { c, uid, org } = await this._me();
      const { data, error } = await c.from('consents').insert({ org_id: org.id, patient_id: patientId, doctor_id: uid, template_id: x.template_id || null, procedure_name: x.procedure_name, body_snapshot: x.body, tooth: x.tooth || null, lang: x.lang === 'en' ? 'en' : 'ar', ...(x.scope ? { scope: x.scope } : {}) }).select('id,doc_no,sign_token,procedure_name,tooth,signed_at,created_at').single();
      if (error) throw new Error(error.message); return data;
    },
    async getConsent(id) {
      const c = await client();
      const { data, error } = await c.from('consents').select('*, patients(full_name,phone,file_no), organizations(name,city)').eq('id', id).maybeSingle();
      if (error) throw error; if (!data) return null;
      const { data: m } = await c.from('org_members').select('display_name').eq('org_id', data.org_id).eq('user_id', data.doctor_id).maybeSingle();
      return { ...data, patient: data.patients, org: data.organizations, doctor: m ? m.display_name : '' };
    },
    async consentInfo(token) { const c = await client(); const { data, error } = await c.rpc('public_consent_info', { p_token: token }); if (error) throw error; return data; },
    async signConsent(token, { signature, name, last4, ack }) {
      const c = await client();
      const { data, error } = await c.rpc('public_sign_consent', { p_token: token, p_signature: signature, p_signer_name: name, p_phone_last4: last4, p_ack: ack });
      if (error) throw new Error(error.message); if (data && data.error) throw new Error(data.error); return data;
    },
    async renewConsentLink(id) { const c = await client(); const { error } = await c.from('consents').update({ sign_expires_at: new Date(Date.now() + 7 * 864e5).toISOString(), sign_attempts: 0 }).eq('id', id).is('signed_at', null); if (error) throw new Error(error.message); },
    async createCase(patientId, { title, tooth, steps, shared }) {
      const { c, uid, org } = await this._me();
      const { data: cs, error } = await c.from('cases').insert({ org_id: org.id, patient_id: patientId, doctor_id: uid, title, tooth: tooth || null, shared_with_patient: !!shared }).select().single();
      if (error) throw new Error(error.message);
      const today = Date.now();
      const rows = steps.map((st, i) => ({ case_id: cs.id, position: i + 1, title: st.title, kind: 'step', due_date: st.offset_days != null ? new Date(today + st.offset_days * 864e5).toISOString().slice(0, 10) : null }));
      if (rows.length) { const r = await c.from('case_steps').insert(rows); if (r.error) throw new Error(r.error.message); }
      return cs;
    },
    async setStepStatus(caseId, stepId, done) { const c = await client(); const { error } = await c.from('case_steps').update({ status: done ? 'done' : 'pending', done_at: done ? new Date().toISOString() : null }).eq('id', stepId); if (error) throw new Error(error.message); },
    async addCaseStep(caseId, { title, kind, position, note }) {
      const c = await client();
      const { error } = await c.from('case_steps').insert({ case_id: caseId, title, kind, position, note: note || null, status: kind === 'event' ? 'done' : 'pending', done_at: kind === 'event' ? new Date().toISOString() : null });
      if (error) throw new Error(error.message);
    },
    async updateCase(caseId, patch) { const c = await client(); const { error } = await c.from('cases').update(patch).eq('id', caseId); if (error) throw new Error(error.message); },
    // ----- فريق العمل -----
    async listMembers() {
      const { c, org } = await this._me();
      const { data, error } = await c.from('org_members').select('user_id,display_name,roles,department_id,active,booking_slug,created_at,commission_pct,wa_number').eq('org_id', org.id).order('created_at');
      if (error) throw error; return (data || []).map(m => ({ ...m, is_owner: m.user_id === org.owner_id }));
    },
    async listDoctors() { return (await this.listMembers()).filter(m => m.active && m.roles.includes('doctor')); },
    async updateMember(userId, patch) { const { c, org } = await this._me(); const { error } = await c.from('org_members').update(patch).eq('org_id', org.id).eq('user_id', userId); if (error) throw new Error(error.message); },
    async listInvites() {
      const { c, org } = await this._me();
      const { data, error } = await c.from('org_invites').select('id,token,role,department_id,created_at,expires_at').eq('org_id', org.id).eq('revoked', false).is('used_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false });
      if (error) throw error; return data || [];
    },
    async createInvite({ role, department_id }) {
      const { c, org } = await this._me();
      const { data, error } = await c.from('org_invites').insert({ org_id: org.id, role, department_id: role === 'doctor' ? department_id || null : null }).select('id,token,role,department_id,created_at,expires_at').single();
      if (error) throw new Error(error.message); return data;
    },
    async revokeInvite(id) { const c = await client(); const { error } = await c.from('org_invites').update({ revoked: true }).eq('id', id); if (error) throw new Error(error.message); },
    async inviteInfo(token) { const c = await client(); const { data, error } = await c.rpc('public_invite_info', { p_token: token }); if (error) return null; return data; },
    async acceptInvite(token, name) { const c = await client(); const { data, error } = await c.rpc('accept_invite', { p_token: token, p_display_name: name }); if (error) throw new Error(error.message); return data; },
    async staffWalkin({ doctorId, name, phone, typeId }) { const c = await client(); const { data, error } = await c.rpc('staff_walkin', { p_doctor: doctorId, p_full_name: name, p_phone: phone, p_type: typeId || null }); if (error) throw new Error(error.message); return data; },
    async walkinJoin({ slug, doctorId, name, phone, typeId }) { const c = await client(); const { data, error } = await c.rpc('public_walkin', { p_slug: slug, p_doctor: doctorId || null, p_full_name: name, p_phone: phone, p_type: typeId || null }); if (error) throw new Error(error.message); return data; },
    async setOrgModules(orgId, mods) { const c = await client(); const { error } = await c.rpc('set_org_modules', { p_org: orgId, p_mods: mods }); if (error) throw new Error(error.message); },
    async teamNotes(pid) { const c = await client(); const { data, error } = await c.from('patient_team_notes').select('id,patient_id,author_id,author_name,author_role,body,created_at').eq('patient_id', pid).order('created_at', { ascending: false }).limit(100); if (error) throw new Error(error.message); return data || []; },
    async addTeamNote(orgId, pid, body) { const c = await client(); const { data, error } = await c.from('patient_team_notes').insert({ org_id: orgId, patient_id: pid, body }).select('id,patient_id,author_id,author_name,author_role,body,created_at').single(); if (error) throw new Error(error.message); return data; },
    async delTeamNote(id) { const c = await client(); const { error } = await c.from('patient_team_notes').delete().eq('id', id); if (error) throw new Error(error.message); },
    async walkinCfg(slug) { const c = await client(); const { data, error } = await c.rpc('public_walkin_cfg', { p_slug: slug }); if (error) throw error; return data; },
    async setWalkin(orgId, enabled, max, assign) { const c = await client(); const { error } = await c.rpc('set_walkin', { p_org: orgId, p_enabled: enabled, p_max: max, p_assign: assign || null }); if (error) throw new Error(error.message); },
    async patientClearLegacy(id) { const c = await client(); const { error } = await c.from('patients').update({ legacy_no: null }).eq('id', id); if (error) throw new Error(error.message); },
    async patientSetExtra({ patientId, phone, doctorId, legacy, nid, birth, sex, note }) {
      const c = await client();
      const { data, error } = await c.rpc('patient_set_extra', { p_patient: patientId || null, p_phone: patientId ? null : (phone || null), p_doctor: patientId ? null : (doctorId || null), p_legacy: legacy || null, p_nid: nid || null, p_birth: birth ? +birth : null, p_sex: sex || null, p_note: note || null });
      if (error) throw new Error(error.message); return data;
    },
    async staffBook({ doctorId, startsAt, name, phone, typeId }) {
      const c = await client();
      const { data, error } = await c.rpc('staff_book', { p_doctor: doctorId, p_starts_at: startsAt, p_full_name: name, p_phone: phone, p_type: typeId || null });
      if (error) throw new Error(error.message); return data;
    },
    async portalMarketingStatus(token, dev) { const c = await client(); const { data, error } = await c.rpc('public_portal_marketing_status', { p_token: token, p_device: dev }); if (error) return false; return !!data; },
    async portalMarketing(token, dev, on) { const c = await client(); const { error } = await c.rpc('public_portal_marketing', { p_token: token, p_device: dev, p_on: !!on }); if (error) throw new Error(error.message); return on; },
    // ----- مدير المنصة -----
    async amIPlatformAdmin() { const c = await client(); const { data, error } = await c.rpc('am_i_platform_admin'); return !error && !!data; },
    async adminOverview() { const c = await client(); const { data, error } = await c.rpc('admin_overview'); if (error) throw new Error(error.message); return data; },
    async adminDeletable() { const c = await client(); const { data, error } = await c.rpc('admin_deletable_accounts'); if (error) throw new Error(error.message); return data || []; },
    async adminDeleteAccount(orgId, word) { const c = await client(); const { data, error } = await c.rpc('admin_delete_account', { p_org: orgId, p_confirm: word }); if (error) throw new Error(error.message); return data; },
    async adminUpdateOrg(id, { plan, extendDays }) { const c = await client(); const { error } = await c.rpc('admin_update_org', { p_org: id, p_plan: plan || null, p_extend_days: extendDays || null }); if (error) throw new Error(error.message); },
    async adminSaveAddon(code, patch) { const c = await client(); const { error } = await c.from('addon_catalog').update({ ...patch, updated_at: new Date().toISOString() }).eq('code', code); if (error) throw new Error(error.message); },
    async adminMarketingList() { const c = await client(); const { data, error } = await c.rpc('admin_marketing_list'); if (error) throw new Error(error.message); return data || []; },
    async addonInfo(code) { const c = await client(); const { data, error } = await c.from('addon_catalog').select('code,active,trial_sessions,plans').eq('code', code).maybeSingle(); if (error) throw error; return data; },
    // ----- بوابة المريض -----
    async portalLink(patientId) { const c = await client(); const { data, error } = await c.from('patients').select('portal_token').eq('id', patientId).single(); if (error) throw new Error(error.message); return data.portal_token; },
    async resetPortalLink(patientId) { const c = await client(); const { data, error } = await c.rpc('reset_portal_link', { p_patient: patientId }); if (error) throw new Error(error.message); return data; },
    async portalLogin(token, last4) {
      const c = await client(); const { data, error } = await c.rpc('public_portal_login', { p_token: token, p_phone_last4: last4 });
      if (error) throw new Error(/uuid/i.test(error.message) ? 'الرابط غير صالح. اطلب رابطاً جديداً من العيادة' : error.message);
      if (data && data.error) throw new Error(data.error); return data.device_key;
    },
    async portalData(token, dev) { const c = await client(); const { data, error } = await c.rpc('public_portal_data', { p_token: token, p_device: dev }); if (error) throw new Error(/portal_auth|uuid/i.test(error.message) ? 'portal_auth' : error.message); return data; },
    async portalConsent(token, dev, id) { const c = await client(); const { data, error } = await c.rpc('public_portal_consent', { p_token: token, p_device: dev, p_consent: id }); if (error) throw new Error(error.message); return data; },
    async portalLogout(dev) { const c = await client(); await c.rpc('public_portal_logout', { p_device: dev }); }
  };

  window.RafiqStore = Object.assign(isDemo ? Demo : Supa, { SPECIALTY_CODES, localDate });
  // للملحقات (store2.js)
  window.RafiqStore._int = { client, mem: () => mem, save: () => save(mem), rid, isDemo };
  // v46: صفحات المريض العامة تعرض شعار العيادة نفسها إن رفعته (وإلا يبقى شعار المنصة)
  window.RafiqStore.applyOrgLogo = async function (slug) {
    try {
      if (isDemo || !slug || !this.orgBrand) return;
      const b = await this.orgBrand(slug); if (!b || !b.logo || !/^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/.test(b.logo)) return;
      const st = document.createElement('style');
      st.textContent = '.bhead .logo.big{background:#fff url("' + this.logoUrl(b.logo) + '") center/contain no-repeat;border-radius:14px}.bhead .logo.big::after{display:none}';
      document.head.appendChild(st);
    } catch (e) {}
  };
})();
