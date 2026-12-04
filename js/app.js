/*
 * app.js — arranca la app y decide qué pantalla mostrar.
 *
 * Cada pantalla tiene su "dirección" al final de la URL (#/ , #/nuevo ...).
 * Así funciona el botón "atrás" del móvil.
 */
(function () {
  'use strict';

  const { workouts, ui } = window.GymApp;

  function goTo(path, { replace = false } = {}) {
    if (replace) location.replace('#' + path);
    else location.hash = path;
  }

  // Pantalla de un entreno: cada acción guarda y vuelve a dibujar.
  async function showWorkout(id) {
    const redraw = () => showWorkout(id);
    const workout = await workouts.getWorkout(id);
    ui.showWorkout(workout, {
      onAddExercise: async (name) => { await workouts.addExercise(id, name); await redraw(); },
      onRemoveExercise: async (exId) => { await workouts.removeExercise(id, exId); await redraw(); },
      onAddSet: async (exId) => { await workouts.addSet(id, exId); await redraw(); },
      onRemoveSet: async (exId, index) => { await workouts.removeSet(id, exId, index); await redraw(); },
      // Al cambiar un número no hace falta redibujar (así no se pierde el cursor).
      onUpdateSet: (exId, index, field, raw) => workouts.updateSet(id, exId, index, field, raw)
    });
  }

  async function render() {
    const path = location.hash.slice(1) || '/';
    try {
      if (path === '/nuevo') {
        ui.showNewWorkout({
          onSave: async (fields) => {
            const created = await workouts.createWorkout(fields);
            // Tras crearlo, directo a añadir ejercicios.
            goTo('/entreno/' + encodeURIComponent(created.id), { replace: true });
          },
          onCancel: () => goTo('/', { replace: true })
        });
      } else if (path.startsWith('/entreno/')) {
        await showWorkout(decodeURIComponent(path.slice('/entreno/'.length)));
      } else {
        const list = await workouts.listWorkouts();
        ui.showList(list, { onNew: () => goTo('/nuevo') });
      }
    } catch (err) {
      ui.showError(err.message);
    }
  }

  window.addEventListener('hashchange', render);
  render();
})();
