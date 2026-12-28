/*
 * sw.js — "service worker": guarda una copia de la app en el móvil para
 * que se abra sin internet.
 *
 * IMPORTANTE: cada vez que se cambie cualquier archivo de la app, hay que
 * subir CACHE_VERSION (v1 -> v2...). Si no, el móvil seguiría usando la
 * copia antigua. Los DATOS del usuario no están aquí (están en localStorage y las fotos en IndexedDB)
 * y no se tocan al actualizar.
 */
const CACHE_VERSION = 'v25';
const CACHE_NAME = 'mis-entrenos-' + CACHE_VERSION;

// Todos los archivos que necesita la app para funcionar.
const APP_FILES = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './js/utils.js',
  './js/units.js',
  './js/storage.js',
  './js/theme.js',
  './js/catalog.js',
  './js/library.js',
  './js/guide.js',
  './js/help.js',
  './js/body-paths.js',
  './js/body.js',
  './js/photo.js',
  './js/workouts.js',
  './js/routines.js',
  './js/share.js',
  './js/notify.js',
  './js/timer.js',
  './js/profile.js',
  './js/ui.js',
  './js/backup.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './creditos.html',
  './privacidad.html',
  './licencias/body-muscles-LICENSE.txt',
  './licencias/body-muscles-NOTICE.txt'
];

// Al instalarse: descarga y guarda todos los archivos.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

// Al activarse: borra las copias de versiones anteriores.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(
        names
          .filter(name => name.startsWith('mis-entrenos-') && name !== CACHE_NAME)
          .map(name => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

// Cada vez que la app pide un archivo: primero la copia guardada;
// si no está, se pide a internet.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;
      return fetch(request).catch(() => {
        // Sin internet y abriendo la app: se muestra la página principal.
        if (request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});

// Al tocar el aviso "Descanso terminado": se cierra y se abre la app
// (si ya está abierta, se trae delante).
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
      const open = windows.find(w => 'focus' in w);
      if (open) return open.focus();
      return self.clients.openWindow('./');
    })
  );
});
