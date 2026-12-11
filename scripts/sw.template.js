const root = self.registration.scope
const prefix = 'splash-dash|' + root + '|'
const version = prefix + '__VERSION__'
const shell = new URL('index.html', root).href
const assets = new Set(__FILES__.map((file) => new URL(file, root).href))
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) => cache.addAll([...assets].map((url) => new Request(url, { cache: 'reload' })))),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((key) => key.startsWith(prefix) && key !== version)
      await Promise.all(old.map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(root)) return
  const url = new URL(req.url)
  url.search = ''
  const key = url.href === root ? shell : url.href
  if (assets.has(key)) {
    event.respondWith(caches.open(version).then(async (cache) => (await cache.match(key)) || fetch(req)))
  }
})
