// v48: أيقونات موحّدة — الرموز التعبيرية (🚀 🔒 🔔 …) داخل التطبيق تُستبدل بأيقونات مرسومة بنفس أسلوب بقية الأيقونات.
// الاستبدال في العرض فقط: النصوص نفسها (ورسائل واتساب والمطبوعات) لا تتغير.
(function () {
  const P = {
    '📅': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    '🗂': '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 12h18"/>',
    '📋': '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
    '⚠': '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    '⛔': '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
    '🖨': '<path d="M7 8V4h10v4M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v6H7z"/>',
    '🔒': '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    '✨': '<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    '🚀': '<path d="M12 3c3 2 5 6 5 10l-2 3H9l-2-3c0-4 2-8 5-10z"/><circle cx="12" cy="10" r="1.7"/><path d="M9 16l-1 4 4-2 4 2-1-4"/>',
    '⬇': '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
    '🏥': '<path d="M4 21V7l8-4 8 4v14M3 21h18"/><path d="M12 9v6M9 12h6"/>',
    '📄': '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
    '💬': '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8"/>',
    '👥': '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.8-3 3.2-5 6-5s5.200 2 6 5M15 15c2.5 0 4.5 1.5 5.5 4"/>',
    '🎉': '<path d="M4 20l4-11 7 7z"/><path d="M14 5l1 2M19 6l-2 2M20 11h-2M11 3v2"/>',
    '🧾': '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    '🐞': '<rect x="8" y="8" width="8" height="11" rx="4"/><path d="M9 5l1.5 3M15 5l-1.5 3M4 13h4M16 13h4M5 19l3-2M19 19l-3-2M5 8l3 2M19 8l-3 2"/>',
    '📍': '<path d="M12 21s7-6.5 7-11.5a7 7 0 0 0-14 0C5 14.500 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    '📝': '<path d="M5 4h10l4 4v12H5z"/><path d="M8 12h8M8 16h5"/>',
    '🧪': '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/>',
    '🎁': '<rect x="4" y="10" width="16" height="10" rx="1"/><path d="M3 7h18v3H3zM12 7v13"/><path d="M12 7c-1.500-3-5-3-5-1s3 1 5 1zM12 7c1.500-3 5-3 5-1s-3 1-5 1z"/>',
    '🩺': '<path d="M6 3v6a4 4 0 0 0 8 0V3M10 13v3a4 4 0 0 0 8 0v-1"/><circle cx="18" cy="13" r="2"/>',
    '👍': '<path d="M7 11v9H4v-9z"/><path d="M7 11l4-8c1.500 0 2.500 1 2.500 2.500V9H19a2 2 0 0 1 2 2.300l-1 6.700a2 2 0 0 1-2 1.700H7"/>',
    '🩻': '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 7v10M8.5 9.5h7M9 12.500h6M9.5 15.500h5"/>',
    '🔔': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
    '🤖': '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16.500h5"/>',
    '🕘': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l-3 2"/>',
    '📱': '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
    '👁': '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    '✍': '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    '🎙': '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'
  };
  const RE = new RegExp('(' + Object.keys(P).join('|') + ')\\uFE0F?', 'g');
  const SKIP = 'textarea,option,select,title,script,style,code,pre,[contenteditable],.emi,[data-no-emi]';
  const svg = (k) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[k] + '</svg>';
  function fixText(n) {
    const s = n.nodeValue; RE.lastIndex = 0; if (!s || !RE.test(s)) return;
    const p = n.parentElement; if (!p || p.closest(SKIP)) return;
    const frag = document.createDocumentFragment(); let last = 0, m; RE.lastIndex = 0;
    while ((m = RE.exec(s))) {
      if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
      const sp = document.createElement('span'); sp.className = 'emi'; sp.setAttribute('role', 'img'); sp.setAttribute('aria-label', m[1]); sp.innerHTML = svg(m[1]);
      frag.appendChild(sp); last = m.index + m[0].length;
    }
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    p.replaceChild(frag, n);
  }
  function fix(root) {
    if (root.nodeType === 3) return fixText(root);
    if (root.nodeType !== 1 || (root.closest && root.closest(SKIP))) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = []; while (w.nextNode()) list.push(w.currentNode);
    list.forEach(fixText);
  }
  function start() {
    fix(document.body);
    // تعمل قبل الرسم (microtask)، فلا يظهر الرمز القديم ولو للحظة
    new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(fix); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
