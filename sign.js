// صفحة توقيع الإقرار (برابط خاص يُرسل للمريض، بدون تسجيل دخول)
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fDT = new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const root = document.getElementById('app');
  const token = new URLSearchParams(location.search).get('t') || '';
  const S = { info: undefined, err: '', busy: false, done: null, ack: [false, false, false], name: '', last4: '', inked: false, tried: false };
  let pad = null, ctx = null, drawing = false, last = null;

  const head = () => `<header class="top"><div class="brand"><span class="logo"></span>${esc(t('app_name'))}</div></header>`;

  function view() {
    const i = S.info;
    if (i === undefined) return head() + `<main class="wrap"><div class="loading small" aria-busy="true"><span class="logo big"></span></div></main>`;
    if (!i) return head() + `<main class="wrap"><div class="card empty">${esc(t('sg_invalid'))}</div></main>`;
    if (S.done) return head() + `<main class="wrap"><div class="card donebox"><div class="bigtick" aria-hidden="true">✓</div><h1>${esc(t('sg_done_t'))}</h1><p class="muted">${esc(t('sg_done_b', { doc: S.done.doc_no || i.doc_no }))}</p></div></main>`;
    if (i.signed) return head() + `<main class="wrap"><div class="card empty">${esc(t('sg_already', { d: fDT.format(new Date(i.signed_at)) }))}</div></main>`;
    if (!i.open) return head() + `<main class="wrap"><div class="card empty">${esc(t('sg_invalid'))}</div></main>`;
    const miss = (c) => S.tried && c ? 'missing' : '';
    return head() + `<main class="wrap">
      <p class="small muted">${esc(t('sg_by', { org: i.org, doctor: window.RAFIQ_I18N.dr(i.doctor) }))}</p>
      <h1>${esc(t('sg_title'))}</h1>
      <div class="card">
        <div class="kv"><span>${esc(t('cn_proc'))}</span><b>${esc(i.procedure)}${i.tooth ? ' · ' + esc(t('tooth_n', { n: i.tooth })) : ''}</b></div>
        <div class="kv"><span>${esc(t('sg_patient'))}</span><b>${esc(i.patient_first_name)}</b></div>
        <div class="kv"><span>${esc(t('pr_doc'))}</span><b dir="ltr">${esc(i.doc_no)}</b></div>
      </div>
      <article class="card cnbody">${esc(i.body).replace(/\n/g, '<br>')}</article>
      <form id="sf" class="stack" novalidate>
        <div class="q ${miss(!S.ack.every(Boolean))}">${[1, 2, 3].map(n => `<label class="check"><input type="checkbox" data-ack="${n - 1}" ${S.ack[n - 1] ? 'checked' : ''}><span>${esc(t('sg_ack' + n))}</span></label>`).join('')}</div>
        <label class="field ${miss(S.name.trim().split(/\s+/).length < 2)}"><span>${esc(t('sg_name'))}</span><input id="nm" autocomplete="name" value="${esc(S.name)}"><small class="muted2">${esc(t('sg_name_hint'))}</small></label>
        <label class="field ${miss(!/^\d{4}$/.test(S.last4))}"><span>${esc(t('sg_last4'))}</span><input id="l4" inputmode="numeric" maxlength="4" dir="ltr" autocomplete="off" value="${esc(S.last4)}"></label>
        <div class="q ${miss(!S.inked)}"><div class="shead"><p class="ql">${esc(t('sg_pad'))}</p><button type="button" class="btn link small" id="clr">${esc(t('sg_clear'))}</button></div>
          <canvas id="pad" class="sigpad" aria-label="${esc(t('sg_pad'))}"></canvas></div>
        ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
        <button class="btn primary" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('sg_submit'))}</button>
      </form></main>`;
  }

  function render() {
    const keep = pad && S.inked ? pad.toDataURL('image/png') : null;
    root.innerHTML = view();
    pad = document.getElementById('pad');
    if (pad) setupPad(keep);
  }

  // ضبط مقاس لوحة التوقيع (بدون إعادة بناء الصفحة حتى لا تُغلق لوحة المفاتيح على الجوال)
  let padW = 0;
  function sizePad(restore) {
    const r = window.devicePixelRatio || 1, w = pad.clientWidth, h = pad.clientHeight;
    if (!w) return; padW = w;
    pad.width = Math.round(w * r); pad.height = Math.round(h * r);
    ctx = pad.getContext('2d'); ctx.setTransform(r, 0, 0, r, 0, 0);
    ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0B1F3A';
    if (restore) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, w, h); im.src = restore; }
  }
  function setupPad(restore) {
    sizePad(restore);
    const pt = (e) => { const b = pad.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    pad.addEventListener('pointerdown', (e) => { drawing = true; last = pt(e); pad.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.arc(last.x, last.y, 1.1, 0, 7); ctx.fillStyle = ctx.strokeStyle; ctx.fill(); e.preventDefault(); });
    pad.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pt(e); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; S.inked = true; e.preventDefault(); });
    const end = () => { drawing = false; };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
  }

  // تصغير التوقيع: خلفية بيضاء وعرض أقصى ٦٠٠ بكسل حتى يبقى الحجم صغيراً
  function exportSig() {
    const k = Math.min(1, 600 / pad.width), c = document.createElement('canvas');
    c.width = Math.round(pad.width * k); c.height = Math.round(pad.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(pad, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }

  root.addEventListener('change', (e) => { if (e.target.dataset.ack != null) S.ack[+e.target.dataset.ack] = e.target.checked; });
  root.addEventListener('input', (e) => { if (e.target.id === 'nm') S.name = e.target.value; if (e.target.id === 'l4') S.last4 = e.target.value.replace(/\D/g, '').slice(0, 4); });
  root.addEventListener('click', (e) => { if (e.target.id === 'clr') { S.inked = false; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, pad.width, pad.height); ctx.restore(); } });
  root.addEventListener('submit', async (e) => {
    e.preventDefault(); if (S.busy) return;
    S.tried = true; S.err = '';
    if (!S.ack.every(Boolean) || S.name.trim().split(/\s+/).length < 2 || !/^\d{4}$/.test(S.last4) || !S.inked) { S.err = t('sg_need'); render(); return; }
    S.busy = true; const sig = exportSig(); render();
    try { S.done = await store.signConsent(token, { signature: sig, name: S.name.trim(), last4: S.last4, ack: { read: true, explained: true, agree: true } }) || {}; }
    catch (err) { S.err = window.RAFIQ_I18N.err(err.message) || t('err_generic'); }
    S.busy = false; render(); window.scrollTo(0, S.done ? 0 : document.body.scrollHeight);
  });
  // تغيّر العرض فقط (تدوير الشاشة)؛ ظهور لوحة المفاتيح يغيّر الارتفاع ولا يمسّ التوقيع
  window.addEventListener('resize', () => { if (pad && document.body.contains(pad) && pad.clientWidth && pad.clientWidth !== padW) sizePad(S.inked ? pad.toDataURL('image/png') : null); });

  (async () => {
    try { S.info = token ? await store.consentInfo(token) : null; } catch (e) { S.info = null; }
    render();
  })();
})();
