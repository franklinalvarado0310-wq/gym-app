/*
 * workouts.js — las "reglas" de los entrenos: crear, listar, fechas bonitas...
 * No dibuja nada en pantalla y no toca el almacenamiento directamente:
 * para guardar usa GymApp.storage.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;

  const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  // Fecha de hoy en formato AAAA-MM-DD (hora del móvil, no la de Londres).
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  // "2026-12-01" -> "Lunes 1 dic" (y el año si no es el actual)
  function formatDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    let text = WEEKDAYS[date.getDay()] + ' ' + d + ' ' + MONTHS[m - 1];
    if (y !== new Date().getFullYear()) text += ' ' + y;
    return text;
  }

  function workoutTitle(workout) {
    return workout.name || 'Entreno';
  }

  function exerciseCountText(workout) {
    const n = workout.exercises.length;
    return n === 1 ? '1 ejercicio' : n + ' ejercicios';
  }

  async function listWorkouts() {
    return storage.getAllWorkouts();
  }

  async function createWorkout({ date, name, notes }) {
    if (!date) throw new Error('Pon una fecha para el entreno.');
    return storage.saveWorkout({
      date,
      name: (name || '').trim(),
      notes: (notes || '').trim(),
      exercises: []
    });
  }

  async function getWorkout(id) {
    const workout = await storage.getWorkout(id);
    if (!workout) {
      const err = new Error('No se encuentra ese entreno.');
      err.code = 'not-found';
      throw err;
    }
    return workout;
  }

  // ---------- Ejercicios y series ----------

  // Los cambios se hacen de uno en uno (en cola), para que dos cambios
  // muy seguidos nunca se pisen entre sí.
  let queue = Promise.resolve();

  function changeWorkout(id, change) {
    const job = queue.then(async () => {
      const workout = await getWorkout(id);
      const result = change(workout);
      await storage.saveWorkout(workout);
      return result;
    });
    queue = job.catch(() => {});
    return job;
  }

  // Cambia fecha, nombre y notas (los ejercicios no se tocan).
  function updateWorkoutInfo(id, { date, name, notes }) {
    if (!date) return Promise.reject(new Error('Pon una fecha para el entreno.'));
    return changeWorkout(id, w => {
      w.date = date;
      w.name = (name || '').trim();
      w.notes = (notes || '').trim();
    });
  }

  function deleteWorkout(id) {
    const job = queue.then(() => storage.deleteWorkout(id));
    queue = job.catch(() => {});
    return job;
  }

  function findExercise(workout, exerciseId) {
    const ex = workout.exercises.find(e => e.id === exerciseId);
    if (!ex) throw new Error('No se encuentra ese ejercicio.');
    return ex;
  }

  // Convierte lo escrito ("62,5", "8", "") en un número válido (0 si no lo es).
  function parseNumber(raw, { integer = false } = {}) {
    let n = Number(String(raw).trim().replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) n = 0;
    return integer ? Math.round(n) : Math.round(n * 100) / 100;
  }

  // Número para mostrar: 62.5 -> "62,5"; 0 -> "" (casilla vacía)
  function displayNumber(n) {
    return n ? String(n).replace('.', ',') : '';
  }

  function addExercise(workoutId, name) {
    const clean = (name || '').trim();
    if (!clean) return Promise.reject(new Error('Escribe el nombre del ejercicio.'));
    return changeWorkout(workoutId, w => {
      w.exercises.push({ name: clean, sets: [{ reps: 0, kg: 0 }] });
    });
  }

  function removeExercise(workoutId, exerciseId) {
    return changeWorkout(workoutId, w => {
      w.exercises = w.exercises.filter(e => e.id !== exerciseId);
    });
  }

  // La serie nueva copia la anterior (lo normal es repetir peso).
  function addSet(workoutId, exerciseId) {
    return changeWorkout(workoutId, w => {
      const ex = findExercise(w, exerciseId);
      const last = ex.sets[ex.sets.length - 1];
      ex.sets.push(last ? { reps: last.reps, kg: last.kg } : { reps: 0, kg: 0 });
    });
  }

  function removeSet(workoutId, exerciseId, index) {
    return changeWorkout(workoutId, w => {
      findExercise(w, exerciseId).sets.splice(index, 1);
    });
  }

  // field es "reps" o "kg". Devuelve el número que ha quedado guardado.
  function updateSet(workoutId, exerciseId, index, field, raw) {
    const value = parseNumber(raw, { integer: field === 'reps' });
    return changeWorkout(workoutId, w => {
      const set = findExercise(w, exerciseId).sets[index];
      if (set) set[field] = value;
      return value;
    });
  }

  window.GymApp.workouts = {
    todayISO,
    formatDate,
    workoutTitle,
    exerciseCountText,
    displayNumber,
    listWorkouts,
    getWorkout,
    createWorkout,
    updateWorkoutInfo,
    deleteWorkout,
    addExercise,
    removeExercise,
    addSet,
    removeSet,
    updateSet
  };
})();
