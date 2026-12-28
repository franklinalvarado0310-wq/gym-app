/*
 * routines.js — "Mis rutinas" y la progresión (cuándo proponer subir peso).
 * No dibuja nada y no toca el almacenamiento directamente: usa
 * GymApp.storage (rutinas y perfil) y GymApp.workouts (entrenos).
 *
 * Una rutina tiene días de la semana; cada día, una división y sus
 * ejercicios con un objetivo (series × rango de repeticiones, o de
 * segundos en los de tiempo, o minutos en el cardio). Solo una está activa:
 * la de "Hoy toca" en la portada.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;
  const W = window.GymApp.workouts;
  const C = window.GymApp.catalog;
  const library = window.GymApp.library;
  const U = window.GymApp.units;
  const { nameKey } = window.GymApp.utils;

  const DAY_NAMES = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const DAY_SHORT = ['', 'L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const DAY_ABBR = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  // Límites y objetivo por defecto según cómo se apunta el ejercicio.
  // reps: repeticiones; time: segundos; cardio: minutos (sin series).
  const LIMITS = {
    sets: { min: 1, max: 10 },
    reps: { min: 1, max: 50, step: 1 },
    time: { min: 5, max: 600, step: 5 },
    cardio: { min: 1, max: 120, step: 1 }
  };
  const DEFAULT_TARGET = {
    reps: { sets: 3, min: 8, max: 12 },
    time: { sets: 3, min: 20, max: 30 },
    cardio: { sets: 0, min: 5, max: 10 }
  };

  // Subida máxima: nunca más del 10 % del peso que se usa (Franklin).
  const MAX_RAISE = 0.10;
  // Lo más pequeño que se propone subir (kg o lb); menos, no se propone peso.
  const RAISE_GRAIN = 0.5;

  // ---------- Rutina de ejemplo (para principiantes) ----------
  // Cuerpo completo, lunes, miércoles y viernes. Casi todo en máquina (más
  // seguro para empezar), 2 × 10–15, y antes 5–10 min de bicicleta.
  const EXAMPLE = {
    name: 'Cuerpo completo (ejemplo)',
    weekdays: [1, 3, 5],
    split: 'full',
    exercises: [
      ['Bicicleta estática', 0, 5, 10],
      ['Prensa de piernas', 2, 10, 15],
      ['Press de pecho en máquina', 2, 10, 15],
      ['Jalón al pecho', 2, 10, 15],
      ['Remo en máquina', 2, 10, 15],
      ['Press de hombros en máquina', 2, 10, 15],
      ['Plancha', 2, 15, 30]
    ]
  };
  const EXAMPLE_TEXT = 'Cuerpo completo · Lunes, Miércoles y Viernes. Primero 5–10 min de bicicleta '
    + 'estática para calentar; después 6 ejercicios, casi todos en máquina, a 2 series de 10–15 repeticiones.';
  const EXAMPLE_NOTE = 'Es solo un ejemplo para empezar: cámbiala a tu gusto (días, ejercicios, '
    + 'series y repeticiones). Empieza con poco peso y sube poco a poco.';

  // ---------- Ayudas ----------

  // Día de la semana de una fecha AAAA-MM-DD: 1 = lunes ... 7 = domingo.
  function weekdayOf(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const n = new Date(y, m - 1, d).getDay();
    return n === 0 ? 7 : n;
  }

  function splitLabel(code) {
    const s = C.SPLITS.find(x => x.code === code);
    return s ? s.label : '';
  }

  // Cómo se apunta un ejercicio del catálogo: "cardio", "time" o "reps".
  function kindOf(entry) {
    if (entry && entry.cardio) return 'cardio';
    if (entry && entry.measure === 'time') return 'time';
    return 'reps';
  }

  // "3 × 8–12", "3 × 10" (min = max), "3 × 20–30 s", "5–10 min";
  // perSide: "… por lado".
  function targetText(target, kind, perSide = false) {
    if (!target) return '';
    const range = target.min === target.max ? String(target.min) : target.min + '–' + target.max;
    if (kind === 'cardio') return range + ' min';
    return target.sets + ' × ' + range + (kind === 'time' ? ' s' : '') + (perSide ? ' por lado' : '');
  }

  // "Lun Empuje · Mié Jalón · Vie Piernas" ("Sin días" si no tiene).
  function summary(routine) {
    if (!routine.days.length) return 'Aún sin días';
    return routine.days.map(d => DAY_ABBR[d.weekday] + ' ' + (splitLabel(d.split) || '(sin elegir)')).join(' · ');
  }

  async function list() {
    return storage.getRoutines();
  }

  async function find(id) {
    const routine = (await storage.getRoutines()).find(r => r.id === id);
    if (!routine) {
      const err = new Error('No se encuentra esa rutina.');
      err.code = 'not-found';
      throw err;
    }
    return routine;
  }

  // Cambia una rutina: change(routine, todas) la modifica y se guarda todo.
  async function update(id, change) {
    const all = await storage.getRoutines();
    const routine = all.find(r => r.id === id);
    if (!routine) throw new Error('No se encuentra esa rutina.');
    const result = await change(routine, all);
    await storage.saveRoutines(all);
    return result;
  }

  // ---------- Crear, cambiar y borrar ----------

  // Nombre que aún no tiene ninguna rutina: "Mi rutina", "Mi rutina 2"...
  function freeName(all, base) {
    const used = new Set(all.map(r => nameKey(r.name)));
    if (!used.has(nameKey(base))) return base;
    for (let n = 2; ; n++) if (!used.has(nameKey(base + ' ' + n))) return base + ' ' + n;
  }

  // Rutina nueva, vacía; si no hay ninguna activa, pasa a ser la activa.
  // Devuelve su id.
  async function create() {
    const all = await storage.getRoutines();
    all.push({ name: freeName(all, 'Mi rutina'), active: !all.some(r => r.active), days: [] });
    const saved = await storage.saveRoutines(all);
    return saved[saved.length - 1].id;
  }

  // Copia la rutina de ejemplo en "Mis rutinas" (con sus ejercicios ya en
  // el catálogo). Si no hay ninguna activa, pasa a ser la activa.
  async function copyExample() {
    const items = [];
    for (const [name, sets, min, max] of EXAMPLE.exercises) {
      const { entry } = await W.prepareCatalogEntry(name, null);
      items.push({ exerciseId: entry.id, name: entry.name, sets, min, max });
    }
    const all = await storage.getRoutines();
    all.push({
      name: freeName(all, EXAMPLE.name), active: !all.some(r => r.active), example: true,
      days: EXAMPLE.weekdays.map(weekday => ({ weekday, split: EXAMPLE.split, exercises: items.map(x => ({ ...x })) }))
    });
    const saved = await storage.saveRoutines(all);
    return saved[saved.length - 1].id;
  }

  function rename(id, name) {
    const clean = (name || '').replace(/\s+/g, ' ').trim();
    if (!clean) return Promise.reject(new Error('Ponle un nombre a la rutina.'));
    return update(id, r => { r.name = clean; });
  }

  // "Usar esta rutina": solo una activa a la vez.
  function setActive(id, on) {
    return update(id, (r, all) => {
      all.forEach(x => { x.active = false; });
      r.active = Boolean(on);
    });
  }

  // Enciende o apaga un día de la semana. Un día nuevo empieza sin división.
  function toggleDay(id, weekday) {
    return update(id, r => {
      const index = r.days.findIndex(d => d.weekday === weekday);
      if (index >= 0) r.days.splice(index, 1);
      else r.days.push({ weekday, split: null, exercises: [] });
    });
  }

  function setSplit(id, dayId, split) {
    return update(id, r => {
      const day = r.days.find(d => d.id === dayId);
      if (day) day.split = split;
    });
  }

  // Añade un ejercicio a un día (con el objetivo por defecto según cómo se
  // apunta). Si ya está ese día, no se repite. Devuelve { name, kind, added }.
  async function addExercise(id, dayId, name) {
    const { entry } = await W.prepareCatalogEntry(name, null);
    const kind = kindOf(entry);
    return update(id, r => {
      const day = r.days.find(d => d.id === dayId);
      if (!day) throw new Error('No se encuentra ese día.');
      if (day.exercises.some(x => x.exerciseId === entry.id)) return { name: entry.name, kind, added: false };
      day.exercises.push({ exerciseId: entry.id, name: entry.name, ...DEFAULT_TARGET[kind] });
      return { name: entry.name, kind, added: true };
    });
  }

  function removeExercise(id, dayId, index) {
    return update(id, r => {
      const day = r.days.find(d => d.id === dayId);
      if (day) day.exercises.splice(index, 1);
    });
  }

  // Sube (-1) o baja (+1) un ejercicio dentro de su día.
  function moveExercise(id, dayId, index, delta) {
    return update(id, r => {
      const day = r.days.find(d => d.id === dayId);
      const to = index + delta;
      if (!day || to < 0 || to >= day.exercises.length) return;
      const [item] = day.exercises.splice(index, 1);
      day.exercises.splice(to, 0, item);
    });
  }

  function setTarget(id, dayId, index, target) {
    return update(id, r => {
      const day = r.days.find(d => d.id === dayId);
      const item = day && day.exercises[index];
      if (item) Object.assign(item, { sets: target.sets, min: target.min, max: target.max });
    });
  }

  async function remove(id) {
    const all = await storage.getRoutines();
    return storage.saveRoutines(all.filter(r => r.id !== id));
  }

  // ---------- Lo que necesitan las pantallas ----------

  // Pantalla de una rutina: la rutina y, en cada día, sus ejercicios con su
  // tipo y el texto de su objetivo.
  async function editorView(id) {
    const routine = await find(id);
    const catalog = await storage.getCatalog();
    const entryOf = new Map(catalog.map(e => [e.id, e]));
    const today = weekdayOf(W.todayISO());
    return {
      routine,
      today,
      days: routine.days.map(day => ({
        ...day,
        label: DAY_NAMES[day.weekday],
        splitLabel: splitLabel(day.split),
        items: day.exercises.map((x, index) => {
          const entry = entryOf.get(x.exerciseId) || library.findRecommended(x.name);
          const kind = kindOf(entry);
          return {
            index, name: x.name, kind, target: { sets: x.sets, min: x.min, max: x.max },
            perSide: Boolean(entry && entry.perSide),
            text: targetText(x, kind, Boolean(entry && entry.perSide))
          };
        })
      }))
    };
  }

  // Lo que sale al tocar "+ Añadir ejercicio" en un día: grupos de nombres
  // (tus ejercicios, recomendados de los músculos de la división y cardio
  // para calentar) y la lista completa para buscar escribiendo.
  async function pickerOptions(id, dayId) {
    const routine = await find(id);
    const day = routine.days.find(d => d.id === dayId);
    const inDay = new Set(day ? day.exercises.map(x => nameKey(x.name)) : []);
    const muscles = day && day.split ? C.splitMuscles(day.split) : [];
    const catalog = await storage.getCatalog();
    const sub = item => [item.muscle && item.muscle !== C.CARDIO ? C.muscleLabel(item.muscle) : (item.cardio ? 'Cardio' : ''),
      C.equipmentLabel ? C.equipmentLabel(item.equipment) : '', item.measure === 'time' ? 'Por tiempo' : '']
      .filter(Boolean).join(' · ');
    const mine = catalog.filter(e => !e.hidden && !inDay.has(nameKey(e.name)))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
      .map(e => ({ name: e.name, sub: sub(e) }));
    const mineKeys = new Set(mine.map(x => nameKey(x.name)));
    const recommended = library.all().filter(x => !mineKeys.has(x.key) && !inDay.has(x.key));
    const groups = [];
    if (mine.length) groups.push({ title: 'Tus ejercicios', items: mine });
    muscles.forEach(m => {
      const items = recommended.filter(x => x.muscle === m).map(x => ({ name: x.name, sub: sub(x) }));
      if (items.length) groups.push({ title: 'Recomendados · ' + C.muscleLabel(m), items });
    });
    const cardio = recommended.filter(x => x.cardio).map(x => ({ name: x.name, sub: 'Cardio' }));
    if (cardio.length) groups.push({ title: 'Cardio para calentar', items: cardio });
    const everything = [...mine, ...recommended.map(x => ({ name: x.name, sub: sub(x) }))];
    return { title: 'Añadir a ' + (day ? DAY_NAMES[day.weekday] : 'este día'), groups, everything };
  }

  // "Hoy toca" de la portada. null si no hay rutina activa. Si no:
  // { routine, day (el de hoy o null), count (ejercicios), done (ya hay
  // algo apuntado en el entreno de hoy de ese día), next ({ day, when }
  // el siguiente día con entreno: "Mañana" o "El jueves") }.
  async function todayInfo() {
    const routine = (await storage.getRoutines()).find(r => r.active);
    if (!routine) return null;
    const todayIso = W.todayISO();
    const today = weekdayOf(todayIso);
    const day = routine.days.find(d => d.weekday === today && d.split) || null;
    // Entrenado hoy con esta rutina: el día que toca o, si se ha cambiado, otro.
    const trained = (await storage.getAllWorkouts()).filter(w => w.date === todayIso
      && w.routineDay && w.routineDay.routineId === routine.id && W.workoutHasData(w));
    const own = day && trained.find(w => w.routineDay.dayId === day.id);
    const other = !own && trained[0];
    let next = null;
    for (let i = 1; i <= 7 && !next; i++) {
      const wd = ((today - 1 + i) % 7) + 1;
      const d = routine.days.find(x => x.weekday === wd && x.split);
      if (d) next = { day: { ...d, splitLabel: splitLabel(d.split) }, when: i === 1 ? 'Mañana' : (i === 7 ? 'El próximo ' : 'El ') + DAY_NAMES[wd].toLowerCase() };
    }
    return {
      routine: { id: routine.id, name: routine.name },
      day: day ? { ...day, splitLabel: splitLabel(day.split) } : null,
      count: day ? day.exercises.length : 0,
      done: trained.length > 0,
      doneOther: other ? W.workoutTitle(other) : null,   // "Piernas" si hoy se hizo otro día
      // Todos los días de la rutina, para poder hacer otro sin cambiarla.
      days: routine.days.filter(d => d.split).sort((a, b) => a.weekday - b.weekday)
        .map(d => ({ id: d.id, today: d === day, label: splitLabel(d.split) + ' (' + DAY_NAMES[d.weekday].toLowerCase() + ')' })),
      next,
      hasDays: routine.days.some(d => d.split)
    };
  }

  // Abre (o crea) el entreno de hoy de un día de la rutina.
  async function startDay(id, dayId) {
    const routine = await find(id);
    const day = routine.days.find(d => d.id === dayId);
    if (!day) throw new Error('No se encuentra ese día.');
    return W.startRoutineDay(routine, day);
  }

  // ---------- Progresión ----------

  async function getProgression() {
    return (await storage.getProfile()).progression;
  }

  // Cambia la progresión de Ajustes: { enabled } o { unit, equipment, value }.
  async function setProgression(changes) {
    const current = await getProgression();
    if ('enabled' in changes) current.enabled = Boolean(changes.enabled);
    if (changes.unit && changes.equipment) current[changes.unit][changes.equipment] = changes.value;
    return (await storage.saveProfile({ progression: current })).progression;
  }

  // Salto real más pequeño de cada equipo (kg / lb): los discos de barra van
  // de 2,5 en 2,5 kg; las máquinas y poleas, al menos de 1 kg. Las mancuernas
  // van de lo que diga Ajustes (no hay de 8,5 kg).
  const REAL_JUMP = { kg: { barbell: 2.5, machine: 1, cable: 1 }, lb: { barbell: 5, machine: 2.5, cable: 2.5 } };

  // Cuánto subir (en las unidades que se ven) un peso "shown" con ese
  // equipo: lo de Ajustes, pero nunca más del 10 % del peso, bajando al
  // salto real del equipo. 0 si con el 10 % no llega a ese salto
  // (mancuernas de 8 kg con saltos de 1 kg; barra de 20 kg).
  function raiseFor(shown, equipment, progression) {
    const unit = U.get();
    const step = progression[unit][equipment] || progression[unit].machine;
    const jump = Math.min(REAL_JUMP[unit][equipment] || step, step);
    if (!(jump >= RAISE_GRAIN)) return 0;
    const cap = Math.floor((shown * MAX_RAISE) / jump + 1e-9) * jump;
    const raise = Math.min(step, cap);
    return raise >= jump ? raise : 0;
  }

  // Para cada ejercicio con objetivo de un entreno, qué decir según la
  // última vez que se hizo (antes de este entreno):
  //   { kind: "up", text, fromKg, toKg, upLabel, keepLabel }   proponer subir
  //   { kind: "note", text }   una línea (aún no se llega, ya has subido,
  //                            o se llega al máximo sin peso que subir)
  // Nada si no hay objetivo, si es la primera vez, si es cardio o si la
  // progresión está apagada (salvo la felicitación sin peso).
  // Devuelve { [id del ejercicio en el entreno]: ... }.
  async function progressionFor(workout) {
    const result = {};
    const withTarget = workout.exercises.filter(ex => ex.target && !ex.cardio);
    if (!withTarget.length) return result;
    const [all, catalog, progression] = await Promise.all([storage.getAllWorkouts(), storage.getCatalog(), getProgression()]);
    const earlier = all.filter(w => w.id !== workout.id && W.isBefore(w, workout));
    withTarget.forEach(ex => {
      const entry = catalog.find(c => c.id === ex.exerciseId);
      if (!entry || entry.cardio) return;
      const found = W.findLastTime(earlier, ex.exerciseId);
      if (!found || !found.sets) return;
      const timed = entry.measure === 'time';
      const value = s => (timed ? s.seconds || 0 : s.reps || 0);
      const done = found.sets.filter(s => s.done && !s.suggested && value(s) > 0);
      const t = ex.target;
      const side = entry.perSide ? ' por lado' : '';
      const maxText = t.max + (timed ? ' s' : '') + side;
      const sameKg = done.length > 0 && done.every(s => (s.kg || 0) === (done[0].kg || 0));
      const reached = done.length >= t.sets && sameKg && done.every(s => value(s) >= t.max);
      const kg = done.length ? done[0].kg || 0 : 0;
      const weighted = !timed && entry.equipment !== 'bodyweight' && kg > 0;

      if (!weighted) {
        if (reached) result[ex.id] = { kind: 'note', text: '¡Llegaste al máximo de tu objetivo! Si quieres, sube el rango en tu rutina.' };
        return;
      }
      if (!progression.enabled) return;
      if (!reached) {
        result[ex.id] = { kind: 'note', text: 'Cuando hagas ' + maxText + ' en todas las series, te propondré subir.' };
        return;
      }
      const shown = Math.round(U.fromKg(kg) * 100) / 100;
      const raise = raiseFor(shown, entry.equipment || 'machine', progression);
      if (!raise) {
        result[ex.id] = { kind: 'note', text: '¡Muy bien! Sigue así unas semanas más.' };
        return;
      }
      const toKg = U.toKg(shown + raise);
      const todayKgs = ex.sets.filter(s => s.kg > 0).map(s => s.kg);
      if (todayKgs.some(v => v >= toKg - 1e-6)) {
        result[ex.id] = { kind: 'note', raised: true, text: 'Hoy pruebas con ' + U.format(toKg) + '. Si te cuesta, vuelve a ' + U.format(kg) + ' sin problema.' };
        return;
      }
      if (ex.progressionKept) return;
      const reps = done.slice(0, t.sets).map(value);
      const lastText = t.sets + ' × ' + (reps.every(v => v === reps[0]) ? reps[0] + (timed ? ' s' : '') : reps.join(', ')) + side;
      result[ex.id] = {
        kind: 'up', fromKg: kg, toKg,
        text: 'La última vez: ' + lastText + ' con ' + U.format(kg) + '. ¡Ya puedes probar con ' + U.format(toKg) + '!',
        upLabel: 'Subir a ' + U.format(toKg),
        keepLabel: 'Seguir con ' + U.format(kg)
      };
    });
    return result;
  }

  window.GymApp.routines = {
    DAY_NAMES, DAY_SHORT, DAY_ABBR, LIMITS, DEFAULT_TARGET, EXAMPLE_TEXT, EXAMPLE_NOTE,
    weekdayOf, kindOf, targetText, summary, splitLabel, freeName,
    list, find, create, copyExample, rename, setActive, toggleDay, setSplit,
    addExercise, removeExercise, moveExercise, setTarget, remove,
    editorView, pickerOptions, todayInfo, startDay,
    getProgression, setProgression, raiseFor, progressionFor
  };
})();
