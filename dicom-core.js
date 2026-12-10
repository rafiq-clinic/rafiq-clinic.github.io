// v53: قارئ DICOM مصغّر لمعاينة CBCT داخل المتصفح — يدعم ملف متعدد الإطارات غير مضغوط (Implicit/Explicit VR Little Endian)
// v54: + JPEG Lossless (1.2.840.10008.1.2.4.70 / .57) بمحلّل مكتوب يدويًا (هذه صيغة تصدير iRYS). الصيغ الأخرى المضغوطة تُرفض برسالة واضحة.
(function (root) {
  'use strict';
  const TS_IMPLICIT = '1.2.840.10008.1.2', TS_EXPLICIT = '1.2.840.10008.1.2.1', TS_BE = '1.2.840.10008.1.2.2', TS_DEFLATE = '1.2.840.10008.1.2.1.99';
  const TS_JLL70 = '1.2.840.10008.1.2.4.70', TS_JLL57 = '1.2.840.10008.1.2.4.57';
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
    const isJll = ts === TS_JLL70 || ts === TS_JLL57;
    if (ts !== TS_IMPLICIT && ts !== TS_EXPLICIT && !isJll) return { ok: false, err: 'ts', ts };
    const explicit0 = ts !== TS_IMPLICIT;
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
          if (depth === 0) { px.off = vp; px.encap = len === UNDEF; px.len = len === UNDEF ? 0 : len; stop = true; return vp; }
          // v58: بيانات صور داخل تسلسل (مثل صورة مصغّرة Icon) — تخطَّها
          if (len !== UNDEF) { p = vp + len; continue; }
          let q = vp;
          while (q + 8 <= end) { const ig = dv.getUint16(q, true), ie = dv.getUint16(q + 2, true), il = dv.getUint32(q + 4, true); q += 8; if (ig === 0xFFFE && ie === 0xE0DD) break; q += il; }
          p = q; continue;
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
    if (px.encap && !isJll) return { ok: false, err: 'ts', ts: ts + ' (encapsulated)' };
    const g1 = (k, d) => (tags[k] && Number.isFinite(tags[k][0]) ? tags[k][0] : d);
    let rows = g1('00280010', 0); const cols = g1('00280011', 0), bits = g1('00280100', 16), rep = g1('00280103', 0), spp = g1('00280002', 1);
    let frames = g1('00280008', 1);
    const hasFr = !!(tags['00280008'] && tags['00280008'][0] > 1);
    // v60: صورة طويلة = شرائح مرصوصة فوق بعضها (صفوف = أعمدة × عدد الشرائح)
    if (!hasFr && cols > 0 && rows >= 4 * cols && rows % cols === 0) { frames = rows / cols; rows = cols; }
    const photo = (tags['00280004'] || [''])[0];
    if (!rows || !cols) return { ok: false, err: 'dims', ts };
    if (spp !== 1) return { ok: false, err: 'color', ts };
    if (bits !== 16 && bits !== 8) return { ok: false, err: 'bits', ts, bits };
    const bpp = bits / 8, per = rows * cols * bpp;
    const fit = (len) => (hasFr || frames > 1) ? Math.min(frames, Math.floor(len / per)) : Math.floor(len / per);
    let pixels = null, frags = null;
    if (px.encap) {
      // بيانات مغلّفة: أول عنصر جدول الإزاحات، ثم أجزاء؛ كل جزء يبدأ بـ FFD8 يبدأ إطارًا جديدًا
      if (bits !== 16 && bits !== 8) return { ok: false, err: 'bits', ts, bits };
      frags = []; let q = px.off, first = true;
      while (q + 8 <= N) {
        const g = dv.getUint16(q, true), e = dv.getUint16(q + 2, true), l = dv.getUint32(q + 4, true); q += 8;
        if (g === 0xFFFE && e === 0xE0DD) break;
        if (g !== 0xFFFE || e !== 0xE000) break;
        if (first) { first = false; q += l; continue; }
        const end = Math.min(q + l, N);
        let soi = false; for (let i = q; i < Math.min(end - 1, q + 16); i++) if (u8[i] === 0xFF && u8[i + 1] === 0xD8) { soi = true; break; }
        if (frags.length === 0 || soi) frags.push([[q, end]]); else frags[frags.length - 1].push([q, end]);
        q += l;
      }
      // v58: إن لم تبدأ الأجزاء بعلامة JPEG أو اختلف عددها عن عدد الإطارات، ابحث مباشرة عن بدايات الصور (FFD8FF)
      var hasSoi = (g) => { for (let i = g[0][0]; i < Math.min(g[0][1] - 1, g[0][0] + 256); i++) if (u8[i] === 0xFF && u8[i + 1] === 0xD8) return true; return false; };
      if (!frags.length || !hasSoi(frags[0]) || (frames > 1 && frags.length !== frames)) {
        const st = []; for (let i = px.off; i < N - 3; i++) if (u8[i] === 0xFF && u8[i + 1] === 0xD8 && u8[i + 2] === 0xFF) { st.push(i); i += 3; }
        if (st.length) { frags = st.map((a, k) => [[a, k + 1 < st.length ? st[k + 1] : N]]); }
      }
      if (!frags.length) return { ok: false, err: 'trunc', ts };
      // v59: لا توجد صور JPEG إطلاقًا والجزء بحجم البيانات الخام: الملف موسوم بأنه مضغوط لكن بياناته غير مضغوطة (حالة iRYS)
      if (!hasSoi(frags[0])) {
        // v61: قد يكون طول الجزء المكتوب أقصر من البيانات الفعلية، فنعتمد المتاح حتى نهاية الملف
        const g = frags[0][0], flen = Math.max(g[1] - g[0], N - g[0] - 8);
        if (frags[0].length === 1 && flen >= per) {
          frames = fit(flen);
          const count = frames * rows * cols;
          if (bits === 16) {
            const Typed = rep ? Int16Array : Uint16Array;
            if (g[0] % 2 === 0) pixels = new Typed(buf, g[0], count);
            else { const c = new Uint8Array(count * 2); c.set(u8.subarray(g[0], g[0] + count * 2)); pixels = new Typed(c.buffer); }
          } else pixels = rep ? new Int8Array(buf, g[0], count) : new Uint8Array(buf, g[0], count);
          frags = null;
        }
      }
      if (frags) frames = frags.length;
    } else {
      if (px.len) frames = Math.max(1, fit(px.len));
      if (px.off + frames * per > N) frames = Math.max(0, Math.floor((N - px.off) / per));
      if (frames < 1) return { ok: false, err: 'trunc', ts };
      const count = frames * rows * cols;
      if (bits === 16) {
        const Typed = rep ? Int16Array : Uint16Array;
        if (px.off % 2 === 0) pixels = new Typed(buf, px.off, count);
        else { const c = new Uint8Array(count * 2); c.set(u8.subarray(px.off, px.off + count * 2)); pixels = new Typed(c.buffer); }
      } else pixels = rep ? new Int8Array(buf, px.off, count) : new Uint8Array(buf, px.off, count);
    }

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
    const vol = { ok: true, ts, rows, cols, frames, bits, signed: !!rep, pixels, photo, spacing: { x: sx, y: sy, z: sz }, zUp, wc: g1('00281050', null), ww: g1('00281051', null), modality: (tags['00080060'] || [''])[0], tags };
    if (frags) vol.pending = (onProgress) => decodeFrames(vol, buf, frags, onProgress);
    return vol;
  }

  // ---------- JPEG Lossless (SOF3) ----------
  const hcache = new Map();
  function buildHuff(bits, vals) {
    const key = bits.join(',') + '|' + vals.join(',');
    let t = hcache.get(key); if (t) return t;
    t = new Uint16Array(65536);
    let code = 0, k = 0;
    for (let l = 1; l <= 16; l++) {
      for (let i = 0; i < bits[l]; i++) { const st = code << (16 - l); t.fill((l << 8) | vals[k++], st, st + (1 << (16 - l))); code++; }
      code <<= 1;
    }
    if (hcache.size > 8) hcache.clear();
    hcache.set(key, t); return t;
  }
  // يفكّ إطارًا واحدًا إلى out (Uint16Array) بدءًا من off
  function decodeJpegLL(u8, s, e, rows, cols, out, off) {
    let p = s;
    if (u8[p] !== 0xFF || u8[p + 1] !== 0xD8) {
      let f = -1; for (let i = s; i < Math.min(e - 1, s + 256); i++) if (u8[i] === 0xFF && u8[i + 1] === 0xD8) { f = i; break; }
      if (f < 0) { const hx = []; for (let i = s; i < Math.min(e, s + 12); i++) hx.push(('0' + u8[i].toString(16)).slice(-2)); throw new Error('soi:' + hx.join('')); }
      p = f;
    }
    p += 2;
    const tabs = []; let P = 0, Y = 0, X = 0, Ss = 1, Pt = 0, tdi = 0, ds = -1;
    while (p + 4 <= e) {
      if (u8[p] !== 0xFF) { p++; continue; }
      const m = u8[p + 1]; p += 2;
      if (m === 0xFF) { p--; continue; }
      if (m === 0x00 || m === 0x01 || m === 0xD8 || (m >= 0xD0 && m <= 0xD7)) continue;
      if (m === 0xD9) break;
      const L = (u8[p] << 8) | u8[p + 1];
      if (m === 0xC4) {
        let q = p + 2; const qe = p + L;
        while (q < qe) {
          const th = u8[q] & 15; q++;
          const bits = [0]; let n = 0;
          for (let i = 1; i <= 16; i++) { bits.push(u8[q++]); n += bits[i]; }
          const vals = Array.prototype.slice.call(u8, q, q + n); q += n;
          tabs[th] = buildHuff(bits, vals);
        }
      } else if (m === 0xC3) {
        P = u8[p + 2]; Y = (u8[p + 3] << 8) | u8[p + 4]; X = (u8[p + 5] << 8) | u8[p + 6];
        if (u8[p + 7] !== 1) throw new Error('nf');
      } else if (m === 0xDD) {
        if (((u8[p + 2] << 8) | u8[p + 3]) > 0) throw new Error('ri');
      } else if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        throw new Error('sof');
      } else if (m === 0xDA) {
        const Ns = u8[p + 2]; if (Ns !== 1) throw new Error('ns');
        tdi = u8[p + 4] >> 4; Ss = u8[p + 3 + 2 * Ns]; Pt = u8[p + 5 + 2 * Ns] & 15;
        ds = p + L; break;
      }
      p += L;
    }
    if (ds < 0 || !P || X !== cols || Y !== rows) throw new Error('dims');
    const T = tabs[tdi]; if (!T) throw new Error('dht');
    // إزالة حشو FF00
    const D = new Uint8Array(e - ds + 4); let dl = 0;
    for (let i = ds; i < e; i++) {
      const b = u8[i];
      if (b === 0xFF) { const n = u8[i + 1]; if (n === 0) { D[dl++] = 0xFF; i++; continue; } break; }
      D[dl++] = b;
    }
    let bb = 0, bn = 0, ip = 0;
    const init = 1 << (P - Pt - 1);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        while (bn <= 24) { bb = ((bb << 8) | (ip < dl ? D[ip] : 0)) >>> 0; ip++; bn += 8; }
        const ent = T[(bb >>> (bn - 16)) & 0xFFFF], len = ent >> 8, sym = ent & 255;
        if (!len) throw new Error('huff');
        bn -= len;
        let diff = 0;
        if (sym === 16) diff = 32768;
        else if (sym > 0) {
          while (bn <= 24) { bb = ((bb << 8) | (ip < dl ? D[ip] : 0)) >>> 0; ip++; bn += 8; }
          let v = (bb >>> (bn - sym)) & ((1 << sym) - 1); bn -= sym;
          if (v < (1 << (sym - 1))) v -= (1 << sym) - 1;
          diff = v;
        }
        const idx = off + r * cols + c;
        let pred;
        if (r === 0) pred = c === 0 ? init : out[idx - 1];
        else if (c === 0) pred = out[idx - cols];
        else {
          const ra = out[idx - 1], rb = out[idx - cols], rc = out[idx - cols - 1];
          switch (Ss) {
            case 1: pred = ra; break; case 2: pred = rb; break; case 3: pred = rc; break;
            case 4: pred = ra + rb - rc; break; case 5: pred = ra + ((rb - rc) >> 1); break;
            case 6: pred = rb + ((ra - rc) >> 1); break; case 7: pred = (ra + rb) >> 1; break;
            default: throw new Error('pred');
          }
        }
        out[idx] = (pred + diff) & 0xFFFF;
      }
    }
    if (Pt) for (let i = off, n = off + rows * cols; i < n; i++) out[i] = (out[i] << Pt) & 0xFFFF;
  }
  function frameBytes(u8, groups) {
    if (groups.length === 1) return [u8, groups[0][0], groups[0][1]];
    let n = 0; for (const g of groups) n += g[1] - g[0];
    const c = new Uint8Array(n); let o = 0;
    for (const g of groups) { c.set(u8.subarray(g[0], g[1]), o); o += g[1] - g[0]; }
    return [c, 0, n];
  }
  async function decodeFrames(vol, buf, frags, onProgress) {
    const { rows, cols, frames } = vol, u8 = new Uint8Array(buf);
    if (vol.bits !== 16) return { ok: false, err: 'bits' };
    const out = new Uint16Array(frames * rows * cols);
    let t0 = Date.now(), f = 0;
    try {
      for (f = 0; f < frames; f++) {
        const [arr, s, e] = frameBytes(u8, frags[f]);
        decodeJpegLL(arr, s, e, rows, cols, out, f * rows * cols);
        if (Date.now() - t0 > 60) { if (onProgress) onProgress(f + 1, frames); await new Promise(r => setTimeout(r, 0)); t0 = Date.now(); }
      }
    } catch (err) { return { ok: false, err: 'decode', detail: String(err && err.message || err) + ' f' + f + '/' + frames + ' fr' + frags.length }; }
    vol.pixels = vol.signed ? new Int16Array(out.buffer) : out;
    return { ok: true };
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

  const api = { parse, stats, makeLut, renderSlice, _decodeJpegLL: decodeJpegLL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RafiqDicom = api;
})(typeof window !== 'undefined' ? window : globalThis);
