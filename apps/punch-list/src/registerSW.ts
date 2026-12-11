// Registers public/sw.js, which keeps the app shell on the device so Punch List
// opens with no connection. Production builds only: `vite dev` never gets a worker.

const CACHE_PREFIX = 'punch-list-' // matches CACHE in public/sw.js

/** Same-origin URLs under the base that the page has loaded so far. */
export function loadedUrls(base: string, origin: string, names: string[]): string[] {
  const prefix = origin + base
  return [...new Set(names.filter((n) => n.startsWith(prefix)))]
}

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return
  const base = import.meta.env.BASE_URL

  // Safety valve: open the app with ?nosw (e.g. /punch-list/?nosw) to remove the
  // worker and its caches, and skip registering it for that visit. For when a
  // bad worker ever gets stuck on a device; the next plain visit registers again.
  if (new URLSearchParams(location.search).has('nosw')) {
    void removeServiceWorker(base)
    return
  }
  if (!import.meta.env.PROD) return

  const register = () => {
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // On the first visit the page loaded before the worker took over, so hand
        // it what we loaded (scripts, styles, fonts, images); it caches its own.
        const names = performance.getEntriesByType('resource').map((e) => e.name)
        reg.active?.postMessage({ type: 'warm', urls: loadedUrls(base, location.origin, names) })
      })
      .catch(() => {}) // no worker just means no offline: the app works the same
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

async function removeServiceWorker(base: string) {
  try {
    const regs = await navigator.serviceWorker.getRegistrations()
    // only ours: at / other tools could one day have their own
    await Promise.all(regs.filter((r) => new URL(r.scope).pathname === base).map((r) => r.unregister()))
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX)).map((k) => caches.delete(k)))
  } catch {
    // nothing to remove
  }
}
