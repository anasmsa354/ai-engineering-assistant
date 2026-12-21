// Lets the installed app open without internet (demo mode and saved work). Never touches /api.
const CACHE = 'app-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())),
)
const keep = async (key, res) => {
  if (res.ok) await (await caches.open(CACHE)).put(key, res.clone())
  return res
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return
  if (e.request.mode === 'navigate') {
    // Newest page first. The saved copy is only for when there is no connection.
    e.respondWith(fetch(e.request).then((r) => keep('/', r)).catch(async () => (await caches.match('/')) ?? Response.error()))
  } else if (url.pathname.startsWith('/assets/')) {
    // These file names change whenever the content does, so a saved copy is always right.
    e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request).then((r) => keep(e.request, r))))
  } else {
    e.respondWith(fetch(e.request).then((r) => keep(e.request, r)).catch(async () => (await caches.match(e.request)) ?? Response.error()))
  }
})
