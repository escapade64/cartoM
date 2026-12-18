const CACHE_NAME = 'cartom-shell-v66';

const PRECACHE_URLS = [
  './',
  './index.html',
  './planning.html',
  './hub.html',
  './cartopy.html',
  './cartopy-edit.html',
  './manifest.json',
  './css/style.css',
  './css/planning.css',
  './css/hub.css',
  './css/cartopy.css',
  './js/app.js',
  './js/planning.js',
  './js/tide.js',
  './js/navlines.js',
  './js/rocks.js',
  './js/landmarks.js',
  './js/points.js',
  './js/geolocation-controls.js',
  './js/flood.js',
  './js/cartopy.js',
  './js/cartopy-edit.js',
  './js/cartopy-categories.js',
  './data/tidedata.json',
  './vendor/leaflet/leaflet.js',
  './vendor/leaflet/leaflet.css',
  './vendor/leaflet/images/marker-icon.png',
  './vendor/leaflet/images/marker-icon-2x.png',
  './vendor/leaflet/images/marker-shadow.png',
  './vendor/leaflet/images/layers.png',
  './vendor/leaflet/images/layers-2x.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Fichiers de données mutables : toujours pris sur le réseau en priorité (le
// cache ne sert que de secours hors-ligne). Sans ça, edit.html pourrait
// démarrer sur une version périmée et écraser des créations récentes en
// publiant — voir js/points.js, rocks.js, landmarks.js, navlines.js.
const NETWORK_FIRST_SUFFIXES = [
  '/js/points.js',
  '/js/rocks.js',
  '/js/landmarks.js',
  '/js/navlines.js',
  '/data/tidedata.json',
  '/js/places-store.js',
  '/springfever.html',
  '/js/springfever/config.js',
  '/js/springfever/weather.js',
  '/js/springfever/criteria.js',
  '/js/springfever/app.js',
  '/js/springfever/ski.js',
  '/css/springfever.css',
  '/js/cartopy.js',
  '/js/cartopy-edit.js',
  '/css/cartopy.css',
  // Page "Mes sorties" (construite par Vite) : le HTML référence des fichiers
  // /assets/*.js hachés qui changent à chaque déploiement, donc toujours la
  // dernière version en priorité. Les appels à Supabase sont d'une autre origine
  // et ne passent jamais par ce cache (voir le test d'origine plus bas).
  '/sorties.html',
];

// Cache-first pour les ressources de l'app (même origine, y compris les
// tuiles orthophoto marée basse stockées dans le dépôt). Les tuiles de carte
// d'origine externe (OSM/OpenSeaMap) passent directement par le réseau : une
// connexion est nécessaire pour afficher ces fonds de carte.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (NETWORK_FIRST_SUFFIXES.some((suffix) => url.pathname.endsWith(suffix))) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});
