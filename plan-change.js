// صفحة المريض: مراجعة تعديل على خطة علاج موقّعة والموافقة عليه أو رفضه (بدون توقيع جديد)
(function () {
  const { t, esc, page, loading, msg, qs, err } = window.RafiqPub;
  const I = window.RAFIQ_I18N, store = window.RafiqStore, root = document.getElementById('app'), token = qs('t');
  const money = (n, c) => new Intl.NumberFormat(I.loc, { maximumFractionDigits: 2 }).format(Number(n || 0)) + ' ' + (!c || c === 'SAR' ? t('cur_sar') : c);
  const S = { info: undefined, name: '', last4: '', busy: false, err: '', done: '', tried: false };

  function table(title, items, discount, total, cur) {
    const sub = items.reduce((s, x) => s + Number(x.price) * (x.qty || 1), 0);
    return `<div class="card"><h2>${esc(title)}</h2><table class="ptable"><tbody>
      ${items.map(x => `<tr><td dir="ltr">${esc(x.tooth || '—')}</td><td>${esc(x.procedure)}${x.qty > 1 ? ' ×' + esc(x.qty) : ''}</td><td class="amt">${esc(money(x.price * (x.qty || 1), cur))}</td></tr>`).join('')}</tbody>
      <tfoot>${Number(discount) > 0 ? `<tr><td colspan="2">${esc(t('tp_discount'))}</td><td class="amt">− ${esc(money(discount, cur))}</td></tr>` : ''}
      <tr class="tot"><td colspan="2">${esc(t('tp_total'))}</td><td class="amt">${esc(money(total, cur))}</td></tr></tfoot></table>${sub < 0 ? '' : ''}</div>`;
  }
  function view() {
    const i = S.info;
    if (i === undefined) return loading();
    if (!i) return msg('', t('pp_invalid'));
    const top = `<p class="small muted">${esc(i.org)}</p><h1>${esc(t('pc_title'))}</h1><p class="muted">${esc(t('po_hello', { name: i.patient_first_name }))} — <b>${esc(i.title)}</b></p>${i.reason ? `<p class="note"><b>${esc(t('pc_reason_l'))}:</b> ${esc(i.reason)}</p>` : ''}`;
    const tabs = table(t('pc_before'), i.old_items, i.old_discount, i.old_total, i.currency) + table(t('pc_after'), i.new_items, i.new_discount, i.new_total, i.currency)
      + (i.new_installments ? `<p class="small"><b>${esc(t('tp_install').replace(/\s*\(.*\)$/, ''))}:</b> ${esc(i.new_installments)}</p>` : '');
    if (S.done) return page(i.org, `<div class="card donebox"><div class="bigtick" aria-hidden="true">✓</div><h1>${esc(t(S.done === 'approved' ? 'pc_done_ok' : 'pc_done_no'))}</h1></div>`);
    if (i.status === 'approved') return page(i.org, top + `<p class="note">${esc(t('pc_done_ok'))}</p>` + tabs);
    if (!i.open) return msg(i.org, t('pc_closed'));
    const miss = (c) => S.tried && c ? 'missing' : '';
    return page(i.org, top + tabs + `<form id="pf" class="stack" novalidate>
      <p class="small muted">${esc(t('pc_hint'))}</p>
      <label class="field ${miss(S.name.trim().split(/\s+/).length < 2)}"><span>${esc(t('sg_name'))}</span><input id="nm" autocomplete="name" value="${esc(S.name)}"></label>
      <label class="field ${miss(!/^\d{4}$/.test(S.last4))}"><span>${esc(t('sg_last4'))}</span><input id="l4" inputmode="numeric" maxlength="4" dir="ltr" autocomplete="off" value="${esc(S.last4)}"></label>
      ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      <button class="btn primary" data-v="1" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('pc_approve'))}</button>
      <button type="button" class="btn" id="rej" ${S.busy ? 'disabled' : ''}>${esc(t('pc_reject'))}</button></form>`);
  }
  function render() { root.innerHTML = view(); }
  async function decide(ok) {
    if (S.busy) return; S.tried = true; S.err = '';
    if (S.name.trim().split(/\s+/).length < 2 || !/^\d{4}$/.test(S.last4)) { S.err = t('pc_need'); return render(); }
    S.busy = true; render();
    try { await store.decidePlanChange(token, ok, S.name.trim(), S.last4); S.done = ok ? 'approved' : 'rejected'; } catch (x) { S.err = err(x.message) || t('err_generic'); }
    S.busy = false; render(); window.scrollTo(0, 0);
  }
  root.addEventListener('input', (e) => { if (e.target.id === 'nm') S.name = e.target.value; if (e.target.id === 'l4') S.last4 = e.target.value.replace(/\D/g, '').slice(0, 4); });
  root.addEventListener('submit', (e) => { e.preventDefault(); decide(true); });
  root.addEventListener('click', (e) => { if (e.target.id === 'rej') decide(false); });
  (async () => { try { S.info = token ? await store.planChangeInfo(token) : null; } catch (e) { S.info = null; } render(); })();
})();
