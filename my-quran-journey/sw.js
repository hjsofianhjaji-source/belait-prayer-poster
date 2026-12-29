/* Offline support. Two caches: the app shell (replaced on every release) and the Quran data
   (kept until the data itself changes). Personal notes are in IndexedDB and never touched here. */
const SHELL = 'mqj-shell-6a93aa6d26cb'
const DATA = 'mqj-data-2c417e61ec66'
const FILES = ["index.html","manifest.webmanifest","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/icon.svg","assets/amiri-quran-arabic-400-normal-BXh4IW5Z.woff2","assets/figtree-extra-wght-normal-C_w914Rl.woff2","assets/figtree-latin-ext-wght-normal-Bvw4GXKz.woff2","assets/figtree-latin-wght-normal-BotCrtXF.woff2","assets/index-DACpwlJ5.css","assets/index-DqtXyB49.js","assets/literata-extra-wght-italic-7-SgOywb.woff2","assets/literata-extra-wght-normal-BBmSE6KJ.woff2","assets/literata-latin-ext-wght-italic-DiKltGe9.woff2","assets/literata-latin-ext-wght-normal-IaNGse-o.woff2","assets/literata-latin-wght-italic-BI_3-0In.woff2","assets/literata-latin-wght-normal-a0_fo151.woff2"]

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
