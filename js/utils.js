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

  // Número con la palabra en singular o plural: countText(1, 'entreno', 'entrenos')
  // -> "1 entreno"; countText(3, ...) -> "3 entrenos".
  function countText(n, one, many) {
    return n + ' ' + (n === 1 ? one : many);
  }

  window.GymApp = window.GymApp || {};
  window.GymApp.utils = { nameKey, countText };
})();
