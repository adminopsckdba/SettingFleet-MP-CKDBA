const CACHE_NAME = 'fleet-mp-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS)
        .then(() => cache.addAll(['./icon-192.png', './icon-512.png']).catch(() => {})))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = e.request.url;
  // Jangan cache request ke Google Apps Script API agar data selalu terbaru
  if (url.includes('script.google.com') || e.request.method !== 'GET') {
    return;
  }
  // Jaringan dulu; kalau lambat (>4 detik) atau putus, pakai salinan di perangkat
  const net = fetch(e.request).then((res) => {
    if (res && res.status === 200) {
      const clone = res.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
    }
    return res;
  });
  const simpanan = () => caches.match(e.request, { ignoreSearch: true })
    .then((c) => c || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined));
  const lambat = new Promise((ok) => setTimeout(ok, 4000)).then(simpanan).then((c) => c || net);
  e.waitUntil(net.catch(() => {}));
  e.respondWith(Promise.race([net, lambat]).catch(() => simpanan().then((c) => c || Response.error())));
});
