// صفحة تقييم الزيارة: ٤–٥ نجوم ← دعوة لتقييم Google، أقل ← تصل للعيادة فقط
(function () {
  const { t, esc, page, loading, msg, qs, dr, err } = window.RafiqPub;
  const store = window.RafiqStore, root = document.getElementById('app'), token = qs('t');
  const S = { info: undefined, rating: 0, comment: '', busy: false, err: '', done: null };
  function view() {
    const i = S.info;
    if (i === undefined) return loading();
    if (!i) return msg('', t('rp_invalid'));
    if (S.done) return page(i.org, `<div class="card donebox"><div class="bigtick" aria-hidden="true">✓</div><h1>${esc(t('rp_thanks'))}</h1>
      ${S.rating <= 3 ? `<p class="muted">${esc(t('rp_thanks_low'))}</p>` : ''}
      ${S.done.google_url ? `<p>${esc(t('rp_google'))}</p><a class="btn primary block" href="${esc(S.done.google_url)}" target="_blank" rel="noopener">${esc(t('rp_google_btn'))}</a>` : ''}</div>`);
    if (i.done) return msg(i.org, t('rp_done'));
    if (!i.open) return msg(i.org, t('rp_invalid'));
    return page(i.org, `<p class="muted">${esc(t('po_hello', { name: i.patient_first_name }))}</p>
      <h1>${esc(t('rp_title'))}</h1><p class="small muted">${esc(dr(i.doctor))}</p>
      <form id="rf" class="card stack">
        <div class="starpick" role="radiogroup" aria-label="${esc(t('rp_pick'))}">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="${S.rating === n}" aria-label="${n}" class="${n <= S.rating ? 'on' : ''}" data-r="${n}">★</button>`).join('')}</div>
        <label class="field"><span>${esc(t('rp_comment'))}</span><textarea id="cm" rows="3" maxlength="1000">${esc(S.comment)}</textarea></label>
        ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
        <button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('rp_send'))}</button>
      </form>`);
  }
  const render = () => { root.innerHTML = view(); };
  root.addEventListener('input', (e) => { if (e.target.id === 'cm') S.comment = e.target.value; });
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) { S.rating = +b.dataset.r; S.err = ''; render(); } });
  root.addEventListener('submit', async (e) => {
    e.preventDefault(); if (S.busy) return;
    if (!S.rating) { S.err = t('rp_pick'); return render(); }
    S.busy = true; S.err = ''; render();
    try { S.done = await store.submitReview(token, S.rating, S.comment) || { ok: true }; } catch (x) { S.err = err(x.message) || t('err_generic'); }
    S.busy = false; render();
  });
  (async () => { try { S.info = token ? await store.reviewInfo(token) : null; } catch (e) { S.info = null; } render(); })();
})();
