/* GETAWAY service worker.
 * HTML is network-first so a new GitHub Pages deploy reaches players.
 * Hashed game files can be cached. Wallet, RPC, and contract calls never are.
 */
const CACHE = 'getaway-pwa-1.10.1';
const SHELL = [
  './',
  './index.html',
  './demo.html',
  './how-it-works.html',
  './manifest.webmanifest',
  './demo.webmanifest',
  './apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
];

const WALLET_HOST = /(?:proton|greymass|eosusa|xprnetwork|alcor|bloks)\./i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
    )).then(() => self.clients.claim()),
  );
});

function isWalletOrChain(url) {
  if (WALLET_HOST.test(url.hostname)) return true;
  const path = url.pathname || '';
  return /\/v1\/chain\b|\/v1\/history\b/i.test(path);
}

function isHtml(request, url) {
  if (request.mode === 'navigate') return true;
  return url.pathname.endsWith('.html') || url.pathname.endsWith('/');
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (isWalletOrChain(url)) return;

  if (isHtml(request, url) || url.pathname.endsWith('/sw.js') || url.pathname.endsWith('manifest.webmanifest')) {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetch(request, { cache: 'no-store' });
    if (fresh && fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch (e) {
    const cached = await cache.match(request);
    if (cached) return cached;
    const fallback = await cache.match('./index.html');
    return fallback || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const fresh = await fetch(request);
  if (fresh && fresh.ok) cache.put(request, fresh.clone());
  return fresh;
}
