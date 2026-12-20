// العيادة الذكية — v87: أعلام «شوهد مرة» محفوظة في الحساب (لا تتكرر بتغيير الجهاز) + بطاقة طباعة باركود الاستقبال عند أول فتح
(function () {
  'use strict';
  const store = window.RafiqStore, I = store._int || {};
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const uid = (o) => (o && o.me && o.me.user_id) || '';
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();

  // ---------- الأعلام: محلياً + في بيانات المستخدم (user_metadata) لتبقى عبر الأجهزة ----------
  const F = { uid: '', meta: null, loading: null };
  function meta(o) {
    const u = uid(o);
    if (F.uid !== u) { F.uid = u; F.meta = null; F.loading = null; }
    if (I.isDemo || !u) return Promise.resolve({});
    if (F.meta) return Promise.resolve(F.meta);
    if (!F.loading) F.loading = I.client().then(c => c.auth.getUser()).then(r => (F.meta = (r && r.data && r.data.user && r.data.user.user_metadata) || {})).catch(() => (F.meta = {}));
    return F.loading;
  }
  const lk = (o, k) => 'scf_' + k + ':' + uid(o);
  const hasLocal = (o, k) => !!ls.get(lk(o, k));
  async function has(o, k) {
    if (!uid(o)) return false;
    if (hasLocal(o, k)) return true;
    const m = await meta(o);
    if (m && m['scf_' + k]) { ls.set(lk(o, k), '1'); return true; }
    return false;
  }
  function set(o, k) {
    if (!uid(o)) return;
    ls.set(lk(o, k), '1');
    if (F.uid === uid(o) && F.meta) F.meta['scf_' + k] = 1;
    if (!I.isDemo) I.client().then(c => c.auth.updateUser({ data: { ['scf_' + k]: 1 } })).catch(() => {});
  }
  window.RafiqFlags = { has, set, hasLocal };

  // ---------- بطاقة «اطبع باركود الاستقبال» عند أول فتح ----------
  const Q = { key: '', ok: null };
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  function target(o) {
    const r = (o.me && o.me.roles) || [];
    // طبيب غير مدير داخل مجمع: باركوده الخاص؛ غير ذلك: باركود الجهة
    if (o.kind === 'complex' && !r.includes('admin') && r.includes('doctor') && o.me.booking_slug) return { s: o.me.booking_slug, n: o.name + ' — ' + (o.me.display_name || '') };
    return o.booking_slug ? { s: o.booking_slug, n: o.name } : null;
  }
  function qrCard(o) {
    const r = (o && o.me && o.me.roles) || [];
    if (!o || !(r.includes('admin') || r.includes('doctor') || r.includes('reception'))) return '';
    const tg = target(o); if (!tg) return '';
    const key = uid(o) + ':' + o.id;
    if (Q.key !== key) { Q.key = key; Q.ok = hasLocal(o, 'qr1') ? false : null; if (Q.ok === null) has(o, 'qr1').then(seen => { if (Q.key === key) { Q.ok = !seen; rr(); } }); }
    if (!Q.ok) return '';
    const href = base() + 'print.html?s=' + encodeURIComponent(tg.s) + '&n=' + encodeURIComponent(tg.n);
    return `<section class="card qrfirst noprint" aria-labelledby="qrf-h">
      <div class="qrfi" aria-hidden="true">🖨️</div>
      <div class="qrfb"><h2 id="qrf-h">${esc(t('ob_qr_t'))}</h2><p class="small">${esc(t('ob_qr_b'))}</p>
        <div class="btnrow start"><a class="btn primary" href="${esc(href)}" target="_blank" rel="noopener" data-ob="printed">${esc(t('ob_qr_print'))}</a><button type="button" class="btn ghost small" data-ob="qr-x">${esc(t('ob_qr_later'))}</button></div>
        <p class="small muted">${esc(t('ob_qr_where'))}</p></div></section>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ob]'); if (!b) return;
    const o = window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org(); if (!o) return;
    if (b.dataset.ob === 'printed' || b.dataset.ob === 'qr-x') {
      set(o, 'qr1'); Q.ok = false;
      if (b.dataset.ob === 'printed') ls.set('rafiq_shared_' + o.id, '1'); // يُحتسب في قائمة البداية
      setTimeout(rr, 0);
    }
  });

  // ---------- v87: ترحيب أول فتح — خطوة واحدة واضحة: أضف أول مريض ----------
  const ss = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  const W = { key: '', st: '', busy: false, err: '', v: { full_name: '', phone: '' } };
  const testW = () => ls.get('sc_wel_test') === '1';
  const shortName = (n) => { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return (/^(د\.?|dr\.?|أ\.?|م\.?)$/i.test(w[0] || '') ? w.slice(0, 2) : w.slice(0, 1)).join(' '); };
  // true = لا تعرض نافذة البصمة ولا الجولة الآن (الترحيب ظاهر أو ظهر في هذه الجلسة أو جارٍ الفحص)
  function quiet(o, view) {
    if (!o || !uid(o)) return false;
    if ((I.isDemo || navigator.webdriver) && !testW()) return false;
    if (W.st === 'show') return true;
    if (ss.get('sc_wel_s') === uid(o)) return true;
    const r = (o.me && o.me.roles) || [];
    if (!(r.includes('admin') || r.includes('doctor')) || hasLocal(o, 'wel1')) return false;
    const key = uid(o) + ':' + o.id;
    if (W.key === key) return W.st === 'check';
    if (view !== 'dashboard') return false;
    W.key = key; W.st = 'check';
    Promise.all([has(o, 'wel1'), store.setupStatus ? store.setupStatus() : Promise.resolve({ patients: true })]).then(([seen, st]) => {
      if (W.key !== key) return;
      if (seen || (st && st.patients)) { W.st = 'no'; if (!seen && st && st.patients) set(o, 'wel1'); return rr(); }
      W.st = 'show'; W.err = ''; W.busy = false; ss.set('sc_wel_s', uid(o)); drawWel(o);
    }).catch(() => { if (W.key === key) { W.st = 'no'; rr(); } });
    return true;
  }
  function drawWel(o) {
    let el = document.getElementById('welsheet');
    if (W.st !== 'show') { if (el) el.remove(); return; }
    o = o || (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()); if (!o) return;
    if (!el) { el = document.createElement('div'); el.id = 'welsheet'; el.className = 'accsheet noprint'; document.body.appendChild(el); }
    const nm = shortName(o.me && o.me.display_name), ph = o.country === 'EG' ? '01xxxxxxxxx' : '05xxxxxxxx';
    el.innerHTML = `<form class="sheet welsheet stack" data-ob="wel-form" role="dialog" aria-modal="true" aria-labelledby="wel-h" novalidate>
      <div class="sechead"><span class="secbadge" aria-hidden="true">👋</span><h2 id="wel-h">${esc(t('ob_w_t', { name: nm }))}</h2><p class="small muted">${esc(t('ob_w_s'))}</p></div>
      <label><span>${esc(t('pm_name'))}</span><input name="full_name" maxlength="80" autocomplete="off" value="${esc(W.v.full_name)}" placeholder="${esc(t('ob_w_ph'))}" required></label>
      <label><span>${esc(t('pm_phone'))}</span><input name="phone" maxlength="20" dir="ltr" inputmode="tel" autocomplete="off" value="${esc(W.v.phone)}" placeholder="${ph}" required></label>
      <p class="small muted">💡 ${esc(t('ob_w_tip'))}</p>
      ${W.err ? `<p class="err" role="alert">${esc(W.err)}</p>` : ''}
      <button class="btn primary" ${W.busy ? 'disabled' : ''}>${esc(t(W.busy ? 'ob_w_busy' : 'ob_w_go'))}</button>
      <ul class="welfeats"><li>🎙️ ${esc(t('ob_w_f1'))}</li><li>✍️ ${esc(t('ob_w_f2'))}</li><li>📱 ${esc(t('ob_w_f3'))}</li></ul>
      <button type="button" class="btn link small" data-ob="wel-x">${esc(t('ob_w_skip'))}</button></form>`;
    if (!W.busy && !W.err) { const i = el.querySelector('input[name=full_name]'); if (i && !W.v.full_name) setTimeout(() => { try { i.focus(); } catch (e) {} }, 50); }
  }
  function closeWel(o, done) { if (o) set(o, 'wel1'); W.st = done ? 'done' : 'no'; drawWel(); }
  document.addEventListener('submit', async (e) => {
    const f = e.target; if (!f || !f.dataset || f.dataset.ob !== 'wel-form') return;
    e.preventDefault(); if (W.busy) return;
    const o = window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org(); if (!o) return;
    W.v = { full_name: f.elements.full_name.value, phone: f.elements.phone.value };
    const full_name = W.v.full_name.trim(), phone = W.v.phone.replace(/\s/g, '');
    if (!full_name || phone.length < 7) { W.err = t('pm_need'); return drawWel(o); }
    W.err = ''; W.busy = true; drawWel(o);
    try {
      const row = await store.patientAdd({ full_name, phone, sex: null, birth_year: null });
      W.busy = false; closeWel(o, true);
      if (window.RafiqPatients && window.RafiqPatients.state) window.RafiqPatients.state.list = null;
      if (window.RafiqExtra && window.RafiqExtra.state) window.RafiqExtra.state.setupOrg = null;
      if (row && row.id && window.RafiqApp.openPatient) window.RafiqApp.openPatient(row.id); else rr();
    } catch (x) {
      W.busy = false; const m = x && x.message;
      W.err = m === 'pm_dup' || m === 'pm_limit' ? t(m) : m === 'acc_demo' ? t('pm_demo') : t('pm_fail'); drawWel(o);
    }
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ob="wel-x"]'); if (!b) return;
    closeWel(window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org(), false); rr();
  });

  // ---------- v87: ملخص النمو لمدير المنصة (زيارات الموقع ← ضغط «ابدأ» ← تسجيل ← تفعيل) ----------
  const G = { data: null, at: 0, off: false };
  function growthSection() {
    if (G.off || I.isDemo) return '';
    if (!G.data && !G.busy || Date.now() - G.at > 120000 && !G.busy) {
      G.busy = true; G.at = Date.now();
      I.client().then(c => c.rpc('admin_growth', { p_days: 14 })).then(r => { G.busy = false; if (r.error) { G.off = true; } else G.data = r.data; rr(); }).catch(() => { G.busy = false; G.off = true; });
    }
    const d = G.data; if (!d) return '';
    const fd = (x) => { try { return new Intl.DateTimeFormat(I18.lang === 'en' ? 'en-GB' : 'ar', { day: 'numeric', month: 'short' }).format(new Date(x)); } catch (e) { return x; } };
    const rows = (d.days || []).filter(x => x.views || x.cta || x.signups);
    return `<section class="card stack growth"><h2>📈 ${esc(t('ob_g_t'))}</h2>
      <p class="small"><b>${esc(t('ob_g_sum', { o: d.orgs, a: d.activated, r: d.returned }))}</b></p>
      ${rows.length ? `<div class="gtable"><div class="gr gh"><span>${esc(t('ob_g_day'))}</span><span>${esc(t('ob_g_views'))}</span><span>${esc(t('ob_g_cta'))}</span><span>${esc(t('ob_g_sign'))}</span></div>
      ${rows.map(x => `<div class="gr"><span>${esc(fd(x.day))}</span><span>${x.views}${Object.keys(x.src || {}).length ? ` <small class="muted" dir="ltr">${esc(Object.entries(x.src).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' ' + v).join(' · '))}</small>` : ''}</span><span>${x.cta}</span><span>${x.signups}</span></div>`).join('')}</div>` : `<p class="small muted">${esc(t('ob_g_none'))}</p>`}
      <p class="small muted">${esc(t('ob_g_hint'))}</p></section>`;
  }

  const css = document.createElement('style');
  css.textContent = '.welsheet{gap:12px}.welsheet label{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:14px}.welsheet label input{width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid var(--line,#cfdcd9);border-radius:12px;font-size:16px;background:var(--card,#fff);color:inherit}.welfeats{list-style:none;margin:4px 0 0;padding:10px 12px;background:var(--bg-f6f9f9,#f6f9f9);border-radius:12px;display:flex;flex-direction:column;gap:6px;font-size:14px}.gtable{display:flex;flex-direction:column;gap:2px;font-size:14px}.gr{display:grid;grid-template-columns:1.1fr 2.2fr .8fr .8fr;gap:8px;padding:6px 0;border-top:1px solid var(--line)}.gr.gh{font-weight:700;border-top:0}.qrfirst{display:flex;gap:14px;align-items:flex-start;border:2px solid var(--brand,#0f766e)}.qrfirst h2{margin:0 0 4px;font-size:17px}.qrfirst p{margin:4px 0}.qrfi{font-size:34px;line-height:1;flex:none}.qrfb{flex:1;min-width:0}';
  document.head.appendChild(css);

  window.RafiqOnboard = { qrCard, quiet, growthSection, state: W };
})();
