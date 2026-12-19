/*
 * Service worker PoliLand (hanya dipakai versi web/PWA; APK tidak mendaftarkannya).
 *
 * Strategi:
 * - Halaman (navigasi): jaringan dulu, jatuh ke index.html tersimpan bila offline.
 *   Dengan begitu setiap kali aplikasi dibuka online, pengguna langsung mendapat versi terbaru.
 * - /assets/* (nama berkode hash, tidak pernah berubah isinya): cache dulu.
 * - Gambar maskot dan ikon: cache dulu, jumlahnya dibatasi.
 * - Semua permintaan lintas-origin (Supabase, peta, YouTube) dan non-GET dilewatkan apa adanya,
 *   sehingga data pelanggan tidak pernah tersimpan di cache perangkat.
 *
 * __BUILD_ID__ diganti otomatis saat build web (scripts/publish-web.mjs). Isi berkas yang
 * berubah membuat browser memasang versi baru; halaman lalu menawarkan "Perbarui".
 */
const BUILD = '__BUILD_ID__'
const SHELL_CACHE = 'poliland-shell-' + BUILD
const STATIC_CACHE = 'poliland-static-v1'
const MEDIA_CACHE = 'poliland-media-v1'
const MEDIA_LIMIT = 300

const SCOPE_URL = new URL(self.registration.scope)
const SHELL_URL = new URL('index.html', SCOPE_URL).href

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.add(new Request(SHELL_URL, { cache: 'reload' })))
      .catch(() => undefined),
  )
  // Tanpa skipWaiting otomatis: halaman yang sedang dipakai tidak diganti di tengah pengisian formulir.
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, STATIC_CACHE, MEDIA_CACHE])
      const names = await caches.keys()
      await Promise.all(
        names.filter((n) => n.startsWith('poliland-') && !keep.has(n)).map((n) => caches.delete(n)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - limit; i += 1) await cache.delete(keys[i])
}

async function cacheFirst(request, cacheName, limit) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response && response.ok && response.status === 200) {
    cache.put(request, response.clone()).then(() => (limit ? trim(cacheName, limit) : undefined))
  }
  return response
}

async function navigate(request) {
  try {
    const response = await fetch(request)
    if (response && response.ok) {
      const cache = await caches.open(SHELL_CACHE)
      cache.put(SHELL_URL, response.clone())
    }
    return response
  } catch (error) {
    const cached = await caches.match(SHELL_URL)
    if (cached) return cached
    throw error
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (!url.pathname.startsWith(SCOPE_URL.pathname)) return

  // Berkas sw.js sendiri dan permintaan Range (video) tidak disentuh.
  if (url.pathname.endsWith('/sw.js') || request.headers.has('range')) return

  if (request.mode === 'navigate') {
    event.respondWith(navigate(request))
    return
  }

  const rel = url.pathname.slice(SCOPE_URL.pathname.length)

  if (rel.startsWith('assets/')) {
    event.respondWith(cacheFirst(request, STATIC_CACHE))
    return
  }

  if (rel.startsWith('mascot-frames/') || rel.startsWith('pwa/') || rel.startsWith('content/')) {
    event.respondWith(cacheFirst(request, MEDIA_CACHE, MEDIA_LIMIT))
  }
})
