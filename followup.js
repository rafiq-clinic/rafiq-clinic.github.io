// صفحة المتابعة بعد الإجراء: المريض يطمئن العيادة على حالته في دقيقة
(function () {
  const { t, esc, page, loading, msg, qs, dr, err, L } = window.RafiqPub;
  const store = window.RafiqStore, root = document.getElementById('app'), token = qs('t');
  const S = { info: undefined, pain: null, bleeding: null, swelling: null, fever: null, note: '', busy: false, err: '', done: null };
  const yn = (k) => `<div class="seg">${[['1', 'yes'], ['0', 'no']].map(([v, l]) => `<button type="button" class="chip ${S[k] === (v === '1') ? 'sel' : ''}" data-k="${k}" data-v="${v}">${esc(t(l))}</button>`).join('')}</div>`;
  function view() {
    const i = S.info;
    if (i === undefined) return loading();
    if (!i) return msg('', t('fp_invalid'));
    if (S.done) return page(i.org, `<div class="card donebox"><div class="bigtick" aria-hidden="true">✓</div><h1>${esc(t('fp_thanks'))}</h1>
      <p class="muted">${esc(S.done.flagged ? t('fp_flag') : t('fp_ok'))}</p>${S.done.flagged && i.phone ? `<a class="btn primary" href="tel:${esc(String(i.phone).replace(/[^\d+]/g, ''))}">${esc(t('fp_call'))}</a>` : ''}</div>`);
    if (i.answered) return msg(i.org, t('fp_answered'));
    if (!i.open) return msg(i.org, t('fp_invalid'));
    return page(i.org, `<p class="muted">${esc(t('po_hello', { name: i.patient_first_name }))}</p>
      <h1>${esc(t('fp_title', { title: i.title }))}</h1><p class="small muted">${esc(dr(i.doctor))}</p>
      <form id="ff" class="stack">
        <div class="q"><p class="ql">${esc(t('fp_pain'))}</p><div class="painrow">${Array.from({ length: 11 }, (_, n) => `<button type="button" class="chip ${S.pain === n ? 'sel' : ''} ${n >= 7 ? 'hi' : ''}" data-k="pain" data-v="${n}">${n}</button>`).join('')}</div></div>
        <div class="q"><p class="ql">${esc(t('fp_bleeding'))}</p>${yn('bleeding')}</div>
        <div class="q"><p class="ql">${esc(t('fp_swelling'))}</p><div class="seg">${Object.keys(L.fu_sw).map(k => `<button type="button" class="chip ${S.swelling === k ? 'sel' : ''}" data-k="swelling" data-v="${k}">${esc(L.fu_sw[k])}</button>`).join('')}</div></div>
        <div class="q"><p class="ql">${esc(t('fp_fever'))}</p>${yn('fever')}</div>
        <label class="field"><span>${esc(t('fp_note'))}</span><textarea id="nt" rows="2" maxlength="500">${esc(S.note)}</textarea></label>
        ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
        <button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('in_send'))}</button>
      </form>`);
  }
  const render = () => { root.innerHTML = view(); };
  root.addEventListener('input', (e) => { if (e.target.id === 'nt') S.note = e.target.value; });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k, v = b.dataset.v;
    S[k] = k === 'pain' ? +v : (k === 'swelling' ? v : v === '1'); S.err = ''; render();
  });
  root.addEventListener('submit', async (e) => {
    e.preventDefault(); if (S.busy) return;
    if (S.pain === null || S.bleeding === null || S.swelling === null || S.fever === null) { S.err = t('in_required'); return render(); }
    S.busy = true; render();
    try { S.done = await store.followupAnswer(token, { pain: S.pain, bleeding: S.bleeding, swelling: S.swelling, fever: S.fever, note: S.note.trim() }); } catch (x) { S.err = err(x.message) || t('err_generic'); }
    S.busy = false; render(); window.scrollTo(0, 0);
  });
  (async () => { try { S.info = token ? await store.followupInfo(token) : null; } catch (e) { S.info = null; } render(); })();
})();
