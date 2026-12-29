/* Service worker: ئەپەکە بەبێ ئینتەرنێت کار دەکات.
   کۆد و JSON: سەرەتا تۆڕ (بە سنووری کات)، پاشان کاش. وێنە و فۆنت: سەرەتا کاش.
   کاتێک وێنەیەک یان فۆنتێک گۆڕدرا، VERSION بگۆڕە. */
const VERSION = 'v9';
const PREFIX = 'sunna-basics-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', e => e.waitUntil((async () => {
  const files = await (await fetch('precache.json', { cache: 'no-cache' })).json();
  const cache = await caches.open(CACHE);
  await cache.addAll(files.map(f => new Request(f, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const put = async (req, res) => {
  if (res.ok && res.status === 200) await (await caches.open(CACHE)).put(req, res.clone());
  return res;
};

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? (await cache.match(/\/books\//.test(req.url) ? 'books/index.html' : 'index.html')) : undefined);
  const net = fetch(req).then(r => put(req, r));
  if (!hit) return net;
  const late = new Promise(r => setTimeout(r, 2500, hit));
  return Promise.race([net.then(r => r.ok ? r : hit), late]).catch(() => hit);
}
async function cacheFirst(req) {
  return await (await caches.open(CACHE)).match(req) || put(req, await fetch(req));
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/audio/')) return;
  if (/\/book[23]\//.test(u.pathname)) return; // کتێبی دووەم و سێیەم service worker ی خۆیان هەیە
  e.respondWith(/\/(images|fonts|icons)\//.test(u.pathname) ? cacheFirst(e.request) : networkFirst(e.request));
});
