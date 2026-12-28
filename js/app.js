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
 *   #/entreno/<id>/ejercicio/<nombre>  ver ejercicio (vídeo, músculos, consejos)
 *   #/ajustes              ajustes (perfil, apariencia, copia de seguridad, acerca de...)
 *   #/ayuda                "Cómo se usa" (temas de ayuda, de help.js)
 *   #/peso                 "Mi peso" (pesos apuntados, gráfica y objetivo)
 *   #/rutinas              "Mis rutinas" (lista y rutina de ejemplo)
 *   #/rutina/<id>          una rutina: días, división y ejercicios con su objetivo
 * Así funciona el botón "atrás" del móvil.
 */
(function () {
  'use strict';

  const { storage, workouts, catalog, ui, backup, photo, profile, units, theme, timer, notify, help, routines, share } = window.GymApp;
  const { countText } = window.GymApp.utils;

  // Versión que se ve en Ajustes. Subirla al publicar cambios visibles.
  const APP_VERSION = '2.3';

  // Correo al que llega "Enviar opinión". Vacío = aún sin poner: el botón
  // avisa de que no está disponible. (Será público: sale en la app y en GitHub.)
  const FEEDBACK_EMAIL = '';

  const HEALTH_NOTICE = 'Fibra a Fibra sirve para apuntar tus entrenos; no da consejo médico. '
    + 'Consulta a un profesional de la salud antes de empezar un programa de ejercicio, '
    + 'y deja de entrenar si notas dolor, mareo o algo raro.';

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
    // Progresión: qué decir en cada ejercicio con objetivo de rutina.
    view.progression = await routines.progressionFor(view.workout);
    // Cuánto cambian el peso los botones − y + (según el equipo, en kg o lb).
    view.steps = (await routines.getProgression())[units.get()];
    // Filtro de equipo de "Recomendados" (se recuerda en este móvil).
    view.recEquipment = (await storage.getDeviceSettings()).recEquipment || null;
    ui.showWorkout(view, {
      onRecEquipment: code => storage.setDeviceSetting('recEquipment', code),
      // muscle: la sección donde se añade (null = "Sin músculo").
      onAddExercise: async (name, muscle) => {
        const added = await workouts.addExercise(id, name, muscle);
        // Un ejercicio nuevo abre su selector de músculo y equipo, salvo si
        // es un recomendado (ya viene con todo puesto).
        const openDetailsFor = added.created && !added.prefilled ? added.exerciseId : null;
        await redraw({ openDetailsFor, openMuscle: added.muscle });
        if (added.moved) ui.showToast(added.name + ' se ha guardado en ' + catalog.sectionLabel(added.muscle));
      },
      // "Terminar entreno": avisa si no hay nada apuntado o quedan series, para
      // el descanso y enseña el resumen. No cambia nada del entreno.
      onFinish: async () => {
        const done = await workouts.finishSummary(id);
        if (done.sets === 0 && done.cardioSeconds === 0) {
          await ui.ask({
            title: 'Aún no has apuntado nada', message: 'Toca ✓ al hacer cada serie. En las máquinas de cardio, apunta el tiempo.',
            buttons: [{ label: 'Entendido', value: true, kind: 'primary', focus: true }]
          });
          return;
        }
        if (done.pending > 0) {
          const end = await ui.ask({
            title: done.pending === 1 ? 'Te queda 1 sin hacer' : 'Te quedan ' + done.pending + ' sin hacer',
            message: 'No pasa nada: lo que no hayas hecho no cuenta.',
            buttons: [{ label: 'Terminar', value: true, kind: 'primary', focus: true }, { label: 'Seguir entrenando', value: false }]
          });
          if (!end) return;
        }
        timer.skip();
        const plan = await routines.todayInfo();
        const stats = [];
        if (done.sets) stats.push({ value: String(done.sets), label: done.sets === 1 ? 'serie' : 'series' });
        if (done.kg) stats.push({ value: Math.round(units.fromKg(done.kg)).toLocaleString('es-ES'), label: units.get() + ' movidos' });
        if (done.cardioSeconds) stats.push({ value: String(Math.max(1, Math.round(done.cardioSeconds / 60))), label: 'min de cardio' });
        const goHome = await ui.finishDialog({
          title: done.title, stats,
          records: done.records.map(r => ({ name: r.name, text: recordText(r).split('\n')[1] })),
          next: plan && plan.next ? plan.next.when + ': ' + plan.next.day.splitLabel : null
        });
        if (goHome) goTo('/');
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
        } else if ('measure' in changes || 'perSide' in changes || 'equipment' in changes) {
          // Cambian las casillas de las series (segundos, "por lado", lastre).
          await redraw({ openDetailsFor: catalogId, openMuscle: saved.muscle });
        }
        return saved;
      },
      onRemoveExercise: async (exId) => { await workouts.removeExercise(id, exId); await redraw(); },
      onAddSet: async (exId) => { await workouts.addSet(id, exId); await redraw(); },
      // Una serie con algo apuntado se puede recuperar unos segundos ("Deshacer").
      onRemoveSet: async (exId, index) => {
        const set = await workouts.removeSet(id, exId, index);
        await redraw();
        if (!set || set.suggested || !(set.done || set.reps > 0 || set.seconds > 0 || set.kg > 0)) return;
        ui.showToast('Serie ' + (index + 1) + ' quitada', { action: { label: 'Deshacer', onClick: safely(async () => {
          await workouts.restoreSet(id, exId, index, set);
          await redraw();
        }) } });
      },
      // ✓ de una serie. Al marcarla, el descanso empieza al momento (sin
      // panel) con el último tiempo de ese ejercicio. Desmarcar no hace más.
      // En una superserie, el ✓ del 1.º no empieza el descanso: lleva al 2.º.
      // El del 2.º descansa y vuelve al 1.º si le quedan series.
      onToggleSetDone: async (exId, index, catalogId) => {
        const done = await workouts.toggleSetDone(id, exId, index);
        if (done) {
          const workout = await workouts.getWorkout(id);
          const ex = workout.exercises.find(e => e.id === exId);
          const partner = workouts.supersetPartner(workout, ex);
          if (partner && ex.superset.order === 1) {
            ui.showToast('Sin descanso: sigue con ' + partner.name);
            ui.scrollToExercise(partner.id);
          } else if (timer.getSettings().restAuto) {
            timer.start(await timer.secondsFor(catalogId));
          }
          if (partner && ex.superset.order === 2 && partner.sets.some(s => !s.done)) ui.scrollToExercise(partner.id);
          celebrateRecord(await workouts.checkRecord(id, exId, index));
        }
        return done;
      },
      // "Unir": elige el otro ejercicio de pesas de este entreno (el que se
      // hace justo después, sin descanso).
      onLink: async (exId, name) => {
        const workout = await workouts.getWorkout(id);
        const candidates = workout.exercises.filter(e => e.id !== exId && !e.cardio && !e.superset);
        if (candidates.length === 0) {
          await ui.ask({
            title: 'Superserie',
            message: 'Una superserie son dos ejercicios seguidos, sin descansar entre ellos. Añade antes otro ejercicio de pesas a este entreno.',
            buttons: [{ label: 'Entendido', value: true, kind: 'primary', focus: true }]
          });
          return;
        }
        const chosen = await ui.ask({
          title: 'Unir en superserie',
          message: 'Elige el ejercicio que harás justo después de ' + name + ', sin descansar entre los dos.',
          buttons: [...candidates.map(c => ({ label: c.name, value: c.id })), { label: 'Cancelar', value: null, focus: true }]
        });
        if (!chosen) return;
        await workouts.linkSuperset(id, exId, chosen);
        await redraw();
        ui.showToast('Superserie: ' + name + ' y ' + candidates.find(c => c.id === chosen).name);
      },
      // Progresión: "Subir a 42,5 kg" (pone ese peso en las series en gris)
      // o "Seguir con 40 kg" (hoy no se vuelve a proponer).
      onProgression: async (exId, accept, kg) => {
        if (accept) await workouts.setSuggestedWeight(id, exId, kg);
        else await workouts.keepWeight(id, exId);
        await redraw();
        ui.showToast(accept ? '¡A por ello! Hoy con ' + units.format(kg) : 'Seguimos con ' + units.format(kg));
      },
      onUnlink: async (exId) => {
        await workouts.unlinkSuperset(id, exId);
        await redraw();
        ui.showToast('Superserie separada');
      },
      // Al cambiar un número no hace falta redibujar (así no se pierde el cursor).
      onUpdateSet: (exId, index, field, raw) => workouts.updateSet(id, exId, index, field, raw),
      // ✕ de "Tus ejercicios" / "Tus máquinas": lo esconde de la lista (sus
      // entrenos no se tocan; si es recomendado, vuelve a "Recomendados").
      onHideExercise: async (catalogId, name, isMachine) => {
        await catalog.hideMachine(catalogId);
        await redraw();
        ui.showToast(name + (isMachine ? ' quitada de tus máquinas' : ' quitado de tus ejercicios'));
      },
      // "Nota de la máquina": va con el ejercicio del catálogo (sale en todos
      // sus entrenos). No hace falta redibujar.
      onSaveNote: async (catalogId, text) => {
        const saved = await workouts.saveNote(catalogId, text);
        ui.showToast(saved ? 'Nota guardada' : 'Nota borrada');
        return saved;
      },
      // ✓ Hecho de un bloque de cardio (sin tiempo no se marca). No empieza
      // el descanso; al marcarlo, mira si es récord.
      onToggleCardioDone: async (exId) => {
        const done = await workouts.toggleCardioDone(id, exId);
        if (done) celebrateRecord(await workouts.checkCardioRecord(id, exId));
        return done;
      },
      // Una casilla de un bloque de cardio (el número ya viene comprobado).
      onUpdateCardio: (exId, field, value) => workouts.updateCardio(id, exId, field, value),
      // Foto del ejercicio (va con el ejercicio del catálogo, no con el entreno).
      onLoadPhoto: (catalogId) => storage.getPhoto(catalogId),
      // Reduce la foto elegida, la guarda y la devuelve (no hace falta redibujar).
      onSavePhoto: async (catalogId, file) => {
        const blob = await photo.shrink(file);
        await storage.savePhoto(catalogId, blob);
        return blob;
      },
      onDeletePhoto: (catalogId) => storage.deletePhoto(catalogId),
      // Abre "Ver ejercicio" (dentro de este entreno: así no cuenta como salir de él).
      onOpenExercise: (name) => goTo(workoutPath(id) + '/ejercicio/' + encodeURIComponent(name)),
      // Botón ⏱ del ejercicio: panel para elegir el tiempo (propone el
      // último usado en ese ejercicio); "Comenzar" lo recuerda y empieza.
      onStartRest: async (catalogId, name) => {
        const seconds = await ui.restPicker({
          exerciseName: name,
          seconds: await timer.secondsFor(catalogId),
          limits: { presets: timer.PRESETS, step: timer.STEP, min: timer.MIN_SECONDS, max: timer.MAX_SECONDS }
        });
        if (seconds == null) return;
        timer.start(seconds);
        await timer.remember(catalogId, seconds);
      }
    }, options);
  }

  // Aviso al batir un récord al marcar ✓ (ver workouts.checkRecord).
  function celebrateRecord(record) {
    if (record) ui.showToast(recordText(record), { celebrate: true });
  }

  // "🏆 ¡Nuevo récord en Press banca!" y, en otra línea, cuál.
  function recordText(record) {
    const side = record.perSide ? ' por lado' : '';
    return {
      weight: '🏆 ¡Nuevo récord en ' + record.name + '!\n' + units.format(record.kg),
      set: '🏆 ¡Nueva mejor serie en ' + record.name + '!\n' + units.format(record.kg) + ' × ' + record.reps + side,
      reps: '🏆 ¡Nuevo récord en ' + record.name + '!\n' + record.reps + ' repeticiones' + side,
      ballast: '🏆 ¡Nuevo récord en ' + record.name + '!\n' + units.format(record.kg) + ' de lastre',
      hold: '🏆 ¡Nuevo récord en ' + record.name + '!\nMás tiempo: ' + workouts.secondsText(record.seconds) + side,
      time: '🏆 ¡Nuevo récord en ' + record.name + '!\nMás tiempo: ' + workouts.cardioValueText('time', record.seconds),
      distance: '🏆 ¡Nuevo récord en ' + record.name + '!\nMás distancia: ' + workouts.cardioValueText('distance', record.distance),
      both: '🏆 ¡Nuevo récord en ' + record.name + '!\n' + workouts.cardioValueText('time', record.seconds) + ' · ' + workouts.cardioValueText('distance', record.distance)
    }[record.type];
  }

  // Pantalla "Ver ejercicio", abierta desde el entreno "id".
  // Progreso: la lista y, al tocar un ejercicio, su ficha (sin entreno).
  async function showProgress() {
    ui.showProgress({ list: await workouts.progressList(), weight: await profile.latestWeight() });
  }

  async function showProgressExercise(name) {
    ui.showExercise(await workouts.getExerciseView(null, name), { onBack: () => goBackOr('/progreso') });
  }

  // Empieza (o abre) el entreno de hoy de un día de la rutina en uso.
  async function startRoutineDay(info, dayId) {
    const workout = await routines.startDay(info.routine.id, dayId);
    goTo(workoutPath(workout.id));
  }

  // "Hacer otro día": elige otro día de la rutina para hoy. La rutina no cambia.
  async function pickOtherDay() {
    const info = await routines.todayInfo();
    const dayId = await ui.ask({
      title: '¿Qué día haces hoy?',
      message: 'Solo cambia el entreno de hoy. Tu rutina se queda igual.',
      buttons: [...info.days.filter(d => !d.today).map(d => ({ label: d.label, value: d.id })), { label: 'Cancelar', value: null, focus: true }]
    });
    if (dayId) await startRoutineDay(info, dayId);
  }

  // "Entrenar" (barra de abajo): seguir el entreno de hoy, hacer lo que toca
  // en la rutina o elegir otro.
  async function trainMenu() {
    const today = (await workouts.listWorkouts()).find(w => w.date === workouts.todayISO() && w.exercises.length > 0);
    const info = await routines.todayInfo();
    const planned = info && info.day && !info.done
      && !(today && today.routineDay && today.routineDay.dayId === info.day.id) ? info.day : null;
    const first = [];
    if (today) first.push({ label: 'Seguir: ' + workouts.workoutTitle(today), value: () => goTo(workoutPath(today.id)) });
    if (planned) first.push({ label: 'Hoy toca: ' + planned.splitLabel, value: () => startRoutineDay(info, planned.id) });
    const cancel = { label: 'Cancelar', value: null };
    const splits = catalog.SPLITS.map(s => ({
      label: s.label,
      value: async () => {
        if (s.code === 'custom') goTo('/nuevo/personalizado');
        else await startSplit(s.code);
      }
    }));
    const chooseSplit = () => ui.ask({ title: '¿Qué entrenas hoy?', buttons: [...splits, cancel] });
    let choice;
    if (first.length) {
      first[0].kind = 'primary';
      choice = await ui.ask({ title: 'Entrenar', buttons: [...first, { label: 'Otro entreno…', value: 'other' }, cancel] });
      if (choice === 'other') choice = await chooseSplit();
    } else {
      choice = await chooseSplit();
    }
    if (choice) await choice();
  }

  // Los fallos de un botón se enseñan en la pantalla.
  const safely = task => async () => {
    try { await task(); } catch (err) { ui.showError(err.message); }
  };

  async function showExercise(id, name) {
    const view = await workouts.getExerciseView(id, name);
    ui.showExercise(view, {
      onBack: () => goBackOr(workoutPath(id)),
      // Lo añade al entreno y vuelve a él.
      onAdd: async () => {
        const added = await workouts.addExercise(id, view.name, view.muscleForAdd);
        goBackOr(workoutPath(id));
        ui.showToast(added.moved
          ? added.name + ' se ha guardado en ' + catalog.sectionLabel(added.muscle)
          : added.name + ' añadido al entreno');
      }
    });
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
    const backupInfo = await backup.backupStatus(list);
    const greeting = profile.greeting(await profile.getProfile());
    // "Últimos entrenos": solo los que tienen algo apuntado (no el que
    // está preparado pero aún vacío; se abre tocando su división).
    const recent = list.filter(workouts.workoutHasData);
    const week = await workouts.weekStats(0);   // "Tu semana": siempre empieza en esta semana
    const weight = await profile.latestWeight();   // fila "Mi peso"
    const routine = await routines.todayInfo();     // "Hoy toca"
    const firstTime = recent.length === 0 && (await routines.list()).length === 0;   // "¿Primera vez?"
    ui.showHome({ recent, lastBySplit: workouts.lastTrainedBySplit(list), backup: backupInfo, greeting, week, weight, routine, firstTime }, {
      onExample: safely(copyExample),
      onRoutineToday: safely(() => startRoutineDay(routine, routine.day.id)),
      onOtherDay: safely(pickOtherDay),
      onBackup: exportBackup,
      onWeek: (offset) => workouts.weekStats(offset),
      onStartSplit: code => safely(() => startSplit(code))(),
      onCustom: () => goTo('/nuevo/personalizado')
    });
  }

  // Abre el entreno de hoy de esa división. Si ya hay uno con algo apuntado,
  // pregunta si se sigue con él o se empieza otro.
  async function startSplit(code) {
    const started = await workouts.startedToday(code);
    if (started) {
      const choice = await ui.ask({
        title: 'Hoy ya has empezado ' + workouts.workoutTitle(started),
        buttons: [
          { label: 'Seguir con el de hoy', value: 'continue', kind: 'primary', focus: true },
          { label: 'Empezar otro', value: 'new' },
          { label: 'Cancelar', value: null }
        ]
      });
      if (!choice) return;
      if (choice === 'continue') { goTo(workoutPath(started.id)); return; }
    }
    goTo(workoutPath((await workouts.startToday(code)).id));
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

  async function showSettings() {
    await timer.ready;   // ajustes del descanso ya leídos
    const backupInfo = await backup.backupStatus(await workouts.listWorkouts());
    const me = await profile.getProfile();
    const settingsInfo = {
      version: APP_VERSION, healthNotice: HEALTH_NOTICE, backup: backupInfo, profile: me, theme: theme.getTheme(),
      rest: timer.getSettings(),
      restLimits: { min: timer.MIN_SECONDS, max: timer.MAX_SECONDS, step: timer.STEP },
      notifyPermission: notify.permission(),
      progression: me.progression
    };
    ui.showSettings(settingsInfo, {
      onTestNotification: async () => { await testNotification(); await showSettings(); },
      // Ajustes del descanso. Los Sí / No vuelven a dibujar Ajustes para
      // encender el botón; al activar el sonido, se oye una vez; al activar
      // el aviso, el móvil pide permiso (si aún no lo había pedido).
      onSetRest: async (key, value, { redraw = false } = {}) => {
        if (key === 'restNotify' && value) await notify.askPermission();
        const saved = await timer.setSetting(key, value);
        if (key === 'restSound' && value) timer.testSound();
        if (redraw) {
          await showSettings();
          ui.showToast('Guardado');
        }
        return saved;
      },
      // El tema cambia al momento; se vuelve a dibujar Ajustes para encender el botón.
      onSetTheme: async (value) => {
        await theme.setTheme(value);
        await showSettings();
      },
      onBack: () => goBackOr('/'),
      // field: "name", "bodyWeight" o "height". Devuelve el perfil guardado
      // (o lanza un error con el aviso, p. ej. "Escribe una altura entre...").
      onSaveProfile: (field, raw) => {
        if (field === 'name') return profile.setName(raw);
        if (field === 'bodyWeight') return profile.setBodyWeight(raw);
        return profile.setHeight(raw);
      },
      // Cambia kg/lb y vuelve a dibujar Ajustes (el peso corporal cambia de unidad).
      onSetUnits: async (value) => {
        const saved = await profile.setUnits(value);
        units.set(saved.units);
        await showSettings();
        ui.showToast(saved.units === 'lb' ? 'Pesos en libras' : 'Pesos en kilos');
      },
      onExport: exportBackup,
      onImport: importBackup,
      onDeleteAll: deleteAllData,
      onFeedback: sendFeedback,
      onWelcome: () => ui.showWelcome({ healthNotice: HEALTH_NOTICE }),
      onHelp: () => goTo('/ayuda'),
      onWeight: () => goTo('/peso'),
      onRoutines: () => goTo('/rutinas'),
      // Progresión: { enabled } (redibuja) o { unit, equipment, value }.
      onSetProgression: async (changes, { redraw = false } = {}) => {
        const saved = await routines.setProgression(changes);
        if (redraw) {
          await showSettings();
          ui.showToast('Guardado');
        }
        return saved;
      }
    });
  }

  // ---------- Mis rutinas ----------

  function routinePath(id) {
    return '/rutina/' + encodeURIComponent(id);
  }

  async function showRoutines() {
    const list = await routines.list();
    ui.showRoutines({
      routines: list.map(r => ({ id: r.id, name: r.name, active: r.active, summary: routines.summary(r) })),
      exampleText: routines.EXAMPLE_TEXT
    }, {
      onBack: () => goBackOr('/'),
      onOpen: id => goTo(routinePath(id)),
      onNew: async () => goTo(routinePath(await routines.create())),
      onExample: copyExample,
      onPaste: safely(pasteRoutine)
    });
  }

  // ---------- Compartir una rutina ----------

  // Copia un texto; si el móvil no deja, lo enseña para copiarlo a mano.
  async function copyText(text, done) {
    try {
      await navigator.clipboard.writeText(text);
      ui.showToast(done);
    } catch (err) {
      await ui.askText({ title: 'Copia este enlace', label: 'Mantén el dedo encima y elige «Copiar»', value: text, multiline: true, maxLength: 20000, okLabel: 'Listo' });
    }
  }

  // Dice qué se manda y abre el menú de compartir del móvil (o copia el enlace).
  async function shareRoutine(id) {
    const link = await share.linkFor(id);
    const canShare = typeof navigator.share === 'function';
    const choice = await ui.ask({
      title: 'Compartir «' + link.name + '»',
      message: 'Se manda un enlace con los días, los ejercicios y los objetivos. Tus entrenos, tus kilos y tu nombre no se mandan.\n\nQuien tenga el enlace podrá ver la rutina.',
      buttons: [
        canShare ? { label: 'Enviar (WhatsApp, correo…)', value: 'send', kind: 'primary', focus: true } : null,
        { label: 'Copiar enlace', value: 'copy', ...(canShare ? {} : { kind: 'primary', focus: true }) },
        { label: 'Cancelar', value: null }
      ].filter(Boolean)
    });
    if (choice === 'send') {
      try {
        await navigator.share({ title: link.name, text: link.text, url: link.url });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;   // se ha cerrado el menú
      }
    }
    if (choice) await copyText(link.text + ' ' + link.url, 'Enlace copiado: pégalo donde quieras');
  }

  // "Me han pasado una rutina": se pega el enlace (o el mensaje entero).
  async function pasteRoutine() {
    const text = await ui.askText({
      title: 'Me han pasado una rutina', label: 'Pega aquí el enlace', placeholder: 'Mantén el dedo y elige «Pegar»',
      okLabel: 'Ver la rutina', multiline: true, maxLength: 25000
    });
    if (text === null) return;
    const code = share.codeIn(text);
    if (code) goTo(share.PATH + code);
    else ui.showToast('Ahí no hay ninguna rutina: copia el enlace entero');
  }

  // Pantalla de una rutina recibida: se ve entera antes de guardar nada.
  async function showShared(code) {
    let received;
    try {
      received = await share.read(code);
    } catch (err) {
      await ui.ask({ title: 'No se puede abrir la rutina', message: err.message, buttons: [{ label: 'Entendido', value: true, kind: 'primary', focus: true }] });
      goTo('/rutinas', { replace: true });
      return;
    }
    // En iPhone, Safari y la app instalada no comparten lo guardado.
    const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const tip = isInstalled() ? null : iphone
      ? { copy: true, text: 'En iPhone, lo que guardes aquí no sale en la app instalada. Copia el enlace, abre la app Fibra a Fibra y pégalo en «Mis rutinas» › «Me han pasado una rutina». ¿No la tienes? El botón ? de arriba explica cómo instalarla.' }
      : { copy: false, text: 'Fibra a Fibra es una app gratis para apuntar tus entrenos. Puedes guardar la rutina y usarla aquí mismo; el botón ? de arriba explica cómo instalarla.' };
    ui.showSharedRoutine({ received, healthNotice: HEALTH_NOTICE, tip }, {
      onSave: async () => {
        const id = await share.save(received);
        goTo(routinePath(id), { replace: true });
        ui.showToast('Rutina guardada');
      },
      onNo: () => goTo('/', { replace: true }),
      onCopy: () => copyText(location.href, 'Enlace copiado')
    });
  }

  // La rutina de ejemplo: primero lo que es (y el aviso de salud); al
  // aceptar, se copia en "Mis rutinas" y se abre para cambiarla.
  async function copyExample() {
    const yes = await ui.ask({
      title: 'Rutina de ejemplo',
      message: routines.EXAMPLE_TEXT + '\n\n' + routines.EXAMPLE_NOTE + '\n\nAviso de salud: ' + HEALTH_NOTICE,
      buttons: [{ label: 'Copiar y usarla', value: true, kind: 'primary', focus: true }, { label: 'Cancelar', value: false }]
    });
    if (!yes) return;
    const id = await routines.copyExample();
    goTo(routinePath(id));
    ui.showToast('Rutina de ejemplo copiada: cámbiala a tu gusto');
  }

  async function showRoutine(id) {
    const redraw = () => showRoutine(id);
    const view = await routines.editorView(id);
    const dayOf = dayId => view.days.find(d => d.id === dayId);
    ui.showRoutineEditor({ ...view, healthNotice: HEALTH_NOTICE, exampleNote: routines.EXAMPLE_NOTE }, {
      onBack: () => goBackOr('/rutinas'),
      onRename: async (name) => {
        await routines.rename(id, name);
        ui.showToast('Guardado');
      },
      onActive: async (on) => {
        await routines.setActive(id, on);
        await redraw();
        ui.showToast(on ? 'Esta es ahora tu rutina' : 'Rutina sin usar');
      },
      // Quitar un día con ejercicios pregunta antes.
      onToggleDay: async (weekday) => {
        const day = view.days.find(d => d.weekday === weekday);
        if (day && day.items.length) {
          const yes = await ui.ask({
            title: '¿Quitar el ' + day.label.toLowerCase() + '?',
            message: 'Se quitan de la rutina sus ' + countText(day.items.length, 'ejercicio', 'ejercicios') + '. Tus entrenos no se borran.',
            buttons: [{ label: 'Quitar', value: true, kind: 'danger' }, { label: 'Cancelar', value: false, focus: true }]
          });
          if (!yes) return;
        }
        await routines.toggleDay(id, weekday);
        await redraw();
      },
      onSplit: async (dayId, code) => { await routines.setSplit(id, dayId, code); await redraw(); },
      onAddExercise: async (dayId) => {
        const name = await ui.pickExercise(await routines.pickerOptions(id, dayId));
        if (!name) return;
        const added = await routines.addExercise(id, dayId, name);
        await redraw();
        ui.showToast(added.added ? added.name + ' añadido' : added.name + ' ya estaba en este día');
      },
      onTarget: async (dayId, index) => {
        const item = dayOf(dayId).items[index];
        const target = await ui.targetPicker({ name: item.name, kind: item.kind, target: item.target, limits: routines.LIMITS });
        if (!target) return;
        await routines.setTarget(id, dayId, index, target);
        await redraw();
        ui.showToast('Objetivo: ' + routines.targetText(target, item.kind, item.perSide));
      },
      onMove: async (dayId, index, delta) => { await routines.moveExercise(id, dayId, index, delta); await redraw(); },
      onRemoveExercise: async (dayId, index) => {
        const item = dayOf(dayId).items[index];
        await routines.removeExercise(id, dayId, index);
        await redraw();
        ui.showToast(item.name + ' quitado de este día');
      },
      onTrain: async (dayId) => {
        const workout = await routines.startDay(id, dayId);
        goTo(workoutPath(workout.id));
      },
      onShare: () => shareRoutine(id),
      onDelete: async () => {
        const yes = await ui.ask({
          title: '¿Borrar la rutina «' + view.routine.name + '»?',
          message: 'Tus entrenos no se borran.',
          buttons: [{ label: 'Borrar', value: true, kind: 'danger' }, { label: 'Cancelar', value: false, focus: true }]
        });
        if (!yes) return;
        await routines.remove(id);
        goBackOr('/rutinas');
        ui.showToast('Rutina borrada');
      }
    });
  }

  // "Probar aviso" (Ajustes › Descanso): pide permiso si hace falta, muestra
  // el aviso del final y explica qué hacer si no llega.
  async function testNotification() {
    const ok = [{ label: 'Entendido', value: true, kind: 'primary' }];
    if (notify.permission() === 'unsupported') {
      await ui.ask({
        title: 'Aquí no se pueden mostrar avisos',
        message: 'Los avisos solo funcionan en la app instalada en el móvil (no al abrirla en el ordenador con doble clic).',
        buttons: ok
      });
      return;
    }
    if (await notify.askPermission() !== 'granted') {
      await ui.ask({
        title: 'Los avisos están bloqueados',
        message: 'Para permitirlos:\n'
          + '1. Mantén pulsado el icono de Fibra a Fibra y toca «Información de la aplicación» (ⓘ).\n'
          + '2. Entra en «Notificaciones» y actívalas.\n'
          + '3. Vuelve aquí y toca otra vez «Probar aviso».',
        buttons: ok
      });
      return;
    }
    if (!await notify.show('Descanso terminado', 'Así te avisará la app al terminar el descanso.')) {
      await ui.ask({
        title: 'No se ha podido mostrar el aviso',
        message: 'Cierra la app del todo, ábrela con internet y vuelve a probar.',
        buttons: ok
      });
      return;
    }
    const worked = await ui.ask({
      title: '¿Ha llegado el aviso?',
      message: 'Lo verás arriba, en la barra de notificaciones del móvil.',
      buttons: [
        { label: 'Sí, ha llegado', value: true, kind: 'primary' },
        { label: 'No', value: false }
      ]
    });
    if (worked === false) {
      await ui.ask({
        title: 'Revisa los avisos en el móvil',
        message: '• Ajustes del móvil › Notificaciones › Fibra a Fibra: que estén activadas y que la categoría '
          + 'de avisos tenga sonido (o «Alerta»).\n'
          + '• En silencio total o en «No molestar» los avisos no suenan.\n'
          + '• Mientras tanto, activa «Sonido al terminar».',
        buttons: ok
      });
    }
  }

  // Borrar todos los datos, con dos preguntas. La primera dice qué se
  // perderá y ofrece hacer antes una copia; la segunda pide confirmarlo.
  async function deleteAllData() {
    const [list, exercises, photos] = await Promise.all([
      workouts.listWorkouts(), storage.getCatalog(), backup.photoInfo()
    ]);
    // "3 entrenos, 12 ejercicios del catálogo, 2 fotos y tu perfil"
    const lost = [
      countText(list.length, 'entreno', 'entrenos'),
      countText(exercises.length, 'ejercicio', 'ejercicios') + ' del catálogo'
    ];
    if (photos.count > 0) lost.push(photosText(photos.count));
    lost.push('tu perfil');
    const first = await ui.ask({
      title: '¿Borrar todos los datos?',
      message: 'Se borrarán ' + lost.slice(0, -1).join(', ') + ' y ' + lost[lost.length - 1]
        + '. No se puede deshacer. Las copias que hayas exportado no se tocan.',
      buttons: [
        { label: 'Borrar', value: 'delete', kind: 'danger' },
        { label: 'Hacer copia antes', value: 'backup', kind: 'primary' },
        { label: 'Cancelar', value: null, focus: true }
      ]
    });
    if (!first) return;
    // Si la copia no se hace (se cancela o falla), no se sigue.
    if (first === 'backup' && !(await exportBackup())) return;
    const second = await ui.ask({
      title: '¿Seguro?',
      message: 'Todo lo guardado en la app se borrará de este móvil para siempre.',
      buttons: [
        { label: 'Sí, borrar todo', value: 'delete', kind: 'danger' },
        { label: 'Cancelar', value: null, focus: true }
      ]
    });
    if (!second) return;
    try {
      await storage.deleteAllData();
      ui.forgetPhotos();
      units.set('kg');
      ui.showToast('Datos borrados');
      // A la portada, ya vacía (el cambio de dirección la dibuja).
      goTo('/', { replace: true });
    } catch (err) {
      alert('No se han podido borrar los datos: ' + err.message);
    }
  }

  // Abre la aplicación de correo con el asunto y la versión ya escritos.
  function sendFeedback() {
    if (!FEEDBACK_EMAIL) {
      ui.showToast('El correo para opiniones aún no está disponible');
      return;
    }
    const subject = 'Opinión sobre Fibra a Fibra';
    const body = '\n\n\n— Fibra a Fibra ' + APP_VERSION;
    location.href = 'mailto:' + FEEDBACK_EMAIL
      + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  // Entreno que se está viendo (o editando). Al salir de él a otra
  // pantalla, si no tiene ningún ejercicio, se borra solo. Los ejercicios y
  // máquinas vacíos (sin nada apuntado) se quedan: pueden ser el entreno
  // preparado de hoy (se quitan a partir del día siguiente, al abrir la app).
  let openWorkoutId = null;
  async function leaveEmptyWorkout(nextId) {
    const leaving = openWorkoutId;
    openWorkoutId = nextId;
    if (!leaving || leaving === nextId) return;
    if (await workouts.deleteIfEmpty(leaving)) ui.showToast('Entreno vacío descartado');
  }

  // Al abrir la app: los ejercicios y máquinas que se quedaron vacíos en
  // entrenos de días anteriores se borran (y el entreno, si se queda sin nada).
  async function cleanOldEmpty() {
    const { removedExercises } = await workouts.cleanOldEmpty();
    if (removedExercises) {
      ui.showToast(removedExercises === 1
        ? 'Quitado 1 ejercicio vacío de días anteriores'
        : 'Quitados ' + removedExercises + ' ejercicios vacíos de días anteriores');
    }
  }

  // ¿La app está instalada (abierta desde su icono, a pantalla completa) o
  // abierta en el navegador? (navigator.standalone: iPhone.)
  function isInstalled() {
    return ['standalone', 'fullscreen', 'minimal-ui'].some(mode => matchMedia('(display-mode: ' + mode + ')').matches)
      || navigator.standalone === true;
  }

  // Pantalla "Mi peso": apuntar, borrar y objetivo. Cada cambio la vuelve a dibujar.
  async function showWeight() {
    const redraw = async () => ui.showWeight(await profile.weightView(), actions);
    const actions = {
      onBack: () => goBackOr('/'),
      // Apunta el peso de "date". Si el cambio es muy grande, pregunta antes.
      onAdd: async (raw, date) => {
        const { kg, warning } = await profile.checkWeight(raw, date);
        if (warning) {
          const sure = await ui.ask({
            title: '¿Seguro?', message: warning,
            buttons: [{ label: 'Sí, apuntar', value: true, kind: 'primary', focus: true }, { label: 'Corregir', value: false }]
          });
          if (!sure) return false;
        }
        await profile.addWeight(date, kg);
        await redraw();
        ui.showToast('Peso apuntado');
        return true;
      },
      onDelete: async (date, text) => {
        const yes = await ui.ask({
          title: '¿Borrar este peso?', message: text,
          buttons: [{ label: 'Borrar', value: true, kind: 'danger' }, { label: 'Cancelar', value: false, focus: true }]
        });
        if (!yes) return;
        await profile.deleteWeight(date);
        await redraw();
        ui.showToast('Peso borrado');
      },
      onGoal: async (raw) => {
        const saved = await profile.setGoal(raw);
        await redraw();
        ui.showToast(saved.goalWeightKg ? 'Objetivo guardado' : 'Objetivo quitado');
      }
    };
    await redraw();
  }

  async function render() {
    const path = location.hash.slice(1) || '/';
    // Los avisos cortos son de la pantalla de antes: se quitan al cambiar.
    // (Los de esta pantalla salen después de dibujarla.)
    ui.hideToast();
    const match = path.match(/^\/entreno\/([^/]+)(\/editar|\/ejercicio\/(.+))?$/);
    updateNavBar(match || path.startsWith('/nuevo') ? false
      : path === '/' ? 'home'
      : path.startsWith('/rutina') || path.startsWith(share.PATH) ? 'routines'
      : path.startsWith('/progreso') || path === '/peso' ? 'progress' : null);
    try {
      // Antes de dibujar, para que la lista ya no lo muestre.
      await leaveEmptyWorkout(match ? decodeURIComponent(match[1]) : null);
      // Pesos en kg o lb, según el perfil (por si ha cambiado, p. ej. al importar).
      units.set((await profile.getProfile()).units);
      if (path === '/nuevo' || path === '/nuevo/personalizado') {
        showNewWorkout(path === '/nuevo' ? null : 'custom');
      } else if (path === '/entrenos') {
        await showList();
      } else if (path === '/ajustes') {
        await showSettings();
      } else if (path === '/progreso') {
        await showProgress();
      } else if (path.startsWith('/progreso/')) {
        await showProgressExercise(decodeURIComponent(path.slice('/progreso/'.length)));
      } else if (path === '/peso') {
        await showWeight();
      } else if (path === '/rutinas') {
        await showRoutines();
      } else if (path.startsWith('/rutina/')) {
        await showRoutine(decodeURIComponent(path.slice('/rutina/'.length)));
      } else if (path.startsWith(share.PATH)) {
        await showShared(path.slice(share.PATH.length));
      } else if (path === '/ayuda') {
        ui.showHelp(help.topicsFor(isInstalled()), { onBack: () => goBackOr('/') });
      } else if (match) {
        const id = decodeURIComponent(match[1]);
        if (match[3]) await showExercise(id, decodeURIComponent(match[3]));
        else if (match[2]) await showEditWorkout(id);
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

  // ---------- Copia de seguridad (en Ajustes) ----------

  // Tamaño legible: "350 KB", "4,2 MB".
  function sizeText(bytes) {
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
  }

  function photosText(n) {
    return countText(n, 'foto', 'fotos');
  }

  // Si hay fotos, pregunta antes si se incluyen (hacen la copia más grande).
  // Devuelve true si la copia se ha descargado.
  async function exportBackup() {
    try {
      const photos = await backup.photoInfo();
      let withPhotos = false;
      if (photos.count > 0) {
        const choice = await ui.ask({
          title: '¿Incluir fotos?',
          message: 'Tienes ' + photosText(photos.count) + ' de máquinas. Con fotos, la copia ocupa unos '
            + sizeText(photos.extraBytes) + ' más, pero guarda todo. Sin fotos es más pequeña; '
            + 'si pierdes el móvil, perderías las fotos (los entrenos no).',
          buttons: [
            { label: 'Con fotos (+' + sizeText(photos.extraBytes) + ')', value: 'with', kind: 'primary', focus: true },
            { label: 'Sin fotos', value: 'without' },
            { label: 'Cancelar', value: null }
          ]
        });
        if (!choice) return false;
        withPhotos = choice === 'with';
      }
      const result = await backup.exportToFile({ withPhotos });
      alert('Copia descargada: «' + result.fileName + '» (' + countText(result.workoutCount, 'entreno', 'entrenos')
        + (withPhotos ? ' y ' + photosText(result.photoCount) : '') + ').\n\n'
        + 'Guárdala en un sitio seguro fuera del móvil: Google Drive, correo, ordenador...');
      // Se vuelve a dibujar la pantalla: así se actualiza "Última copia" y
      // desaparece el aviso de la portada.
      await render();
      return true;
    } catch (err) {
      alert('No se ha podido exportar la copia: ' + err.message);
      return false;
    }
  }

  async function importBackup() {
    const file = await backup.pickFile();
    if (!file) return;
    try {
      const info = await backup.readBackup(file);
      const current = await workouts.listWorkouts();
      const copyDate = info.exportedAt ? ' (hecha el ' + workouts.formatDate(workouts.todayISO(new Date(info.exportedAt))) + ')' : '';
      const photoNote = info.photoCount > 0
        ? (info.photoCount === 1
            ? 'Trae 1 foto: sustituirá a la de ese ejercicio en el móvil.'
            : 'Trae ' + photosText(info.photoCount) + ': sustituirán a las de esos ejercicios en el móvil.')
        : 'No trae fotos: se conservan las que tienes en el móvil.';
      const ok = confirm(
        'La copia' + copyDate + ' tiene ' + countText(info.workoutCount, 'entreno', 'entrenos') + ' y '
        + countText(info.exerciseCount, 'ejercicio', 'ejercicios') + '.\n' + photoNote + '\n\n'
        + '⚠️ Sustituirá TODOS tus datos actuales (' + countText(current.length, 'entreno', 'entrenos') + '). '
        + 'Lo que no esté en la copia se perderá.\n\n¿Importar?'
      );
      if (!ok) return;
      await backup.restore(info);
      // Una copia antigua puede traer nombres mal escritos ("elíptica").
      await workouts.fixNames().catch(() => {});
      // Las fotos ya cargadas en pantalla pueden haber cambiado.
      ui.forgetPhotos();
      alert('Copia importada: ' + countText(info.workoutCount, 'entreno', 'entrenos')
        + (info.photoCount > 0 ? ' y ' + photosText(info.photoCount) : '') + '.');
      // Se vuelve a dibujar la pantalla con los datos nuevos.
      render();
    } catch (err) {
      alert('No se ha podido importar: ' + err.message);
    }
  }

  // ---------- Funcionar sin internet ----------
  // Solo cuando la app se abre desde una web (http/https), no con doble clic.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {
        // Si falla, la app sigue funcionando igual (solo que necesitará internet).
      });
    });
  }

  // ---------- Bienvenida ----------
  // La primera vez que se abre la app en este móvil (también si ya tenía
  // datos de antes), sale encima de la portada. Se marca como vista al
  // tocar "Empezar" o "Saltar"; desde Ajustes se puede volver a ver.
  async function welcomeOnce() {
    if ((await storage.getDeviceSettings()).welcomeSeen) return;
    await ui.showWelcome({ healthNotice: HEALTH_NOTICE });
    await storage.setDeviceSetting('welcomeSeen', true);
  }

  // ---------- Barra de descanso ----------
  // Va fuera de la pantalla que se redibuja: sigue contando al cambiar de
  // pantalla. timer.js avisa de cada cambio y la barra se actualiza.
  const updateNavBar = ui.navBar({ onTrain: safely(trainMenu) });
  const updateRestBar = ui.restBar({
    onMinus: () => timer.add(-timer.STEP),
    onPlus: () => timer.add(timer.STEP),
    onSkip: () => timer.skip(),
    onDismiss: () => timer.dismiss()
  });
  timer.ready.then(() => timer.onChange(updateRestBar));

  // Al bloquear el móvil, cambiar de app o recargar, se guarda el número que
  // se estaba escribiendo (al salir de la casilla).
  const saveTyping = () => {
    const box = document.activeElement;
    if (box && box.classList.contains('num-input')) box.blur();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveTyping(); });
  window.addEventListener('pagehide', saveTyping);

  // "Atrás" del móvil con una ventana abierta: solo se cierra la ventana. El
  // navegador ya ha retrocedido, así que se vuelve adelante sin redibujar.
  let returnTo = null;
  window.addEventListener('hashchange', event => {
    if (returnTo) {
      const back = event.newURL === returnTo;
      returnTo = null;
      if (back) return;
    } else if (ui.closeDialog()) {
      returnTo = event.oldURL;
      history.forward();
      // Si no se pudiera volver adelante, se dibuja la pantalla en la que estamos.
      setTimeout(() => { if (returnTo) { returnTo = null; navigations++; render(); } }, 800);
      return;
    }
    navigations++;
    render();
  });
  // Antes de dibujar nada: nombres mal escritos al nombre de la lista
  // ("elíptica" → "Elíptica"). Si fallara, la app sigue igual.
  // Y los ejercicios vacíos de días anteriores, fuera.
  workouts.fixNames().catch(() => {})
    .then(() => cleanOldEmpty().catch(() => {}))
    .then(render).then(welcomeOnce);
})();
