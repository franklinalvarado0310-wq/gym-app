/*
 * units.js — kilos o libras.
 * Los pesos se guardan SIEMPRE en kilos. Este archivo solo cambia cómo se
 * ven y cómo se escriben: si el perfil está en libras, se convierte al
 * mostrar y al guardar. app.js le dice las unidades del perfil (set) antes
 * de dibujar cada pantalla.
 */
(function () {
  'use strict';

  const KG_PER_LB = 0.45359237;

  let current = 'kg';

  function set(units) {
    current = units === 'lb' ? 'lb' : 'kg';
  }

  function get() {
    return current;
  }

  const round = (n, decimals) => Math.round(n * 10 ** decimals) / 10 ** decimals;

  // Conversiones con unas unidades concretas (sin mirar las del perfil).
  function kgToUnits(kg, units) {
    return units === 'lb' ? kg / KG_PER_LB : kg;
  }
  function unitsToKg(value, units) {
    return units === 'lb' ? value * KG_PER_LB : value;
  }

  // Kilos guardados → número en unas unidades.
  // En kg, con 2 decimales como mucho. En lb, con 1 decimal (60 kg →
  // 132,3 lb), salvo si se escribió en libras: entonces sale tal cual se
  // escribió (100,25 lb). Se nota porque, al haberse guardado con 6
  // decimales, al volver a libras da un número de 2 decimales casi exacto.
  function fromKgIn(kg, units) {
    const value = kgToUnits(kg, units);
    if (units !== 'lb') return round(value, 2);
    const typed = round(value, 2);
    return Math.abs(value - typed) < 2e-6 ? typed : round(value, 1);
  }

  // Número escrito en unas unidades → kilos para guardar. Lo escrito en
  // libras, con 6 decimales: así al volver a mostrarlo sale lo mismo que se
  // escribió (135 lb → 61,234970 kg → 135 lb).
  function toKgIn(value, units) {
    return units === 'lb' ? round(unitsToKg(value, 'lb'), 6) : value;
  }

  // Lo mismo con las unidades actuales (las del perfil).
  function fromKg(kg) {
    return fromKgIn(kg, current);
  }
  function toKg(value) {
    return toKgIn(value, current);
  }

  // Para una casilla: 62.5 kg → "62,5" (o "137,8" en lb); 0 o nada → "" (vacía).
  function displayIn(kg, units) {
    return kg ? String(fromKgIn(kg, units)).replace('.', ',') : '';
  }
  function display(kg) {
    return displayIn(kg, current);
  }

  // Para un texto: "62,5 kg" o "137,8 lb".
  function format(kg) {
    return display(kg) + ' ' + current;
  }

  // Cabecera de la columna de las series: "Kg" o "Lb".
  function columnLabel() {
    return current === 'lb' ? 'Lb' : 'Kg';
  }

  // ---------- Distancia y velocidad (cardio) ----------
  // Se guardan SIEMPRE en km y km/h. Con libras elegidas en el perfil, se
  // ven y se escriben en millas y mph (mismo cambio: 1 milla = 1,609344 km).
  const KM_PER_MI = 1.609344;

  function distanceUnit() { return current === 'lb' ? 'mi' : 'km'; }
  function speedUnit() { return current === 'lb' ? 'mph' : 'km/h'; }

  // km (o km/h) guardados → número para ver, con 2 decimales como mucho.
  function fromKm(km) {
    return round(current === 'lb' ? km / KM_PER_MI : km, 2);
  }
  // Número escrito → km para guardar (lo escrito en millas, con 6 decimales,
  // así al volver a mostrarlo sale lo mismo que se escribió).
  function toKm(value) {
    return current === 'lb' ? round(value * KM_PER_MI, 6) : value;
  }

  window.GymApp.units = {
    set, get, kgToUnits, unitsToKg,
    fromKgIn, toKgIn, displayIn, fromKg, toKg, display, format, columnLabel,
    distanceUnit, speedUnit, fromKm, toKm
  };
})();
