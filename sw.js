// Offline support. Network first: when online you always get the latest
// version from GitHub Pages, and the copy in the cache is refreshed. When
// offline, the cached copy is used. Only this site's own files are handled;
// this worker never contacts any other server.
//
// When you add a file to the site, add it to FILES (tools/check-offline.mjs
// checks this list against the folder).
const CACHE = 'file-tools-v2';
const FILES = [
  './',
  'index.html',
  'style.css',
  'icon.svg',
  'manifest.webmanifest',
  'js/app.js',
  'js/meta.js',
  'js/ui.js',
  'js/worker.js',
  'js/codec-worker.js',
  'js/tools/index.js',
  'js/tools/files.js',
  'js/tools/data.js',
  'js/tools/design.js',
  'js/tools/security.js',
  'js/tools/math.js',
  'vendor/fflate.min.js',
  'vendor/pdf-lib.min.js',
  'vendor/qrcode.js',
  'vendor/squoosh/mozjpeg_enc.js',
  'vendor/squoosh/mozjpeg_enc.wasm',
  'vendor/squoosh/mozjpeg_options.js',
  'vendor/squoosh/squoosh_oxipng.js',
  'vendor/squoosh/squoosh_oxipng_bg.wasm',
  'vendor/squoosh/webp_enc.js',
  'vendor/squoosh/webp_enc.wasm',
  'vendor/squoosh/webp_enc_simd.js',
  'vendor/squoosh/webp_enc_simd.wasm',
  'vendor/squoosh/webp_options.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('file-tools-') || k.startsWith('pocket-tools-')) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      if (e.request.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }
  })());
});
