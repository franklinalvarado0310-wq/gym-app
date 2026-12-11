/*
 * notify.js — avisos del sistema (notificaciones) al terminar el descanso.
 *
 * Sirve para que el móvil vibre aunque no deje vibrar a la página: el aviso
 * usa la vibración de las notificaciones del móvil, que va por otro camino.
 * En Android los avisos de una web solo se pueden mostrar a través del
 * service worker (sw.js), así que solo funcionan en la app publicada (no
 * al abrirla con doble clic). La primera vez el móvil pide permiso.
 * No guarda nada.
 */
(function () {
  'use strict';

  const TAG = 'rest-done';   // un solo aviso de descanso a la vez
  const ICON = 'icons/icon-192.png';

  function supported() {
    return 'Notification' in window && 'serviceWorker' in navigator && location.protocol.startsWith('http');
  }

  // "granted" (permitido), "denied" (bloqueado), "default" (sin preguntar
  // todavía) o "unsupported" (este navegador o esta forma de abrir la app no
  // los admite).
  function permission() {
    return supported() ? Notification.permission : 'unsupported';
  }

  // Pide permiso si aún no se ha preguntado. Hay que llamarlo al tocar un
  // botón (si no, el móvil no deja preguntar). Devuelve el permiso final.
  async function askPermission() {
    if (permission() !== 'default') return permission();
    try {
      return await Notification.requestPermission();
    } catch (err) {
      return permission();
    }
  }

  // Service worker listo (o null si no lo hay; se espera como mucho 3 s).
  function registration() {
    if (!supported()) return Promise.resolve(null);
    return Promise.race([
      navigator.serviceWorker.ready,
      new Promise(resolve => setTimeout(() => resolve(null), 3000))
    ]);
  }

  // Muestra el aviso. Devuelve true si se ha podido mostrar.
  async function show(title, body) {
    if (permission() !== 'granted') return false;
    const reg = await registration();
    if (!reg) return false;
    try {
      await reg.showNotification(title, {
        body,
        icon: ICON,
        tag: TAG,
        renotify: true,       // suena y vibra aunque ya hubiera uno
        silent: false,
        vibrate: [400, 150, 400, 150, 400]
      });
      return true;
    } catch (err) {
      return false;
    }
  }

  // Quita el aviso de descanso si sigue a la vista (al cerrar la barra
  // verde o al empezar otro descanso).
  async function close() {
    if (permission() !== 'granted') return;
    const reg = await registration();
    if (!reg || !reg.getNotifications) return;
    try {
      (await reg.getNotifications({ tag: TAG })).forEach(n => n.close());
    } catch (err) {
      // Si no se puede, el aviso se queda hasta que el usuario lo quite.
    }
  }

  window.GymApp.notify = { supported, permission, askPermission, show, close };
})();
