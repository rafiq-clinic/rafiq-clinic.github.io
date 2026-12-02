// طبقة البيانات: نفس الواجهة للوضع التجريبي (على الجهاز) ولـ Supabase
(function () {
  const SPECIALTY_CODES = ['dental','dermatology','internal','pediatrics','obgyn','ophthalmology','ent','orthopedics','psychiatry','nutrition','physio','other'];
  const cfg = window.RAFIQ_CONFIG || {};
  const isDemo = !(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);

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
        me: { display_name: displayName, roles: kind === 'clinic' ? ['admin','doctor'] : ['admin'] }
      };
      save(mem); return mem.org;
    },
    async resetAll() { mem = {}; save(mem); },
    async onAuth() {}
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
      return { ...org, departments: deps || [], me: { display_name: m.display_name, roles: m.roles } };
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
    async resetAll() {}
  };

  window.RafiqStore = Object.assign(isDemo ? Demo : Supa, { SPECIALTY_CODES });
})();
