/*
 * app.js — arranca la app y decide qué pantalla mostrar.
 *
 * Cada pantalla tiene su "dirección" al final de la URL:
 *   #/                     portada (divisiones y últimos entrenos)
 *   #/entrenos             lista completa de entrenos
 *   #/nuevo                nuevo entreno
 *   #/nuevo/personalizado  nuevo entreno con "Personalizado" ya elegido
 *   #/entreno/<id>         detalle de un entreno
 *   #/entreno/<id>/editar  editar fecha, división, músculos, nombre y notas
 * Así funciona el botón "atrás" del móvil.
 */
(function () {
  'use strict';

  const { storage, workouts, catalog, ui, backup, photo } = window.GymApp;

  // Cuántas veces hemos cambiado de pantalla dentro de la app
  // (para saber si "volver atrás" nos deja dentro de la app).
  let navigations = 0;

  // Último entreno creado con el formulario "Nuevo entreno" (el formulario
  // queda justo antes en el historial).
  let createdWithForm = null;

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
  // options.openDetailsFor: ejercicio (id de catálogo) al que abrir ya el
  //   selector de músculo y equipo (p. ej. uno recién creado).
  // options.openMuscle: sección de músculo que se abre (null = "Sin músculo").
  async function showWorkout(id, options = {}) {
    const redraw = (opts = {}) => showWorkout(id, opts);
    const view = await workouts.getWorkoutView(id);
    ui.showWorkout(view, {
      // muscle: la sección donde se añade (null = "Sin músculo").
      onAddExercise: async (name, muscle) => {
        const added = await workouts.addExercise(id, name, muscle);
        // Un ejercicio nuevo abre su selector de músculo y equipo, salvo si
        // es un recomendado (ya viene con todo puesto).
        const openDetailsFor = added.created && !added.prefilled ? added.exerciseId : null;
        await redraw({ openDetailsFor, openMuscle: added.muscle });
        if (added.moved) ui.showToast(added.name + ' se ha guardado en ' + catalog.muscleLabel(added.muscle));
      },
      // Borra el entreno (la pantalla ya ha pedido confirmación si hacía
      // falta) y vuelve a la pantalla anterior.
      onDiscard: async () => {
        await workouts.deleteWorkout(id);
        goBackOr('/');
      },
      // "‹ Volver": a la pantalla anterior. Si el entreno se acaba de crear
      // con el formulario, se salta el formulario (volver a él podría crear
      // otro entreno igual).
      onBack: () => {
        if (id === createdWithForm && navigations >= 2) history.go(-2);
        else goBackOr('/');
      },
      // Ir a la portada; discard = true borra antes el entreno
      // ("No guardar"). Un entreno vacío se borra solo al salir.
      onHome: async ({ discard }) => {
        if (discard) await workouts.deleteWorkout(id);
        goTo('/');
      },
      // Copia el entreno con fecha de hoy y abre la copia
      // (el botón "atrás" vuelve al original).
      onRepeat: async () => {
        const copy = await workouts.repeatWorkout(id);
        goTo(workoutPath(copy.id));
      },
      // Cambiar parte o equipo no redibuja (la tarjeta se actualiza sola).
      // Cambiar el músculo sí: el ejercicio pasa a la sección de su músculo.
      onUpdateDetails: async (catalogId, changes) => {
        const saved = await catalog.updateDetails(catalogId, changes);
        if ('muscle' in changes) {
          await workouts.addMuscle(id, saved.muscle);
          await redraw({ openDetailsFor: catalogId, openMuscle: saved.muscle });
        }
        return saved;
      },
      onRemoveExercise: async (exId) => { await workouts.removeExercise(id, exId); await redraw(); },
      onAddSet: async (exId) => { await workouts.addSet(id, exId); await redraw(); },
      onRemoveSet: async (exId, index) => { await workouts.removeSet(id, exId, index); await redraw(); },
      // Al cambiar un número no hace falta redibujar (así no se pierde el cursor).
      onUpdateSet: (exId, index, field, raw) => workouts.updateSet(id, exId, index, field, raw),
      // Foto del ejercicio (va con el ejercicio del catálogo, no con el entreno).
      onLoadPhoto: (catalogId) => storage.getPhoto(catalogId),
      // Reduce la foto elegida, la guarda y la devuelve (no hace falta redibujar).
      onSavePhoto: async (catalogId, file) => {
        const blob = await photo.shrink(file);
        await storage.savePhoto(catalogId, blob);
        return blob;
      },
      onDeletePhoto: (catalogId) => storage.deletePhoto(catalogId)
    }, options);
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

  function showNewWorkout(presetSplit) {
    ui.showWorkoutForm({
      presetSplit,
      onSave: async (fields) => {
        const created = await workouts.createWorkout(fields);
        createdWithForm = created.id;
        // Tras crearlo, directo a añadir ejercicios. El formulario se queda
        // en el historial: "Descartar" (o "atrás") vuelve a él.
        goTo(workoutPath(created.id));
      },
      onCancel: () => goBackOr('/')
    });
  }

  // Portada. Tocar una división abre el entreno de hoy; "Descartar" en él
  // vuelve aquí (es la pantalla anterior en el historial).
  async function showHome() {
    const list = await workouts.listWorkouts();
    ui.showHome({ recent: list, lastBySplit: workouts.lastTrainedBySplit(list) }, {
      onStartSplit: async (code) => {
        try {
          const workout = await workouts.startToday(code);
          goTo(workoutPath(workout.id));
        } catch (err) {
          ui.showError(err.message);
        }
      },
      onCustom: () => goTo('/nuevo/personalizado')
    });
  }

  async function showList() {
    const list = await workouts.listWorkouts();
    ui.showList(list, {
      onNew: () => goTo('/nuevo'),
      onBack: () => goBackOr('/'),
      onDeleteMany: async (ids) => {
        await workouts.deleteWorkouts(ids);
        await showList();
      }
    });
  }

  // Entreno que se está viendo (o editando). Al salir de él a otra
  // pantalla, si no tiene ningún ejercicio, se borra solo.
  let openWorkoutId = null;
  async function leaveEmptyWorkout(nextId) {
    const leaving = openWorkoutId;
    openWorkoutId = nextId;
    if (!leaving || leaving === nextId) return;
    if (await workouts.deleteIfEmpty(leaving)) ui.showToast('Entreno vacío descartado');
  }

  async function render() {
    const path = location.hash.slice(1) || '/';
    const match = path.match(/^\/entreno\/([^/]+)(\/editar)?$/);
    try {
      // Antes de dibujar, para que la lista ya no lo muestre.
      await leaveEmptyWorkout(match ? decodeURIComponent(match[1]) : null);
      if (path === '/nuevo' || path === '/nuevo/personalizado') {
        showNewWorkout(path === '/nuevo' ? null : 'custom');
      } else if (path === '/entrenos') {
        await showList();
      } else if (match) {
        const id = decodeURIComponent(match[1]);
        if (match[2]) await showEditWorkout(id);
        else await showWorkout(id);
      } else {
        await showHome();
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
      // Se importa desde la lista: se vuelve a dibujar con los datos nuevos.
      render();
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
