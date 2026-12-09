// اختيار اللغة: ?lang=en في الرابط (لهذه الصفحة فقط) ← اختيار المستخدم المحفوظ ← لغة الجهاز
// v48: المظهر (فاتح / داكن / حسب الجهاز) يُطبَّق قبل رسم الصفحة. الافتراضي فاتح.
(function () {
  const apply = () => {
    let th = 'light'; try { th = localStorage.getItem('sc_theme') || 'light'; } catch (e) {}
    const dark = th === 'dark' || (th === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#0C1413' : '#0F4C47');
    return th;
  };
  apply();
  window.RafiqTheme = { get: () => { try { return localStorage.getItem('sc_theme') || 'light'; } catch (e) { return 'light'; } }, set: (v) => { try { if (v === 'light') localStorage.removeItem('sc_theme'); else localStorage.setItem('sc_theme', v); } catch (e) {} apply(); } };
  if (window.matchMedia) { const q = window.matchMedia('(prefers-color-scheme: dark)'); (q.addEventListener ? q.addEventListener('change', apply) : q.addListener(apply)); }
})();
(function () {
  const I = window.RAFIQ_I18N = window.RAFIQ_I18N || {};
  const KEY = 'rafiq_locale';
  const has = (l) => !!(l && I[l]);
  let saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
  const qs = new URLSearchParams(location.search).get('lang');
  // أول مرة: حسب لغة الجهاز (عربي ← عربي، غير ذلك ← إنجليزي)؛ بعدها ما يختاره المستخدم من الزر
  const device = () => {
    const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'ar']).map(x => String(x).toLowerCase());
    if (list.some(x => x.startsWith('ar'))) return 'ar';
    return has('en') ? 'en' : 'ar';
  };
  let lang = has(qs) ? qs : has(saved) ? saved : device();
  if (!has(lang)) lang = 'ar';
  // أي نص ناقص في اللغة المختارة يُؤخذ من العربية
  const cur = Object.assign({}, I.ar || {}, I[lang] || {});
  I.lang = lang;
  I.cur = cur;
  I.loc = lang === 'ar' ? 'ar' : 'en-GB';
  I.other = lang === 'ar' ? 'en' : 'ar';
  I.pack = (l) => Object.assign({}, I.ar || {}, I[l] || {});
  // رسالة خطأ من الخادم تُترجم إن وُجدت ترجمتها
  I.err = (m) => { m = String(m || ''); return (cur.server_errors && cur.server_errors[m]) || m; };
  // يضيف «د.» / «Dr.» قبل اسم الطبيب إلا إذا كان الاسم يبدأ بها
  I.dr = (name, P) => { name = String(name || '').trim(); if (!name) return ''; if (/^(د\s*\.|دكتور|الدكتور|dr\b\.?|doctor\b)/i.test(name)) return name; return ((P || cur).dr || '') + name; };
  I.setLang = (l) => {
    try { localStorage.setItem(KEY, l); } catch (e) {}
    const u = new URL(location.href); u.searchParams.delete('lang');
    location.replace(u.toString());
  };
  const root = document.documentElement;
  root.lang = lang; root.dir = cur.dir || 'rtl';
  if (lang !== 'ar' && document.title) document.title = document.title.replace('العيادة الذكية', cur.app_name || 'Smart Clinic');

  // أقسام الصفحة المكتوبة بلغتين (data-lang) + شكل زر اللغة
  const st = document.createElement('style');
  st.textContent = `[data-lang]:not([data-lang="${lang}"]){display:none!important}
.langbtn{font:600 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;padding:8px 12px;border-radius:999px;border:1px solid #CFDAD8;background:#fff;color:#0F4C47;cursor:pointer;white-space:nowrap;flex-shrink:0}
header .langbtn{margin-inline-start:auto;margin-inline-end:8px;align-self:center}
.bhead .langbtn{margin-inline-end:0;align-self:flex-start}
.langbtn.float{position:fixed;z-index:50;top:12px;inset-inline-end:12px;box-shadow:0 2px 8px rgba(15,31,30,.12)}
.langbtn:active{transform:scale(.97)}
@media print{.langbtn,.poweredby{display:none!important}}
.poweredby{text-align:center;padding:22px 16px 30px;font:500 12px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}.poweredby a{color:#6B7A77;text-decoration:none}.poweredby a:hover{text-decoration:underline}`;
  (document.head || document.documentElement).appendChild(st);

  // زر تبديل اللغة: داخل رأس الصفحة إن وُجد (ويُعاد وضعه بعد كل إعادة رسم)، وإلا عائم أعلى الصفحة
  function makeBtn() {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'langbtn';
    b.lang = I.other; b.textContent = cur.lang_other || (I.other === 'en' ? 'English' : 'العربية');
    b.setAttribute('aria-label', I.other === 'en' ? 'Switch to English' : 'التبديل إلى العربية');
    b.addEventListener('click', () => I.setLang(I.other));
    return b;
  }
  function place() {
    if (!has(I.other) || !document.body || document.body.hasAttribute('data-no-lang')) return;
    const h = document.querySelector('header.top, header.bhead');
    const fl = document.querySelector('.langbtn.float');
    if (h) {
      if (fl) fl.remove();
      if (h.querySelector('.langbtn')) return;
      const b = makeBtn();
      if (h.classList.contains('top') && h.children.length > 1) h.insertBefore(b, h.children[1]); else h.appendChild(b);
    } else if (!fl && !document.querySelector('.langbtn')) {
      const b = makeBtn(); b.classList.add('float'); document.body.appendChild(b);
    }
  }
  // سطر «مدعوم بالعيادة الذكية» أسفل صفحات المريض العامة
  function powered() {
    if (!document.body.hasAttribute('data-powered') || document.getElementById('poweredby')) return;
    const f = document.createElement('footer'); f.id = 'poweredby'; f.className = 'poweredby';
    const a = document.createElement('a'); a.href = 'index.html'; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = cur.pw_line || 'Powered by Smart Clinic'; f.appendChild(a); document.body.appendChild(f);
  }
  function start() {
    powered();
    place();
    new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
