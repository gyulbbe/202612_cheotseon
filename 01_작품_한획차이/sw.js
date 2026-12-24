// 한 번 열어 두면 인터넷이 끊겨도 놀 수 있게 한다. 연결되어 있으면 늘 새 파일을 먼저 받는다.
const CACHE = 'han-hoek-1';
const FILES = ['./', 'letter/', 'css/style.css', 'manifest.webmanifest', 'fonts/hanhoek-500.woff2', 'fonts/hanhoek-700.woff2', 'icons/icon.svg', 'icons/icon-192.png',
  ...'app config fx gesture hangul ink letter mutate pages play poster sound stage store theme type ui'.split(' ').map((n) => `js/${n}.js`),
  ...'also sentences words'.split(' ').map((n) => `data/${n}.js`)];

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('han-hoek-')).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const { request: r } = e;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fresh = fetch(r).then((res) => { if (res.ok) cache.put(r, res.clone()); return res; });
    fresh.catch(() => {});
    const slow = new Promise((_, no) => setTimeout(no, 4000));
    try { return await Promise.race([fresh, slow]); } catch { return (await cache.match(r, { ignoreSearch: true })) ?? fresh; }
  })());
});
