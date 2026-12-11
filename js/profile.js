/*
 * profile.js — el perfil de Ajustes: nombre, peso corporal y altura.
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

  // raw: lo escrito, en las unidades del perfil (kg o lb).
  async function setBodyWeight(raw) {
    const { units } = await storage.getProfile();
    const value = parseNumber(raw);
    if (value === null) return storage.saveProfile({ bodyWeightKg: null });
    // Como en las series: 2 decimales como mucho, y lo escrito en libras se
    // guarda de forma que se vuelva a ver igual (ver units.js).
    const kg = toKgIn(Math.round(value * 100) / 100, units);
    if (!(kg >= WEIGHT_KG.min && kg <= WEIGHT_KG.max)) {
      const min = Math.round(kgToUnits(WEIGHT_KG.min, units));
      const max = Math.round(kgToUnits(WEIGHT_KG.max, units));
      throw new Error('Escribe un peso entre ' + min + ' y ' + max + ' ' + units + '.');
    }
    return storage.saveProfile({ bodyWeightKg: kg });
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
    bodyWeightText, heightText, greeting
  };
})();
