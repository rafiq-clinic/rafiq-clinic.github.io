// v78: نواة العارض ثلاثي الأبعاد — قراءة STL/PLY/OBJ/ZIP، دمج الرؤوس، العموديات، الرسم بـ WebGL، الالتقاط والمسافات
(function () {
  'use strict';
  const M = {};

  // ---------- القراءة ----------
  M.parseSTL = function (buf) {
    const dv = new DataView(buf), n = buf.byteLength;
    if (n >= 84) {
      const tris = dv.getUint32(80, true);
      if (84 + tris * 50 === n) {
        const pos = new Float32Array(tris * 9);
        for (let i = 0, o = 84; i < tris; i++, o += 50) for (let k = 0; k < 9; k++) pos[i * 9 + k] = dv.getFloat32(o + 12 + k * 4, true);
        return { pos };
      }
    }
    const txt = new TextDecoder().decode(new Uint8Array(buf));
    if (!/^\s*solid/.test(txt) || txt.indexOf('vertex') < 0) {
      // ملف ثنائي برأس غير دقيق
      const tris = Math.floor((n - 84) / 50); if (tris <= 0) throw new Error('stl');
      const pos = new Float32Array(tris * 9);
      for (let i = 0, o = 84; i < tris; i++, o += 50) for (let k = 0; k < 9; k++) pos[i * 9 + k] = dv.getFloat32(o + 12 + k * 4, true);
      return { pos };
    }
    const out = []; const re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g; let m;
    while ((m = re.exec(txt))) out.push(+m[1], +m[2], +m[3]);
    if (!out.length || out.length % 9) throw new Error('stl');
    return { pos: new Float32Array(out) };
  };

  M.parsePLY = function (buf) {
    const u8 = new Uint8Array(buf);
    let he = -1; for (let i = 0; i < Math.min(u8.length, 65536) - 10; i++) { if (u8[i] === 101 && u8[i + 1] === 110 && u8[i + 2] === 100 && u8[i + 3] === 95 && u8[i + 4] === 104) { he = i; break; } }
    if (he < 0) throw new Error('ply');
    let hend = he + 10; while (hend < u8.length && u8[hend - 1] !== 10) hend++;
    const head = new TextDecoder().decode(u8.subarray(0, hend)).split(/\r?\n/);
    let fmt = 'ascii'; const els = []; let cur = null;
    for (const line of head) {
      const p = line.trim().split(/\s+/);
      if (p[0] === 'format') fmt = p[1];
      else if (p[0] === 'element') { cur = { name: p[1], count: +p[2], props: [] }; els.push(cur); }
      else if (p[0] === 'property' && cur) cur.props.push(p[1] === 'list' ? { name: p[4], list: true, ct: p[2], it: p[3] } : { name: p[2], t: p[1] });
    }
    const SZ = { char: 1, uchar: 1, int8: 1, uint8: 1, short: 2, ushort: 2, int16: 2, uint16: 2, int: 4, uint: 4, int32: 4, uint32: 4, float: 4, float32: 4, double: 8, float64: 8 };
    const vEl = els.find(e => e.name === 'vertex'), fEl = els.find(e => e.name === 'face');
    if (!vEl) throw new Error('ply');
    const nv = vEl.count, pos = new Float32Array(nv * 3);
    const ix = vEl.props.findIndex(p => p.name === 'x'), iy = vEl.props.findIndex(p => p.name === 'y'), iz = vEl.props.findIndex(p => p.name === 'z');
    const ir = vEl.props.findIndex(p => p.name === 'red' || p.name === 'diffuse_red'), ig = vEl.props.findIndex(p => p.name === 'green' || p.name === 'diffuse_green'), ib = vEl.props.findIndex(p => p.name === 'blue' || p.name === 'diffuse_blue');
    const col = ir >= 0 && ig >= 0 && ib >= 0 ? new Uint8Array(nv * 3) : null;
    const idxList = [];
    if (fmt === 'ascii') {
      const lines = new TextDecoder().decode(u8.subarray(hend)).split(/\r?\n/); let li = 0;
      for (const el of els) {
        for (let i = 0; i < el.count; i++) {
          while (li < lines.length && !lines[li].trim()) li++;
          const v = lines[li++].trim().split(/\s+/).map(Number);
          if (el === vEl) { pos[i * 3] = v[ix]; pos[i * 3 + 1] = v[iy]; pos[i * 3 + 2] = v[iz]; if (col) { col[i * 3] = v[ir]; col[i * 3 + 1] = v[ig]; col[i * 3 + 2] = v[ib]; } }
          else if (el === fEl) { const k = v[0]; for (let j = 2; j < k; j++) idxList.push(v[1], v[j], v[j + 1]); }
        }
      }
    } else {
      const le = fmt === 'binary_little_endian', dv = new DataView(buf); let o = hend;
      const rd = (t) => { let r; switch (t) { case 'char': case 'int8': r = dv.getInt8(o); break; case 'uchar': case 'uint8': r = dv.getUint8(o); break; case 'short': case 'int16': r = dv.getInt16(o, le); break; case 'ushort': case 'uint16': r = dv.getUint16(o, le); break; case 'int': case 'int32': r = dv.getInt32(o, le); break; case 'uint': case 'uint32': r = dv.getUint32(o, le); break; case 'float': case 'float32': r = dv.getFloat32(o, le); break; default: r = dv.getFloat64(o, le); } o += SZ[t]; return r; };
      for (const el of els) {
        if (el === vEl) {
          const simple = el.props.every(p => !p.list);
          for (let i = 0; i < el.count; i++) {
            for (let k = 0; k < el.props.length; k++) {
              const p = el.props[k]; const v = rd(p.t);
              if (k === ix) pos[i * 3] = v; else if (k === iy) pos[i * 3 + 1] = v; else if (k === iz) pos[i * 3 + 2] = v;
              else if (col && k === ir) col[i * 3] = p.t.indexOf('float') === 0 ? v * 255 : v; else if (col && k === ig) col[i * 3 + 1] = p.t.indexOf('float') === 0 ? v * 255 : v; else if (col && k === ib) col[i * 3 + 2] = p.t.indexOf('float') === 0 ? v * 255 : v;
            }
            if (!simple) throw new Error('ply');
          }
        } else {
          for (let i = 0; i < el.count; i++) {
            for (const p of el.props) {
              if (p.list) {
                const k = rd(p.ct); const a = new Array(k); for (let j = 0; j < k; j++) a[j] = rd(p.it);
                if (el === fEl && (p.name === 'vertex_indices' || p.name === 'vertex_index')) for (let j = 1; j < k - 1; j++) idxList.push(a[0], a[j], a[j + 1]);
              } else rd(p.t);
            }
          }
        }
      }
    }
    if (!idxList.length) throw new Error('ply-nofaces');
    return { pos, idx: Uint32Array.from(idxList), col };
  };

  M.parseOBJ = function (buf) {
    const txt = new TextDecoder().decode(new Uint8Array(buf)); const v = [], f = [];
    for (const line of txt.split(/\r?\n/)) {
      if (line.charCodeAt(0) === 118 && line.charCodeAt(1) === 32) { const p = line.split(/\s+/); v.push(+p[1], +p[2], +p[3]); }
      else if (line.charCodeAt(0) === 102 && line.charCodeAt(1) === 32) {
        const p = line.trim().split(/\s+/).slice(1).map(s => { const k = parseInt(s, 10); return k < 0 ? v.length / 3 + k : k - 1; });
        for (let j = 1; j < p.length - 1; j++) f.push(p[0], p[j], p[j + 1]);
      }
    }
    if (!f.length) throw new Error('obj');
    return { pos: new Float32Array(v), idx: Uint32Array.from(f) };
  };

  // ZIP: يقرأ الفهرس المركزي، ويفك الضغط بـ DecompressionStream
  M.unzip = async function (buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf); let e = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('zip');
    const n = dv.getUint16(e + 10, true); let o = dv.getUint32(e + 16, true); const out = [];
    for (let i = 0; i < n; i++) {
      if (dv.getUint32(o, true) !== 0x02014b50) break;
      const method = dv.getUint16(o + 10, true), csize = dv.getUint32(o + 20, true), nl = dv.getUint16(o + 28, true), xl = dv.getUint16(o + 30, true), cl = dv.getUint16(o + 32, true), lo = dv.getUint32(o + 42, true);
      const name = new TextDecoder().decode(u8.subarray(o + 46, o + 46 + nl)); o += 46 + nl + xl + cl;
      if (/\/$/.test(name) || /(^|\/)__MACOSX\//.test(name)) continue;
      const lnl = dv.getUint16(lo + 26, true), lxl = dv.getUint16(lo + 28, true), ds = lo + 30 + lnl + lxl;
      const raw = u8.subarray(ds, ds + csize);
      out.push({ name, get: async () => {
        if (method === 0) return raw.slice().buffer;
        if (method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('zip-method');
        const st = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return await new Response(st).arrayBuffer();
      } });
    }
    return out;
  };
  M.kindOf = (name) => { const m = /\.([a-z0-9]+)$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; };
  M.isMesh = (name) => /^(stl|ply|obj)$/.test(M.kindOf(name));
  M.parse = function (name, buf) { const k = M.kindOf(name); if (k === 'stl') return M.parseSTL(buf); if (k === 'ply') return M.parsePLY(buf); if (k === 'obj') return M.parseOBJ(buf); throw new Error('type'); };

  // ---------- التهيئة: دمج الرؤوس المتكررة (STL) ثم العموديات الناعمة ----------
  M.weld = function (pos) {
    const n = pos.length / 3, q = 1e4, cap = 1 << Math.ceil(Math.log2(n * 2 + 2));
    const table = new Int32Array(cap).fill(-1), out = new Float32Array(pos.length), idx = new Uint32Array(n); let m = 0;
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const qx = Math.round(x * q), qy = Math.round(y * q), qz = Math.round(z * q);
      let h = (Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663) ^ Math.imul(qz, 83492791)) & (cap - 1);
      for (;;) {
        const s = table[h];
        if (s < 0) { table[h] = m; out[m * 3] = x; out[m * 3 + 1] = y; out[m * 3 + 2] = z; idx[i] = m++; break; }
        if (Math.round(out[s * 3] * q) === qx && Math.round(out[s * 3 + 1] * q) === qy && Math.round(out[s * 3 + 2] * q) === qz) { idx[i] = s; break; }
        h = (h + 1) & (cap - 1);
      }
    }
    return { pos: out.slice(0, m * 3), idx };
  };
  M.normals = function (pos, idx) {
    const nrm = new Float32Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const p of [a, b, c]) { nrm[p] += nx; nrm[p + 1] += ny; nrm[p + 2] += nz; }
    }
    for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
    return nrm;
  };
  M.prepare = function (raw) {
    let pos = raw.pos, idx = raw.idx, col = raw.col || null;
    if (!idx) { const w = M.weld(pos); pos = w.pos; idx = w.idx; }
    const nrm = M.normals(pos, idx);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
    return { pos, idx, nrm, col, min, max, tris: idx.length / 3, verts: pos.length / 3 };
  };

  // ---------- رياضيات ----------
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };
  M.V = V;
  const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
  const lookAt = (e, c, up) => { const z = V.norm(V.sub(e, c)), x = V.norm(V.cross(up, z)), y = V.cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]; };
  const mmul = (a, b) => { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const minv = (m) => {
    const inv = new Array(16);
    inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
    inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
    inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
    inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
    inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
    inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
    inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
    inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
    inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
    inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
    inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
    inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
    inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
    inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
    inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
    inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
    let det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12]; det = det ? 1 / det : 0;
    return inv.map(v => v * det);
  };
  const xform = (m, p) => { const x = p[0], y = p[1], z = p[2]; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w]; };

  // ---------- الكاميرا المدارية ----------
  M.camera = function () {
    const c = { target: [0, 0, 0], dist: 100, rot: [1, 0, 0, 0], fov: 0.6, w: 1, h: 1, up: [0, 1, 0] };
    const qmul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
    const qrot = (q, v) => { const p = [0, v[0], v[1], v[2]], qi = [q[0], -q[1], -q[2], -q[3]]; const r = qmul(qmul(q, p), qi); return [r[1], r[2], r[3]]; };
    const qaxis = (ax, ang) => { const s = Math.sin(ang / 2); return [Math.cos(ang / 2), ax[0] * s, ax[1] * s, ax[2] * s]; };
    c.basis = () => ({ fwd: qrot(c.rot, [0, 0, -1]), up: qrot(c.rot, [0, 1, 0]), right: qrot(c.rot, [1, 0, 0]) });
    c.eye = () => V.sub(c.target, V.mul(c.basis().fwd, c.dist));
    c.matrices = (rad) => {
      const b = c.basis(), e = c.eye();
      const near = Math.max(0.05, c.dist - rad * 2), far = c.dist + rad * 3;
      const view = lookAt(e, c.target, b.up), proj = persp(c.fov, c.w / c.h, near, far);
      return { view, proj, vp: mmul(proj, view), eye: e };
    };
    c.orbit = (dx, dy) => {
      const b = c.basis();
      const q1 = qaxis(b.up, -dx * 0.008), q2 = qaxis(b.right, -dy * 0.008);
      c.rot = qmul(qmul(q2, q1), c.rot); const l = Math.hypot(...c.rot); c.rot = c.rot.map(v => v / l);
    };
    c.roll = (ang) => { const b = c.basis(); c.rot = qmul(qaxis(b.fwd, ang), c.rot); };
    c.pan = (dx, dy) => { const b = c.basis(), k = c.dist * Math.tan(c.fov / 2) * 2 / c.h; c.target = V.add(c.target, V.add(V.mul(b.right, -dx * k), V.mul(b.up, dy * k))); };
    c.zoom = (f) => { c.dist = Math.max(1, Math.min(5000, c.dist * f)); };
    // يضبط الدوران لتنظر الكاميرا على امتداد المحور (dir = اتجاه النظر) مع محور أعلى (up)
    c.look = (dir, up) => {
      const z = V.norm(V.mul(dir, -1)), x = V.norm(V.cross(up, z)), y = V.cross(z, x);
      const m00 = x[0], m01 = y[0], m02 = z[0], m10 = x[1], m11 = y[1], m12 = z[1], m20 = x[2], m21 = y[2], m22 = z[2];
      const tr = m00 + m11 + m22; let q;
      if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [0.25 * s, (m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s]; }
      else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [(m21 - m12) / s, 0.25 * s, (m01 + m10) / s, (m02 + m20) / s]; }
      else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m02 - m20) / s, (m01 + m10) / s, 0.25 * s, (m12 + m21) / s]; }
      else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m10 - m01) / s, (m02 + m20) / s, (m12 + m21) / s, 0.25 * s]; }
      const l = Math.hypot(...q); c.rot = q.map(v => v / l);
    };
    c.ray = (sx, sy, rad) => {
      const { vp } = c.matrices(rad), inv = minv(vp);
      const nx = sx / c.w * 2 - 1, ny = 1 - sy / c.h * 2;
      const a = xform(inv, [nx, ny, -1]), b = xform(inv, [nx, ny, 1]);
      return { o: a, d: V.norm(V.sub(b, a)) };
    };
    c.project = (p, rad) => { const { vp } = c.matrices(rad); const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13], w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; if (w <= 0) return null; return [(x / w + 1) / 2 * c.w, (1 - y / w) / 2 * c.h]; };
    return c;
  };

  // ---------- الالتقاط: تقاطع شعاع مع المثلثات (Möller–Trumbore) ----------
  M.raycast = function (mesh, o, d) {
    const p = mesh.pos, ix = mesh.idx; let best = Infinity, bi = -1;
    // اختبار سريع مع الصندوق المحيط
    let tmin = -Infinity, tmax = Infinity;
    for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-12) { if (o[k] < mesh.min[k] || o[k] > mesh.max[k]) return null; continue; } let t1 = (mesh.min[k] - o[k]) / d[k], t2 = (mesh.max[k] - o[k]) / d[k]; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
    if (tmax < Math.max(tmin, 0)) return null;
    const ox = o[0], oy = o[1], oz = o[2], dx = d[0], dy = d[1], dz = d[2];
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
      const e1x = p[b] - p[a], e1y = p[b + 1] - p[a + 1], e1z = p[b + 2] - p[a + 2], e2x = p[c] - p[a], e2y = p[c + 1] - p[a + 1], e2z = p[c + 2] - p[a + 2];
      const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
      const det = e1x * hx + e1y * hy + e1z * hz; if (det > -1e-12 && det < 1e-12) continue;
      const f = 1 / det, sx = ox - p[a], sy = oy - p[a + 1], sz = oz - p[a + 2];
      const u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
      const v = f * (dx * qx + dy * qy + dz * qz); if (v < 0 || u + v > 1) continue;
      const t = f * (e2x * qx + e2y * qy + e2z * qz);
      if (t > 1e-6 && t < best) { best = t; bi = i / 3; }
    }
    return bi < 0 ? null : { t: best, tri: bi, p: [ox + dx * best, oy + dy * best, oz + dz * best] };
  };

  // ---------- خريطة المسافات: أقرب رأس في الطبقة الأخرى (شبكة مكانية) ----------
  M.distances = function (src, dst, maxD, onProgress) {
    const cell = maxD, inv = 1 / cell, grid = new Map(), dp = dst.pos;
    const key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791;
    for (let i = 0; i < dp.length; i += 3) { const k = key(Math.floor(dp[i] * inv), Math.floor(dp[i + 1] * inv), Math.floor(dp[i + 2] * inv)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
    const sp = src.pos, out = new Float32Array(sp.length / 3), m2 = maxD * maxD;
    for (let i = 0, v = 0; i < sp.length; i += 3, v++) {
      const x = sp[i], y = sp[i + 1], z = sp[i + 2], cx = Math.floor(x * inv), cy = Math.floor(y * inv), cz = Math.floor(z * inv);
      let best = m2;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const arr = grid.get(key(cx + a, cy + b, cz + c)); if (!arr) continue;
        for (let j = 0; j < arr.length; j++) { const q = arr[j], ddx = dp[q] - x, ddy = dp[q + 1] - y, ddz = dp[q + 2] - z, d2 = ddx * ddx + ddy * ddy + ddz * ddz; if (d2 < best) best = d2; }
      }
      out[v] = best >= m2 ? Infinity : Math.sqrt(best);
      if (onProgress && (v & 32767) === 0) onProgress(v / out.length);
    }
    return out;
  };
  // ألوان الخريطة: أحمر تلامس، برتقالي، أصفر، أخضر، أزرق، ثم لون الطبقة
  M.HEAT = [[0.1, [220, 38, 38]], [0.25, [249, 115, 22]], [0.5, [234, 179, 8]], [1, [34, 197, 94]], [2, [59, 130, 246]]];
  M.heatColors = function (dist) {
    const col = new Uint8Array(dist.length * 3);
    for (let i = 0; i < dist.length; i++) {
      const d = dist[i]; let c = null;
      for (const [lim, rgb] of M.HEAT) if (d <= lim) { c = rgb; break; }
      if (c) { col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; } else { col[i * 3] = 200; col[i * 3 + 1] = 200; col[i * 3 + 2] = 205; }
    }
    return col;
  };

  // ---------- الرسم ----------
  M.renderer = function (canvas) {
    const opts = { antialias: true, preserveDrawingBuffer: true, alpha: false };
    let gl = canvas.getContext('webgl2', opts), v2 = !!gl;
    if (!gl) { gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts); if (!gl) throw new Error('webgl'); if (!gl.getExtension('OES_element_index_uint')) throw new Error('webgl-uint'); }
    const vs = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; varying vec3 vN; varying vec3 vP; varying vec3 vC;
      void main(){ vN=aN; vP=aP; vC=aC; gl_Position=uVP*vec4(aP,1.0); }`;
    const fs = `precision highp float; varying vec3 vN; varying vec3 vP; varying vec3 vC;
      uniform vec3 uBase; uniform float uUseC; uniform float uAlpha; uniform vec3 uEye; uniform vec4 uClip; uniform float uClipOn;
      void main(){
        if(uClipOn>0.5 && dot(uClip.xyz,vP)+uClip.w>0.0) discard;
        vec3 n=normalize(vN); vec3 V=normalize(uEye-vP);
        vec3 base=mix(uBase,vC,uUseC);
        if(!gl_FrontFacing){ n=-n; if(uClipOn>0.5){ gl_FragColor=vec4(0.78,0.22,0.22,uAlpha); return; } }
        float d=max(dot(n,V),0.0); vec3 H=normalize(V+vec3(0.25,0.6,0.0)); float s=pow(max(dot(n,H),0.0),40.0);
        float hemi=0.5+0.5*n.y;
        vec3 c=base*(0.28+0.62*d+0.12*hemi)+vec3(0.22)*s;
        gl_FragColor=vec4(c,uAlpha);
      }`;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
    const A = { P: gl.getAttribLocation(pr, 'aP'), N: gl.getAttribLocation(pr, 'aN'), C: gl.getAttribLocation(pr, 'aC') };
    const U = {}; ['uVP', 'uBase', 'uUseC', 'uAlpha', 'uEye', 'uClip', 'uClipOn'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
    const R = { gl, v2 };
    R.upload = (layer) => {
      const m = layer.mesh; layer.buf = {};
      layer.buf.p = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, layer.buf.p); gl.bufferData(gl.ARRAY_BUFFER, m.pos, gl.STATIC_DRAW);
      layer.buf.n = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, layer.buf.n); gl.bufferData(gl.ARRAY_BUFFER, m.nrm, gl.STATIC_DRAW);
      layer.buf.c = gl.createBuffer(); R.setColors(layer, m.col);
      layer.buf.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, layer.buf.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      layer.buf.count = m.idx.length;
    };
    R.setColors = (layer, u8) => {
      const n = layer.mesh.pos.length; layer.buf = layer.buf || {};
      if (!layer.buf.c) layer.buf.c = gl.createBuffer();
      const f = new Float32Array(n); if (u8) for (let i = 0; i < n; i++) f[i] = u8[i] / 255;
      gl.bindBuffer(gl.ARRAY_BUFFER, layer.buf.c); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW);
    };
    R.draw = (cam, layers, opt) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      cam.w = w; cam.h = h;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(opt.bg[0], opt.bg[1], opt.bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.useProgram(pr);
      const { vp, eye } = cam.matrices(opt.rad);
      gl.uniformMatrix4fv(U.uVP, false, new Float32Array(vp)); gl.uniform3fv(U.uEye, eye);
      gl.uniform4fv(U.uClip, opt.clip || [0, 0, 1, 0]); gl.uniform1f(U.uClipOn, opt.clip ? 1 : 0);
      const vis = layers.filter(l => l.visible && l.buf);
      const order = vis.filter(l => l.alpha >= 0.999).concat(vis.filter(l => l.alpha < 0.999));
      for (const l of order) {
        const tr = l.alpha < 0.999;
        if (tr) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); }
        gl.uniform3fv(U.uBase, l.color); gl.uniform1f(U.uUseC, (l.heat || (l.useScanColor && l.mesh.col)) ? 1 : 0); gl.uniform1f(U.uAlpha, l.alpha);
        gl.bindBuffer(gl.ARRAY_BUFFER, l.buf.p); gl.enableVertexAttribArray(A.P); gl.vertexAttribPointer(A.P, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, l.buf.n); gl.enableVertexAttribArray(A.N); gl.vertexAttribPointer(A.N, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, l.buf.c); gl.enableVertexAttribArray(A.C); gl.vertexAttribPointer(A.C, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, l.buf.i);
        gl.drawElements(gl.TRIANGLES, l.buf.count, gl.UNSIGNED_INT, 0);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    };
    R.dispose = (layer) => { if (!layer.buf) return; ['p', 'n', 'c', 'i'].forEach(k => layer.buf[k] && gl.deleteBuffer(layer.buf[k])); layer.buf = null; };
    return R;
  };

  window.RafiqMesh = M;
})();
