/* global OFFLINE_BUILD */
// The export script supplies a content version, static file list and compressed pages.
const prefix = 'lugari-offline-';
const cacheName = prefix + OFFLINE_BUILD.version;

async function savePages(cache) {
  const response = await fetch(OFFLINE_BUILD.pages, { integrity: OFFLINE_BUILD.integrity });
  if (!response.ok || !response.body) throw new Error('Offline pages unavailable');
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const pages = await new Response(stream).json();
  const paths = Object.keys(pages);

  // Limit concurrent disk writes on lower-memory phones.
  for (let i = 0; i < paths.length; i += 12) {
    await Promise.all(paths.slice(i, i + 12).map(path => {
      const type = path.endsWith('.txt') ? 'text/plain' : 'text/html';
      return cache.put(path, new Response(pages[path], {
        headers: {
          'Content-Type': type + '; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
        },
      }));
    }));
  }
}

async function install() {
  const cache = await caches.open(cacheName);
  try {
    await cache.addAll(OFFLINE_BUILD.assets.map(path => new Request(path, { cache: 'reload' })));
    await savePages(cache);
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}

self.addEventListener('install', event => {
  // Activate only once the entire directory is saved, even with a preview tab open.
  event.waitUntil(install().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Only download photos when a page with Data Saver turned off requests them.
let savingPhotos;
async function savePhotos() {
  const cache = await caches.open(cacheName);
  const missing = [];
  for (const path of OFFLINE_BUILD.photos) {
    if (!await cache.match(path)) missing.push(path);
  }
  if (missing.length) await cache.addAll(missing);
}

self.addEventListener('message', event => {
  if (event.data !== 'save-photos') return;
  savingPhotos ??= savePhotos().catch(() => {
    // A failed photo download can be retried without discarding the directory.
    savingPhotos = undefined;
  });
  event.waitUntil(savingPhotos.then(() => event.source?.postMessage('directory-ready')));
});

async function serve(request, path) {
  const cache = await caches.open(cacheName);
  const navigation = request.mode === 'navigate';
  // The export uses directory URLs and separate text files for Next link transitions.
  // Queries such as ?q= and ?category= are processed in the browser.
  if (navigation && !path.endsWith('/') && !path.split('/').pop().includes('.')) path += '/';
  if (path.startsWith('/media/')) {
    path = path.replace(/-(960|1440)\.webp$/, '-480.webp');
  }
  const saved = await cache.match(path);
  if (saved) return saved;
  try {
    return await fetch(request);
  } catch (error) {
    if (navigation) return await cache.match('/offline.html') || Response.error();
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  event.respondWith(serve(request, url.pathname));
});
