/*
 * profile.js — el perfil de Ajustes (nombre, peso corporal y altura) y
 * "Mi peso" (pesos apuntados, objetivo y el resumen en palabras).
 * Comprueba lo que se escribe y lo guarda (a través de storage.js).
 * El peso se guarda SIEMPRE en kilos; si las unidades son libras, se
 * convierte al guardar y al mostrar (cuentas en units.js). La altura,
 * siempre en centímetros.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;
  const { kgToUnits, toKgIn, displayIn } = window.GymApp.units;

  const WEIGHT_KG = { min: 20, max: 400 };   // pesos corporales razonables
  const HEIGHT_CM = { min: 80, max: 250 };

  // Texto escrito → número. "" = null (borrar el dato); algo que no es un
  // número = NaN. Admite coma decimal: "72,5".
  function parseNumber(raw) {
    const text = String(raw == null ? '' : raw).trim().replace(',', '.');
    if (text === '') return null;
    const n = Number(text);
    return Number.isFinite(n) ? n : NaN;
  }

  async function getProfile() {
    return storage.getProfile();
  }

  async function setName(raw) {
    return storage.saveProfile({ name: String(raw || '') });
  }

  // Lo escrito (en las unidades del perfil, kg o lb) → kilos, comprobado.
  // null si está vacío. Como en las series: 2 decimales como mucho, y lo
  // escrito en libras se guarda de forma que se vuelva a ver igual.
  function weightToKg(raw, units) {
    const value = parseNumber(raw);
    if (value === null) return null;
    const kg = toKgIn(Math.round(value * 100) / 100, units);
    if (!(kg >= WEIGHT_KG.min && kg <= WEIGHT_KG.max)) {
      const min = Math.round(kgToUnits(WEIGHT_KG.min, units));
      const max = Math.round(kgToUnits(WEIGHT_KG.max, units));
      throw new Error('Escribe un peso entre ' + min + ' y ' + max + ' ' + units + '.');
    }
    return kg;
  }

  // Peso corporal de hoy (lo apunta en "Mi peso"). raw: lo escrito.
  async function setBodyWeight(raw) {
    const { units } = await storage.getProfile();
    const kg = weightToKg(raw, units);
    if (kg === null) throw new Error('Escribe tu peso.');
    await storage.saveBodyWeight(window.GymApp.workouts.todayISO(), kg);
    return storage.getProfile();
  }

  // ---------- Mi peso ----------

  const JUMP_KG = 5;     // un cambio mayor en una semana pide "¿Seguro?"
  const JUMP_DAYS = 7;

  // Comprueba lo escrito para el día "date". Devuelve { kg, warning }:
  // warning es un texto si el cambio con el peso más cercano (de una semana
  // como mucho) es de más de 5 kg (por si se ha escrito mal).
  async function checkWeight(raw, date) {
    const { units } = await storage.getProfile();
    if (!date) throw new Error('Elige la fecha.');
    if (date > window.GymApp.workouts.todayISO()) throw new Error('La fecha no puede ser de un día que aún no ha llegado.');
    const kg = weightToKg(raw, units);
    if (kg === null) throw new Error('Escribe tu peso.');
    const W = window.GymApp.workouts;
    const near = (await storage.getBodyWeights())
      .filter(x => x.date !== date && Math.abs(W.daysAgo(x.date) - W.daysAgo(date)) <= JUMP_DAYS)
      .sort((a, b) => Math.abs(W.daysAgo(a.date) - W.daysAgo(date)) - Math.abs(W.daysAgo(b.date) - W.daysAgo(date)))[0];
    const warning = near && Math.abs(near.kg - kg) > JUMP_KG
      ? 'El ' + W.shortDate(near.date) + ' apuntaste ' + window.GymApp.units.format(near.kg) + '. ¿Seguro que son '
        + window.GymApp.units.format(kg) + '?'
      : null;
    return { kg, warning };
  }

  function addWeight(date, kg) {
    return storage.saveBodyWeight(date, kg);
  }

  function deleteWeight(date) {
    return storage.deleteBodyWeight(date);
  }

  // Objetivo: raw vacío = quitarlo.
  async function setGoal(raw) {
    const { units } = await storage.getProfile();
    return storage.saveProfile({ goalWeightKg: weightToKg(raw, units) });
  }

  // Diferencia en kilos redondeada a 1 decimal (para no enseñar 1,2000001).
  const round1 = kg => Math.round(kg * 10) / 10;

  // Todo lo de la pantalla "Mi peso", con frases sin juicios:
  // { list (del más antiguo al más nuevo), latest, goalKg,
  //   changeText: "Desde el 1 dic: −1,2 kg" (o null),
  //   goalText: "Te faltan 3,4 kg para tu objetivo" / "¡Has llegado a tu objetivo!" (o null) }
  async function weightView() {
    const [list, prof] = await Promise.all([storage.getBodyWeights(), storage.getProfile()]);
    const U = window.GymApp.units, W = window.GymApp.workouts;
    const first = list[0] || null, latest = list[list.length - 1] || null;
    let changeText = null;
    if (list.length >= 2) {
      const diff = round1(latest.kg - first.kg);
      changeText = 'Desde el ' + W.shortDate(first.date) + ': '
        + (diff === 0 ? 'sin cambios' : (diff < 0 ? '−' : '+') + U.format(Math.abs(diff)));
    }
    let goalText = null;
    const goal = prof.goalWeightKg;
    if (goal && latest) {
      const left = round1(latest.kg - goal);
      const start = first.kg;
      const reached = Math.abs(left) < 0.05 || (start > goal && latest.kg <= goal) || (start < goal && latest.kg >= goal);
      goalText = reached ? '¡Has llegado a tu objetivo!' : 'Te faltan ' + U.format(Math.abs(left)) + ' para tu objetivo';
    }
    return { list, latest, goalKg: goal, units: prof.units, changeText, goalText };
  }

  // Fila de la portada: "Mi peso: 78,4 kg · hace 5 días" o null si no hay.
  async function latestWeight() {
    const list = await storage.getBodyWeights();
    return list.length ? list[list.length - 1] : null;
  }

  // "kg" o "lb". Solo cambia cómo se ven y se escriben los pesos; los datos
  // guardados (siempre en kilos) no cambian.
  async function setUnits(value) {
    return storage.saveProfile({ units: value === 'lb' ? 'lb' : 'kg' });
  }

  async function setHeight(raw) {
    const value = parseNumber(raw);
    if (value === null) return storage.saveProfile({ heightCm: null });
    if (!(value >= HEIGHT_CM.min && value <= HEIGHT_CM.max)) {
      throw new Error('Escribe una altura entre ' + HEIGHT_CM.min + ' y ' + HEIGHT_CM.max + ' cm.');
    }
    return storage.saveProfile({ heightCm: Math.round(value) });
  }

  // Peso corporal del perfil, listo para la casilla: "72,5" (o "").
  function bodyWeightText(profile) {
    return profile.bodyWeightKg == null ? '' : displayIn(profile.bodyWeightKg, profile.units);
  }

  function heightText(profile) {
    return profile.heightCm == null ? '' : String(profile.heightCm);
  }

  // Saludo de la portada: "Hola, Franklin" (o nada si no hay nombre).
  function greeting(profile) {
    return profile.name ? 'Hola, ' + profile.name : '';
  }

  window.GymApp.profile = {
    getProfile, setName, setBodyWeight, setHeight, setUnits,
    checkWeight, addWeight, deleteWeight, setGoal, weightView, latestWeight,
    bodyWeightText, heightText, greeting
  };
})();
