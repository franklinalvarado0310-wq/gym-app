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

  async function render() {
    const path = location.hash.slice(1) || '/';
    try {
      if (path === '/nuevo') {
        ui.showNewWorkout({
          onSave: async (fields) => {
            await workouts.createWorkout(fields);
            goTo('/', { replace: true });
          },
          onCancel: () => goTo('/', { replace: true })
        });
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
