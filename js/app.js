/*
 * app.js — arranca la app y decide qué pantalla mostrar.
 *
 * Cada pantalla tiene su "dirección" al final de la URL:
 *   #/                     lista de entrenos
 *   #/nuevo                nuevo entreno
 *   #/entreno/<id>         detalle de un entreno
 *   #/entreno/<id>/editar  editar fecha, división, músculos, nombre y notas
 * Así funciona el botón "atrás" del móvil.
 */
(function () {
  'use strict';

  const { workouts, catalog, ui, backup } = window.GymApp;

  // Cuántas veces hemos cambiado de pantalla dentro de la app
  // (para saber si "volver atrás" nos deja dentro de la app).
  let navigations = 0;

  function goTo(path, { replace = false } = {}) {
    if (replace) location.replace('#' + path);
    else location.hash = path;
  }

  function workoutPath(id) {
    return '/entreno/' + encodeURIComponent(id);
  }

  // Vuelve a la pantalla anterior si es de la app; si no, va a "fallback".
  function goBackOr(fallback) {
    if (navigations > 0) history.back();
    else goTo(fallback, { replace: true });
  }

  // Pantalla de un entreno: cada acción guarda y vuelve a dibujar.
  // openDetailsFor: ejercicio recién creado, para abrirle ya el selector
  // de músculo y equipo.
  async function showWorkout(id, openDetailsFor = null) {
    const redraw = (open = null) => showWorkout(id, open);
    const view = await workouts.getWorkoutView(id);
    ui.showWorkout(view, {
      onAddExercise: async (name) => {
        const added = await workouts.addExercise(id, name);
        await redraw(added.created ? added.exerciseId : null);
      },
      // Copia el entreno con fecha de hoy y abre la copia
      // (el botón "atrás" vuelve al original).
      onRepeat: async () => {
        const copy = await workouts.repeatWorkout(id);
        goTo(workoutPath(copy.id));
      },
      // Cambiar músculo o equipo no redibuja (la tarjeta se actualiza sola).
      onUpdateDetails: (catalogId, changes) => catalog.updateDetails(catalogId, changes),
      onRemoveExercise: async (exId) => { await workouts.removeExercise(id, exId); await redraw(); },
      onAddSet: async (exId) => { await workouts.addSet(id, exId); await redraw(); },
      onRemoveSet: async (exId, index) => { await workouts.removeSet(id, exId, index); await redraw(); },
      // Al cambiar un número no hace falta redibujar (así no se pierde el cursor).
      onUpdateSet: (exId, index, field, raw) => workouts.updateSet(id, exId, index, field, raw)
    }, { openDetailsFor });
  }

  async function showEditWorkout(id) {
    const { workout, lockedMuscles } = await workouts.getWorkoutForm(id);
    ui.showWorkoutForm({
      workout,
      lockedMuscles,
      onSave: async (fields) => {
        await workouts.updateWorkoutInfo(id, fields);
        goBackOr(workoutPath(id));
      },
      onCancel: () => goBackOr(workoutPath(id)),
      onDelete: async () => {
        await workouts.deleteWorkout(id);
        goTo('/', { replace: true });
      }
    });
  }

  function showNewWorkout() {
    ui.showWorkoutForm({
      onSave: async (fields) => {
        const created = await workouts.createWorkout(fields);
        // Tras crearlo, directo a añadir ejercicios.
        goTo(workoutPath(created.id), { replace: true });
      },
      onCancel: () => goBackOr('/')
    });
  }

  async function showList() {
    const list = await workouts.listWorkouts();
    ui.showList(list, {
      onNew: () => goTo('/nuevo'),
      onDeleteMany: async (ids) => {
        await workouts.deleteWorkouts(ids);
        await showList();
      }
    });
  }

  async function render() {
    const path = location.hash.slice(1) || '/';
    const match = path.match(/^\/entreno\/([^/]+)(\/editar)?$/);
    try {
      if (path === '/nuevo') {
        showNewWorkout();
      } else if (match) {
        const id = decodeURIComponent(match[1]);
        if (match[2]) await showEditWorkout(id);
        else await showWorkout(id);
      } else {
        await showList();
      }
    } catch (err) {
      // Si el entreno ya no existe (p. ej. se acaba de borrar), a la lista.
      if (err.code === 'not-found') goTo('/', { replace: true });
      else ui.showError(err.message);
    }
  }

  // ---------- Copia de seguridad (botones de abajo) ----------

  async function exportBackup() {
    try {
      const result = await backup.exportToFile();
      alert('Copia descargada: «' + result.fileName + '» (' + result.workoutCount + ' entrenos).\n\n'
        + 'Guárdala en un sitio seguro fuera del móvil: Google Drive, correo, ordenador...');
    } catch (err) {
      alert('No se ha podido exportar la copia: ' + err.message);
    }
  }

  async function importBackup() {
    const file = await backup.pickFile();
    if (!file) return;
    try {
      const info = await backup.readBackup(file);
      const current = await workouts.listWorkouts();
      const copyDate = info.exportedAt ? ' (hecha el ' + workouts.formatDate(workouts.todayISO(new Date(info.exportedAt))) + ')' : '';
      const ok = confirm(
        'La copia' + copyDate + ' tiene ' + info.workoutCount + ' entrenos y '
        + info.exerciseCount + ' ejercicios.\n\n'
        + '⚠️ Sustituirá TODOS tus datos actuales (' + current.length + ' entrenos). '
        + 'Lo que no esté en la copia se perderá.\n\n¿Importar?'
      );
      if (!ok) return;
      await backup.restore(info.data);
      alert('Copia importada: ' + info.workoutCount + ' entrenos.');
      if (location.hash.slice(1) === '/' || !location.hash) render();
      else goTo('/', { replace: true });
    } catch (err) {
      alert('No se ha podido importar: ' + err.message);
    }
  }

  document.getElementById('btn-export').addEventListener('click', exportBackup);
  document.getElementById('btn-import').addEventListener('click', importBackup);

  // ---------- Funcionar sin internet ----------
  // Solo cuando la app se abre desde una web (http/https), no con doble clic.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {
        // Si falla, la app sigue funcionando igual (solo que necesitará internet).
      });
    });
  }

  window.addEventListener('hashchange', () => {
    navigations++;
    render();
  });
  render();
})();
