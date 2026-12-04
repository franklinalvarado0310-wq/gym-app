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

  window.GymApp.workouts = {
    todayISO,
    formatDate,
    workoutTitle,
    exerciseCountText,
    listWorkouts,
    createWorkout
  };
})();
