/*
 * storage.js — el ÚNICO sitio de la app que guarda y lee datos.
 *
 * Hoy guarda en el propio móvil (localStorage). Si en el futuro hay cuentas
 * de usuario o un servidor, solo habrá que cambiar este archivo.
 * Por eso todas las funciones son "async": el resto de la app ya espera
 * respuestas que pueden tardar.
 *
 * Forma de los datos guardados:
 * {
 *   schemaVersion: 1,
 *   workouts: [
 *     {
 *       id: "w_...",
 *       date: "2026-12-04",          // fecha del entreno (AAAA-MM-DD)
 *       name: "Pierna",              // opcional ("" si no hay)
 *       notes: "",                   // opcional
 *       exercises: [
 *         { id: "e_...", name: "Sentadilla",
 *           sets: [ { reps: 8, kg: 60 }, ... ] }
 *       ],
 *       createdAt: "2026-12-04T18:00:00.000Z",
 *       updatedAt: "2026-12-04T18:30:00.000Z"
 *     }
 *   ]
 * }
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'gymapp:data';
  const SCHEMA_VERSION = 1;

  function emptyData() {
    return { schemaVersion: SCHEMA_VERSION, workouts: [] };
  }

  // Crea un identificador único, p. ej. "w_lx3k9a_4f2b"
  function newId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  // Si algún día cambia la forma de los datos, aquí se convertirán
  // los datos antiguos a la forma nueva, sin perder nada.
  function migrate(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.workouts)) {
      throw new Error('Los datos no tienen el formato esperado.');
    }
    if (data.schemaVersion > SCHEMA_VERSION) {
      throw new Error('Estos datos son de una versión más nueva de la app.');
    }
    // (Versión 1: nada que convertir todavía.)
    data.schemaVersion = SCHEMA_VERSION;
    return data;
  }

  function readAll() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    return migrate(JSON.parse(raw));
  }

  function writeAll(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  // Copia profunda, para que nadie modifique los datos guardados "por accidente".
  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // Ordena del más reciente al más antiguo.
  function byNewest(a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  }

  // ---------- Funciones públicas ----------

  async function getAllWorkouts() {
    return clone(readAll().workouts).sort(byNewest);
  }

  async function getWorkout(id) {
    const found = readAll().workouts.find(w => w.id === id);
    return found ? clone(found) : null;
  }

  // Guarda un entreno: si no tiene id, lo crea; si lo tiene, lo actualiza.
  async function saveWorkout(workout) {
    const data = readAll();
    const now = new Date().toISOString();
    const w = clone(workout);

    w.name = w.name || '';
    w.notes = w.notes || '';
    w.exercises = (w.exercises || []).map(ex => ({
      id: ex.id || newId('e'),
      name: ex.name,
      sets: (ex.sets || []).map(s => ({ reps: Number(s.reps) || 0, kg: Number(s.kg) || 0 }))
    }));
    w.updatedAt = now;

    const index = w.id ? data.workouts.findIndex(x => x.id === w.id) : -1;
    if (index >= 0) {
      w.createdAt = data.workouts[index].createdAt;
      data.workouts[index] = w;
    } else {
      w.id = w.id || newId('w');
      w.createdAt = now;
      data.workouts.push(w);
    }

    writeAll(data);
    return clone(w);
  }

  async function deleteWorkout(id) {
    const data = readAll();
    data.workouts = data.workouts.filter(w => w.id !== id);
    writeAll(data);
  }

  // Todo junto, para la copia de seguridad.
  async function exportData() {
    return clone(readAll());
  }

  // Sustituye todos los datos por los de una copia de seguridad.
  async function importData(data) {
    const checked = migrate(clone(data));
    writeAll(checked);
  }

  window.GymApp = window.GymApp || {};
  window.GymApp.storage = {
    getAllWorkouts,
    getWorkout,
    saveWorkout,
    deleteWorkout,
    exportData,
    importData
  };
})();
