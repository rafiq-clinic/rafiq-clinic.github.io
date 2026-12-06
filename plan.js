// صفحة خطة العلاج للمريض: يراجع البنود والتكلفة ويوافق ويوقّع
(function () {
  const { t, esc, page, loading, msg, qs, dr, err } = window.RafiqPub;
  const I = window.RAFIQ_I18N, store = window.RafiqStore, root = document.getElementById('app'), token = qs('t');
  const fD = new Intl.DateTimeFormat(I.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const money = (n, c) => new Intl.NumberFormat(I.loc, { maximumFractionDigits: 2 }).format(Number(n || 0)) + ' ' + (!c || c === 'SAR' ? t('cur_sar') : c);
  const S = { hist: [], info: undefined, agree: false, name: '', last4: '', inked: false, tried: false, busy: false, err: '', done: false };
  let pad = null, ctx = null, drawing = false, last = null, padW = 0;

  function table(i) {
    const sub = i.items.reduce((s, x) => s + Number(x.price) * (x.qty || 1), 0);
    return `<div class="card"><table class="ptable"><thead><tr><th>${esc(t('tp_tooth'))}</th><th>${esc(t('tp_proc'))}</th><th>${esc(t('tp_price'))}</th></tr></thead><tbody>
      ${i.items.map(x => `<tr><td dir="ltr">${esc(x.tooth || '—')}</td><td>${esc(x.procedure)}${x.qty > 1 ? ' ×' + esc(x.qty) : ''}</td><td class="amt">${esc(money(x.price * (x.qty || 1), i.currency))}</td></tr>`).join('')}</tbody>
      <tfoot>${Number(i.discount) > 0 ? `<tr><td colspan="2">${esc(t('tp_subtotal'))}</td><td class="amt">${esc(money(sub, i.currency))}</td></tr><tr><td colspan="2">${esc(t('tp_discount'))}</td><td class="amt">− ${esc(money(i.discount, i.currency))}</td></tr>` : ''}
      <tr class="tot"><td colspan="2">${esc(t('tp_total'))}</td><td class="amt">${esc(money(i.total, i.currency))}</td></tr></tfoot></table>
      ${i.installments ? `<p class="small"><b>${esc(t('tp_install').replace(/\s*\(.*\)$/, ''))}:</b> ${esc(i.installments)}</p>` : ''}
      ${i.notes ? `<p class="small">${esc(i.notes)}</p>` : ''}
      <p class="small muted">${esc(t('pp_hint'))}</p></div>`;
  }
  function view() {
    const i = S.info;
    if (i === undefined) return loading();
    if (!i) return msg('', t('pp_invalid'));
    const top = `<p class="small muted">${esc(i.org)} · ${esc(dr(i.doctor))}</p><h1>${esc(t('pp_title'))}</h1><p class="muted">${esc(t('po_hello', { name: i.patient_first_name }))} — <b>${esc(i.title)}</b></p>`;
    if (S.done) return page(i.org, `<div class="card donebox"><div class="bigtick" aria-hidden="true">✓</div><h1>${esc(t('pp_done'))}</h1><p class="muted">${esc(t('pp_done_b'))}</p></div>` + table(i));
    const hist = S.hist && S.hist.length ? `<div class="card"><h2>${esc(t('pc_hist_title'))}</h2><ul class="small">${S.hist.map(h => `<li>${esc(t('pc_hist_row', { d: fD.format(new Date(h.decided_at)), a: money(h.old_total, i.currency), b: money(h.new_total, i.currency) }))}</li>`).join('')}</ul></div>` : '';
    if (i.accepted) return page(i.org, top + `<p class="note">${esc(t('pp_accepted', { d: fD.format(new Date(i.accepted_at)) }))}</p>` + table(i) + hist);
    if (!i.open) return msg(i.org, t('pp_invalid'));
    const miss = (c) => S.tried && c ? 'missing' : '';
    return page(i.org, top + table(i) + `<form id="pf" class="stack" novalidate>
      <div class="q ${miss(!S.agree)}"><label class="check"><input type="checkbox" id="ag" ${S.agree ? 'checked' : ''}><span>${esc(t('pp_agree'))}</span></label></div>
      <label class="field ${miss(S.name.trim().split(/\s+/).length < 2)}"><span>${esc(t('sg_name'))}</span><input id="nm" autocomplete="name" value="${esc(S.name)}"></label>
      <label class="field ${miss(!/^\d{4}$/.test(S.last4))}"><span>${esc(t('sg_last4'))}</span><input id="l4" inputmode="numeric" maxlength="4" dir="ltr" autocomplete="off" value="${esc(S.last4)}"></label>
      <div class="q ${miss(!S.inked)}"><div class="shead"><p class="ql">${esc(t('sg_pad'))}</p><button type="button" class="btn link small" id="clr">${esc(t('sg_clear'))}</button></div>
        <canvas id="pad" class="sigpad" aria-label="${esc(t('sg_pad'))}"></canvas></div>
      ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      <button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('pp_submit'))}</button></form>`);
  }
  function render() {
    const keep = pad && S.inked ? pad.toDataURL('image/png') : null;
    root.innerHTML = view(); pad = document.getElementById('pad'); if (pad) setupPad(keep);
  }
  function sizePad(restore) {
    const r = window.devicePixelRatio || 1, w = pad.clientWidth, h = pad.clientHeight; if (!w) return; padW = w;
    pad.width = Math.round(w * r); pad.height = Math.round(h * r);
    ctx = pad.getContext('2d'); ctx.setTransform(r, 0, 0, r, 0, 0); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0B1F3A';
    if (restore) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, w, h); im.src = restore; }
  }
  function setupPad(restore) {
    sizePad(restore);
    const pt = (e) => { const b = pad.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    pad.addEventListener('pointerdown', (e) => { drawing = true; last = pt(e); pad.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.arc(last.x, last.y, 1.1, 0, 7); ctx.fillStyle = ctx.strokeStyle; ctx.fill(); e.preventDefault(); });
    pad.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pt(e); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; S.inked = true; e.preventDefault(); });
    const end = () => { drawing = false; }; pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
  }
  function exportSig() {
    const k = Math.min(1, 600 / pad.width), c = document.createElement('canvas');
    c.width = Math.round(pad.width * k); c.height = Math.round(pad.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(pad, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }
  root.addEventListener('change', (e) => { if (e.target.id === 'ag') S.agree = e.target.checked; });
  root.addEventListener('input', (e) => { if (e.target.id === 'nm') S.name = e.target.value; if (e.target.id === 'l4') S.last4 = e.target.value.replace(/\D/g, '').slice(0, 4); });
  root.addEventListener('click', (e) => { if (e.target.id === 'clr') { S.inked = false; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, pad.width, pad.height); ctx.restore(); } });
  root.addEventListener('submit', async (e) => {
    e.preventDefault(); if (S.busy) return; S.tried = true; S.err = '';
    if (!S.agree || S.name.trim().split(/\s+/).length < 2 || !/^\d{4}$/.test(S.last4) || !S.inked) { S.err = t('pp_need'); return render(); }
    S.busy = true; const sig = exportSig(); render();
    try { await store.acceptPlan(token, { signature: sig, name: S.name.trim(), last4: S.last4 }); S.done = true; } catch (x) { S.err = err(x.message) || t('err_generic'); }
    S.busy = false; render(); window.scrollTo(0, S.done ? 0 : document.body.scrollHeight);
  });
  window.addEventListener('resize', () => { if (pad && document.body.contains(pad) && pad.clientWidth && pad.clientWidth !== padW) sizePad(S.inked ? pad.toDataURL('image/png') : null); });
  (async () => { try { S.info = token ? await store.planInfo(token) : null; if (S.info && S.info.accepted) S.hist = await store.planHistory(token).catch(() => []); } catch (e) { S.info = null; } render(); })();
})();
