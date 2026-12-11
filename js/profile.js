/*
 * profile.js — el perfil de Ajustes: nombre, peso corporal y altura.
 * Comprueba lo que se escribe y lo guarda (a través de storage.js).
 * El peso se guarda SIEMPRE en kilos; si las unidades son libras, se
 * convierte al guardar y al mostrar. La altura, siempre en centímetros.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;

  const KG_PER_LB = 0.45359237;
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

  // Número para mostrar con coma y como mucho un decimal: 72.5 -> "72,5".
  function displayNumber(n) {
    if (n == null) return '';
    return String(Math.round(n * 10) / 10).replace('.', ',');
  }

  function kgToUnits(kg, units) {
    return units === 'lb' ? kg / KG_PER_LB : kg;
  }

  function unitsToKg(value, units) {
    return units === 'lb' ? value * KG_PER_LB : value;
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
    const kg = unitsToKg(value, units);
    if (!(kg >= WEIGHT_KG.min && kg <= WEIGHT_KG.max)) {
      const min = Math.round(kgToUnits(WEIGHT_KG.min, units));
      const max = Math.round(kgToUnits(WEIGHT_KG.max, units));
      throw new Error('Escribe un peso entre ' + min + ' y ' + max + ' ' + units + '.');
    }
    return storage.saveProfile({ bodyWeightKg: Math.round(kg * 100) / 100 });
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
    return profile.bodyWeightKg == null ? '' : displayNumber(kgToUnits(profile.bodyWeightKg, profile.units));
  }

  function heightText(profile) {
    return profile.heightCm == null ? '' : String(profile.heightCm);
  }

  // Saludo de la portada: "Hola, Franklin" (o nada si no hay nombre).
  function greeting(profile) {
    return profile.name ? 'Hola, ' + profile.name : '';
  }

  window.GymApp.profile = {
    getProfile, setName, setBodyWeight, setHeight,
    bodyWeightText, heightText, greeting
  };
})();
