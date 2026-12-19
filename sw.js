// Service worker: guarda la app para usarla sin conexión.
// Si cambias cualquier archivo de la app, sube el número de CACHE_NOMBRE
// para que los celulares descarguen la versión nueva.
const CACHE_NOMBRE = 'viajes-v3';

const ARCHIVOS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './db.js',
  './demo/japon-demo.json',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './fotos/asakusa-kaminarimon.jpg',
  './fotos/comida-kaiseki.jpg',
  './fotos/hakone-lago-ashi.jpg',
  './fotos/kioto-ceremonia-te.jpg',
  './fotos/kioto-fushimi-inari.jpg',
  './fotos/kioto-kiyomizu.jpg',
  './fotos/kioto-ryokan.jpg',
  './fotos/meiji-otono.jpg',
  './fotos/nara-parque.jpg',
  './fotos/osaka-castillo.jpg',
  './fotos/osaka-dotonbori.jpg',
  './fotos/shinkansen-tokio.jpg',
  './fotos/tokio-shibuya.jpg',
];

self.addEventListener('install', evento => {
  evento.waitUntil(
    caches.open(CACHE_NOMBRE)
      .then(cache => cache.addAll(ARCHIVOS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      .then(nombres => Promise.all(
        nombres.filter(n => n !== CACHE_NOMBRE).map(n => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', evento => {
  if (evento.request.method !== 'GET') return;

  evento.respondWith(
    caches.match(evento.request, { ignoreSearch: true }).then(enCache => {
      if (enCache) return enCache;

      return fetch(evento.request).then(respuesta => {
        const mismoOrigen = new URL(evento.request.url).origin === self.location.origin;
        if (respuesta.ok && mismoOrigen) {
          const copia = respuesta.clone();
          caches.open(CACHE_NOMBRE).then(cache => cache.put(evento.request, copia));
        }
        return respuesta;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
