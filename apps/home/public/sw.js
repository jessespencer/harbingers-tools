// Retires the service worker Punch List registered at / before it moved to
// /punch-list/. Browsers re-check /sw.js on their next visit, find this, and
// install it in place of the old one; it then unregisters itself, so / is
// served straight from the network again. Punch List's own worker now lives
// at /punch-list/sw.js. Nothing registers this file: it only replaces the old one.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil(self.registration.unregister())
})
