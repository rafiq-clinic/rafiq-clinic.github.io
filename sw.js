// تخزين مؤقت بسيط لتعمل الواجهة بسرعة؛ البيانات دائماً من الخادم
// الصفحات: الشبكة أولاً حتى تصل التحديثات فوراً. الملفات المرقّمة (?v=) من المخزن مباشرة لأن رقمها يتغير مع كل إصدار
const C = 'smartclinic-v69';
const FILES = ['./', 'index.html', 'app.html', 'style.css?v=69', 'bundle.js?v=69', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (r) => { if (r && r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; };
  if (u.searchParams.has('v')) { e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(keep))); return; }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(keep).catch(() => caches.match(e.request).then(hit => hit || caches.match(e.request, { ignoreSearch: true }))));
});
