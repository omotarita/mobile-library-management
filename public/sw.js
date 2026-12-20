// Keeps the app itself (page, code, styles, font, icons) on the phone, so it
// opens quickly and uses no data to load on repeat visits. Library data from
// the database is never stored here: it always comes fresh from the server.

const SHELL_CACHE = 'shell-v1'
const ASSET_CACHE = 'assets-v1'
const NETWORK_TIMEOUT_MS = 3000

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(['/', '/manifest.webmanifest'])))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== ASSET_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  // Only this site's own files; database and email requests pass straight through.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(pageFromNetworkThenCache(request))
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request))
  } else {
    event.respondWith(cacheThenRefresh(request))
  }
})

// The page: try the network (so updates arrive), but fall back to the saved
// copy if the connection is slow or down.
async function pageFromNetworkThenCache(request) {
  const cache = await caches.open(SHELL_CACHE)
  try {
    const response = await withTimeout(fetch(request), NETWORK_TIMEOUT_MS)
    if (response.ok) {
      const copy = response.clone()
      // Store under "/" so sign-in links like /?token_hash=… don't pile up.
      void cache.put('/', copy.clone())
      void pruneOldAssets(await copy.text())
    }
    return response
  } catch {
    return (await cache.match('/')) ?? Response.error()
  }
}

// Code, styles and fonts never change under the same name.
async function cacheFirst(request) {
  const cache = await caches.open(ASSET_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) void cache.put(request, response.clone())
  return response
}

// Icons and the manifest: answer from the saved copy, refresh it in the background.
async function cacheThenRefresh(request) {
  const cache = await caches.open(SHELL_CACHE)
  const cached = await cache.match(request)
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok) void cache.put(request, response.clone())
      return response
    })
    .catch(() => cached)
  return cached ?? refresh
}

// After an update, delete code and style files the new page no longer uses.
// Fonts are kept: they're named from the stylesheet, not the page.
async function pruneOldAssets(html) {
  const used = new Set([...html.matchAll(/\/assets\/[^"'\s)]+/g)].map((m) => m[0]))
  const cache = await caches.open(ASSET_CACHE)
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname
    if (/\.(js|css)$/.test(path) && !used.has(path)) await cache.delete(request)
  }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}
