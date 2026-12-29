/* Offline support. Two caches: the app shell (replaced on every release) and the Quran data
   (kept until the data itself changes). Personal notes are in IndexedDB and never touched here. */
const SHELL = 'mqj-shell-__SHELL_VERSION__'
const DATA = 'mqj-data-__DATA_VERSION__'
const FILES = /*__FILES__*/[]

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const shell = await caches.open(SHELL)
    await shell.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))
  })())
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('mqj-') && k !== SHELL && k !== DATA) await caches.delete(k)
    await self.clients.claim()
  })())
})

self.addEventListener('message', (e) => { if (e.data === 'skip-waiting') self.skipWaiting() })

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  const scope = new URL(self.registration.scope)
  if (e.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  const path = url.pathname.slice(scope.pathname.length)
  if (e.request.mode === 'navigate') {
    if (path !== '' && path !== 'index.html') return
    e.respondWith((async () => (await (await caches.open(SHELL)).match('index.html')) ?? fetch(e.request))())
  } else if (path.startsWith('data/')) {
    e.respondWith((async () => {
      const cache = await caches.open(DATA)
      const hit = await cache.match(e.request, { ignoreSearch: true })
      if (hit) return hit
      const res = await fetch(e.request)
      if (res.ok) await cache.put(url.origin + url.pathname, res.clone())
      return res
    })())
  } else {
    e.respondWith((async () => (await (await caches.open(SHELL)).match(e.request, { ignoreSearch: true })) ?? fetch(e.request))())
  }
})
