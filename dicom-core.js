// v53: قارئ DICOM مصغّر لمعاينة CBCT داخل المتصفح — يدعم ملف متعدد الإطارات غير مضغوط (Implicit/Explicit VR Little Endian)
// لا يعتمد على أي مكتبة خارجية. الصيغ المضغوطة (JPEG/JPEG2000/RLE) تُرفض برسالة واضحة.
(function (root) {
  'use strict';
  const TS_IMPLICIT = '1.2.840.10008.1.2', TS_EXPLICIT = '1.2.840.10008.1.2.1', TS_BE = '1.2.840.10008.1.2.2', TS_DEFLATE = '1.2.840.10008.1.2.1.99';
  const LONG_VR = new Set(['OB', 'OD', 'OF', 'OL', 'OV', 'OW', 'SQ', 'UC', 'UR', 'UT', 'UN']);
  const UNDEF = 0xFFFFFFFF;
  // الوسوم المطلوبة وأنواعها (للصيغة الضمنية حيث لا يُكتب النوع في الملف)
  const WL = {
    '00280002': 'US', '00280004': 'CS', '00280008': 'IS', '00280010': 'US', '00280011': 'US', '00280030': 'DS', '00280100': 'US', '00280101': 'US', '00280102': 'US', '00280103': 'US',
    '00281050': 'DS', '00281051': 'DS', '00281052': 'DS', '00281053': 'DS', '00180050': 'DS', '00180088': 'DS', '00181164': 'DS', '00200032': 'DS', '00200013': 'IS', '00080060': 'CS'
  };
  const LISTS = new Set(['00200032']);
  const SQ_IMPLICIT = new Set(['52009229', '52009230', '00289110', '00209113', '00289145', '00209116', '00209111']);
  const hex4 = (n) => ('0000' + n.toString(16)).slice(-4);

  function decodeText(u8, start, len) {
    let s = '';
    for (let i = 0; i < len; i++) s += String.fromCharCode(u8[start + i]);
    return s.replace(/[\0 ]+$/, '').replace(/^ +/, '');
  }
  function readValue(dv, u8, pos, len, vr) {
    if (vr === 'US') return len >= 2 ? dv.getUint16(pos, true) : null;
    if (vr === 'UL') return len >= 4 ? dv.getUint32(pos, true) : null;
    if (vr === 'SS') return len >= 2 ? dv.getInt16(pos, true) : null;
    if (vr === 'DS' || vr === 'IS') { const s = decodeText(u8, pos, len); return s.split('\\').map(x => parseFloat(x)); }
    return decodeText(u8, pos, len);
  }

  function parse(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), N = buf.byteLength;
    let pos = 0;
    if (N > 132 && u8[128] === 68 && u8[129] === 73 && u8[130] === 67 && u8[131] === 77) pos = 132;
    let ts = pos ? TS_EXPLICIT : TS_IMPLICIT;
    // ---- ترويسة الملف (المجموعة 0002 دائمًا Explicit LE) ----
    if (pos) {
      while (pos + 8 <= N) {
        const g = dv.getUint16(pos, true); if (g !== 2) break;
        const e = dv.getUint16(pos + 2, true), vr = String.fromCharCode(u8[pos + 4], u8[pos + 5]);
        let len, hdr;
        if (LONG_VR.has(vr)) { len = dv.getUint32(pos + 8, true); hdr = 12; } else { len = dv.getUint16(pos + 6, true); hdr = 8; }
        if (g === 2 && e === 0x10) ts = decodeText(u8, pos + hdr, len);
        pos += hdr + len;
      }
    }
    if (ts === TS_BE) return { ok: false, err: 'ts', ts };
    if (ts === TS_DEFLATE) return { ok: false, err: 'ts', ts };
    if (ts !== TS_IMPLICIT && ts !== TS_EXPLICIT) return { ok: false, err: 'ts', ts };
    const explicit0 = ts === TS_EXPLICIT;
    const tags = {}, lists = {};
    const px = { off: -1, len: 0, encap: false };
    let stop = false;

    function record(key, vr, p, len) {
      const t = WL[key]; if (!t) return;
      const v = readValue(dv, u8, p, len, vr && vr !== 'UN' ? vr : t);
      if (v == null) return;
      const val = Array.isArray(v) ? v : [v];
      if (LISTS.has(key)) (lists[key] = lists[key] || []).push(val);
      if (!(key in tags)) tags[key] = val;
    }

    // يقرأ مجموعة عناصر من pos حتى end (أو حتى فاصل العنصر عند الطول غير المحدد)؛ يعيد الموضع بعد القراءة
    function readSet(p, end, explicit, undef, depth) {
      while (p + 8 <= end && !stop) {
        const g = dv.getUint16(p, true), e = dv.getUint16(p + 2, true);
        if (g === 0xFFFE) {
          if (e === 0xE00D || e === 0xE0DD) return p + 8; // نهاية عنصر/تسلسل
          // عنصر عند مستوى غير متوقع: تخطَّه
          const il = dv.getUint32(p + 4, true); p += 8 + (il === UNDEF ? 0 : il); continue;
        }
        const key = hex4(g) + hex4(e);
        let vr = '', len, hdr;
        if (explicit) {
          vr = String.fromCharCode(u8[p + 4], u8[p + 5]);
          if (LONG_VR.has(vr)) { len = dv.getUint32(p + 8, true); hdr = 12; } else { len = dv.getUint16(p + 6, true); hdr = 8; }
        } else { len = dv.getUint32(p + 4, true); hdr = 8; vr = WL[key] || ''; }
        const vp = p + hdr;
        if (key === '7fe00010') {
          px.off = vp; px.encap = len === UNDEF; px.len = len === UNDEF ? 0 : len; stop = true; return vp;
        }
        const isSeq = vr === 'SQ' || (len === UNDEF) || (!explicit && SQ_IMPLICIT.has(key));
        if (isSeq && depth < 8) {
          // عناصر التسلسل: Explicit أو Implicit بحسب الملف، وVR=UN بطول غير محدد يُقرأ Implicit
          const innerExplicit = vr === 'UN' ? false : explicit;
          let q = vp; const seqEnd = len === UNDEF ? end : Math.min(vp + len, end);
          while (q + 8 <= seqEnd && !stop) {
            const ig = dv.getUint16(q, true), ie = dv.getUint16(q + 2, true), il = dv.getUint32(q + 4, true);
            if (ig === 0xFFFE && ie === 0xE0DD) { q += 8; break; }
            if (ig !== 0xFFFE || ie !== 0xE000) break;
            q += 8;
            if (il === UNDEF) q = readSet(q, seqEnd, innerExplicit, true, depth + 1);
            else { readSet(q, Math.min(q + il, seqEnd), innerExplicit, false, depth + 1); q += il; }
          }
          p = len === UNDEF ? q : vp + len;
          continue;
        }
        if (len === UNDEF) return end;
        if (WL[key]) record(key, vr, vp, len);
        p = vp + len;
      }
      return p;
    }
    readSet(pos, N, explicit0, false, 0);

    // ---- التحقق من البيانات المطلوبة ----
    if (px.off < 0) return { ok: false, err: 'nopixels', ts };
    if (px.encap) return { ok: false, err: 'ts', ts: ts + ' (encapsulated)' };
    const g1 = (k, d) => (tags[k] && Number.isFinite(tags[k][0]) ? tags[k][0] : d);
    const rows = g1('00280010', 0), cols = g1('00280011', 0), bits = g1('00280100', 16), rep = g1('00280103', 0), spp = g1('00280002', 1);
    let frames = g1('00280008', 1);
    const photo = (tags['00280004'] || [''])[0];
    if (!rows || !cols) return { ok: false, err: 'dims', ts };
    if (spp !== 1) return { ok: false, err: 'color', ts };
    if (bits !== 16 && bits !== 8) return { ok: false, err: 'bits', ts, bits };
    const bpp = bits / 8, per = rows * cols * bpp;
    if (px.len && px.len < frames * per) frames = Math.max(1, Math.floor(px.len / per));
    if (px.off + frames * per > N) frames = Math.max(0, Math.floor((N - px.off) / per));
    if (frames < 1) return { ok: false, err: 'trunc', ts };
    const count = frames * rows * cols;
    let pixels;
    if (bits === 16) {
      const Typed = rep ? Int16Array : Uint16Array;
      if (px.off % 2 === 0) pixels = new Typed(buf, px.off, count);
      else { const c = new Uint8Array(count * 2); c.set(u8.subarray(px.off, px.off + count * 2)); pixels = new Typed(c.buffer); }
    } else pixels = rep ? new Int8Array(buf, px.off, count) : new Uint8Array(buf, px.off, count);

    // ---- التباعد (مم) ----
    const ps = tags['00280030'] && tags['00280030'].length >= 2 ? tags['00280030'] : (tags['00181164'] && tags['00181164'].length >= 2 ? tags['00181164'] : null);
    let sy = ps ? ps[0] : 1, sx = ps ? ps[1] : 1; // PixelSpacing = [المسافة بين الصفوف، المسافة بين الأعمدة]
    if (!(sx > 0)) sx = 1; if (!(sy > 0)) sy = 1;
    let sz = g1('00180088', 0) || g1('00180050', 0);
    let zUp = false;
    const pl = lists['00200032'];
    if (pl && pl.length >= 2 && pl[0].length >= 3 && pl[1].length >= 3) {
      const d = Math.hypot(pl[1][0] - pl[0][0], pl[1][1] - pl[0][1], pl[1][2] - pl[0][2]);
      if (d > 0) sz = d;
      const last = pl[pl.length - 1];
      zUp = (last[2] - pl[0][2]) > 0;
    }
    if (!(sz > 0)) sz = sx;
    return { ok: true, ts, rows, cols, frames, bits, signed: !!rep, pixels, photo, spacing: { x: sx, y: sy, z: sz }, zUp, wc: g1('00281050', null), ww: g1('00281051', null), modality: (tags['00080060'] || [''])[0], tags };
  }

  // إحصاءات: الحد الأدنى والأقصى والمئينيات (من عيّنة موزعة)
  function stats(pixels) {
    const n = pixels.length; let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < n; i++) { const v = pixels[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
    const bins = 4096, hist = new Uint32Array(bins), step = Math.max(1, Math.floor(n / 600000)), span = (mx - mn) || 1;
    let total = 0;
    for (let i = 0; i < n; i += step) { hist[Math.min(bins - 1, Math.floor((pixels[i] - mn) / span * bins))]++; total++; }
    const pct = (p) => { const target = total * p; let c = 0; for (let b = 0; b < bins; b++) { c += hist[b]; if (c >= target) return mn + (b + 0.5) / bins * span; } return mx; };
    return { min: mn, max: mx, pct };
  }

  // جدول تحويل القيمة إلى تدرج رمادي 0..255 بحسب (مركز، عرض)
  function makeLut(min, max, center, width, invert) {
    const size = Math.max(1, Math.ceil(max - min) + 1), lut = new Uint8ClampedArray(size), lo = center - width / 2;
    for (let i = 0; i < size; i++) { let g = (min + i - lo) / (width || 1) * 255; g = g < 0 ? 0 : g > 255 ? 255 : g; lut[i] = invert ? 255 - g : g; }
    return lut;
  }

  // يملأ ImageData لشريحة محورية/تاجية/سهمية، مع متوسط سماكة اختياري (half = نصف السماكة بعدد الفوكسلات)
  // الإحداثيات: x عمود، y صف، z إطار. zUp: الإطار الأعلى رقمًا هو الأعلى تشريحيًا
  function renderSlice(vol, view, idx, half, lut, min, out, zUp) {
    const { rows, cols, frames: nz, pixels: P } = vol, RC = rows * cols, d = out.data;
    const clampI = (v, m) => v < 0 ? 0 : v >= m ? m - 1 : v;
    let w, h;
    if (view === 'axial') { w = cols; h = rows; } else if (view === 'coronal') { w = cols; h = nz; } else { w = rows; h = nz; }
    const lo = (a) => clampI(a - half, view === 'axial' ? nz : view === 'coronal' ? rows : cols), hi = (a) => clampI(a + half, view === 'axial' ? nz : view === 'coronal' ? rows : cols);
    const k0 = lo(idx), k1 = hi(idx), cnt = k1 - k0 + 1;
    for (let r = 0; r < h; r++) {
      const zr = view === 'axial' ? 0 : (zUp ? nz - 1 - r : r);
      for (let c = 0; c < w; c++) {
        let v;
        if (view === 'axial') {
          if (cnt === 1) v = P[idx * RC + r * cols + c];
          else { let s = 0; for (let k = k0; k <= k1; k++) s += P[k * RC + r * cols + c]; v = s / cnt; }
        } else if (view === 'coronal') {
          const base = zr * RC + c;
          if (cnt === 1) v = P[base + idx * cols];
          else { let s = 0; for (let k = k0; k <= k1; k++) s += P[base + k * cols]; v = s / cnt; }
        } else {
          const base = zr * RC + c * cols;
          if (cnt === 1) v = P[base + idx];
          else { let s = 0; for (let k = k0; k <= k1; k++) s += P[base + k]; v = s / cnt; }
        }
        const g = lut[Math.round(v - min)] | 0, o = (r * w + c) * 4;
        d[o] = g; d[o + 1] = g; d[o + 2] = g; d[o + 3] = 255;
      }
    }
    return { w, h };
  }

  const api = { parse, stats, makeLut, renderSlice };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RafiqDicom = api;
})(typeof window !== 'undefined' ? window : globalThis);
