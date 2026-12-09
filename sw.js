// تخزين مؤقت بسيط لتعمل الواجهة بسرعة؛ البيانات دائماً من الخادم
// الشبكة أولاً (مع التحقق من الخادم) حتى تصل التحديثات فوراً، والنسخة المخزنة عند انقطاع الإنترنت فقط
const C = 'smartclinic-v43';
const FILES = ['./', 'index.html', 'app.html', 'bundle.js', 'style.css', 'config.js', 'ar.js', 'en.js', 'i18n.js', 'store.js', 'store2.js', 'growth.js', 'store3.js', 'more.js', 'store4.js', 'link.js', 'store5.js', 'extra.js', 'store6.js', 'board.js', 'store7.js', 'company.js', 'store8.js', 'tpl.js', 'store9.js', 'labview.js', 'lab.js', 'store10.js', 'addons.js', 'store11.js', 'hr.js', 'store12.js', 'acc.js', 'account.js', 'explain-data.js', 'pub.js', 'app.js'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
