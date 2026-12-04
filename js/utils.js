/*
 * utils.js — pequeñas ayudas que usan varios archivos.
 */
(function () {
  'use strict';

  // Convierte un nombre en una "clave" para comparar sin importar
  // mayúsculas, tildes ni espacios de más:
  // "  Jalón  al Pecho" -> "jalon al pecho"
  function nameKey(name) {
    return String(name || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  window.GymApp = window.GymApp || {};
  window.GymApp.utils = { nameKey };
})();
