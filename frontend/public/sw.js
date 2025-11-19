const CACHE = 'codemate-cache-v1'
const ASSETS = [
  '/',
  '/index.html',
  '/vite.svg'
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS))
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  event.respondWith(
    fetch(request).catch(() => caches.match(request).then(r => r || caches.match('/'))) 
  )
})
