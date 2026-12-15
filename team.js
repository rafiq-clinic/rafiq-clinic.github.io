// فريق العمل: دعوة الأطباء وموظفي الاستقبال، وإدارة الأعضاء (للمدير فقط)
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.cur;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const fDate = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { day: 'numeric', month: 'long' });

  const T = { loaded: false, err: '', busy: false, members: [], invites: [], role: 'reception', dep: '', last: null, copied: '', share: '', selfDoc: false, selfDep: '', confirm: '' };

  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const inviteLink = (tok) => base() + 'index.html?invite=' + encodeURIComponent(tok);
  const depName = (org, id) => { const d = (org.departments || []).find(x => x.id === id); return d ? (store.depLabel ? store.depLabel(d) : (L.specialties[d.specialty] || d.name || d.specialty)) : ''; };
  const roleNames = (roles) => roles.filter(r => r !== 'admin' || true).map(r => t('role_' + r)).join(' · ');

  async function load(org, rerender) {
    T.loaded = false; T.err = ''; T.last = null; T.confirm = ''; T.selfDoc = false;
    T.role = org.kind === 'complex' ? 'doctor' : 'reception';
    T.dep = (org.departments[0] || {}).id || '';
    try { [T.members, T.invites] = await Promise.all([store.listMembers(), store.listInvites()]); }
    catch (e) { T.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
    T.loaded = true; rerender();
  }

  const msgFor = (org, inv) => t('tm_wa', { org: org.name, role: t('role_' + inv.role), link: inviteLink(inv.token) });
  const shareRow = (text, link, fallback) => window.RafiqChan && window.RafiqChan.share ? window.RafiqChan.share(text, link) : `<div class="btnrow wrap start">${fallback}</div>`;

  function inviteCard(org) {
    const complex = org.kind === 'complex';
    const roles = (complex ? ['doctor', 'reception'] : ['reception']).concat(window.RafiqStore.orgHasLab && window.RafiqStore.orgHasLab(org) ? ['lab'] : []).concat(['hr', 'nurse', 'radtech']).concat((org.departments || []).some(d => d.specialty === 'dental') ? ['dlab'] : []);
    const wa = T.last ? 'https://wa.me/?text=' + encodeURIComponent(msgFor(org, T.last)) : '';
    return `<section class="card">
      <h2>${esc(t('tm_invite_title'))}</h2>
      <form data-act="t-invite" class="stack">
        <div class="field"><span>${esc(t('tm_role'))}</span>
          <div class="chips">${roles.map(r => `<button type="button" class="chip ${T.role === r ? 'sel' : ''}" data-act="t-role" data-v="${r}">${esc(t('role_' + r))}</button>`).join('')}</div></div>
        ${T.role === 'doctor' && complex ? `<label class="field"><span>${esc(t('tm_dep'))}</span><select data-act="t-dep">${org.departments.map(d => `<option value="${esc(d.id)}" ${T.dep === d.id ? 'selected' : ''}>${esc(depName(org, d.id))}</option>`).join('')}</select></label>` : ''}
        <p class="small muted">${esc(t(T.role === 'doctor' ? 'tm_doc_hint' : T.role === 'lab' ? 'tm_lab_hint' : T.role === 'hr' ? 'tm_hr_hint' : T.role === 'nurse' ? 'tm_nurse_hint' : T.role === 'radtech' ? 'tm_radtech_hint' : T.role === 'dlab' ? 'tm_dlab_hint' : 'tm_rec_hint'))}</p>
        <button class="btn primary" ${T.busy ? 'disabled' : ''}>${esc(T.busy ? t('saving') : t('tm_create'))}</button>
      </form>
      ${T.last ? `<div class="invbox">
        <p><b>${esc(t('tm_link_ready'))}</b></p>
        <p class="small muted">${esc(t('tm_link_hint'))}</p>
        <div class="linkrow"><code dir="ltr">${esc(inviteLink(T.last.token))}</code></div>
        ${shareRow(msgFor(org, T.last), inviteLink(T.last.token), `<a class="btn small wa" href="${esc(wa)}" target="_blank" rel="noopener">${esc(t('tm_send_wa'))}</a>
          <button class="btn small" data-act="t-copy" data-v="${esc(inviteLink(T.last.token))}">${esc(T.copied === T.last.token ? t('copied') : t('copy'))}</button>`)}</div>` : ''}
      ${!complex ? `<p class="note small">${esc(t('tm_clinic_note'))}</p>` : ''}
    </section>`;
  }

  function invitesCard(org) {
    if (!T.invites.length) return '';
    return `<section class="card"><h2>${esc(t('tm_pending'))}</h2>
      ${T.invites.map(i => `<div class="mrow">
        <div class="mwho"><b>${esc(t('role_' + i.role))}${i.department_id ? ' · ' + esc(depName(org, i.department_id)) : ''}</b>
          <small>${esc(t('tm_expires', { d: fDate.format(new Date(i.expires_at)) }))}</small></div>
        <div class="mact">
          <button class="btn small" data-act="t-copy" data-v="${esc(inviteLink(i.token))}">${esc(T.copied === i.token ? t('copied') : t('tm_copy_link'))}</button>
          <button class="btn small" data-act="t-share" data-id="${esc(i.id)}" aria-expanded="${T.share === i.id}">${esc(t('tm_share'))}</button>
          <button class="btn small ${T.confirm === 'inv' + i.id ? 'danger' : 'ghost'}" data-act="t-revoke" data-id="${esc(i.id)}">${esc(T.confirm === 'inv' + i.id ? t('tm_confirm') : t('tm_revoke'))}</button>
        </div></div>${T.share === i.id ? shareRow(msgFor(org, i), inviteLink(i.token), '') : ''}`).join('')}
    </section>`;
  }

  function membersCard(org) {
    const complex = org.kind === 'complex';
    return `<section class="card"><h2>${esc(t('tm_members'))} <small class="muted">(${T.members.filter(m => m.active).length})</small></h2>
      ${T.members.map(m => {
        const me = m.user_id === org.me.user_id;
        return `<div class="mrow ${m.active ? '' : 'off'}">
          <div class="mwho"><b>${esc(m.display_name)}${me ? ' <span class="pill ok">' + esc(t('tm_you')) + '</span>' : ''}${!m.active ? ' <span class="pill dead">' + esc(t('tm_stopped')) + '</span>' : ''}</b>
            <small>${esc(roleNames(m.roles))}${m.department_id ? ' · ' + esc(depName(org, m.department_id)) : ''}</small>${window.RafiqMore ? window.RafiqMore.commissionField(m, org) : ''}</div>
          <div class="mact">${m.is_owner
            ? (complex && !m.roles.includes('doctor') ? `<button class="btn small" data-act="t-selfdoc">${esc(t('tm_self_doc'))}</button>` : '')
            : `<button class="btn small ${T.confirm === 'm' + m.user_id ? 'danger' : 'ghost'}" data-act="t-active" data-id="${esc(m.user_id)}" data-v="${m.active ? '0' : '1'}">${esc(T.confirm === 'm' + m.user_id ? t('tm_confirm') : m.active ? t('tm_stop') : t('tm_resume'))}</button>`}</div>
        </div>
        ${m.is_owner && T.selfDoc ? `<div class="selfdoc">
          <label class="field"><span>${esc(t('tm_dep'))}</span><select data-act="t-selfdep">${org.departments.map(d => `<option value="${esc(d.id)}" ${T.selfDep === d.id ? 'selected' : ''}>${esc(depName(org, d.id))}</option>`).join('')}</select></label>
          <div class="btnrow start"><button class="btn small ok" data-act="t-selfdoc-save">${esc(t('save'))}</button><button class="btn small" data-act="t-selfdoc-cancel">${esc(t('back'))}</button></div>
        </div>` : ''}`;
      }).join('')}
      <p class="small muted">${esc(t('tm_privacy'))}</p>
    </section>`;
  }

  function view(org) {
    if (!T.loaded) return `<h1>${esc(t('m_team'))}</h1><div class="loading small" aria-busy="true"><span class="logo big"></span></div>`;
    return `<h1>${esc(t('m_team'))}</h1>
      ${T.err ? `<p class="err" role="alert">${esc(T.err)}</p>` : ''}
      ${inviteCard(org)}${invitesCard(org)}${membersCard(org)}`;
  }

  async function handle(el, ev, org, ctx) {
    const a = el.dataset.act;
    if (a === 't-role') { T.role = el.dataset.v; T.last = null; return ctx.rerender(); }
    if (a === 't-dep' && ev.type === 'change') { T.dep = el.value; return; }
    if (a === 't-selfdep' && ev.type === 'change') { T.selfDep = el.value; return; }
    if (a === 't-share') { T.share = T.share === el.dataset.id ? '' : el.dataset.id; ctx.rerender(); return; }
    if (a === 't-copy') { try { await navigator.clipboard.writeText(el.dataset.v); } catch (x) {} T.copied = (el.dataset.v.match(/invite=([^&]+)/) || [])[1] || ''; T.copied = decodeURIComponent(T.copied); ctx.rerender(); setTimeout(() => { T.copied = ''; ctx.rerender(); }, 1500); return; }
    if (a === 't-revoke') {
      if (T.confirm !== 'inv' + el.dataset.id) { T.confirm = 'inv' + el.dataset.id; return ctx.rerender(); }
      T.confirm = ''; T.err = '';
      try { await store.revokeInvite(el.dataset.id); T.invites = await store.listInvites(); if (T.last && T.last.id === el.dataset.id) T.last = null; } catch (e) { T.err = window.RAFIQ_I18N.err(e.message); }
      return ctx.rerender();
    }
    if (a === 't-active') {
      const key = 'm' + el.dataset.id;
      if (el.dataset.v === '0' && T.confirm !== key) { T.confirm = key; return ctx.rerender(); }
      T.confirm = ''; T.err = '';
      try { await store.updateMember(el.dataset.id, { active: el.dataset.v === '1' }); T.members = await store.listMembers(); } catch (e) { T.err = window.RAFIQ_I18N.err(e.message); }
      return ctx.rerender();
    }
    if (a === 't-selfdoc') { T.selfDoc = true; T.selfDep = T.selfDep || (org.departments[0] || {}).id || ''; return ctx.rerender(); }
    if (a === 't-selfdoc-cancel') { T.selfDoc = false; return ctx.rerender(); }
    if (a === 't-selfdoc-save') {
      T.err = '';
      try {
        await store.updateMember(org.me.user_id, { roles: Array.from(new Set(org.me.roles.concat('doctor'))), department_id: T.selfDep });
        T.selfDoc = false; await ctx.refreshOrg(); T.members = await store.listMembers();
      } catch (e) { T.err = window.RAFIQ_I18N.err(e.message); }
      return ctx.rerender();
    }
  }

  async function submit(form, org, ctx) {
    if (form.dataset.act !== 't-invite' || T.busy) return;
    T.busy = true; T.err = ''; ctx.rerender();
    try {
      T.last = await store.createInvite({ role: T.role, department_id: T.role === 'doctor' ? T.dep : null });
      T.invites = await store.listInvites();
    } catch (e) { T.err = window.RAFIQ_I18N.err(e.message) || t('err_generic'); }
    T.busy = false; ctx.rerender();
  }

  window.RafiqTeam = { view, load, handle, submit, state: T };
})();
