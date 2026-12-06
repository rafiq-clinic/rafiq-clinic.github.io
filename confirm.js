// صفحة تأكيد الموعد أو إلغائه (رابط التذكير)
(function () {
  const { t, esc, page, loading, msg, qs, dr, err } = window.RafiqPub;
  const store = window.RafiqStore, root = document.getElementById('app'), token = qs('t');
  const S = { info: undefined, busy: false, ask: false, err: '', last: '' };
  const fW = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  function view() {
    const i = S.info;
    if (i === undefined) return loading();
    if (!i) return msg('', t('cf_invalid'));
    const book = i.booking_slug ? `<a class="btn block" href="book.html?s=${encodeURIComponent(i.booking_slug)}">${esc(t('cf_rebook'))}</a>` : '';
    let body = `<div class="card apptcard"><p class="small muted">${esc(t('cf_title'))}</p><h1>${esc(fW.format(new Date(i.starts_at)))}</h1>
      <p>${esc(dr(i.doctor))}${i.type ? ' · ' + esc(i.type) : ''}</p></div>`;
    if (i.status === 'pending') body += `<div class="card donebox"><h2>${esc(t('cf_pending'))}</h2><p class="muted">${esc(t('cf_pending_sub'))}</p></div>`;
    else if (i.status === 'cancelled') body += `<div class="card donebox"><h2>${esc(t('cf_cancelled'))}</h2>${book}</div>`;
    else if (i.confirmed && (S.last === 'confirm' || !i.can_change)) body += `<div class="card donebox"><div class="bigtick" aria-hidden="true">✓</div><p>${esc(t('cf_confirmed'))}</p></div>`;
    else if (!i.can_change) body += `<div class="card empty">${esc(t('cf_closed'))}</div>`;
    else if (S.ask) body += `<div class="card stack"><p>${esc(t('cf_cancel_sure'))}</p>
      <button class="btn danger block" data-a="cancel" ${S.busy ? 'disabled' : ''}>${esc(t('cf_yes_cancel'))}</button>
      <button class="btn block" data-a="keep">${esc(t('cf_keep'))}</button></div>`;
    else body += `<div class="stack">${i.confirmed ? `<p class="note">${esc(t('cf_confirmed'))}</p>` : `<button class="btn primary block big" data-a="confirm" ${S.busy ? 'disabled' : ''}>${esc(t('cf_confirm'))}</button>`}
      <button class="btn ghost block" data-a="ask">${esc(t('cf_cancel'))}</button></div>`;
    if (S.err) body += `<p class="err" role="alert">${esc(S.err)}</p>`;
    if (i.whatsapp) body += `<a class="btn block wa" href="https://wa.me/${esc(String(i.whatsapp).replace(/\D/g, ''))}" target="_blank" rel="noopener">${esc(t('cf_whatsapp'))}</a>`;
    return page(i.org, `<p class="muted">${esc(t('po_hello', { name: i.patient_first_name }))}</p>` + body);
  }
  const render = () => { root.innerHTML = view(); };
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]'); if (!b || S.busy) return;
    const a = b.dataset.a; S.err = '';
    if (a === 'ask') { S.ask = true; return render(); }
    if (a === 'keep') { S.ask = false; return render(); }
    S.busy = true; render();
    try { S.info = await store.apptRespond(token, a) || S.info; S.last = a; S.ask = false; } catch (x) { S.err = err(x.message) || t('err_generic'); }
    S.busy = false; render();
  });
  (async () => { try { S.info = token ? await store.apptInfo(token) : null; } catch (e) { S.info = null; } render(); })();
})();
