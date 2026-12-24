// Guarda la app en el teléfono para que abra sin internet.
// Al publicar un cambio hay que subir el número de VERSION: así el teléfono
// descarga todo de nuevo. Los entrenamientos no se tocan (viven en localStorage).
const VERSION = 'una-mas-12';
const ARCHIVOS = [
  './', 'index.html', 'estilos.css', 'app.js', 'logica.js', 'catalogo.js',
  'manifest.webmanifest', 'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('una-mas-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const guardado = e.request.mode === 'navigate'
      ? await cache.match('index.html')
      : await cache.match(e.request, { ignoreSearch: true });
    return guardado ?? fetch(e.request);
  })());
});
