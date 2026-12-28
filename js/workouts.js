/*
 * workouts.js — las "reglas" de los entrenos: crear, listar, fechas bonitas...
 * No dibuja nada en pantalla y no toca el almacenamiento directamente:
 * para guardar usa GymApp.storage.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;
  const { nameKey } = window.GymApp.utils;
  const catalogInfo = window.GymApp.catalog;
  const library = window.GymApp.library;
  const units = window.GymApp.units;

  const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  // Fecha en formato AAAA-MM-DD (hora del móvil, no la de Londres).
  // Sin nada, la de hoy.
  function todayISO(d = new Date()) {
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

  // "2026-12-01" -> "1 dic" (y el año si no es el actual: "1 dic 2025").
  function shortDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return d + ' ' + MONTHS[m - 1] + (y !== new Date().getFullYear() ? ' ' + y : '');
  }

  // Sin nombre, el entreno se llama como su división ("Empuje");
  // si es Personalizado, "Entreno".
  function workoutTitle(workout) {
    if (workout.name) return workout.name;
    if (workout.split && workout.split !== 'custom') return catalogInfo.splitLabel(workout.split);
    return 'Entreno';
  }

  // Ejercicios de pesas (sin contar los bloques de cardio).
  function exerciseCountText(workout) {
    const n = workout.exercises.filter(ex => !ex.cardio).length;
    return n === 1 ? '1 ejercicio' : n + ' ejercicios';
  }

  // Segundos de cardio que cuentan en un entreno, con la misma regla que
  // "Tu progreso" y "Tu semana": en cada máquina, los bloques con ✓ Hecho;
  // si esa máquina no tiene ninguno marcado, todos los que tienen tiempo
  // (ver countedBlocks).
  function cardioSeconds(workout) {
    const machines = new Map();   // bloques de cada máquina
    workout.exercises.forEach(ex => {
      if (!ex.cardio) return;
      if (!machines.has(ex.exerciseId)) machines.set(ex.exerciseId, []);
      machines.get(ex.exerciseId).push(ex);
    });
    let seconds = 0;
    machines.forEach(blocks => {
      countedBlocks(blocks).forEach(b => { seconds += b.cardio.seconds; });
    });
    return seconds;
  }

  // Minutos de cardio de un entreno (redondeado).
  function cardioMinutes(workout) {
    return Math.round(cardioSeconds(workout) / 60);
  }

  // Línea de debajo del título en la lista. La división no se repite si ya
  // es el título.
  // - Pesas: "Lunes 1 dic · Empuje · 3 ejercicios" (+ " · 10 min de cardio").
  // - Cardio: "Lunes 1 dic · 30 min" (sin tiempo apuntado: "2 máquinas").
  function listSubtitle(workout) {
    const split = catalogInfo.splitLabel(workout.split);
    const parts = [formatDate(workout.date)];
    if (split && split !== workoutTitle(workout)) parts.push(split);
    const blocks = workout.exercises.filter(ex => ex.cardio).length;
    const minutes = cardioMinutes(workout);
    const strength = workout.exercises.length - blocks;
    if (workout.split === catalogInfo.CARDIO && strength === 0) {
      parts.push(minutes ? minutes + ' min'
        : blocks === 0 ? 'Sin máquinas' : blocks === 1 ? '1 máquina' : blocks + ' máquinas');
    } else {
      parts.push(exerciseCountText(workout));
      if (minutes) parts.push(minutes + ' min de cardio');
    }
    return parts.join(' · ');
  }

  // Comprueba la división y limpia la lista de músculos.
  function cleanSplit(split, muscles) {
    const code = split || 'custom';
    if (!catalogInfo.splitLabel(code)) throw new Error('División no válida.');
    return { split: code, muscles: catalogInfo.sortMuscles(muscles || []) };
  }

  async function listWorkouts() {
    return storage.getAllWorkouts();
  }

  // Portada: tocar una división abre el entreno de hoy de esa división.
  // Si ya hay uno de hoy de esa división sin nada apuntado (vacío o
  // preparado con ejercicios vacíos), se usa ese; si no, se crea.
  async function startToday(split) {
    const today = todayISO();
    const list = await storage.getAllWorkouts();
    const empty = list.find(w => w.date === today && w.split === split && !workoutHasData(w));
    if (empty) return empty;
    return createWorkout({ date: today, split, muscles: catalogInfo.splitMuscles(split) });
  }

  // El entreno de hoy de esa división que ya tiene algo apuntado, o null.
  async function startedToday(split) {
    const today = todayISO();
    return (await listWorkouts()).find(w => w.date === today && w.split === split && workoutHasData(w)) || null;
  }

  // Resumen para "Terminar entreno": { title, sets, kg (kilos movidos: peso ×
  // repeticiones, los dos lados), cardioSeconds, pending (series y máquinas
  // sin hacer), records }. records: como checkRecord, uno por ejercicio,
  // comparado con los demás entrenos.
  async function finishSummary(id) {
    const [all, catalog] = await Promise.all([storage.getAllWorkouts(), storage.getCatalog()]);
    const workout = all.find(w => w.id === id);
    const others = all.filter(w => w.id !== id);
    let sets = 0, kg = 0, pending = 0;
    const records = [], seen = new Set();
    for (const ex of workout.exercises) {
      const entry = catalog.find(c => c.id === ex.exerciseId);
      if (ex.cardio) {
        if (!(ex.cardio.seconds > 0)) pending++;
        else if (!seen.has(ex.exerciseId)) records.push(await checkCardioRecord(id, ex.id));
        seen.add(ex.exerciseId);
        continue;
      }
      const done = countedSets(ex);
      sets += done.length;
      pending += ex.sets.length - done.length;
      if (!isBodyweight(entry) && !isTimed(entry)) {
        done.forEach(s => { kg += (s.kg || 0) * s.reps * (entry && entry.perSide ? 2 : 1); });
      }
      if (seen.has(ex.exerciseId)) continue;
      seen.add(ex.exerciseId);
      const same = e => e.exerciseId === ex.exerciseId;
      const counts = measuredSet(entry);
      records.push(bestOf(entry,
        workout.exercises.filter(same).flatMap(countedSets).filter(counts),
        others.flatMap(w => w.exercises.filter(same)).flatMap(countedSets).filter(counts)));
    }
    return {
      title: workoutTitle(workout), sets, kg, cardioSeconds: cardioSeconds(workout),
      pending, records: records.filter(Boolean)
    };
  }

  // El récord de "mine" (series de un entreno) frente a "others" (las de los
  // demás), con la misma forma que checkRecord; null si no lo hay o si es la
  // primera vez que se hace el ejercicio.
  function bestOf(entry, mine, others) {
    if (!mine.length || !others.length) return null;
    const top = (list, value) => list.reduce((a, b) => (value(b) > value(a) ? b : a));
    const beats = (type, value) => {
      const set = top(mine, value);
      return value(set) > value(top(others, value)) ? {
        type, name: entry ? entry.name : '', kg: set.kg || 0, reps: set.reps,
        seconds: set.seconds || 0, perSide: Boolean(entry && entry.perSide)
      } : null;
    };
    const byKg = s => s.kg || 0, byReps = s => s.reps;
    if (isTimed(entry)) return beats('hold', s => s.seconds);
    if (isBodyweight(entry)) return beats('ballast', byKg) || beats('reps', byReps);
    if (![...mine, ...others].some(s => s.kg > 0)) return beats('reps', byReps);
    return beats('weight', byKg) || beats('set', s => (s.kg > 0 ? strength(s) : 0));
  }

  // Días que van de una fecha (AAAA-MM-DD) a hoy.
  function daysAgo(iso) {
    const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
    return Math.round((toDate(todayISO()) - toDate(iso)) / 86400000);
  }

  // "Hoy", "Ayer", "Hace 3 días", "Hace 2 semanas", "Hace 3 meses".
  function agoText(iso) {
    const days = daysAgo(iso);
    if (days < 0) return '';
    if (days === 0) return 'Hoy';
    if (days === 1) return 'Ayer';
    if (days < 14) return 'Hace ' + days + ' días';
    if (days < 60) return 'Hace ' + Math.floor(days / 7) + ' semanas';
    return 'Hace ' + Math.floor(days / 30) + ' meses';
  }

  // Cuándo se entrenó por última vez cada división (solo entrenos con algo
  // apuntado y con fecha de hoy o anterior). { push: "Hace 3 días", ... }
  function lastTrainedBySplit(list) {
    const result = {};
    list.forEach(w => {
      if (!workoutHasData(w) || daysAgo(w.date) < 0) return;
      if (!result[w.split] || w.date > result[w.split]) result[w.split] = w.date;
    });
    Object.keys(result).forEach(code => { result[code] = agoText(result[code]); });
    return result;
  }

  // split: código de la división; muscles: músculos elegidos (códigos).
  // Sin división, el entreno es "Personalizado".
  async function createWorkout({ date, name, notes, split, muscles }) {
    if (!date) throw new Error('Pon una fecha para el entreno.');
    if (!split) throw new Error('Elige una división.');
    return storage.saveWorkout({
      date,
      name: (name || '').trim(),
      notes: (notes || '').trim(),
      ...cleanSplit(split, muscles),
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
      const result = await change(workout);
      await storage.saveWorkout(workout);
      return result;
    });
    queue = job.catch(() => {});
    return job;
  }

  // Crea un entreno NUEVO con fecha de hoy, el mismo nombre, la misma
  // división y músculos, y los mismos ejercicios y series. Las notas no se
  // copian (son de aquel día). El original no se toca. Devuelve el entreno nuevo.
  async function repeatWorkout(id) {
    const original = await getWorkout(id);
    const newIds = new Map();
    const copy = {
      date: todayISO(),
      name: original.name,
      notes: '',
      split: original.split,
      muscles: original.muscles,
      exercises: original.exercises.map(ex => {
        // Pesas: las series, como sugeridas (en gris y sin ✓) hasta que se toquen.
        const real = ex.sets.filter(s => !s.suggested);
        const copy = { exerciseId: ex.exerciseId, name: ex.name, sets: real.length
          ? real.map(s => ({ reps: s.reps, kg: s.kg, seconds: s.seconds, suggested: true }))
          : [{ reps: 0, kg: 0 }] };
        // Cardio: los mismos números, sin el ✓.
        if (ex.cardio) {
          const { done, ...values } = ex.cardio;
          copy.cardio = values;
        }
        // Objetivo de la rutina (para ver "Objetivo: 3 × 8–12" y la progresión).
        if (ex.target) copy.target = ex.target;
        // Superseries: las mismas parejas, con un código nuevo.
        if (ex.superset) {
          if (!newIds.has(ex.superset.id)) newIds.set(ex.superset.id, newSupersetId());
          copy.superset = { id: newIds.get(ex.superset.id), order: ex.superset.order };
        }
        return copy;
      })
    };
    fixSupersets(copy);
    return storage.saveWorkout(copy);
  }

  // Músculos que ya tienen algún ejercicio en este entreno (según el catálogo).
  function musclesWithExercises(workout, catalog) {
    const muscleOf = new Map(catalog.map(entry => [entry.id, entry.muscle]));
    return catalogInfo.sortMuscles([...new Set(workout.exercises.map(ex => muscleOf.get(ex.exerciseId)))]);
  }

  // Lo que necesita la pantalla "Editar entreno": el entreno, con sus músculos
  // elegidos, y qué músculos no se pueden desmarcar porque tienen ejercicios.
  async function getWorkoutForm(id) {
    const workout = await getWorkout(id);
    const locked = musclesWithExercises(workout, await storage.getCatalog());
    workout.muscles = catalogInfo.sortMuscles([...new Set([...workout.muscles, ...locked])]);
    return { workout, lockedMuscles: locked };
  }

  // Cambia fecha, nombre, notas, división y músculos (los ejercicios no se tocan).
  // Un músculo con ejercicios nunca se quita, aunque llegue desmarcado.
  function updateWorkoutInfo(id, { date, name, notes, split, muscles }) {
    if (!date) return Promise.reject(new Error('Pon una fecha para el entreno.'));
    let chosen;
    try { chosen = cleanSplit(split, muscles); } catch (err) { return Promise.reject(err); }
    return changeWorkout(id, async w => {
      const locked = musclesWithExercises(w, await storage.getCatalog());
      w.date = date;
      w.name = (name || '').trim();
      w.notes = (notes || '').trim();
      w.split = chosen.split;
      w.muscles = catalogInfo.sortMuscles([...new Set([...chosen.muscles, ...locked])]);
    });
  }

  function deleteWorkout(id) {
    const job = queue.then(() => storage.deleteWorkout(id));
    queue = job.catch(() => {});
    return job;
  }

  // ---------- Ejercicios y máquinas vacíos ----------
  // Un ejercicio o máquina "vacío" es uno añadido sin nada apuntado (p. ej.
  // al preparar el entreno antes de ir al gimnasio). Mientras está vacío no
  // cuenta en "Tus ejercicios", "Tus máquinas", "Última vez" ni "Últimos
  // entrenos". Se queda en el entreno mientras sea de hoy; a partir del día
  // siguiente se borra solo al abrir la app (cleanOldEmpty).

  // ¿Tiene algo apuntado un bloque de cardio? (tiempo, distancia, nivel...)
  function cardioHasData(cardio) {
    return Boolean(cardio) && Object.keys(cardio).some(key => key !== 'done' && cardio[key] > 0);
  }

  // ¿Tiene algo apuntado un ejercicio del entreno? Pesas: alguna serie con
  // repeticiones, segundos o peso (las sugeridas sin tocar no cuentan).
  // Cardio: algún dato.
  function exerciseHasData(ex) {
    if (ex.cardio) return cardioHasData(ex.cardio);
    return ex.sets.some(s => !s.suggested && (setHasWork(s) || s.kg > 0));
  }

  // Avance de un entreno: series con ✓ y máquinas con ✓ Hecho, del total que
  // hay (también las sugeridas en gris). Devuelve { part (0 a 1), complete,
  // text: "5 de 12 series · 1 de 2 máquinas" } o null si no hay nada que contar.
  function workoutProgress(exercises) {
    const sets = exercises.filter(ex => !ex.cardio).flatMap(ex => ex.sets);
    const machines = exercises.filter(ex => ex.cardio);
    const total = sets.length + machines.length;
    if (total === 0) return null;
    const setsDone = sets.filter(s => s.done).length;
    const machinesDone = machines.filter(ex => ex.cardio.done).length;
    // "¡Entreno completo!" solo si hay un objetivo de rutina: añadiendo las
    // series una a una no se sabe si ya se ha terminado.
    const complete = setsDone + machinesDone === total && exercises.some(ex => ex.target);
    const count = [
      sets.length ? setsDone + ' de ' + sets.length + (sets.length === 1 ? ' serie' : ' series') : '',
      machines.length ? machinesDone + ' de ' + machines.length + (machines.length === 1 ? ' máquina' : ' máquinas') : ''
    ].filter(Boolean);
    // Completo y con pesas y cardio: sin las cuentas, que no caben en una línea.
    const text = !complete ? count.join(' · ')
      : '✓ ¡Entreno completo!' + (count.length === 1 ? ' ' + count[0] : '');
    return { part: (setsDone + machinesDone) / total, complete, text };
  }

  // ¿Tiene algo apuntado el entreno?
  function workoutHasData(workout) {
    return workout.exercises.some(exerciseHasData);
  }

  // Al salir de un entreno DENTRO de la app: si no tiene ningún ejercicio
  // (ni siquiera vacíos), se borra. Los ejercicios vacíos se quedan (pueden
  // ser el entreno preparado de hoy). Devuelve true si lo ha borrado.
  function deleteIfEmpty(id) {
    const job = queue.then(async () => {
      const workout = await storage.getWorkout(id);
      if (!workout || workout.exercises.length > 0) return false;
      await storage.deleteWorkout(id);
      return true;
    });
    queue = job.catch(() => {});
    return job;
  }

  // Al abrir la app: en los entrenos de días anteriores (no en los de hoy ni
  // en los de días que aún no han llegado), quita los ejercicios y máquinas
  // que siguen vacíos; si un entreno se queda sin nada, lo borra.
  // Devuelve { removedExercises, deletedWorkouts }.
  function cleanOldEmpty() {
    const job = queue.then(async () => {
      const today = todayISO();
      let removedExercises = 0, deletedWorkouts = 0;
      for (const workout of await storage.getAllWorkouts()) {
        if (workout.date >= today) continue;
        // Uno con alguna serie con ✓ se hizo de verdad: no se quita aunque no tenga números.
        const kept = workout.exercises.filter(ex => exerciseHasData(ex) || ex.sets.some(s => s.done));
        // Las series sugeridas que no se tocaron se quitan (sin aviso).
        let leftovers = false;
        kept.forEach(ex => {
          const real = ex.sets.filter(s => !s.suggested);
          if (real.length !== ex.sets.length) { ex.sets = real; leftovers = true; }
        });
        if (kept.length === workout.exercises.length && kept.length > 0) {
          if (leftovers) await storage.saveWorkout(workout);
          continue;
        }
        removedExercises += workout.exercises.length - kept.length;
        if (kept.length === 0) {
          await storage.deleteWorkout(workout.id);
          deletedWorkouts++;
        } else {
          workout.exercises = kept;
          fixSupersets(workout);
          await storage.saveWorkout(workout);
        }
      }
      return { removedExercises, deletedWorkouts };
    });
    queue = job.catch(() => {});
    return job;
  }

  // Borra varios entrenos de una vez. Devuelve cuántos se han borrado.
  function deleteWorkouts(ids) {
    const job = queue.then(() => storage.deleteWorkouts(ids));
    queue = job.catch(() => {});
    return job;
  }

  function findExercise(workout, exerciseId) {
    const ex = workout.exercises.find(e => e.id === exerciseId);
    if (!ex) throw new Error('No se encuentra ese ejercicio.');
    return ex;
  }

  // Convierte lo escrito ("62,5", "8", "") en un número válido (0 si no lo es).
  // (Las casillas de peso se muestran con units.display, en kg o lb.)
  function parseNumber(raw, { integer = false } = {}) {
    let n = Number(String(raw).trim().replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) n = 0;
    return integer ? Math.round(n) : Math.round(n * 100) / 100;
  }

  // ---------- Cómo se mide un ejercicio ----------
  // Por repeticiones (lo normal), por tiempo (measure "time": Plancha) y,
  // en los dos casos, por lado (perSide: Zancadas). Los de peso corporal
  // (equipo "Peso corporal") apuntan el peso como lastre opcional.

  const MAX_SET_SECONDS = 3600;   // una serie por tiempo: 1 hora como mucho

  const isTimed = entry => Boolean(entry) && entry.measure === 'time';
  const isBodyweight = entry => Boolean(entry) && entry.equipment === 'bodyweight';

  // ¿Tiene la serie algo hecho? (repeticiones o segundos). Una serie sugerida
  // (copiada de la última vez, en gris) no cuenta hasta que se toca.
  const setHasWork = s => !s.suggested && (s.reps > 0 || s.seconds > 0);

  // Segundos en texto: "45 s", "2 min", "1 min 30 s".
  function secondsText(total) {
    const min = Math.floor(total / 60), sec = Math.round(total % 60);
    if (min === 0) return sec + ' s';
    return sec ? min + ' min ' + sec + ' s' : min + ' min';
  }

  // Segundos en la casilla: 90 -> "1:30"; 45 -> "45"; 0 -> "".
  function secondsInput(total) {
    if (!total) return '';
    const min = Math.floor(total / 60), sec = total % 60;
    return min ? min + ':' + String(sec).padStart(2, '0') : String(sec);
  }

  // Lo escrito en la casilla de segundos: "45" (segundos) o "1:30"
  // (minutos y segundos).
  function parseSeconds(raw) {
    const text = String(raw).trim();
    // "1:30", "1:5" o, con coma o punto, solo con dos cifras: "1,30", "1.30".
    const clock = text.match(/^(\d+)(?::(\d{1,2})|[.,](\d{2}))$/);
    if (clock) return Number(clock[1]) * 60 + Math.min(59, Number(clock[2] || clock[3]));
    return parseNumber(text, { integer: true });
  }

  // Mira lo escrito en una casilla de una serie antes de guardarlo:
  // { valid: false } si no es un número ("6O", "-5"); warning: pregunta para
  // "¿Seguro?" si es mucho más de lo normal. Vacía vale (es 0).
  const MAX_NORMAL_REPS = 100, MAX_NORMAL_KG = 500;
  function checkSetInput(field, raw) {
    const text = String(raw).trim();
    const valid = text === '' || /^\d+([.,]\d*)?$/.test(text) || (field === 'seconds' && /^\d+:\d{1,2}$/.test(text));
    let warning = null;
    if (valid && field === 'reps' && parseNumber(text) > MAX_NORMAL_REPS) {
      warning = 'Has puesto ' + text + ' repeticiones en una serie. Es más de lo normal. ¿Lo guardas así?';
    } else if (valid && field === 'kg' && units.toKg(parseNumber(text)) > MAX_NORMAL_KG) {
      warning = 'Has puesto ' + text + ' ' + units.get() + '. Es más de lo normal. ¿Lo guardas así?';
    }
    return { valid, warning };
  }

  // Una serie en texto, según cómo se mide el ejercicio (entry del catálogo):
  // "8 × 60 kg", "8 reps", "10 por lado con 20 kg", "12 reps por lado",
  // "8 reps + 10 kg de lastre", "45 s", "45 s por lado", "1 min con 10 kg".
  function setText(set, entry) {
    const side = entry && entry.perSide ? ' por lado' : '';
    const kg = set.kg > 0 ? units.format(set.kg) : '';
    if (isTimed(entry)) return secondsText(set.seconds || 0) + side + (kg ? ' con ' + kg : '');
    if (!kg) return set.reps + ' reps' + side;
    if (isBodyweight(entry)) return set.reps + ' reps' + side + ' + ' + kg + ' de lastre';
    return side ? set.reps + side + ' con ' + kg : set.reps + ' × ' + kg;
  }

  // Número para mostrar: 62.5 -> "62,5"; 0 -> "" (casilla vacía)
  function displayNumber(n) {
    return n ? String(n).replace('.', ',') : '';
  }

  // Añade un músculo a la lista de músculos del entreno (si no estaba).
  function withMuscle(w, muscle) {
    if (muscle && !w.muscles.includes(muscle)) w.muscles = catalogInfo.sortMuscles([...w.muscles, muscle]);
  }

  // Añade un ejercicio al entreno, dentro del músculo "muscle" (null = "Sin
  // músculo"; CARDIO = la sección "Cardio").
  // Si el nombre ya está en el catálogo (aunque cambien mayúsculas o tildes),
  // se usa ese; si no, se crea.
  // - Ejercicio nuevo que es un recomendado (library.js): se crea ya con su
  //   músculo, parte y equipo, o como máquina de cardio ("prefilled"). Solo
  //   por el nombre exacto: "Bicicleta" sigue siendo de Abdominales.
  // - Ejercicio nuevo o sin músculo: toma el músculo donde se añade.
  // - Ejercicio nuevo escrito en "Cardio" que no es un recomendado: "Otra
  //   máquina de cardio" con ese nombre.
  // - Ejercicio que en el catálogo es de otro músculo (o de cardio): va a su
  //   sección (el músculo se añade al entreno si no estaba) y "moved" lo indica.
  // Devuelve { exerciseId, created, prefilled, name, muscle, moved }
  // (muscle: la sección donde ha ido, CARDIO para el cardio).
  function addExercise(workoutId, name, muscle = null) {
    const CARDIO = catalogInfo.CARDIO;
    const clean = (name || '').replace(/\s+/g, ' ').trim();
    if (!clean) return Promise.reject(new Error(muscle === CARDIO ? 'Escribe el nombre de la máquina.' : 'Escribe el nombre del ejercicio.'));
    if (muscle && muscle !== CARDIO && !catalogInfo.muscleLabel(muscle)) return Promise.reject(new Error('Músculo no válido.'));
    return changeWorkout(workoutId, async w => {
      const { entry, created, recommended } = await prepareCatalogEntry(clean, muscle);

      let placed;
      if (entry.cardio) {
        placed = CARDIO;
        w.exercises.push({ exerciseId: entry.id, name: entry.name, sets: [], cardio: {} });
      } else {
        placed = entry.muscle || null;
        withMuscle(w, placed);
        w.exercises.push({ exerciseId: entry.id, name: entry.name, sets: await suggestedSets(w, entry.id) });
      }
      return {
        exerciseId: entry.id, created, prefilled: Boolean(recommended) || Boolean(entry.cardio),
        name: entry.name, muscle: placed, moved: Boolean(placed && placed !== muscle)
      };
    });
  }

  // Series para un ejercicio que se añade: las de la última vez (antes de
  // este entreno), como sugeridas: en gris, sin ✓ y sin contar hasta que se
  // toquen. Si nunca se ha hecho, una serie vacía.
  async function suggestedSets(workout, exerciseId) {
    const earlier = (await storage.getAllWorkouts())
      .filter(x => x.id !== workout.id && isBefore(x, workout))
      .sort((a, b) => (isBefore(a, b) ? 1 : -1));
    const found = findLastTime(earlier, exerciseId);
    const sets = found && found.sets ? found.sets.filter(setHasWork) : [];
    return sets.length
      ? sets.map(s => ({ reps: s.reps || 0, kg: s.kg || 0, seconds: s.seconds || 0, suggested: true }))
      : [{ reps: 0, kg: 0 }];
  }

  // El ejercicio del catálogo para un nombre escrito o elegido (lo crea si
  // no existe). Si coincide con uno de la lista (sin mirar mayúsculas ni
  // tildes), con el nombre de la lista: "elíptica" → "Elíptica". Uno nuevo
  // que es un recomendado se crea con su músculo, parte y equipo; uno nuevo
  // escrito en "Cardio", como "otra máquina"; uno sin músculo toma "muscle".
  // Si estaba escondido de "Tus ejercicios", vuelve.
  // Devuelve { entry, created, recommended }.
  async function prepareCatalogEntry(name, muscle = null) {
    const CARDIO = catalogInfo.CARDIO;
    const clean = (name || '').replace(/\s+/g, ' ').trim();
    const listed = library.findRecommended(clean);
    let { entry, created } = await storage.findOrCreateCatalogExercise(listed ? listed.name : clean);
    const recommended = created ? listed : null;
    if (recommended && recommended.cardio) {
      entry = await storage.updateCatalogExercise(entry.id, { cardio: recommended.cardio });
    } else if (recommended) {
      entry = await storage.updateCatalogExercise(entry.id, {
        muscle: recommended.muscle, musclePart: recommended.part, equipment: recommended.equipment,
        measure: recommended.measure || 'reps', perSide: recommended.perSide === true
      });
    } else if (created && muscle === CARDIO) {
      entry = await storage.updateCatalogExercise(entry.id, { cardio: catalogInfo.OTHER_MACHINE });
    }
    if (muscle && muscle !== CARDIO && !entry.muscle && !entry.cardio) {
      entry = await storage.updateCatalogExercise(entry.id, { muscle, musclePart: null });
    }
    if (entry.hidden) entry = await storage.updateCatalogExercise(entry.id, { hidden: false });
    return { entry, created, recommended };
  }

  // ---------- Entreno de un día de rutina ("Hoy toca") ----------

  // Abre el entreno de hoy de ese día de la rutina; si aún no existe, lo
  // crea con la división del día y sus ejercicios, en el orden de la
  // rutina, cada uno con su objetivo (target) y tantas series como pida:
  // en gris, con los números de la última vez (si la última vez hubo menos,
  // se repite la última; si nunca, vacías). Devuelve el entreno.
  function startRoutineDay(routine, day) {
    const job = queue.then(async () => {
      const today = todayISO();
      const existing = (await storage.getAllWorkouts()).find(w => w.date === today
        && w.routineDay && w.routineDay.routineId === routine.id && w.routineDay.dayId === day.id);
      if (existing) return existing;
      if (!day.split) throw new Error('Elige antes qué entrenas ese día.');
      const w = await createWorkout({ date: today, split: day.split, muscles: catalogInfo.splitMuscles(day.split) });
      w.routineDay = { routineId: routine.id, dayId: day.id };
      const catalog = await storage.getCatalog();
      for (const item of day.exercises) {
        let entry = item.exerciseId && catalog.find(c => c.id === item.exerciseId);
        if (!entry) entry = (await prepareCatalogEntry(item.name, null)).entry;
        if (entry.hidden) entry = await storage.updateCatalogExercise(entry.id, { hidden: false });
        if (entry.cardio) {
          w.exercises.push({ exerciseId: entry.id, name: entry.name, sets: [], cardio: {}, target: { sets: 0, min: item.min, max: item.max } });
          continue;
        }
        withMuscle(w, entry.muscle || null);
        const count = Math.max(1, item.sets);
        let sets = await suggestedSets(w, entry.id);
        const last = sets[sets.length - 1];
        sets = sets.slice(0, count);
        while (sets.length < count) sets.push({ ...last });
        w.exercises.push({ exerciseId: entry.id, name: entry.name, sets, target: { sets: item.sets, min: item.min, max: item.max } });
      }
      return storage.saveWorkout(w);
    });
    queue = job.catch(() => {});
    return job;
  }

  // Progresión: "Subir a 42,5 kg" pone ese peso en las series en gris y en
  // las vacías del ejercicio (las que ya son tuyas no se tocan).
  function setSuggestedWeight(workoutId, exerciseId, kg) {
    return changeWorkout(workoutId, w => {
      const ex = findExercise(w, exerciseId);
      // Al subir de peso, las repeticiones vuelven al mínimo del objetivo
      // (doble progresión: 2 × 15 con 20 kg → 2 × 10 con 22 kg).
      const minReps = ex.target && ex.target.min > 0 ? ex.target.min : null;
      ex.sets.forEach(set => {
        if (!(set.suggested || (!set.done && !(set.reps > 0) && !(set.seconds > 0)))) return;
        set.kg = kg;
        if (minReps && !(set.seconds > 0)) set.reps = minReps;
      });
      delete ex.progressionKept;
    });
  }

  // Progresión: "Seguir con 40 kg" (hoy no se propone más en este ejercicio).
  function keepWeight(workoutId, exerciseId) {
    return changeWorkout(workoutId, w => {
      findExercise(w, exerciseId).progressionKept = true;
    });
  }

  // ---------- Cardio: lo que se apunta en cada bloque ----------

  // Convierte lo escrito en una casilla de cardio en el número que se guarda.
  // field: "time" (raw = { min, sec }; se guarda en segundos) o uno de
  // catalog.CARDIO_FIELDS (distancia en km y velocidad en km/h, aunque se
  // escriban en millas o mph).
  function parseCardio(field, raw) {
    if (field === 'time') {
      const min = parseNumber(raw.min, { integer: true });
      const sec = parseNumber(raw.sec, { integer: true });
      return min * 60 + sec;
    }
    const info = catalogInfo.CARDIO_FIELDS[field];
    if (!info) throw new Error('Dato de cardio no válido.');
    const typed = parseNumber(raw, { integer: Boolean(info.integer) });
    return info.unit ? units.toKm(typed) : typed;
  }

  // Número guardado → texto para la casilla ("3,2"; vacío si es 0).
  // Para "time" devuelve { min, sec } ("25" y "00"; vacíos si no hay tiempo).
  function cardioDisplay(field, value) {
    if (field === 'time') {
      const s = Number(value) || 0;
      return s ? { min: String(Math.floor(s / 60)), sec: String(s % 60).padStart(2, '0') } : { min: '', sec: '' };
    }
    const info = catalogInfo.CARDIO_FIELDS[field];
    return displayNumber(info && info.unit ? units.fromKm(value || 0) : value);
  }

  // Unidad de una casilla: "km", "mi", "km/h", "mph", "%", "kcal", "ppm" o "".
  function cardioUnit(field) {
    const info = catalogInfo.CARDIO_FIELDS[field] || {};
    if (info.unit === 'distance') return units.distanceUnit();
    if (info.unit === 'speed') return units.speedUnit();
    return info.suffix || '';
  }

  // Tiempo en texto: 1500 → "25 min"; 1530 → "25 min 30 s"; 45 → "45 s".
  function timeText(seconds) {
    const min = Math.floor(seconds / 60), sec = seconds % 60;
    if (!min) return sec + ' s';
    return sec ? min + ' min ' + sec + ' s' : min + ' min';
  }

  // Un dato en texto: "3,2 km", "8,5 km/h", "2 %", "nivel 8", "120 pisos"...
  function cardioValueText(field, value) {
    if (field === 'time') return timeText(value);
    if (field === 'level') return 'nivel ' + displayNumber(value);
    if (field === 'floors') return displayNumber(value) + ' pisos';
    if (field === 'steps') return displayNumber(value) + ' pasos';
    return cardioDisplay(field, value) + ' ' + cardioUnit(field);
  }

  // ¿Es un número imposible? Devuelve el texto de la pregunta "¿Seguro?"
  // o null si es normal. (Así un error al escribir no se queda como récord.)
  function cardioWarning(field, value) {
    if (!(value > 0)) return null;
    let max, min, label;
    if (field === 'time') {
      max = catalogInfo.CARDIO_MAX_SECONDS;
      label = 'Tiempo';
    } else {
      const info = catalogInfo.CARDIO_FIELDS[field];
      if (!info) return null;
      ({ max, min, label } = info);
    }
    const typed = label + ': ' + cardioValueText(field, value);
    if (max && value > max) {
      return 'Has puesto «' + typed + '». Es más de lo normal (lo habitual es hasta '
        + cardioValueText(field, max) + '). ¿Lo guardas así?';
    }
    if (min && value < min) {
      return 'Has puesto «' + typed + '». Es menos de lo normal (lo habitual es desde '
        + cardioValueText(field, min) + '). ¿Lo guardas así?';
    }
    return null;
  }

  // Guarda un dato de un bloque de cardio (value ya convertido con
  // parseCardio; 0 = vacío). Devuelve el número guardado.
  function updateCardio(workoutId, exerciseId, field, value) {
    const key = field === 'time' ? 'seconds' : field;
    return changeWorkout(workoutId, w => {
      const ex = findExercise(w, exerciseId);
      ex.cardio = ex.cardio || {};
      if (value > 0) ex.cardio[key] = value;
      else delete ex.cardio[key];
      // Sin tiempo no puede estar hecho.
      if (!ex.cardio.seconds) delete ex.cardio.done;
      return value > 0 ? value : 0;
    });
  }

  // Un bloque en texto: "25 min · 3,2 km · 8,5 km/h · 2 % · 250 kcal · 140 ppm".
  // Solo lo apuntado, en el orden de las casillas de su máquina.
  function cardioText(cardio, machineCode) {
    const parts = cardio.seconds ? [timeText(cardio.seconds)] : [];
    catalogInfo.cardioFields(machineCode).forEach(field => {
      if (cardio[field] > 0) parts.push(cardioValueText(field, cardio[field]));
    });
    return parts.join(' · ');
  }

  // Nombres mal escritos: los ejercicios y máquinas del catálogo cuyo nombre
  // coincide con uno de la lista (sin mirar mayúsculas ni tildes) pero está
  // escrito distinto ("elíptica") pasan a llamarse como en la lista, también
  // en todos sus entrenos. Se hace al abrir la app y al importar una copia.
  // Devuelve cuántos nombres se han arreglado.
  async function fixNames() {
    let fixed = 0;
    const gone = new Set();   // ejercicios ya juntados con otro (ya no existen)
    for (const entry of await storage.getCatalog()) {
      if (gone.has(entry.id)) continue;
      const listed = library.findRecommended(entry.name);
      if (listed && listed.name !== entry.name) {
        (await storage.getCatalog())
          .filter(x => x.id !== entry.id && nameKey(x.name) === nameKey(listed.name))
          .forEach(x => gone.add(x.id));
      }
      if (listed && listed.name !== entry.name) {
        await storage.renameCatalogExercise(entry.id, listed.name);
        fixed++;
      }
    }
    return fixed;
  }

  // "Nota de la máquina" de un ejercicio del catálogo ("" la borra).
  // Devuelve la nota guardada.
  async function saveNote(catalogId, text) {
    const entry = await storage.updateCatalogExercise(catalogId, { note: text });
    return entry.note || '';
  }

  // Tras cambiar el músculo de un ejercicio en el catálogo: que ese músculo
  // esté también entre los del entreno.
  function addMuscle(workoutId, muscle) {
    return changeWorkout(workoutId, w => { withMuscle(w, muscle); });
  }

  // ---------- Historial: "la última vez" y sugerencias ----------

  // ¿El entreno "a" es anterior al entreno "b"?
  function isBefore(a, b) {
    if (a.date !== b.date) return a.date < b.date;
    return a.createdAt < b.createdAt;
  }

  // Busca la última vez que se hizo un ejercicio (con alguna serie apuntada)
  // dentro de una lista de entrenos ordenada del más nuevo al más antiguo.
  // Cardio: los bloques de esa máquina con algo apuntado ({ date, blocks }).
  function findLastTime(workoutsNewestFirst, exerciseId) {
    for (const w of workoutsNewestFirst) {
      const mine = w.exercises.filter(e => e.exerciseId === exerciseId);
      const blocks = mine.filter(e => cardioHasData(e.cardio)).map(e => e.cardio);
      if (blocks.length) return { date: w.date, blocks };
      const ex = mine.find(e => e.sets.some(setHasWork));
      if (ex) return { date: w.date, sets: ex.sets };
    }
    return null;
  }

  // Series en texto: "3 series: 8 × 60 kg" o "8 × 60 kg, 6 × 62,5 kg"
  // (en libras si el perfil está en libras). entry: el ejercicio del
  // catálogo, para saber cómo se mide (ver setText).
  function formatSets(sets, entry) {
    const valid = sets.filter(s => setHasWork(s) && (isTimed(entry) ? s.seconds > 0 : s.reps > 0));
    if (valid.length === 0) return '';
    const one = s => setText(s, entry);
    const allSame = valid.every(s => one(s) === one(valid[0]));
    if (allSame && valid.length > 1) return valid.length + ' series: ' + one(valid[0]);
    return valid.map(one).join(', ');
  }

  // entry: el ejercicio del catálogo (o null). Si es cardio, sus bloques
  // ("25 min · 3 km / 10 min"); si no, sus series.
  function lastTimeView(found, entry) {
    if (!found) return null;
    const text = found.blocks
      ? found.blocks.map(b => cardioText(b, entry && entry.cardio)).join(' / ')
      : formatSets(found.sets, entry);
    if (!text) return null;
    return { dateText: formatDate(found.date), shortDate: shortDate(found.date), setsText: text };
  }

  // Todo lo que necesita la pantalla de un entreno:
  // - workout: el entreno
  // - lastTimes: para cada ejercicio del entreno, lo que se hizo la vez anterior
  // - details: músculo y equipo de cada ejercicio, según su id en el catálogo
  // - suggestions: ejercicios del catálogo para añadir (los más usados recientemente primero)
  // Datos de la pantalla "Ver ejercicio" (abierta desde un entreno).
  // Músculos (principal y secundarios), de Recomendados si el ejercicio está
  // allí; si es un ejercicio propio, el músculo y el equipo que le puso el
  // usuario. Consejos, equipo necesario y vídeo, de guide.js.
  // Devuelve { name, muscle, part, secondary, equipmentText, tips, media,
  //   inWorkout, muscleForAdd }.
  // workoutId null: desde "Progreso", sin ningún entreno al que añadirlo.
  async function getExerciseView(workoutId, name) {
    const workout = workoutId ? await getWorkout(workoutId) : null;
    const isIn = entry => !workout || (Boolean(entry) && workout.exercises.some(ex => ex.exerciseId === entry.id));
    const catalog = await storage.getCatalog();
    const key = nameKey(name);
    const entry = catalog.find(x => nameKey(x.name) === key) || null;
    const rec = library.findRecommended(name);
    const guide = window.GymApp.guide.guideFor(name);
    if (!entry && !rec) {
      const err = new Error('No se encuentra ese ejercicio.');
      err.code = 'not-found';
      throw err;
    }

    // Máquina de cardio: sin músculos, equipo ni consejos; lo que se apunta.
    const machine = entry ? entry.cardio : rec.cardio;
    if (machine) {
      const fields = catalogInfo.cardioFields(machine).map(f => catalogInfo.CARDIO_FIELDS[f].label.toLowerCase());
      return {
        name: entry ? entry.name : rec.name,
        cardio: machine,
        cardioFieldsText: ['Tiempo', ...fields].join(', ').replace(/, ([^,]*)$/, ' y $1'),
        muscle: null, part: null, secondary: [], equipmentText: '', tips: [], media: null,
        inWorkout: isIn(entry),
        muscleForAdd: catalogInfo.CARDIO,
        progress: entry ? cardioProgressOf(await storage.getAllWorkouts(), entry.id) : null
      };
    }

    // Principal: el de Recomendados (revisado a mano) si el ejercicio está
    // allí; si es un ejercicio propio, el que el usuario le puso.
    const muscle = rec ? rec.muscle : entry.muscle || null;
    const part = rec ? rec.part : entry.musclePart || null;
    const equipment = entry ? entry.equipment : rec.equipment;
    // Los secundarios no repiten lo que ya es el principal.
    const secondary = (rec ? rec.secondary : [])
      .filter(s => !(s.muscle === muscle && (!part || !s.part || s.part === part)));

    return {
      name: entry ? entry.name : rec.name,
      muscle,
      part,
      secondary,
      equipmentText: (guide && guide.equipment) || catalogInfo.equipmentLabel(equipment) || '',
      tips: guide ? guide.tips.slice() : [],
      media: guide ? guide.media : null,
      inWorkout: isIn(entry),
      // Sección donde se añade si se pulsa "+ Añadir a este entreno".
      muscleForAdd: muscle,
      // "Tu progreso": solo si ya está en el catálogo (si no, nunca se ha hecho).
      progress: entry ? progressOf(await storage.getAllWorkouts(), entry) : null
    };
  }

  // ---------- Progreso y récords de un ejercicio ----------

  // Series que cuentan de un ejercicio en un entreno: las marcadas con ✓;
  // si no hay ninguna marcada (p. ej. entrenos antiguos), todas las apuntadas.
  function countedSets(ex) {
    const valid = ex.sets.filter(setHasWork);
    const done = valid.filter(s => s.done);
    return done.length ? done : valid;
  }

  // Lo dura que es una serie, contando kilos y repeticiones juntos
  // (fórmula habitual: 80 kg × 8 equivale a más que 90 kg × 1).
  function strength(set) {
    return set.reps > 1 ? set.kg * (1 + set.reps / 30) : set.kg;
  }

  // 1RM estimado: el peso que se podría levantar una sola vez. Solo con
  // series de 1 a 12 repeticiones (con más, la fórmula se equivoca mucho);
  // con 1 repetición es el propio peso. null si la serie no vale.
  const ONE_RM_MAX_REPS = 12;
  function oneRepMax(set) {
    if (!(set.kg > 0) || !(set.reps >= 1) || set.reps > ONE_RM_MAX_REPS) return null;
    return set.reps === 1 ? set.kg : strength(set);
  }

  // ¿La serie "a" es mejor que "b" en peso? (a igual peso, más repeticiones)
  const heavier = (a, b) => a.kg > b.kg || (a.kg === b.kg && a.reps > b.reps);

  // ¿Cuenta esta serie para el progreso de un ejercicio que se mide así?
  // (por tiempo: con segundos; si no, con repeticiones)
  const measuredSet = entry => (isTimed(entry) ? s => s.seconds > 0 : s => s.reps > 0);

  // Progreso de un ejercicio del catálogo (entry) en todos los entrenos.
  // Devuelve { kind, byReps, points: [{ date, value }], records, oneRm }:
  // - kind: "time" (por tiempo: segundos), "reps" (peso corporal o nunca se
  //   ha apuntado peso: repeticiones) o "weight" (kilos). byReps = kind "reps".
  // - points: un punto por día, del más antiguo al más nuevo, con lo máximo
  //   de ese día (segundos, repeticiones o kilos).
  // - records, cada uno con la PRIMERA vez que se consiguió:
  //   "weight": { maxWeight, bestSet } ({ kg, reps, date });
  //   "reps": { maxReps, maxBallast } (maxBallast: más lastre, o null);
  //   "time": { maxTime } ({ seconds, kg, date }).
  // - oneRm: { points, record: { value, kg, reps, date } } con el 1RM
  //   estimado (oneRepMax), o null (no es de kilos o sin series de 1–12 reps).
  function progressOf(allWorkouts, entry) {
    const counts = measuredSet(entry);
    const sessions = [];   // [{ date, sets }] del más antiguo al más nuevo
    allWorkouts.slice().sort((a, b) => (isBefore(a, b) ? -1 : 1)).forEach(w => {
      const sets = w.exercises
        .filter(ex => ex.exerciseId === entry.id)
        .flatMap(countedSets)
        .filter(counts);
      if (sets.length) sessions.push({ date: w.date, sets });
    });

    const anyKg = sessions.some(s => s.sets.some(set => set.kg > 0));
    const kind = isTimed(entry) ? 'time' : (isBodyweight(entry) || !anyKg) ? 'reps' : 'weight';
    const value = set => (kind === 'time' ? set.seconds : kind === 'reps' ? set.reps : set.kg);

    const points = [];
    sessions.forEach(({ date, sets }) => {
      const best = Math.max(...sets.map(value));
      const last = points[points.length - 1];
      if (last && last.date === date) last.value = Math.max(last.value, best);
      else points.push({ date, value: best });
    });

    let first = null, second = null;   // los dos récords de cada tipo
    sessions.forEach(({ date, sets }) => sets.forEach(set => {
      const rec = { kg: set.kg, reps: set.reps, seconds: set.seconds || 0, date };
      if (kind === 'time') {
        if (!first || rec.seconds > first.seconds) first = rec;
      } else if (kind === 'reps') {
        if (!first || set.reps > first.reps) first = rec;
        if (set.kg > 0 && (!second || set.kg > second.kg)) second = rec;
      } else {
        if (!first || heavier(set, first)) first = rec;
        if (!second || strength(set) > strength(second)) second = rec;
      }
    }));
    const records = kind === 'time' ? { maxTime: first }
      : kind === 'reps' ? { maxReps: first, maxBallast: second }
      : { maxWeight: first, bestSet: second };

    // 1RM estimado: un punto por día con el mejor de ese día y el récord
    // (la primera vez que se consiguió). null si ninguna serie vale.
    let oneRm = null;
    if (kind === 'weight') {
      const rmPoints = [];
      let record = null;
      sessions.forEach(({ date, sets }) => sets.forEach(set => {
        const value = oneRepMax(set);
        if (value === null) return;
        const last = rmPoints[rmPoints.length - 1];
        if (last && last.date === date) last.value = Math.max(last.value, value);
        else rmPoints.push({ date, value });
        if (!record || value > record.value) record = { value, kg: set.kg, reps: set.reps, date };
      }));
      if (record) oneRm = { points: rmPoints, record };
    }

    return { kind, byReps: kind === 'reps', points, records, oneRm, perSide: entry.perSide === true };
  }

  // Tras marcar ✓ una serie: ¿bate un récord de ese ejercicio? Se compara
  // con todas las demás series que cuentan (otros entrenos y las otras
  // marcadas de este). La primera vez que se hace un ejercicio no cuenta
  // (todo sería récord); empatar tampoco.
  // Devuelve null o { type, name, kg, reps, seconds, perSide }; type:
  // "weight" (más peso), "set" (mejor serie), "reps" (más repeticiones),
  // "ballast" (más lastre, peso corporal) o "hold" (más tiempo, por tiempo).
  async function checkRecord(workoutId, exerciseId, index) {
    const [all, catalog] = await Promise.all([storage.getAllWorkouts(), storage.getCatalog()]);
    const workout = all.find(w => w.id === workoutId);
    const ex = workout && findExercise(workout, exerciseId);
    const set = ex && ex.sets[index];
    const entry = ex && catalog.find(c => c.id === ex.exerciseId);
    const counts = measuredSet(entry);
    if (!set || !set.done || !counts(set)) return null;

    const others = [];
    all.forEach(w => w.exercises.forEach(e => {
      if (e.exerciseId !== ex.exerciseId) return;
      if (e === ex) others.push(...e.sets.filter((s, i) => i !== index && s.done && counts(s)));
      else others.push(...countedSets(e).filter(counts));
    }));
    if (others.length === 0) return null;

    const result = type => ({
      type, name: entry ? entry.name : '', kg: set.kg || 0, reps: set.reps,
      seconds: set.seconds || 0, perSide: Boolean(entry && entry.perSide)
    });
    const maxKg = Math.max(...others.map(s => s.kg || 0));
    if (isTimed(entry)) {
      return set.seconds > Math.max(...others.map(s => s.seconds)) ? result('hold') : null;
    }
    if (isBodyweight(entry)) {
      if (set.kg > 0 && set.kg > maxKg) return result('ballast');
      return set.reps > Math.max(...others.map(s => s.reps)) ? result('reps') : null;
    }
    if (!(set.kg > 0)) {
      // Sin peso: solo cuenta si el ejercicio nunca ha llevado peso.
      return maxKg === 0 && set.reps > Math.max(...others.map(s => s.reps)) ? result('reps') : null;
    }
    if (set.kg > maxKg) return result('weight');
    if (strength(set) > Math.max(...others.map(strength))) return result('set');
    return null;
  }

  // ---------- Progreso y récords de una máquina de cardio ----------

  // Bloques que cuentan de una máquina en un entreno: los marcados con
  // ✓ Hecho; si no hay ninguno marcado, todos los que tienen tiempo.
  function countedBlocks(blocks) {
    const valid = blocks.filter(b => b.cardio && b.cardio.seconds > 0);
    const done = valid.filter(b => b.cardio.done);
    return done.length ? done : valid;
  }

  // Total de una máquina por día (varios bloques o entrenos el mismo día se
  // suman): [{ date, seconds, distance }] del más antiguo al más nuevo.
  function cardioDays(allWorkouts, catalogId) {
    const days = new Map();
    allWorkouts.forEach(w => {
      countedBlocks(w.exercises.filter(ex => ex.exerciseId === catalogId)).forEach(b => {
        const day = days.get(w.date) || { date: w.date, seconds: 0, distance: 0 };
        day.seconds += b.cardio.seconds;
        day.distance += b.cardio.distance || 0;
        days.set(w.date, day);
      });
    });
    return [...days.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  // Progreso de una máquina: { cardio: true, points (segundos por día),
  // distancePoints (km por día, solo los días con distancia), records:
  // { maxTime: { seconds, date }, maxDistance: { distance, date } | null } },
  // cada récord con la PRIMERA vez que se consiguió.
  function cardioProgressOf(allWorkouts, catalogId) {
    const days = cardioDays(allWorkouts, catalogId);
    let maxTime = null, maxDistance = null;
    days.forEach(d => {
      if (!maxTime || d.seconds > maxTime.seconds) maxTime = { seconds: d.seconds, date: d.date };
      if (d.distance > 0 && (!maxDistance || d.distance > maxDistance.distance)) maxDistance = { distance: d.distance, date: d.date };
    });
    return {
      cardio: true,
      points: days.map(d => ({ date: d.date, value: d.seconds })),
      distancePoints: days.filter(d => d.distance > 0).map(d => ({ date: d.date, value: d.distance })),
      records: { maxTime, maxDistance }
    };
  }

  // Pantalla "Progreso": todo lo que se ha hecho alguna vez, lo más reciente
  // primero. Lista de { name, cardio, days, lastDate, progress }.
  async function progressList() {
    const [all, catalog] = await Promise.all([storage.getAllWorkouts(), storage.getCatalog()]);
    return catalog
      .map(entry => {
        const progress = entry.cardio ? cardioProgressOf(all, entry.id) : progressOf(all, entry);
        const last = progress && progress.points[progress.points.length - 1];
        return last && { name: entry.name, cardio: Boolean(entry.cardio), days: progress.points.length, lastDate: last.date, progress };
      })
      .filter(Boolean)
      .sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.name.localeCompare(b.name, 'es'));
  }

  // ---------- Tu semana (portada) ----------

  // Desde cuántas series a la semana un músculo sale en verde fuerte.
  const WEEK_STRONG_SETS = 10;

  // Color de un músculo en "Tu semana": 0 = gris (ninguna serie),
  // 1 = verde suave (de 1 a 9), 2 = verde fuerte (10 o más).
  function weekLevel(sets) {
    if (!(sets > 0)) return 0;
    return sets >= WEEK_STRONG_SETS ? 2 : 1;
  }

  // Semana de lunes a domingo. offset: 0 = esta semana, -1 = la pasada...
  // Devuelve { start, end } (AAAA-MM-DD).
  function weekRange(offset = 0) {
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(),
      now.getDate() - (now.getDay() + 6) % 7 + 7 * offset);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    return { start: todayISO(monday), end: todayISO(sunday) };
  }

  // "Esta semana · 21–27 dic", "Semana pasada · 14–20 dic", "7–13 dic",
  // "30 nov – 6 dic" (con el año si no es el actual).
  function weekLabel(offset, start, end) {
    const [, m1, d1] = start.split('-').map(Number);
    const [y2, m2, d2] = end.split('-').map(Number);
    const days = m1 === m2
      ? d1 + '–' + d2 + ' ' + MONTHS[m2 - 1] + (y2 !== new Date().getFullYear() ? ' ' + y2 : '')
      : shortDate(start) + ' – ' + shortDate(end);
    if (offset === 0) return 'Esta semana · ' + days;
    if (offset === -1) return 'Semana pasada · ' + days;
    return days;
  }

  // Los siete días de una semana, de lunes a domingo, para la fila de días de
  // "Tu semana": { date, trained (algún entreno con algo apuntado), planned
  // (toca por la rutina en uso: solo hoy o más adelante, y si aún no se ha
  // entrenado), today }. Un día pasado en el que tocaba y no se fue no se marca.
  function weekDays(start, trainedDates, routine) {
    const [y, m, d] = start.split('-').map(Number);
    const today = todayISO();
    return Array.from({ length: 7 }, (_, i) => {
      const date = todayISO(new Date(y, m - 1, d + i));
      const trained = trainedDates.has(date);
      const planned = !trained && date >= today
        && Boolean(routine && routine.days.some(day => day.weekday === i + 1 && day.split));
      return { date, trained, planned, today: date === today };
    });
  }

  // Resumen de una semana (offset como en weekRange; nunca después de esta).
  // Cuenta lo mismo que "Tu progreso": series con ✓ (o todas las que tienen
  // repeticiones si ese ejercicio no tiene ninguna marcada en el entreno) y
  // los minutos de cardio como la lista de entrenos (cardioSeconds). Las series van al
  // músculo principal del ejercicio (el del catálogo); las de ejercicios sin
  // músculo solo cuentan en el total.
  // Devuelve { offset, start, end, label, workouts, sets, cardioMinutes,
  //   muscles: { chest: 12, ... }, days (ver weekDays) }.
  async function weekStats(offset = 0) {
    offset = Math.min(0, Math.round(offset) || 0);
    const [all, catalog, routines] = await Promise.all([
      storage.getAllWorkouts(), storage.getCatalog(), storage.getRoutines()]);
    const { start, end } = weekRange(offset);
    const trainedDates = new Set();
    const muscleOf = new Map(catalog.map(entry => [entry.id, entry.muscle]));
    const muscles = {};
    let workoutCount = 0, totalSets = 0, seconds = 0;
    all.forEach(w => {
      if (w.date < start || w.date > end || !workoutHasData(w)) return;
      workoutCount++;
      trainedDates.add(w.date);
      seconds += cardioSeconds(w);
      w.exercises.forEach(ex => {
        if (ex.cardio) return;
        const n = countedSets(ex).length;
        if (!n) return;
        totalSets += n;
        const muscle = muscleOf.get(ex.exerciseId);
        if (muscle) muscles[muscle] = (muscles[muscle] || 0) + n;
      });
    });
    return {
      offset, start, end,
      label: weekLabel(offset, start, end),
      workouts: workoutCount,
      sets: totalSets,
      cardioMinutes: Math.round(seconds / 60),
      muscles,
      days: weekDays(start, trainedDates, offset === 0 ? routines.find(r => r.active) : null)
    };
  }

  // ✓ Hecho de un bloque de cardio. Sin tiempo no se puede marcar.
  // Devuelve true si ha quedado marcado.
  function toggleCardioDone(workoutId, exerciseId) {
    return changeWorkout(workoutId, w => {
      const ex = findExercise(w, exerciseId);
      ex.cardio = ex.cardio || {};
      if (ex.cardio.done) { delete ex.cardio.done; return false; }
      if (!(ex.cardio.seconds > 0)) throw new Error('Apunta antes el tiempo para marcarlo como hecho.');
      ex.cardio.done = true;
      return true;
    });
  }

  // Tras marcar ✓ Hecho: ¿el total de esa máquina ese día bate el de
  // todos los demás días? La primera vez que se usa no cuenta; empatar
  // tampoco. Devuelve null o { type: "time" | "distance" | "both", name,
  // seconds, distance } (el total del día).
  async function checkCardioRecord(workoutId, exerciseId) {
    const [all, catalog] = await Promise.all([storage.getAllWorkouts(), storage.getCatalog()]);
    const workout = all.find(w => w.id === workoutId);
    const ex = workout && findExercise(workout, exerciseId);
    if (!ex || !ex.cardio || !ex.cardio.done) return null;
    const days = cardioDays(all, ex.exerciseId);
    const today = days.find(d => d.date === workout.date);
    const others = days.filter(d => d.date !== workout.date);
    if (!today || others.length === 0) return null;
    const time = today.seconds > Math.max(...others.map(d => d.seconds));
    const distance = today.distance > 0 && today.distance > Math.max(...others.map(d => d.distance));
    if (!time && !distance) return null;
    const entry = catalog.find(c => c.id === ex.exerciseId);
    return {
      type: time && distance ? 'both' : time ? 'time' : 'distance',
      name: entry ? entry.name : ex.name, seconds: today.seconds, distance: today.distance
    };
  }

  async function getWorkoutView(id) {
    const workout = await getWorkout(id);
    const [all, catalog] = await Promise.all([storage.getAllWorkouts(), storage.getCatalog()]);

    // Solo cuentan los entrenos anteriores a este (por si estás viendo uno antiguo).
    const earlier = all.filter(w => w.id !== id && isBefore(w, workout));

    // Cada ejercicio del catálogo por su id (cómo se mide, si es cardio...).
    const entryOf = new Map(catalog.map(entry => [entry.id, entry]));

    const lastTimes = {};
    workout.exercises.forEach(ex => {
      const view = lastTimeView(findLastTime(earlier, ex.exerciseId), entryOf.get(ex.exerciseId));
      if (view) lastTimes[ex.id] = view;
    });

    // "Tus ejercicios" (suggestions): los del catálogo (de pesas) con alguna
    // serie apuntada alguna vez, que no se han quitado con la ✕ y que no
    // están ya en este entreno; los usados más recientemente, primero.
    // (Las máquinas de cardio van aparte, en cardioMachines.)
    const lastWithData = lastDateWithData(all);
    const inThisWorkout = new Set(workout.exercises.map(ex => ex.exerciseId));
    const isMine = entry => !entry.hidden && Boolean(lastWithData[entry.id]);
    const suggestions = catalog
      .filter(entry => !entry.cardio && isMine(entry) && !inThisWorkout.has(entry.id))
      .sort((a, b) => {
        const da = lastWithData[a.id], db = lastWithData[b.id];
        if (da !== db) return da < db ? 1 : -1;
        return a.name.localeCompare(b.name, 'es');
      })
      .map(entry => ({
        name: entry.name,
        key: nameKey(entry.name),
        catalogId: entry.id,
        muscle: entry.muscle || null,
        detailsText: catalogInfo.detailsText(entry),
        lastTime: lastTimeView(findLastTime(earlier, entry.id), entry)
      }));

    const details = {};
    catalog.forEach(entry => {
      details[entry.id] = {
        muscle: entry.muscle, musclePart: entry.musclePart || null, equipment: entry.equipment,
        cardio: entry.cardio || null,
        measure: entry.measure === 'time' ? 'time' : 'reps',
        perSide: entry.perSide === true,
        note: entry.note || ''   // "Nota de la máquina"
      };
    });

    // Recomendados (library.js) que no son "tuyos" (los tuyos salen en "Tus
    // ejercicios" / "Tus máquinas"). Los de pesas que ya están en este
    // entreno tampoco (las máquinas de cardio sí: se pueden repetir).
    const mineKeys = new Set(catalog.filter(isMine).map(entry => nameKey(entry.name)));
    const inWorkoutKeys = new Set(catalog.filter(entry => inThisWorkout.has(entry.id)).map(entry => nameKey(entry.name)));
    const recommended = library.all()
      .filter(item => !mineKeys.has(item.key) && (item.cardio || !inWorkoutKeys.has(item.key)))
      .map(item => ({
        name: item.name,
        key: item.key,
        muscle: item.muscle,
        part: item.part,
        // Debajo del nombre: el equipo (en cardio, la nota: "Sin motor").
        // (y si es por tiempo o por lado: "Peso corporal · Por tiempo").
        equipmentText: item.cardio ? item.note
          : [catalogInfo.equipmentLabel(item.equipment), item.measure === 'time' ? 'Por tiempo' : '',
              item.perSide ? 'Por lado' : ''].filter(Boolean).join(' · '),
        equipment: item.equipment || null,
        hasVideo: window.GymApp.guide.hasVideo(item.name),
        detailsText: catalogInfo.detailsText({
          muscle: item.muscle, musclePart: item.part, equipment: item.equipment, cardio: item.cardio,
          measure: item.measure, perSide: item.perSide
        })
      }));

    return {
      workout, lastTimes, details, suggestions, recommended,
      cardioMachines: cardioMachineLists(all, catalog, earlier),
      sections: buildSections(workout, catalog)
    };
  }

  // Última fecha en que cada ejercicio del catálogo tuvo algo apuntado
  // (los vacíos no cuentan). { "x_...": "2026-12-20", ... }
  function lastDateWithData(all) {
    const result = {};
    all.forEach(w => w.exercises.forEach(ex => {
      if (!exerciseHasData(ex)) return;
      if (!result[ex.exerciseId] || w.date > result[ex.exerciseId]) result[ex.exerciseId] = w.date;
    }));
    return result;
  }

  // Las dos listas de máquinas de cardio (sección Cardio y panel "+ Añadir
  // cardio"):
  // - mine ("Tus máquinas"): las del catálogo con algo apuntado alguna vez
  //   (en cualquier entreno, también este) y no escondidas con la ✕; las
  //   usadas más recientemente, primero. Pueden estar ya en este entreno
  //   (p. ej. cinta al principio y al final).
  // - recommended ("Recomendadas"): las 12 máquinas que no están en "mine".
  // [{ name, catalogId?, sub }] (sub: "Última vez: ..." o la nota "Sin motor").
  function cardioMachineLists(all, catalog, earlier) {
    const lastWithData = lastDateWithData(all);
    const mine = catalog
      .filter(entry => entry.cardio && !entry.hidden && lastWithData[entry.id])
      .sort((a, b) => (lastWithData[a.id] === lastWithData[b.id]
        ? a.name.localeCompare(b.name, 'es') : lastWithData[a.id] < lastWithData[b.id] ? 1 : -1))
      .map(entry => {
        const last = lastTimeView(findLastTime(earlier, entry.id), entry);
        return { name: entry.name, catalogId: entry.id, sub: last ? 'Última vez: ' + last.setsText : '' };
      });
    const mineKeys = new Set(mine.map(m => nameKey(m.name)));
    const recommended = library.all()
      .filter(item => item.cardio && !mineKeys.has(item.key))
      .map(item => ({ name: item.name, sub: item.note || '' }));
    return { mine, recommended };
  }

  // El entreno organizado por secciones: [{ muscle, label, exercises }].
  // - "Cardio" (muscle = CARDIO), la primera (lo normal es calentar con
  //   cardio), con los bloques de cardio. Solo sale en los entrenos de la
  //   división Cardio y en los que ya tienen alguna máquina.
  // - Después, "Sin músculo" (ejercicios sin músculo), para que no se pierda
  //   debajo de las demás; también sale si el entreno no tiene ningún
  //   músculo (salvo en los de cardio), para poder añadir ejercicios.
  // - Después, los músculos elegidos y los de sus ejercicios (por si se
  //   cambió el músculo de un ejercicio en el catálogo), en el orden de siempre.
  function buildSections(workout, catalog) {
    const muscleOf = new Map(catalog.map(entry => [entry.id, entry.muscle]));
    const strength = workout.exercises.filter(ex => !ex.cardio);
    const muscles = catalogInfo.sortMuscles([...new Set([
      ...workout.muscles,
      ...strength.map(ex => muscleOf.get(ex.exerciseId))
    ])]);
    const sections = muscles.map(muscle => ({
      muscle,
      label: catalogInfo.muscleLabel(muscle),
      exercises: strength.filter(ex => muscleOf.get(ex.exerciseId) === muscle)
    }));
    const isCardioWorkout = workout.split === catalogInfo.CARDIO;
    const loose = strength.filter(ex => !muscles.includes(muscleOf.get(ex.exerciseId)));
    if (loose.length || (muscles.length === 0 && !isCardioWorkout)) {
      sections.unshift({ muscle: null, label: 'Sin músculo', exercises: loose });
    }
    const blocks = workout.exercises.filter(ex => ex.cardio);
    if (isCardioWorkout || blocks.length) {
      sections.unshift({ muscle: catalogInfo.CARDIO, label: catalogInfo.sectionLabel(catalogInfo.CARDIO), exercises: blocks });
    }
    // Entreno de una rutina: las secciones siguen el orden de sus ejercicios
    // (el de la rutina); las secciones vacías, después.
    if (workout.routineDay) {
      const firstIndex = s => s.exercises.length
        ? Math.min(...s.exercises.map(ex => workout.exercises.indexOf(ex)))
        : Infinity;
      const order = new Map(sections.map((s, i) => [s, i]));
      sections.sort((a, b) => (firstIndex(a) - firstIndex(b)) || (order.get(a) - order.get(b)));
    }
    return sections;
  }

  function removeExercise(workoutId, exerciseId) {
    return changeWorkout(workoutId, w => {
      w.exercises = w.exercises.filter(e => e.id !== exerciseId);
      fixSupersets(w);   // el otro de su superserie queda suelto
    });
  }

  // ---------- Superseries: dos ejercicios de pesas seguidos, sin descanso ----------

  const newSupersetId = () => 'g_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // Quita la marca de superserie a los ejercicios que se han quedado sin pareja
  // (una superserie es siempre de 2).
  function fixSupersets(workout) {
    const count = new Map();
    workout.exercises.forEach(e => { if (e.superset) count.set(e.superset.id, (count.get(e.superset.id) || 0) + 1); });
    workout.exercises.forEach(e => { if (e.superset && count.get(e.superset.id) !== 2) delete e.superset; });
  }

  // El otro ejercicio de la superserie de "ex" en este entreno (o null).
  function supersetPartner(workout, ex) {
    if (!ex || !ex.superset) return null;
    return workout.exercises.find(e => e !== ex && e.superset && e.superset.id === ex.superset.id) || null;
  }

  // Une dos ejercicios de pesas en una superserie: firstId es el 1.º (se
  // hace primero, sin descanso después) y secondId el 2.º.
  function linkSuperset(workoutId, firstId, secondId) {
    return changeWorkout(workoutId, w => {
      const a = findExercise(w, firstId), b = findExercise(w, secondId);
      if (!a || !b || a === b) throw new Error('No se ha encontrado el ejercicio.');
      if (a.cardio || b.cardio) throw new Error('Las superseries son solo de ejercicios de pesas.');
      if (a.superset || b.superset) throw new Error('Ese ejercicio ya está en una superserie.');
      const id = newSupersetId();
      a.superset = { id, order: 1 };
      b.superset = { id, order: 2 };
    });
  }

  // Separa la superserie del ejercicio (los dos quedan sueltos).
  function unlinkSuperset(workoutId, exerciseId) {
    return changeWorkout(workoutId, w => {
      const ex = findExercise(w, exerciseId);
      const partner = supersetPartner(w, ex);
      if (ex) delete ex.superset;
      if (partner) delete partner.superset;
    });
  }

  // La serie nueva copia la anterior (lo normal es repetir peso).
  function addSet(workoutId, exerciseId) {
    return changeWorkout(workoutId, w => {
      const ex = findExercise(w, exerciseId);
      const last = ex.sets[ex.sets.length - 1];
      const copy = last ? { reps: last.reps, kg: last.kg, seconds: last.seconds } : { reps: 0, kg: 0 };
      if (last && last.suggested) copy.suggested = true;
      ex.sets.push(copy);
    });
  }

  function removeSet(workoutId, exerciseId, index) {
    return changeWorkout(workoutId, w => {
      return findExercise(w, exerciseId).sets.splice(index, 1)[0];
    });
  }

  // "Deshacer": vuelve a poner en su sitio la serie quitada.
  function restoreSet(workoutId, exerciseId, index, set) {
    return changeWorkout(workoutId, w => {
      findExercise(w, exerciseId).sets.splice(index, 0, set);
    });
  }

  // Marca o desmarca una serie como hecha (el ✓). Devuelve true si ha
  // quedado marcada.
  function toggleSetDone(workoutId, exerciseId, index) {
    return changeWorkout(workoutId, w => {
      const set = findExercise(w, exerciseId).sets[index];
      if (!set) return false;
      delete set.suggested; // al marcarla, la sugerida pasa a ser tuya
      if (set.done) delete set.done;
      else set.done = true;
      return !!set.done;
    });
  }

  // field es "reps", "seconds" o "kg". Devuelve el número que ha quedado
  // guardado. El peso se escribe en las unidades del perfil y se guarda en
  // kilos. Los segundos se pueden escribir también como "1:30".
  function updateSet(workoutId, exerciseId, index, field, raw) {
    if (!['reps', 'seconds', 'kg'].includes(field)) return Promise.reject(new Error('Casilla no válida.'));
    const typed = field === 'seconds'
      ? Math.min(parseSeconds(raw), MAX_SET_SECONDS)
      : parseNumber(raw, { integer: field === 'reps' });
    const value = field === 'kg' ? units.toKg(typed) : typed;
    return changeWorkout(workoutId, w => {
      const set = findExercise(w, exerciseId).sets[index];
      if (set) { set[field] = value; delete set.suggested; }
      return value;
    });
  }

  window.GymApp.workouts = {
    todayISO,
    formatDate,
    shortDate,
    workoutTitle,
    exerciseCountText,
    listSubtitle,
    displayNumber,
    secondsText,
    secondsInput,
    setText,
    listWorkouts,
    startToday,
    daysAgo,
    agoText,
    lastTrainedBySplit,
    weekStats,
    progressList,
    weekLevel,
    getWorkout,
    getWorkoutView,
    getExerciseView,
    getWorkoutForm,
    createWorkout,
    repeatWorkout,
    updateWorkoutInfo,
    deleteWorkout,
    deleteWorkouts,
    deleteIfEmpty,
    cleanOldEmpty,
    linkSuperset,
    unlinkSuperset,
    prepareCatalogEntry,
    startRoutineDay,
    setSuggestedWeight,
    startedToday,
    finishSummary,
    checkSetInput,
    restoreSet,
    keepWeight,
    findLastTime,
    isBefore,
    supersetPartner,
    workoutHasData,
    fixNames,
    saveNote,
    addExercise,
    addMuscle,
    removeExercise,
    addSet,
    removeSet,
    toggleSetDone,
    workoutProgress,
    checkRecord,
    toggleCardioDone,
    checkCardioRecord,
    cardioValueText,
    updateSet,
    parseCardio,
    cardioDisplay,
    cardioUnit,
    cardioWarning,
    updateCardio
  };
})();
