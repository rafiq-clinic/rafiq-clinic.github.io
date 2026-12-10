// v53: عارض CBCT الأساسي — ثلاثة اتجاهات (محوري/تاجي/سهمي)، تمرير، سطوع وتباين، تكبير، تحريك، قياس، متوسط سماكة
(function () {
  const D = window.RafiqDicom, R = window.RafiqRad, I18 = window.RAFIQ_I18N, root = document.getElementById('app');
  const AR = {
    back: 'رجوع', title: 'معاينة الأشعة', loading: 'جارٍ تنزيل الفحص…', parsing: 'جارٍ تجهيز الصور…', of: 'من', mb: 'ميجا',
    axial: 'محوري', coronal: 'تاجي', sagittal: 'سهمي', t_cross: 'تحديد الموضع', t_wl: 'السطوع والتباين', t_pan: 'تحريك', t_zoom: 'تكبير', t_ruler: 'قياس',
    p_auto: 'تلقائي', p_bone: 'عظم', p_soft: 'نسيج رخو', invert: 'عكس', flip: 'قلب رأسي', reset: 'إعادة الضبط', slab: 'سماكة الشريحة', mm: 'مم', val: 'القيمة', dl: 'تنزيل الملف',
    note: 'للمعاينة والقياس التقريبي فقط، وليس بديلًا عن برنامج الأشعة المعتمد.', pick: 'اللوحة',
    e_open: 'تعذّر فتح هذا الفحص. سجّل الدخول من التطبيق بحساب الطبيب المرتبط بالمريض.', e_app: 'فتح التطبيق', e_nd: 'هذا الملف ليس فحص DICOM.', e_net: 'تعذّر تنزيل الفحص. تحقق من الاتصال وأعد المحاولة.',
    decoding: 'جارٍ فك ضغط الصور…', e_decode: 'تعذّر فك ضغط الصور في هذا الملف. أعد التصدير من iRYS بخيار «Sequence of original axials images» أو أرسل لي رمز الخطأ.',
    e_ts: 'صيغة ضغط الصور في هذا الملف غير مدعومة في العارض. أعد التصدير من iRYS بخيار «Sequence of original axials images» (غير مضغوط).',
    e_color: 'الصور الملوّنة غير مدعومة في العارض.', e_bits: 'عمق البكسل في هذا الملف غير مدعوم.', e_dims: 'ملف DICOM ناقص أو غير مكتمل.', e_nopixels: 'لا توجد بيانات صور في هذا الملف.', e_trunc: 'الملف مقطوع قبل اكتمال الصور.',
    e_mem: 'الجهاز لا يتسع لهذا الفحص. افتحه من حاسوب.', demo: 'العارض غير متاح في الوضع التجريبي.', retry: 'إعادة المحاولة', dims: 'الأبعاد', sp: 'التباعد', pano: 'بانوراما', t_arch: 'رسم القوس', clr_arch: 'مسح القوس', pthick: 'سماكة البانوراما', arch_hint: 'لعرض البانوراما: اختر «رسم القوس» ثم المس على المقطع المحوري نقاطًا على طول قوس الأسنان من طرف إلى طرف (5 نقاط أو أكثر). استخدم مقطعًا يمر بجذور الأسنان.'
  };
  const EN = {
    back: 'Back', title: 'Radiology viewer', loading: 'Downloading the study…', parsing: 'Preparing images…', of: 'of', mb: 'MB',
    axial: 'Axial', coronal: 'Coronal', sagittal: 'Sagittal', t_cross: 'Locate', t_wl: 'Brightness / contrast', t_pan: 'Pan', t_zoom: 'Zoom', t_ruler: 'Measure',
    p_auto: 'Auto', p_bone: 'Bone', p_soft: 'Soft tissue', invert: 'Invert', flip: 'Flip vertical', reset: 'Reset', slab: 'Slab thickness', mm: 'mm', val: 'Value', dl: 'Download file',
    note: 'For preview and approximate measurement only; not a replacement for the approved radiology software.', pick: 'Pane',
    e_open: 'Could not open this study. Sign in from the app with the doctor account linked to the patient.', e_app: 'Open the app', e_nd: 'This file is not a DICOM study.', e_net: 'Could not download the study. Check the connection and retry.',
    decoding: 'Decompressing images…', e_decode: 'Could not decompress the images in this file.',
    e_ts: 'This file’s image compression is not supported by the viewer. Re-export from iRYS with “Sequence of original axials images” (uncompressed).',
    e_color: 'Color images are not supported by the viewer.', e_bits: 'This pixel depth is not supported.', e_dims: 'The DICOM file is incomplete.', e_nopixels: 'There is no image data in this file.', e_trunc: 'The file is cut off before the images end.',
    e_mem: 'This device cannot hold the study. Open it on a computer.', demo: 'The viewer is not available in demo mode.', retry: 'Retry', dims: 'Dimensions', sp: 'Spacing', pano: 'Panoramic', t_arch: 'Draw arch', clr_arch: 'Clear arch', pthick: 'Panoramic thickness', arch_hint: 'For a panoramic view: choose “Draw arch”, then tap points along the dental arch on the axial view from one end to the other (5 or more). Use a slice through the tooth roots.'
  };
  const L = I18.lang === 'en' ? EN : AR;
  const t = (k) => L[k] || k;
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const id = new URLSearchParams(location.search).get('s') || '';
  const back = () => { if (history.length > 1) history.back(); else location.href = './'; };
  const msg = (text, extra) => { root.innerHTML = `<div class="dvmsg"><p>${esc(text)}</p>${extra || ''}<p><button class="dvbtn" data-dv="back">${esc(t('back'))}</button></p></div>`; };
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-dv="back"]'); if (b) back(); });

  const VIEWS = ['axial', 'coronal', 'sagittal'], ALL = ['axial', 'coronal', 'sagittal', 'pano'];
  let V = null;

  // ---------- التنزيل مع شريط تقدم ----------
  // v56: تنزيل على أجزاء (Range) بأربعة اتصالات متوازية مع إعادة المحاولة لكل جزء — يتحمّل انقطاع شبكة الجوال
  async function download(url, size) {
    let total = size || 0;
    if (!total) { const h = await fetch(url, { headers: { Range: 'bytes=0-0' } }); const cr = h.headers.get('Content-Range'); total = cr ? parseInt(cr.split('/')[1], 10) : 0; }
    if (!total) { const r0 = await fetch(url); if (!r0.ok) throw new Error('net'); return await r0.arrayBuffer(); }
    let u8; try { u8 = new Uint8Array(total); } catch (e) { throw new Error('mem'); }
    const CH = 4 * 1048576, n = Math.ceil(total / CH); let next = 0, got = 0, failed = null;
    async function one(i) {
      const s0 = i * CH, e0 = Math.min(total, s0 + CH) - 1;
      for (let a = 0; a < 8; a++) {
        try {
          const r = await fetch(url, { headers: { Range: 'bytes=' + s0 + '-' + e0 } });
          if (r.status !== 206 && !(r.status === 200 && total <= CH)) throw new Error('st' + r.status);
          const b = new Uint8Array(await r.arrayBuffer());
          if (b.length !== e0 - s0 + 1) throw new Error('len');
          u8.set(b, s0); got += b.length; progress(got, total); return;
        } catch (e) { if (a === 7) throw e; await new Promise(res => setTimeout(res, 400 * (a + 1))); }
      }
    }
    async function worker() { while (!failed) { const i = next++; if (i >= n) return; try { await one(i); } catch (e) { failed = e; } } }
    await Promise.all([worker(), worker(), worker(), worker()]);
    if (failed) throw new Error('net');
    return u8.buffer;
  }
  function progress(got, total) {
    const bar = document.getElementById('dvbar'), tx = document.getElementById('dvtx'); if (!bar || !tx) return;
    bar.style.width = Math.round(got / total * 100) + '%';
    tx.textContent = t('loading') + ' ' + Math.round(got / 1048576) + ' ' + t('of') + ' ' + Math.round(total / 1048576) + ' ' + t('mb');
  }

  // ---------- العارض ----------
  function init(vol, study, url) {
    const st = D.stats(vol.pixels);
    V = { vol, st, study, url, invert: false, tool: 'cross', zoom: 1, slabMm: 0, active: 'axial', zUp: vol.zUp, pan: {}, lines: {}, img: {}, off: {}, panes: {}, arch: [], pTh: 10, pano: null,
      ix: vol.cols >> 1, iy: vol.rows >> 1, iz: vol.frames >> 1, wc: 0, ww: 1, preset: 'auto' };
    ALL.forEach(v => { V.pan[v] = { x: 0, y: 0 }; V.lines[v] = null; });
    applyPreset('auto', true);
    build();
    drawAll();
  }
  function applyPreset(p, silent) {
    const st = V.st; V.preset = p;
    let lo, hi;
    if (p === 'bone') { lo = st.pct(0.55); hi = st.pct(0.999); } else if (p === 'soft') { lo = st.pct(0.01); hi = st.pct(0.93); } else { lo = st.pct(0.01); hi = st.pct(0.998); }
    if (!(hi > lo)) { lo = st.min; hi = st.max > st.min ? st.max : st.min + 1; }
    V.ww = hi - lo; V.wc = (hi + lo) / 2; V.lut = null;
    if (!silent) drawAll();
  }
  const dimOf = (v) => v === 'axial' ? V.vol.frames : v === 'coronal' ? V.vol.rows : V.vol.cols;
  const idxOf = (v) => v === 'axial' ? V.iz : v === 'coronal' ? V.iy : V.ix;
  const setIdx = (v, n) => { const m = dimOf(v) - 1; n = Math.max(0, Math.min(m, Math.round(n))); if (v === 'axial') V.iz = n; else if (v === 'coronal') V.iy = n; else V.ix = n; V.lines[v] = null; };
  const spOf = (v) => { const s = V.vol.spacing; if (v === 'pano') return [s.x, s.z]; return v === 'axial' ? [s.x, s.y] : v === 'coronal' ? [s.x, s.z] : [s.y, s.z]; };
  const sizeOf = (v) => { const o = V.vol; if (v === 'pano') return [V.pano ? V.pano.w : 1, o.frames]; return v === 'axial' ? [o.cols, o.rows] : v === 'coronal' ? [o.cols, o.frames] : [o.rows, o.frames]; };
  const rowOfZ = (z) => V.zUp ? V.vol.frames - 1 - z : z;
  const zOfRow = (r) => V.zUp ? V.vol.frames - 1 - r : r;
  const halfVox = (v) => { if (!V.slabMm) return 0; const axisSp = v === 'axial' ? V.vol.spacing.z : v === 'coronal' ? V.vol.spacing.y : V.vol.spacing.x; return Math.max(0, Math.floor(V.slabMm / axisSp / 2)); };

  function build() {
    const o = V.vol, sp = o.spacing;
    root.innerHTML = `<div class="dv">
      <header class="dvhead"><button class="dvbtn" data-dv="back">← ${esc(t('back'))}</button><b>${esc(t('title'))}</b>
        <span class="dvinfo">${esc(t('dims'))} ${o.cols}×${o.rows}×${o.frames} · ${esc(t('sp'))} ${sp.x.toFixed(2)}×${sp.y.toFixed(2)}×${sp.z.toFixed(2)} ${esc(t("mm"))} · v62</span></header>
      <div class="dvtools" role="toolbar">
        ${[['cross', t('t_cross')], ['wl', t('t_wl')], ['pan', t('t_pan')], ['zoom', t('t_zoom')], ['ruler', t('t_ruler')], ['arch', t('t_arch')]].map(([k, l]) => `<button class="dvbtn tool ${V.tool === k ? 'on' : ''}" data-tool="${k}" title="${esc(l)}">${esc(l)}</button>`).join('')}
        <select id="dvpreset" aria-label="preset"><option value="auto">${esc(t('p_auto'))}</option><option value="bone">${esc(t('p_bone'))}</option><option value="soft">${esc(t('p_soft'))}</option></select>
        <button class="dvbtn" id="dvinv">${esc(t('invert'))}</button><button class="dvbtn" id="dvflip">${esc(t('flip'))}</button><button class="dvbtn" id="dvreset">${esc(t('reset'))}</button><button class="dvbtn" id="dvclr">${esc(t('clr_arch'))}</button>
        <label class="dvslab">${esc(t('slab'))} <input id="dvslab" type="range" min="0" max="30" step="1" value="0"><b id="dvslabv">0</b> ${esc(t('mm'))}</label>
      </div>
      <nav class="dvtabs">${ALL.map(v => `<button class="dvbtn ${V.active === v ? 'on' : ''}" data-tab="${v}">${esc(t(v))}</button>`).join('')}</nav>
      <div class="dvgrid">${VIEWS.map(v => `<section class="dvpane ${V.active === v ? 'act' : ''}" data-v="${v}"><div class="dvcv"><canvas></canvas></div>
        <input class="dvsl" type="range" min="0" max="${dimOf(v) - 1}" value="${idxOf(v)}" aria-label="${esc(t(v))}"></section>`).join('')}
        <section class="dvpane ${V.active === 'pano' ? 'act' : ''}" data-v="pano"><div class="dvcv"><canvas></canvas><p class="dvhint" id="dvhint">${esc(t('arch_hint'))}</p></div>
        <input class="dvsl" type="range" min="2" max="30" step="1" value="${V.pTh}" aria-label="${esc(t('pthick'))}"></section></div>
      <footer class="dvfoot"><span id="dvval"></span><span>${esc(t('note'))}</span><a class="dvbtn" href="${esc(V.url)}" download="${esc(V.study.file_name || 'study.dcm')}">${esc(t('dl'))}</a></footer></div>`;
    VIEWS.forEach(v => {
      const pane = root.querySelector(`.dvpane[data-v="${v}"]`), cv = pane.querySelector('canvas'), box = pane.querySelector('.dvcv');
      V.panes[v] = { pane, cv, box, ctx: cv.getContext('2d'), sl: pane.querySelector('.dvsl'), g: null };
      const [w, h] = sizeOf(v); const off = document.createElement('canvas'); off.width = w; off.height = h; V.off[v] = off; V.img[v] = off.getContext('2d').createImageData(w, h);
      wirePane(v);
      new ResizeObserver(() => { fit(v); draw(v); }).observe(box);
      V.panes[v].sl.addEventListener('input', () => { setIdx(v, +V.panes[v].sl.value); drawAll(); });
    });
    { const pane = root.querySelector('.dvpane[data-v="pano"]'), cv = pane.querySelector('canvas'), box = pane.querySelector('.dvcv');
      V.panes.pano = { pane, cv, box, ctx: cv.getContext('2d'), sl: pane.querySelector('.dvsl') };
      wirePane('pano'); new ResizeObserver(() => { fit('pano'); drawPano(); }).observe(box);
      V.panes.pano.sl.addEventListener('input', () => { V.pTh = +V.panes.pano.sl.value; V.pano = null; drawPano(); }); }
    document.getElementById('dvclr').addEventListener('click', () => { V.arch = []; V.pano = null; V.lines.pano = null; drawAll(); });
    root.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => { V.tool = b.dataset.tool; root.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('on', x === b)); }));
    root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { V.active = b.dataset.tab; root.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); root.querySelectorAll('.dvpane').forEach(p => p.classList.toggle('act', p.dataset.v === V.active)); VIEWS.forEach(x => { fit(x); draw(x); }); fit('pano'); drawPano(); }));
    document.getElementById('dvpreset').addEventListener('change', (e) => applyPreset(e.target.value));
    document.getElementById('dvinv').addEventListener('click', () => { V.invert = !V.invert; V.lut = null; drawAll(); });
    document.getElementById('dvflip').addEventListener('click', () => { V.zUp = !V.zUp; ALL.forEach(v => { V.lines[v] = null; }); V.pano = null; drawAll(); });
    document.getElementById('dvreset').addEventListener('click', () => { V.zoom = 1; ALL.forEach(v => { V.pan[v] = { x: 0, y: 0 }; V.lines[v] = null; }); V.invert = false; V.slabMm = 0; document.getElementById('dvslab').value = 0; document.getElementById('dvslabv').textContent = '0'; V.ix = V.vol.cols >> 1; V.iy = V.vol.rows >> 1; V.iz = V.vol.frames >> 1; document.getElementById('dvpreset').value = 'auto'; applyPreset('auto', true); drawAll(); });
    document.getElementById('dvslab').addEventListener('input', (e) => { V.slabMm = +e.target.value; document.getElementById('dvslabv').textContent = e.target.value; drawAll(); });
    document.addEventListener('keydown', (e) => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      const v = V.active; if (v === 'pano') return; const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      e.preventDefault(); setIdx(v, idxOf(v) + d * (e.shiftKey ? 5 : 1)); drawAll();
    });
  }

  // حجم لوحة الرسم وهندسة الصورة داخلها
  function fit(v) {
    const P = V.panes[v], dpr = window.devicePixelRatio || 1, w = Math.max(10, Math.floor(P.box.clientWidth * dpr)), h = Math.max(10, Math.floor(P.box.clientHeight * dpr));
    if (P.cv.width !== w || P.cv.height !== h) { P.cv.width = w; P.cv.height = h; }
  }
  function geom(v) {
    const P = V.panes[v], W = P.cv.width, H = P.cv.height, [w, h] = sizeOf(v), [sx, sy] = spOf(v), dpr = window.devicePixelRatio || 1;
    const f = Math.min(W / (w * sx), H / (h * sy)) * 0.96 * V.zoom, kx = f * sx, ky = f * sy;
    const cx = W / 2 + V.pan[v].x * dpr, cy = H / 2 + V.pan[v].y * dpr;
    return { w, h, kx, ky, ox: cx - w * kx / 2, oy: cy - h * ky / 2, dpr, W, H };
  }
  const toImg = (v, ev) => { const P = V.panes[v], r = P.cv.getBoundingClientRect(), g = geom(v), px = (ev.clientX - r.left) * (P.cv.width / r.width), py = (ev.clientY - r.top) * (P.cv.height / r.height); return { u: (px - g.ox) / g.kx, v: (py - g.oy) / g.ky, px, py }; };

  function lut() { if (!V.lut) V.lut = D.makeLut(V.st.min, V.st.max, V.wc, V.ww, V.invert); return V.lut; }
  function crossPos(v) { return v === 'axial' ? [V.ix + 0.5, V.iy + 0.5] : v === 'coronal' ? [V.ix + 0.5, rowOfZ(V.iz) + 0.5] : [V.iy + 0.5, rowOfZ(V.iz) + 0.5]; }

  function draw(v) {
    if (!V || !V.panes[v]) return;
    const P = V.panes[v], ctx = P.ctx, g = geom(v);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, g.W, g.H);
    const o = V.vol, idx = idxOf(v);
    D.renderSlice(o, v, idx, halfVox(v), lut(), V.st.min, V.img[v], V.zUp);
    V.off[v].getContext('2d').putImageData(V.img[v], 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(V.off[v], g.ox, g.oy, g.w * g.kx, g.h * g.ky);
    // خطوط التقاطع
    const [cu, cv2] = crossPos(v), X = g.ox + cu * g.kx, Y = g.oy + cv2 * g.ky;
    ctx.save(); ctx.lineWidth = Math.max(1, g.dpr); ctx.strokeStyle = 'rgba(63,199,184,.75)';
    ctx.beginPath(); ctx.moveTo(X, g.oy); ctx.lineTo(X, g.oy + g.h * g.ky); ctx.moveTo(g.ox, Y); ctx.lineTo(g.ox + g.w * g.kx, Y); ctx.stroke(); ctx.restore();
    // القياس
    const ln = V.lines[v];
    if (ln) {
      const [sx, sy] = spOf(v), mm = Math.hypot((ln.b.u - ln.a.u) * sx, (ln.b.v - ln.a.v) * sy);
      const ax = g.ox + ln.a.u * g.kx, ay = g.oy + ln.a.v * g.ky, bx = g.ox + ln.b.u * g.kx, by = g.oy + ln.b.v * g.ky;
      ctx.save(); ctx.strokeStyle = '#ffd23f'; ctx.fillStyle = '#ffd23f'; ctx.lineWidth = Math.max(1.5, g.dpr * 1.5);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      [[ax, ay], [bx, by]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3 * g.dpr, 0, 7); ctx.fill(); });
      ctx.font = (13 * g.dpr) + 'px sans-serif'; ctx.direction = 'ltr'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(mm.toFixed(1) + ' ' + t('mm'), (ax + bx) / 2 + 6 * g.dpr, (ay + by) / 2 - 4 * g.dpr); ctx.restore();
    }
    if (v === 'axial' && V.arch.length) {
      ctx.save(); ctx.strokeStyle = '#ff8a3d'; ctx.fillStyle = '#ff8a3d'; ctx.lineWidth = Math.max(1.5, g.dpr * 1.5);
      const c = archCurve(); ctx.beginPath(); (c ? c.pts : V.arch).forEach((p, i) => { const x = g.ox + (p.x + 0.5) * g.kx, y = g.oy + (p.y + 0.5) * g.ky; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
      V.arch.forEach(p => { ctx.beginPath(); ctx.arc(g.ox + (p.x + 0.5) * g.kx, g.oy + (p.y + 0.5) * g.ky, 4 * g.dpr, 0, 7); ctx.fill(); });
      if (c && V.panoU != null && c.pts[V.panoU]) { const q = c.pts[V.panoU]; ctx.strokeStyle = '#3fc7b8'; ctx.beginPath(); const hx = c.nx[V.panoU] * 12, hy = c.ny[V.panoU] * 12; ctx.moveTo(g.ox + (q.x - hx) * g.kx, g.oy + (q.y - hy) * g.ky); ctx.lineTo(g.ox + (q.x + hx) * g.kx, g.oy + (q.y + hy) * g.ky); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = (12 * g.dpr) + 'px sans-serif'; ctx.direction = 'ltr'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(t(v) + '  ' + (idx + 1) + '/' + dimOf(v) + (V.slabMm ? '  ' + V.slabMm + t('mm') : ''), 8 * g.dpr, 8 * g.dpr); ctx.restore();
    P.sl.max = dimOf(v) - 1; P.sl.value = idx;
  }
  function drawAll() {
    VIEWS.forEach(v => { fit(v); draw(v); }); if (V.panes.pano) { fit('pano'); drawPano(); }
    const o = V.vol, val = o.pixels[V.iz * o.rows * o.cols + V.iy * o.cols + V.ix], el = document.getElementById('dvval');
    if (el) el.textContent = t('val') + ': ' + val;
  }

  // ---------- البانوراما (منحنى على قوس الأسنان) ----------
  // منحنى ناعم (Catmull-Rom) يمر بنقاط القوس، ثم إعادة أخذ عيّنات كل بكسل واحد مع اتجاه عمودي لكل نقطة
  function archCurve() {
    const A = V.arch; if (A.length < 2) return null;
    if (V._cv && V._cvN === A.length && V._cvL === A[A.length - 1]) return V._cv;
    const dense = [];
    for (let i = 0; i < A.length - 1; i++) {
      const p0 = A[Math.max(0, i - 1)], p1 = A[i], p2 = A[i + 1], p3 = A[Math.min(A.length - 1, i + 2)];
      for (let k = 0; k < 24; k++) { const tt = k / 24, t2 = tt * tt, t3 = t2 * tt;
        dense.push({ x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * tt + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                     y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * tt + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3) }); }
    }
    dense.push(A[A.length - 1]);
    const ratio = V.vol.spacing.y / V.vol.spacing.x, pts = [dense[0]]; let acc = 0;
    for (let i = 1; i < dense.length; i++) {
      const a = dense[i - 1], b = dense[i], d = Math.hypot(b.x - a.x, (b.y - a.y) * ratio); if (!d) continue;
      let pos = 1 - acc; while (pos <= d) { const f = pos / d; pts.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }); pos += 1; }
      acc = d - (pos - 1);
    }
    const n = pts.length, nx = new Float32Array(n), ny = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(n - 1, i + 2)]; let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; nx[i] = -ty / l; ny[i] = tx / l; }
    V._cv = { pts, nx, ny }; V._cvN = A.length; V._cvL = A[A.length - 1];
    return V._cv;
  }
  function buildPano() {
    const c = archCurve(); if (!c || V.arch.length < 3) return null;
    const o = V.vol, P = o.pixels, W = c.pts.length, H = o.frames, RC = o.rows * o.cols, half = Math.max(1, Math.round(V.pTh / o.spacing.x / 2));
    const out = new Float32Array(W * H), xs = new Int32Array(W * (2 * half + 1)), K = 2 * half + 1;
    for (let i = 0; i < W; i++) for (let k = -half; k <= half; k++) {
      const x = Math.round(c.pts[i].x + c.nx[i] * k), y = Math.round(c.pts[i].y + c.ny[i] * k);
      xs[i * K + k + half] = (x < 0 || y < 0 || x >= o.cols || y >= o.rows) ? -1 : y * o.cols + x;
    }
    for (let r = 0; r < H; r++) {
      const base = zOfRow(r) * RC;
      for (let i = 0; i < W; i++) { let s = 0, m = 0; for (let k = 0; k < K; k++) { const j = xs[i * K + k]; if (j >= 0) { s += P[base + j]; m++; } } out[r * W + i] = m ? s / m : V.st.min; }
    }
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    return { w: W, h: H, data: out, off, img: off.getContext('2d').createImageData(W, H) };
  }
  function drawPano() {
    const P = V.panes.pano; if (!P) return;
    const hint = document.getElementById('dvhint'), ok = V.arch.length >= 3;
    if (hint) hint.hidden = ok;
    const ctx = P.ctx; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, P.cv.width, P.cv.height);
    if (!ok) return;
    if (!V.pano) V.pano = buildPano(); const pn = V.pano; if (!pn) return;
    const L2 = lut(), mn = V.st.min, d = pn.img.data;
    for (let i = 0, n = pn.w * pn.h; i < n; i++) { const g = L2[Math.round(pn.data[i] - mn)] | 0, q = i * 4; d[q] = g; d[q + 1] = g; d[q + 2] = g; d[q + 3] = 255; }
    pn.off.getContext('2d').putImageData(pn.img, 0, 0);
    const g = geom('pano'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pn.off, g.ox, g.oy, g.w * g.kx, g.h * g.ky);
    if (V.panoU != null) { const X = g.ox + (V.panoU + 0.5) * g.kx, Y = g.oy + (rowOfZ(V.iz) + 0.5) * g.ky; ctx.save(); ctx.lineWidth = Math.max(1, g.dpr); ctx.strokeStyle = 'rgba(63,199,184,.75)'; ctx.beginPath(); ctx.moveTo(X, g.oy); ctx.lineTo(X, g.oy + g.h * g.ky); ctx.moveTo(g.ox, Y); ctx.lineTo(g.ox + g.w * g.kx, Y); ctx.stroke(); ctx.restore(); }
    const ln = V.lines.pano;
    if (ln) { const [sx, sy] = spOf('pano'), mm = Math.hypot((ln.b.u - ln.a.u) * sx, (ln.b.v - ln.a.v) * sy), ax = g.ox + ln.a.u * g.kx, ay = g.oy + ln.a.v * g.ky, bx = g.ox + ln.b.u * g.kx, by = g.oy + ln.b.v * g.ky;
      ctx.save(); ctx.strokeStyle = '#ffd23f'; ctx.fillStyle = '#ffd23f'; ctx.lineWidth = Math.max(1.5, g.dpr * 1.5); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.font = (13 * g.dpr) + 'px sans-serif'; ctx.direction = 'ltr'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(mm.toFixed(1) + ' ' + t('mm'), (ax + bx) / 2 + 6 * g.dpr, (ay + by) / 2 - 4 * g.dpr); ctx.restore(); }
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = (12 * g.dpr) + 'px sans-serif'; ctx.direction = 'ltr'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(t('pano') + '  ' + V.pTh + t('mm'), 8 * g.dpr, 8 * g.dpr); ctx.restore();
  }

  // ---------- التفاعل (فأرة ولمس) ----------
  function wirePane(v) {
    const cv = V.panes[v].cv, ptrs = new Map(); let drag = null, pinch = null;
    cv.style.touchAction = 'none';
    cv.addEventListener('wheel', (e) => {
      e.preventDefault(); V.active = v;
      if (e.ctrlKey || e.metaKey) { V.zoom = Math.max(0.4, Math.min(12, V.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); drawAll(); return; }
      if (v === 'pano') { V.pTh = Math.max(2, Math.min(30, V.pTh + (e.deltaY > 0 ? -1 : 1))); V.panes.pano.sl.value = V.pTh; V.pano = null; drawPano(); return; }
      setIdx(v, idxOf(v) + (e.deltaY > 0 ? 1 : -1) * (e.shiftKey ? 5 : 1)); drawAll();
    }, { passive: false });
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); V.active = v;
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: V.zoom }; drag = null; return; }
      const tool = V.tool; drag = { tool, x: e.clientX, y: e.clientY, wc: V.wc, ww: V.ww, pan: { ...V.pan[v] }, zoom: V.zoom };
      if (tool === 'arch') { if (v === 'axial') { const p = toImg(v, e), [w, h] = sizeOf(v); if (p.u >= 0 && p.v >= 0 && p.u < w && p.v < h) { V.arch.push({ x: p.u - 0.5, y: p.v - 0.5 }); V.pano = null; drawAll(); } } drag = null; return; }
      if (tool === 'cross') crossAt(v, e); else if (tool === 'ruler') { const p = toImg(v, e); V.lines[v] = { a: { u: p.u, v: p.v }, b: { u: p.u, v: p.v } }; rd(v); }
    });
    cv.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch.d > 0) { V.zoom = Math.max(0.4, Math.min(12, pinch.z * d / pinch.d)); drawAll(); } return; }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (drag.tool === 'cross') crossAt(v, e);
      else if (drag.tool === 'wl') { const range = (V.st.max - V.st.min) || 1, k = range / 700; V.ww = Math.max(1, drag.ww + dx * k); V.wc = drag.wc + dy * k; V.lut = null; drawAll(); }
      else if (drag.tool === 'pan') { V.pan[v] = { x: drag.pan.x + dx, y: drag.pan.y + dy }; rd(v); }
      else if (drag.tool === 'zoom') { V.zoom = Math.max(0.4, Math.min(12, drag.zoom * Math.exp(-dy / 150))); drawAll(); }
      else if (drag.tool === 'ruler' && V.lines[v]) { const p = toImg(v, e); V.lines[v].b = { u: p.u, v: p.v }; rd(v); }
    });
    const up = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) drag = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  function rd(v) { if (v === 'pano') drawPano(); else draw(v); }
  function crossAt(v, e) {
    const p = toImg(v, e), [w, h] = sizeOf(v), u = Math.max(0, Math.min(w - 1, Math.floor(p.u))), r = Math.max(0, Math.min(h - 1, Math.floor(p.v)));
    if (v === 'pano') { const c = archCurve(); if (!c) return; const q = c.pts[u]; V.panoU = u; V.ix = Math.max(0, Math.min(V.vol.cols - 1, Math.round(q.x))); V.iy = Math.max(0, Math.min(V.vol.rows - 1, Math.round(q.y))); V.iz = zOfRow(r); VIEWS.forEach(x => { V.lines[x] = null; }); drawAll(); return; }
    if (v === 'axial') { V.ix = u; V.iy = r; } else if (v === 'coronal') { V.ix = u; V.iz = zOfRow(r); } else { V.iy = u; V.iz = zOfRow(r); }
    VIEWS.forEach(x => { if (x !== v) V.lines[x] = null; }); drawAll();
  }

  // ---------- البدء ----------
  async function start() {
    if (!id) return msg(t('e_open'));
    if (!window.RAFIQ_CONFIG || !window.RAFIQ_CONFIG.SUPABASE_URL) return msg(t('demo'));
    root.innerHTML = `<div class="dvmsg"><p id="dvtx">${esc(t('loading'))}</p><div class="dvtrack"><div id="dvbar" class="dvfill" style="width:0"></div></div></div>`;
    let study = null;
    try { study = await R.getStudy(id); } catch (e) { study = null; }
    if (!study) return msg(t('e_open'), `<p><a class="dvbtn" href="./">${esc(t('e_app'))}</a></p>`);
    if (!study.is_dicom) return msg(t('e_nd'));
    let url, buf;
    try { url = await R.signedUrl(study.storage_path, 7200); buf = await download(url, study.size_bytes); }
    catch (e) { return msg(e && e.message === 'mem' ? t('e_mem') : t('e_net'), `<p><button class="dvbtn" onclick="location.reload()">${esc(t('retry'))}</button></p>`); }
    const tx = document.getElementById('dvtx'); if (tx) tx.textContent = t('parsing');
    await new Promise(r => setTimeout(r, 30));
    let vol; try { vol = D.parse(buf); } catch (e) { vol = { ok: false, err: 'dims' }; }
    if (!vol.ok) return msg(t('e_' + vol.err) || t('e_dims'));
    if (vol.pending) {
      const tx2 = document.getElementById('dvtx'), bar2 = document.getElementById('dvbar');
      if (tx2) tx2.textContent = t('decoding'); if (bar2) bar2.style.width = '0';
      const r = await vol.pending((f, n) => { if (bar2) bar2.style.width = Math.round(f / n * 100) + '%'; if (tx2) tx2.textContent = t('decoding') + ' ' + f + '/' + n; });
      if (!r.ok) return msg((t('e_' + r.err) || t('e_decode')) + (r.detail ? ' [' + r.detail + ']' : ''));
      vol.pending = null; buf = null;
    }
    init(vol, study, url);
  }
  window.RafiqViewer = { start, _V: () => V };
  start();
})();
