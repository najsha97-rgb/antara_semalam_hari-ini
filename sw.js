/**
 * Service Worker: Antara Semalam dan Hari Ini PWA
 * Offline-First dengan Perlindungan Penuh Anti-Redirect Cloudflare
 */

const CACHE_NAME = 'antara-semalam-v79-pbi-light-pbi-buku-infaq-v2';
const ASSETS_TO_CACHE = [
  './images/qr-infaq-duitnow.jpg',
  './',
  './css/style.css?v=79_pbi_light',
  './js/app.js?v=78_extras_r2',
  './data/antara_semalam_data.js?v=78_extras',
  './data/ashi_quiz.js?v=78_extras',
  './data/ashi_extras.js?v=78_extras',
  './data/antara_semalam_data.json',
  './manifest.json',
  './images/hero-bg.jpg',
  './images/hero-bg-dark.jpg',
  './images/infografik-01.svg',
  './images/infografik-02.svg',
  './images/infografik-03.svg',
  './images/infografik-04.svg',
  './images/infografik-05.svg',
  './images/infografik-06.svg',
  './favicon.png',
  './icon-192.png',
  './icon-512.png',
  './js/baqarah-player.js?v=1',
  './Gagasan_Ummah_Fadhilah_Kuasa_Nasional_dan_PBI.pdf',
];

async function toCleanResponse(response) {
  if (!response || !response.redirected) return response;
  if (response.status < 200 || response.status > 599) return response;
  const buffer = await response.clone().arrayBuffer();
  const headers = new Headers(response.headers);
  return new Response(buffer, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      console.log('[ServiceWorker] Caching app shell (v53)');
      await Promise.allSettled(
        ASSETS_TO_CACHE.map(async (url) => {
          try {
            const req = new Request(url, { cache: 'reload', redirect: 'follow' });
            const res = await fetch(req);
            if (res && res.ok) {
              const clean = await toCleanResponse(res);
              await cache.put(url, clean);
            }
          } catch (err) {
            console.warn('[ServiceWorker] Gagal cache aset:', url, err);
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(keyList.map((key) => {
        if (key !== CACHE_NAME) {
          console.log('[ServiceWorker] Removing old cache', key);
          return caches.delete(key);
        }
      }));
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.headers.has('range') || /\.mp3(\?|$)/i.test(e.request.url)) return;
  if (e.request.method !== 'GET') return;

  const reqUrl = new URL(e.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  // 1. Permintaan navigasi halaman: sentiasa muat laluan kanonik './' elak 308 redirect Cloudflare
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch('./', { cache: 'no-cache' })
        .then(async (networkResponse) => {
          const clean = await toCleanResponse(networkResponse);
          if (clean && clean.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put('./', clean.clone());
          }
          return clean;
        })
        .catch(async () => {
          const cached = await caches.match('./');
          if (cached) return toCleanResponse(cached);
          return Response.error();
        })
    );
    return;
  }

  // 2. Aset statik & data: Cache-first dengan ignoreSearch (?v=52)
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((cachedResponse) => {
      if (cachedResponse) {
        return toCleanResponse(cachedResponse);
      }
      return fetch(e.request).then(async (networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const clean = await toCleanResponse(networkResponse);
        const cache = await caches.open(CACHE_NAME);
        cache.put(e.request, clean.clone());
        return clean;
      }).catch(async () => {
        const acceptHeader = e.request.headers.get('accept') || '';
        if (acceptHeader.includes('text/html')) {
          const cached = await caches.match('./');
          if (cached) return toCleanResponse(cached);
        }
        return Response.error();
      });
    })
  );
});
