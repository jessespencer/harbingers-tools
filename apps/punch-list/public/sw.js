// Punch List's service worker: keeps the app shell on the device, so once the
// app has been opened with a connection it opens again without one (studios
// often have no signal). The data already lives in localStorage; this only
// caches the page, its hashed assets and its icons.
//
// Plain JS with no build step: Vite copies public/ as is, so this lands at
// /punch-list/sw.js and its scope is /punch-list/. route() only answers for
// this app's own files and leaves everything else to the network, exactly as
// if there were no worker. (Self-hosted copies once ran it at /; the home
// page's public/sw.js retires that old worker.)
//
// route() and assetsIn() are top-level functions so src/sw.test.ts can run
// this file and test them directly.

const CACHE = 'punch-list-v2' // bump to drop every cached copy on the next activate (v2: the move off /)
const NAV_TIMEOUT = 3000 // ms to wait for the network before opening the cached app

// our own files outside assets/, relative to the base: cached, refreshed in the background
const STATIC = ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest']
const STATIC_DIRS = ['seed/']
// Match on the URL alone. Servers send Vary: Origin, and a module script's
// request carries an Origin header a warmed copy didn't, so a strict match
// would miss exactly when we're offline. Our files don't vary by origin.
const MATCH = { ignoreVary: true }

/** How to handle a request: 'page', 'asset', 'static', or null to leave it alone. */
function route(href, scope, method) {
  if (method !== 'GET') return null
  const url = new URL(href)
  const base = new URL(scope)
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return null
  const rel = url.pathname.slice(base.pathname.length)
  // hash routes never reach the server, so the app is only ever the base itself
  if (rel === '' || rel === 'index.html') return 'page'
  if (rel.startsWith('assets/')) return 'asset' // Vite hashes these, so they never change
  if (STATIC.includes(rel) || STATIC_DIRS.some((d) => rel.startsWith(d))) return 'static'
  return null // /api/, other tools, sw.js itself, anything we don't know
}

/** The <base>assets/ URLs a page links to (its scripts, styles, preloads). */
function assetsIn(html, scope) {
  const urls = new Set()
  for (const [, ref] of html.matchAll(/(?:src|href)=["']?([^"'\s>]+)/g)) {
    const url = new URL(ref, scope).href
    if (route(url, scope, 'GET') === 'asset') urls.add(url)
  }
  return urls
}

const scope = () => self.registration.scope

self.addEventListener('install', (event) => {
  // cache the app now; its assets follow as the page loads them (or via 'warm')
  event.waitUntil(
    fetch(scope(), { cache: 'no-cache' })
      .then((res) => keepPage(res))
      .catch(() => {}) // the next visit fills it in instead
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('punch-list-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const kind = route(event.request.url, scope(), event.request.method)
  if (kind === 'page') event.respondWith(page(event))
  else if (kind === 'asset') event.respondWith(cacheFirst(event.request))
  else if (kind === 'static') event.respondWith(staleWhileRevalidate(event))
  // anything else: no respondWith, so the browser fetches it as usual
})

// The page sends the same-origin URLs it loaded before this worker took
// control (the first visit), so they're on hand for the first offline open.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'warm' || !Array.isArray(event.data.urls)) return
  event.waitUntil(warm(event.data.urls.slice(0, 200)))
})

/**
 * The app itself: network first, so a deploy shows up as soon as there's a
 * connection, and every good answer replaces the cached copy. With no network,
 * or none within NAV_TIMEOUT, the cached copy opens instead.
 */
async function page(event) {
  // keep the worker alive until the fresh copy is stored (waitUntil before any await)
  let done
  event.waitUntil(new Promise((resolve) => (done = resolve)))
  const network = fetch(event.request).then(
    (res) => {
      done(keepPage(res.clone()).catch(() => {}))
      return res
    },
    (err) => {
      done()
      throw err
    },
  )
  const cached = await caches.open(CACHE).then((cache) => cache.match(scope()))
  if (!cached) return network // first visit: nothing to fall back to
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NAV_TIMEOUT))
  // a server error is no better than no server
  const answer = network.then((res) => (res.status >= 500 ? cached : res), () => cached)
  return Promise.race([answer, timeout])
}

/**
 * Store a fresh copy of the app. When it links different assets than the copy
 * it replaces (a deploy), drop the old ones it no longer needs, so the cache
 * doesn't grow with every release. Only what the old page linked is dropped:
 * fonts and images (pulled in by CSS/JS) stay until CACHE is bumped.
 */
async function keepPage(res) {
  // only a plain 200 from our server; not redirects, errors or the 404 page
  if (!res.ok || res.type !== 'basic' || res.redirected) return
  const html = await res.text()
  const cache = await caches.open(CACHE)
  const old = await cache.match(scope())
  if (old) {
    const keep = assetsIn(html, scope())
    for (const url of assetsIn(await old.text(), scope())) if (!keep.has(url)) await cache.delete(url)
  }
  // rebuilt so a cached copy is never a "redirected" response, which navigations refuse
  await cache.put(scope(), new Response(html, { status: 200, headers: res.headers }))
}

/** Hashed assets never change: the cache answers, and anything new is added. */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request, MATCH)
  if (cached) return cached
  const res = await fetch(request)
  if (res.ok && res.type === 'basic') await cache.put(request, res.clone())
  return res
}

/** Icons, manifest, seed artwork: answer from the cache, refresh it in the background. */
async function staleWhileRevalidate(event) {
  const network = fetch(event.request).then(async (res) => {
    const copy = res.clone()
    if (res.ok && res.type === 'basic') await caches.open(CACHE).then((cache) => cache.put(event.request, copy))
    return res
  })
  event.waitUntil(network.catch(() => {})) // before any await
  const cached = await caches.open(CACHE).then((cache) => cache.match(event.request, MATCH))
  return cached || network
}

async function warm(urls) {
  const cache = await caches.open(CACHE)
  await Promise.all(
    urls.map(async (url) => {
      try {
        const kind = route(url, scope(), 'GET')
        if ((kind !== 'asset' && kind !== 'static') || (await cache.match(url, MATCH))) return
        const res = await fetch(url)
        if (res.ok && res.type === 'basic') await cache.put(url, res)
      } catch {
        // a bad URL or no network: skip it
      }
    }),
  )
}
