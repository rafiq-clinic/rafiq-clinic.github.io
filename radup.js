// v65: «رفع الأشعة» للتمريض وفني الأشعة — ابحث عن المريض ثم ارفع له الأشعة المقطعية والصور
(function () {
  const store = window.RafiqStore;
  const I18 = window.RAFIQ_I18N, L = I18.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rr = () => window.RafiqApp && window.RafiqApp.rerender && window.RafiqApp.rerender();
  const org = () => (window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org()) || {};
  const U = { q: '', list: null, busy: false, err: '', pick: null };

  function open() { Object.assign(U, { q: '', list: null, busy: false, err: '', pick: null }); }

  async function search(q) {
    U.q = (q || '').trim(); U.err = ''; U.pick = null;
    if (!U.q) { U.list = null; return rr(); }
    U.busy = true; rr();
    try {
      if (store.isDemo) {
        const all = await store.listPatients('');
        U.list = (all.items || all).filter(p => p.full_name.includes(U.q) || String(p.file_no) === U.q).slice(0, 20)
          .map(p => ({ id: p.id, full_name: p.full_name, file_no: p.file_no, phone_tail: String(p.phone || '').slice(-4), birth_year: p.birth_year }));
      } else {
        const c = await store._int.client();
        const { data, error } = await c.rpc('staff_find_patients', { p_org: org().id, p_q: U.q });
        if (error) throw error;
        U.list = data || [];
      }
    } catch (e) { U.list = []; U.err = t('ru_err') + ' (' + (e.code || e.message || '?') + ')'; }
    U.busy = false; rr();
  }

  function pick(id) {
    const p = (U.list || []).find(x => x.id === id); if (!p) return;
    U.pick = p;
    if (window.RafiqRad) window.RafiqRad.load(p.id, rr);
    rr(); window.scrollTo(0, 0);
  }

  function view() {
    const o = org();
    if (U.pick) {
      const p = U.pick, d = { patient: { id: p.id, full_name: p.full_name } };
      return `<div class="pagehead"><button class="btn ghost small" data-act="ru-back">‹ ${esc(t('ru_other'))}</button></div>
        <section class="card"><h1 class="runame">${esc(p.full_name)}</h1>
          <p class="muted">${esc(t('file_no', { n: p.file_no }))}${p.phone_tail ? ` · <span dir="ltr">\u2066•••${esc(p.phone_tail)}\u2069</span>` : ''}${p.birth_year ? ' · ' + esc(p.birth_year) : ''}</p></section>
        ${window.RafiqRad ? window.RafiqRad.card(d, o) : ''}
        <p class="small muted">${esc(t('ru_privacy'))}</p>`;
    }
    const rows = U.list;
    return `<section class="card"><h1>${esc(t('m_radup'))}</h1><p class="muted">${esc(t('ru_hint'))}</p>
      <form class="rusearch" data-act="ru-search" onsubmit="return false">
        <input name="q" type="search" autocomplete="off" value="${esc(U.q)}" placeholder="${esc(t('ru_ph'))}" aria-label="${esc(t('ru_ph'))}">
        <button class="btn primary" type="submit" ${U.busy ? 'disabled' : ''}>${esc(U.busy ? t('ru_searching') : t('ru_search'))}</button>
      </form>
      ${U.err ? `<p class="err" role="alert">${esc(U.err)}</p>` : ''}
      ${rows ? (rows.length ? `<div class="list ruresults">${rows.map(p => `<button type="button" class="kv rurow" data-act="ru-pick" data-id="${esc(p.id)}">
          <span><b>${esc(p.full_name)}</b><small class="muted"> · ${esc(t('file_no', { n: p.file_no }))}${p.phone_tail ? ` · <span dir="ltr">\u2066•••${esc(p.phone_tail)}\u2069</span>` : ''}</small></span><span>›</span></button>`).join('')}</div>`
        : `<p class="muted">${esc(t('ru_none'))}</p>`) : ''}
    </section>`;
  }

  async function handle(el) {
    const a = el.dataset.act;
    if (a === 'ru-pick') return pick(el.dataset.id);
    if (a === 'ru-back') { U.pick = null; return rr(); }
  }
  async function submit(form) {
    if (form.dataset.act === 'ru-search') return search(new FormData(form).get('q'));
  }

  window.RafiqRadUp = { open, view, handle, submit, state: U };
})();
