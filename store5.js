// v18: سجل النشاط، رصد الأخطاء، وبيانات قائمة البداية
(function () {
  const S = window.RafiqStore, I = S._int;
  const VER = '25';
  const nowIso = () => new Date().toISOString();

  const Demo = {
    _m() { return I.mem(); },
    async logPatientView() {},
    async auditList() { return []; },
    async reportError(e) { const m = this._m(); if (!m) return; (m.errors = m.errors || []).push({ ...e, at: nowIso() }); if (m.errors.length > 50) m.errors.shift(); I.save(); },
    async listErrors() { return ((this._m() || {}).errors || []).slice().reverse().map((e, i) => ({ id: i, msg: e.msg, src: e.src, line: e.line, page: e.page, count: 1, last_at: e.at, first_at: e.at })); },
    async resolveError() {},
    async setupStatus() {
      const m = this._m(), o = m.org || {};
      return { hours: (m.availability || []).length > 0, types: (m.types || []).length > 0, patients: (m.patients || []).length > 0, members: (m.members || []).length > 0, wa: !!(o.wa_number || (o.me && o.me.wa_number)) };
    }
  };

  const ok = (r) => { if (r.error) throw r.error; return r.data; };
  const Supa = {
    async logPatientView(pid) { try { const c = await I.client(); await c.rpc('log_patient_view', { p_patient: pid }); } catch (e) {} },
    async auditList({ before, user, action, patient } = {}) {
      const { c, org } = await S._me();
      let q = c.from('audit_log').select('id,user_id,action,entity,entity_id,patient_id,patient_name,fields,at').eq('org_id', org.id).order('at', { ascending: false }).limit(50);
      if (before) q = q.lt('at', before);
      if (user) q = user === 'public' ? q.is('user_id', null) : q.eq('user_id', user);
      if (action) q = q.eq('action', action);
      if (patient) q = q.eq('patient_id', patient);
      return ok(await q) || [];
    },
    async reportError(e) { const c = await I.client(); await c.rpc('report_error', { p_page: e.page, p_msg: e.msg, p_src: e.src, p_line: e.line || null, p_ua: e.ua, p_ver: VER }); },
    async listErrors() { const c = await I.client(); return ok(await c.from('client_errors').select('*').is('resolved_at', null).order('last_at', { ascending: false }).limit(100)) || []; },
    async resolveError(id) { const c = await I.client(); ok(await c.from('client_errors').update({ resolved_at: nowIso() }).eq('id', id)); },
    async setupStatus() {
      const { c, org, uid } = await S._me();
      const cnt = async (q) => { const r = await q; return r.count || 0; };
      const [h, ty, p, mb] = await Promise.all([
        cnt(c.from('availability').select('id', { count: 'exact', head: true }).eq('org_id', org.id)),
        cnt(c.from('appointment_types').select('id', { count: 'exact', head: true }).eq('org_id', org.id)),
        cnt(c.from('patients').select('id', { count: 'exact', head: true }).eq('org_id', org.id)),
        cnt(c.from('org_members').select('user_id', { count: 'exact', head: true }).eq('org_id', org.id))
      ]);
      return { hours: h > 0, types: ty > 0, patients: p > 0, members: mb > 1, wa: !!(org.wa_number || (org.me && org.me.wa_number)) };
    }
  };
  Object.assign(S, I.isDemo ? Demo : Supa);

  // فتح ملف مريض يُسجَّل في سجل النشاط
  const gp = S.getPatient;
  if (gp) S.getPatient = async function (id) { const r = await gp.apply(this, arguments); if (r && r.patient) S.logPatientView(id); return r; };

  // ---------- رصد الأخطاء: نرسل الخطأ مرة واحدة، وبحد أقصى ٥ لكل صفحة ----------
  const seen = new Set(); let sent = 0;
  const IGNORE = /ResizeObserver|Script error\.?$|Load failed|NetworkError|Failed to fetch|AbortError|extension:\/\//i;
  function report(msg, src, line) {
    msg = String(msg || '').slice(0, 500); src = String(src || '').replace(location.origin, '').slice(0, 300);
    if (!msg || IGNORE.test(msg) || IGNORE.test(src) || sent >= 5) return;
    const k = msg + '|' + src; if (seen.has(k)) return; seen.add(k); sent++;
    try { S.reportError({ page: location.pathname.split('/').pop() || 'index.html', msg, src, line: line || null, ua: navigator.userAgent }).catch(() => {}); } catch (e) {}
  }
  window.addEventListener('error', (e) => { if (e && e.message) report(e.message, e.filename, e.lineno); });
  window.addEventListener('unhandledrejection', (e) => { const r = e && e.reason; report(r && (r.stack || r.message) ? String(r.message || r) : String(r), r && r.stack ? String(r.stack).split('\n')[1] : '', null); });
  S._report = report;

  // v76: رصد أخطاء قاعدة البيانات التقنية (صلاحيات، أعمدة، دوال) حتى لو عرضتها الواجهة كرسالة عادية
  const TECH = /^(42\d{3}|22P02|23502|PGRST2\d\d|P0001x)$/;
  if (window.fetch && !window.fetch.__sc) {
    const of = window.fetch.bind(window);
    const nf = async function (input, init) {
      const res = await of(input, init);
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (res.status >= 400 && /\/rest\/v1\//.test(url) && !/report_error/.test(url)) {
          res.clone().json().then(j => {
            const code = j && (j.code || '');
            if (!TECH.test(String(code))) return;
            const path = url.replace(/^.*\/rest\/v1\//, '').split('?')[0];
            report('DB ' + code + ' ' + path + ': ' + String(j.message || '').slice(0, 200), path, null);
          }).catch(() => {});
        }
      } catch (e) {}
      return res;
    };
    nf.__sc = true; window.fetch = nf;
  }
})();
