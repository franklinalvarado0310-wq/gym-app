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

  function exerciseCountText(workout) {
    const n = workout.exercises.length;
    return n === 1 ? '1 ejercicio' : n + ' ejercicios';
  }

  // Línea de debajo del título en la lista: "Lunes 1 dic · Empuje · 3 ejercicios".
  // La división no se repite si ya es el título.
  function listSubtitle(workout) {
    const split = catalogInfo.splitLabel(workout.split);
    const parts = [formatDate(workout.date)];
    if (split && split !== workoutTitle(workout)) parts.push(split);
    parts.push(exerciseCountText(workout));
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
  // Si ya hay uno de hoy vacío de esa división, se usa ese; si no, se crea.
  async function startToday(split) {
    const today = todayISO();
    const list = await storage.getAllWorkouts();
    const empty = list.find(w => w.date === today && w.split === split && w.exercises.length === 0);
    if (empty) return empty;
    return createWorkout({ date: today, split, muscles: catalogInfo.splitMuscles(split) });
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

  // Cuándo se entrenó por última vez cada división (solo entrenos con
  // ejercicios y con fecha de hoy o anterior). { push: "Hace 3 días", ... }
  function lastTrainedBySplit(list) {
    const result = {};
    list.forEach(w => {
      if (!w.exercises.length || daysAgo(w.date) < 0) return;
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
    return storage.saveWorkout({
      date: todayISO(),
      name: original.name,
      notes: '',
      split: original.split,
      muscles: original.muscles,
      exercises: original.exercises.map(ex => ({
        exerciseId: ex.exerciseId,
        name: ex.name,
        sets: ex.sets.map(s => ({ reps: s.reps, kg: s.kg }))
      }))
    });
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

  // Borra el entreno solo si no tiene ningún ejercicio (al salir de él).
  // Devuelve true si lo ha borrado (false si tiene ejercicios o ya no existe).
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

  // Número para mostrar: 62.5 -> "62,5"; 0 -> "" (casilla vacía)
  function displayNumber(n) {
    return n ? String(n).replace('.', ',') : '';
  }

  // Añade un músculo a la lista de músculos del entreno (si no estaba).
  function withMuscle(w, muscle) {
    if (muscle && !w.muscles.includes(muscle)) w.muscles = catalogInfo.sortMuscles([...w.muscles, muscle]);
  }

  // Añade un ejercicio al entreno, dentro del músculo "muscle" (null = "Sin músculo").
  // Si el nombre ya está en el catálogo (aunque cambien mayúsculas o tildes),
  // se usa ese; si no, se crea.
  // - Ejercicio nuevo que es un recomendado (library.js): se crea ya con su
  //   músculo, parte y equipo ("prefilled").
  // - Ejercicio nuevo o sin músculo: toma el músculo donde se añade.
  // - Ejercicio que en el catálogo es de otro músculo: va a su músculo
  //   (que se añade al entreno si no estaba) y "moved" lo indica.
  // Devuelve { exerciseId, created, prefilled, name, muscle, moved }.
  function addExercise(workoutId, name, muscle = null) {
    const clean = (name || '').replace(/\s+/g, ' ').trim();
    if (!clean) return Promise.reject(new Error('Escribe el nombre del ejercicio.'));
    if (muscle && !catalogInfo.muscleLabel(muscle)) return Promise.reject(new Error('Músculo no válido.'));
    return changeWorkout(workoutId, async w => {
      let { entry, created } = await storage.findOrCreateCatalogExercise(clean);
      const recommended = created ? library.findRecommended(clean) : null;
      if (recommended) {
        entry = await storage.updateCatalogExercise(entry.id, {
          muscle: recommended.muscle, musclePart: recommended.part, equipment: recommended.equipment
        });
      }
      if (muscle && !entry.muscle) {
        entry = await storage.updateCatalogExercise(entry.id, { muscle, musclePart: null });
      }
      const placed = entry.muscle || null;
      withMuscle(w, placed);
      w.exercises.push({ exerciseId: entry.id, name: entry.name, sets: [{ reps: 0, kg: 0 }] });
      return {
        exerciseId: entry.id, created, prefilled: Boolean(recommended),
        name: entry.name, muscle: placed, moved: Boolean(placed && placed !== muscle)
      };
    });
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
  function findLastTime(workoutsNewestFirst, exerciseId) {
    for (const w of workoutsNewestFirst) {
      const ex = w.exercises.find(e => e.exerciseId === exerciseId && e.sets.some(s => s.reps > 0));
      if (ex) return { date: w.date, sets: ex.sets };
    }
    return null;
  }

  // Series en texto: "3 series: 8 × 60 kg" o "8 × 60 kg, 6 × 62,5 kg"
  // (en libras si el perfil está en libras).
  function formatSets(sets) {
    const valid = sets.filter(s => s.reps > 0);
    if (valid.length === 0) return '';
    const one = s => s.kg ? s.reps + ' × ' + units.format(s.kg) : s.reps + ' reps';
    const allSame = valid.every(s => s.reps === valid[0].reps && s.kg === valid[0].kg);
    if (allSame && valid.length > 1) return valid.length + ' series: ' + one(valid[0]);
    return valid.map(one).join(', ');
  }

  function lastTimeView(found) {
    return found ? { dateText: formatDate(found.date), setsText: formatSets(found.sets) } : null;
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
  async function getExerciseView(workoutId, name) {
    const workout = await getWorkout(workoutId);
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
      inWorkout: Boolean(entry) && workout.exercises.some(ex => ex.exerciseId === entry.id),
      // Sección donde se añade si se pulsa "+ Añadir a este entreno".
      muscleForAdd: muscle,
      // "Tu progreso": solo si ya está en el catálogo (si no, nunca se ha hecho).
      progress: entry ? progressOf(await storage.getAllWorkouts(), entry.id) : null
    };
  }

  // ---------- Progreso y récords de un ejercicio ----------

  // Series que cuentan de un ejercicio en un entreno: las marcadas con ✓;
  // si no hay ninguna marcada (p. ej. entrenos antiguos), todas las apuntadas.
  function countedSets(ex) {
    const valid = ex.sets.filter(s => s.reps > 0);
    const done = valid.filter(s => s.done);
    return done.length ? done : valid;
  }

  // Lo dura que es una serie, contando kilos y repeticiones juntos
  // (fórmula habitual: 80 kg × 8 equivale a más que 90 kg × 1).
  function strength(set) {
    return set.reps > 1 ? set.kg * (1 + set.reps / 30) : set.kg;
  }

  // ¿La serie "a" es mejor que "b" en peso? (a igual peso, más repeticiones)
  const heavier = (a, b) => a.kg > b.kg || (a.kg === b.kg && a.reps > b.reps);

  // Progreso de un ejercicio del catálogo en todos los entrenos.
  // Devuelve { byReps, points: [{ date, value }], records }:
  // - byReps: true si nunca se ha apuntado peso (peso corporal): se cuenta
  //   en repeticiones.
  // - points: un punto por día, del más antiguo al más nuevo, con el peso
  //   máximo (o las repeticiones máximas) de ese día.
  // - records: { maxWeight, bestSet } (o { maxReps } si byReps), cada uno
  //   { kg, reps, date }: la PRIMERA vez que se consiguió.
  function progressOf(allWorkouts, catalogId) {
    const sessions = [];   // [{ date, sets }] del más antiguo al más nuevo
    allWorkouts.slice().sort((a, b) => (isBefore(a, b) ? -1 : 1)).forEach(w => {
      const sets = w.exercises
        .filter(ex => ex.exerciseId === catalogId)
        .flatMap(countedSets);
      if (sets.length) sessions.push({ date: w.date, sets });
    });

    const byReps = !sessions.some(s => s.sets.some(set => set.kg > 0));
    const value = set => (byReps ? set.reps : set.kg);

    const points = [];
    sessions.forEach(({ date, sets }) => {
      const best = Math.max(...sets.map(value));
      const last = points[points.length - 1];
      if (last && last.date === date) last.value = Math.max(last.value, best);
      else points.push({ date, value: best });
    });

    let maxWeight = null, bestSet = null;
    sessions.forEach(({ date, sets }) => sets.forEach(set => {
      const rec = { kg: set.kg, reps: set.reps, date };
      if (byReps) {
        if (!maxWeight || set.reps > maxWeight.reps) maxWeight = rec;
        return;
      }
      if (!maxWeight || heavier(set, maxWeight)) maxWeight = rec;
      if (!bestSet || strength(set) > strength(bestSet)) bestSet = rec;
    }));

    return {
      byReps,
      points,
      records: byReps ? { maxReps: maxWeight } : { maxWeight, bestSet }
    };
  }

  // Tras marcar ✓ una serie: ¿bate un récord de ese ejercicio? Se compara
  // con todas las demás series que cuentan (otros entrenos y las otras
  // marcadas de este). La primera vez que se hace un ejercicio no cuenta
  // (todo sería récord); empatar tampoco.
  // Devuelve null o { type: "weight" | "set" | "reps", name, kg, reps }.
  async function checkRecord(workoutId, exerciseId, index) {
    const [all, catalog] = await Promise.all([storage.getAllWorkouts(), storage.getCatalog()]);
    const workout = all.find(w => w.id === workoutId);
    const ex = workout && findExercise(workout, exerciseId);
    const set = ex && ex.sets[index];
    if (!set || !set.done || !(set.reps > 0)) return null;

    const others = [];
    all.forEach(w => w.exercises.forEach(e => {
      if (e.exerciseId !== ex.exerciseId) return;
      if (e === ex) others.push(...e.sets.filter((s, i) => i !== index && s.done && s.reps > 0));
      else others.push(...countedSets(e));
    }));
    if (others.length === 0) return null;

    const entry = catalog.find(c => c.id === ex.exerciseId);
    const result = type => ({ type, name: entry ? entry.name : '', kg: set.kg || 0, reps: set.reps });
    const maxKg = Math.max(...others.map(s => s.kg || 0));
    if (!(set.kg > 0)) {
      // Sin peso: solo cuenta si el ejercicio es de peso corporal.
      return maxKg === 0 && set.reps > Math.max(...others.map(s => s.reps)) ? result('reps') : null;
    }
    if (set.kg > maxKg) return result('weight');
    if (strength(set) > Math.max(...others.map(strength))) return result('set');
    return null;
  }

  async function getWorkoutView(id) {
    const workout = await getWorkout(id);
    const [all, catalog] = await Promise.all([storage.getAllWorkouts(), storage.getCatalog()]);

    // Solo cuentan los entrenos anteriores a este (por si estás viendo uno antiguo).
    const earlier = all.filter(w => w.id !== id && isBefore(w, workout));

    const lastTimes = {};
    workout.exercises.forEach(ex => {
      const view = lastTimeView(findLastTime(earlier, ex.exerciseId));
      if (view) lastTimes[ex.id] = view;
    });

    // Fecha del último uso de cada ejercicio del catálogo (en cualquier entreno).
    const lastUsed = {};
    all.forEach(w => w.exercises.forEach(ex => {
      if (!lastUsed[ex.exerciseId] || w.date > lastUsed[ex.exerciseId]) lastUsed[ex.exerciseId] = w.date;
    }));

    const inThisWorkout = new Set(workout.exercises.map(ex => ex.exerciseId));
    const suggestions = catalog
      .filter(entry => !inThisWorkout.has(entry.id))
      .sort((a, b) => {
        const da = lastUsed[a.id] || '', db = lastUsed[b.id] || '';
        if (da !== db) return da < db ? 1 : -1;
        return a.name.localeCompare(b.name, 'es');
      })
      .map(entry => ({
        name: entry.name,
        key: nameKey(entry.name),
        muscle: entry.muscle || null,
        detailsText: catalogInfo.detailsText(entry),
        lastTime: lastTimeView(findLastTime(earlier, entry.id))
      }));

    const details = {};
    catalog.forEach(entry => {
      details[entry.id] = { muscle: entry.muscle, musclePart: entry.musclePart || null, equipment: entry.equipment };
    });

    // Recomendados (library.js) que aún no están en el catálogo del usuario:
    // los que ya tiene salen en sus sugerencias, que van primero.
    const inCatalog = new Set(catalog.map(entry => nameKey(entry.name)));
    const recommended = library.all()
      .filter(item => !inCatalog.has(item.key))
      .map(item => ({
        name: item.name,
        key: item.key,
        muscle: item.muscle,
        part: item.part,
        equipmentText: catalogInfo.equipmentLabel(item.equipment),
        hasVideo: window.GymApp.guide.hasVideo(item.name),
        detailsText: catalogInfo.detailsText({ muscle: item.muscle, musclePart: item.part, equipment: item.equipment })
      }));

    return { workout, lastTimes, details, suggestions, recommended, sections: buildSections(workout, catalog) };
  }

  // El entreno organizado por músculo: [{ muscle, label, exercises }].
  // Salen los músculos elegidos y los de sus ejercicios (por si se cambió
  // el músculo de un ejercicio en el catálogo), en el orden de siempre.
  // "Sin músculo" (ejercicios sin músculo) va la PRIMERA, para que no se
  // pierda debajo de las demás; también sale si el entreno no tiene ningún
  // músculo, para poder añadir ejercicios.
  function buildSections(workout, catalog) {
    const muscleOf = new Map(catalog.map(entry => [entry.id, entry.muscle]));
    const muscles = catalogInfo.sortMuscles([...new Set([
      ...workout.muscles,
      ...workout.exercises.map(ex => muscleOf.get(ex.exerciseId))
    ])]);
    const sections = muscles.map(muscle => ({
      muscle,
      label: catalogInfo.muscleLabel(muscle),
      exercises: workout.exercises.filter(ex => muscleOf.get(ex.exerciseId) === muscle)
    }));
    const loose = workout.exercises.filter(ex => !muscles.includes(muscleOf.get(ex.exerciseId)));
    if (loose.length || muscles.length === 0) {
      sections.unshift({ muscle: null, label: 'Sin músculo', exercises: loose });
    }
    return sections;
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

  // Marca o desmarca una serie como hecha (el ✓). Devuelve true si ha
  // quedado marcada.
  function toggleSetDone(workoutId, exerciseId, index) {
    return changeWorkout(workoutId, w => {
      const set = findExercise(w, exerciseId).sets[index];
      if (!set) return false;
      if (set.done) delete set.done;
      else set.done = true;
      return !!set.done;
    });
  }

  // field es "reps" o "kg". Devuelve el número que ha quedado guardado.
  // El peso se escribe en las unidades del perfil y se guarda en kilos.
  function updateSet(workoutId, exerciseId, index, field, raw) {
    const typed = parseNumber(raw, { integer: field === 'reps' });
    const value = field === 'kg' ? units.toKg(typed) : typed;
    return changeWorkout(workoutId, w => {
      const set = findExercise(w, exerciseId).sets[index];
      if (set) set[field] = value;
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
    listWorkouts,
    startToday,
    daysAgo,
    agoText,
    lastTrainedBySplit,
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
    addExercise,
    addMuscle,
    removeExercise,
    addSet,
    removeSet,
    toggleSetDone,
    checkRecord,
    updateSet
  };
})();
