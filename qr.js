// توليد باركود QR حقيقي (مكتبة qrcode-generator تُحمَّل عند الحاجة)
(function () {
  let loading = null;
  function lib() {
    if (window.qrcode) return Promise.resolve(window.qrcode);
    if (!loading) loading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
      s.onload = () => res(window.qrcode); s.onerror = rej; document.head.appendChild(s);
    });
    return loading;
  }
  // يعيد نص SVG قابل للتكبير والطباعة بدقة
  async function svg(text, opts) {
    const o = Object.assign({ margin: 4, dark: '#0F1F1E', light: '#FFFFFF', label: ((window.RAFIQ_I18N || {}).cur || {}).qr_label || 'QR' }, opts || {});
    const q = (await lib())(0, 'M'); q.addData(text, 'Byte'); q.make();
    const n = q.getModuleCount(), size = n + o.margin * 2;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + o.margin},${r + o.margin}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="${o.label}"><rect width="${size}" height="${size}" fill="${o.light}"/><path d="${d}" fill="${o.dark}"/></svg>`;
  }
  window.RafiqQR = { svg };
})();
