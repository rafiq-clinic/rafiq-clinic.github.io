// بوابة المريض: رابط خاص لكل مريض + تفعيل الجهاز بآخر ٤ أرقام من الجوال
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fDay = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { weekday: 'long', day: 'numeric', month: 'long' });
  const fTime = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { hour: 'numeric', minute: '2-digit' });
  const fDate = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const root = document.getElementById('app');
  const token = new URLSearchParams(location.search).get('k') || '';
  const KEY = 'sc_portal';
  const S = { dev: null, data: null, err: '', busy: false, last4: '', state: 'loading' };

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const keep = (dev) => { try { const m = load(); if (dev) m[token] = dev; else delete m[token]; localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {} };

  const head = (org) => `<header class="top"><div class="brand"><span class="logo"></span>${esc(org || t('app_name'))}</div></header>`;

  function loginView() {
    return head() + `<main class="wrap">
      <div class="card stack">
        <h1>${esc(S.data && S.data.org ? t('po_login_t', { org: S.data.org.name }) : t('pt_title'))}</h1>
        <p class="muted">${esc(t('po_login_b'))}</p>
        <form id="lf" class="stack" novalidate>
          <label class="field"><span>${esc(t('sg_last4'))}</span><input id="l4" inputmode="numeric" maxlength="4" dir="ltr" autocomplete="off" value="${esc(S.last4)}" autofocus></label>
          ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
          <button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('po_enter'))}</button>
        </form>
      </div></main>`;
  }

  function apptRow(a, big) {
    const d = new Date(a.starts_at);
    const intake = a.intake_token ? (a.intake_done ? `<p class="small okt">${esc(t('po_intake_done'))}</p>`
      : `<a class="btn small ok" href="intake.html?t=${encodeURIComponent(a.intake_token)}">${esc(t('po_intake'))}</a>`) : '';
    return big ? `<div class="nextap"><b>${esc(fDay.format(d))}</b><span class="tm">${esc(fTime.format(d))}</span>
        <small>${esc([a.type, a.doctor && window.RAFIQ_I18N.dr(a.doctor)].filter(Boolean).join(' · '))}</small>${intake}</div>`
      : `<div class="kv"><span>${esc(fDate.format(d))}${a.type ? ' · ' + esc(a.type) : ''}</span><b>${esc(t('st_' + a.status))}</b></div>`;
  }

  function homeView() {
    const d = S.data, now = Date.now() - 3 * 36e5;
    const up = d.appointments.filter(a => new Date(a.starts_at).getTime() >= now && ['booked', 'arrived', 'ready', 'in_room'].includes(a.status));
    const past = d.appointments.filter(a => !up.includes(a)).reverse();
    const pend = d.consents.filter(c => c.sign_token), signed = d.consents.filter(c => c.signed_at);
    return head(d.org.name) + `<main class="wrap">
      <h1>${esc(t('po_hello', { name: d.patient.first_name }))}</h1>

      ${pend.map(c => `<div class="warn pendcn"><b>${esc(c.procedure)}${c.tooth ? ' · ' + esc(t('tooth_n', { n: c.tooth })) : ''}</b>
        <a class="btn small ok" href="sign.html?t=${encodeURIComponent(c.sign_token)}">${esc(t('po_sign_now'))}</a></div>`).join('')}

      <section class="card">
        <h2>${esc(t('po_next'))}</h2>
        ${up.length ? apptRow(up[0], true) + (up.length > 1 ? up.slice(1).map(a => apptRow(a)).join('') : '') : `<p class="muted small">${esc(t('po_no_next'))}</p>`}
        <a class="btn ${up.length ? '' : 'primary'} block" href="book.html?s=${encodeURIComponent(d.org.booking_slug)}">${esc(t('po_book'))}</a>
      </section>

      ${d.cases.map(cs => {
        const curIdx = cs.steps.findIndex(x => x.kind === 'step' && x.status !== 'done');
        return `<section class="card"><h2>${esc(t('po_cases'))}: ${esc(cs.title)}${cs.tooth ? ' · ' + esc(t('tooth_n', { n: cs.tooth })) : ''}</h2>
          <ol class="tl">${cs.steps.map((st, i) => {
            const cls = st.kind === 'event' ? 'ev' : st.status === 'done' ? 'done' : i === curIdx ? 'cur' : '';
            const when = st.done_at ? fDate.format(new Date(st.done_at)) : st.due_date ? t('cs_due', { d: fDate.format(new Date(st.due_date + 'T12:00')) }) : '';
            return `<li class="${cls}"><span class="dot" aria-hidden="true"></span><div class="tlb"><b>${esc(st.title)}</b>${when ? `<small>${esc(when)}</small>` : ''}${st.note ? `<small>${esc(st.note)}</small>` : ''}</div></li>`;
          }).join('')}</ol></section>`; }).join('')}

      <section class="card"><h2>${esc(t('po_notes'))}</h2>
        ${d.notes.length ? d.notes.map(n => `<div class="noteitem"><p class="small muted">${esc(fDate.format(new Date(n.created_at)))}${n.doctor ? ' · ' + esc(window.RAFIQ_I18N.dr(n.doctor)) : ''}</p>
          ${n.note ? `<p>${esc(n.note)}</p>` : ''}${n.next ? `<p><b>${esc(t('po_next_visit'))}:</b> ${esc(n.next)}</p>` : ''}</div>`).join('') : `<p class="muted small">${esc(t('po_no_notes'))}</p>`}
      </section>

      ${signed.length ? `<section class="card"><h2>${esc(t('po_consents'))}</h2>${signed.map(c => `<div class="kv"><span>${esc(c.procedure)}${c.tooth ? ' · ' + esc(t('tooth_n', { n: c.tooth })) : ''} · ${esc(fDate.format(new Date(c.signed_at)))}</span>
        <a class="btn link small" href="consent-print.html?portal=1&k=${encodeURIComponent(token)}&id=${encodeURIComponent(c.id)}">${esc(t('po_view'))}</a></div>`).join('')}</section>` : ''}

      ${past.length ? `<details class="card"><summary><h2>${esc(t('po_past'))}</h2></summary>${past.map(a => apptRow(a)).join('')}</details>` : ''}

      <section class="card"><label class="check"><input type="checkbox" id="mk" ${S.mk ? 'checked' : ''}><span>${esc(t('po_marketing'))}<br><small class="muted">${esc(t('po_marketing_hint'))}</small></span></label></section>

      <p class="small muted2 center">${esc(t('po_home_tip'))}</p>
      <p class="legallinks"><a href="privacy.html">${esc(t('lg_privacy'))}</a></p>
      <div class="btnrow"><button class="btn link small" id="out">${esc(t('po_logout'))}</button></div>
    </main>`;
  }

  function render() {
    if (S.state === 'loading') root.innerHTML = head() + `<main class="wrap"><div class="loading small" aria-busy="true"><span class="logo big"></span></div></main>`;
    else if (S.state === 'invalid') root.innerHTML = head() + `<main class="wrap"><div class="card empty">${esc(S.err || t('sg_invalid'))}</div></main>`;
    else if (S.state === 'login') root.innerHTML = loginView();
    else root.innerHTML = homeView();
  }

  async function open() {
    S.state = 'loading'; render();
    try { S.data = await store.portalData(token, S.dev); S.mk = await store.portalMarketingStatus(token, S.dev).catch(() => false); S.state = 'home'; }
    catch (e) { keep(null); S.dev = null; S.state = 'login'; S.err = e.message === 'portal_auth' ? '' : window.RAFIQ_I18N.err(e.message || ''); }
    render();
  }

  root.addEventListener('input', (e) => { if (e.target.id === 'l4') S.last4 = e.target.value.replace(/\D/g, '').slice(0, 4); });
  root.addEventListener('submit', async (e) => {
    e.preventDefault(); if (S.busy) return;
    if (!/^\d{4}$/.test(S.last4)) { S.err = t('sg_last4'); return render(); }
    S.busy = true; S.err = ''; render();
    try { S.dev = await store.portalLogin(token, S.last4); keep(S.dev); S.busy = false; return open(); }
    catch (err) { const raw = err.message || ''; S.err = window.RAFIQ_I18N.err(raw) || t('err_generic'); if (/إيقاف|غير صالح/.test(raw)) S.state = 'invalid'; }
    S.busy = false; render();
  });
  root.addEventListener('change', async (e) => {
    if (e.target.id !== 'mk') return;
    const on = e.target.checked; e.target.disabled = true;
    try { S.mk = await store.portalMarketing(token, S.dev, on); } catch (x) { S.mk = !on; }
    render();
  });
  root.addEventListener('click', async (e) => {
    if (e.target.id === 'out') { const d = S.dev; keep(null); S.dev = null; S.data = null; S.last4 = ''; S.state = 'login'; render(); try { await store.portalLogout(d); } catch (x) {} }
  });

  if (!token) { S.state = 'invalid'; render(); return; }
  S.dev = load()[token] || null;
  if (S.dev) open(); else { S.state = 'login'; render(); }
})();
