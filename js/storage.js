/*
 * storage.js — el ÚNICO sitio de la app que guarda y lee datos.
 *
 * Hoy guarda en el propio móvil (localStorage). Si en el futuro hay cuentas
 * de usuario o un servidor, solo habrá que cambiar este archivo.
 * Por eso todas las funciones son "async": el resto de la app ya espera
 * respuestas que pueden tardar.
 *
 * Forma de los datos guardados (versión 9):
 * {
 *   schemaVersion: 9,
 *   profile: {                         // perfil (Ajustes); viaja en la copia
 *     name: "",                        // "" si no hay
 *     bodyWeightKg: null,              // peso corporal, SIEMPRE en kilos (o null): el
 *                                      // último de bodyWeights (lo pone saveBodyWeight)
 *     goalWeightKg: null,              // peso objetivo de "Mi peso", en kilos (o null)
 *     heightCm: null,                  // altura en centímetros (o null)
 *     units: "kg",                     // unidades que se ven: "kg" o "lb"
 *     progression: {                   // Ajustes › Progresión
 *       enabled: true,                 // proponer subir peso (Sí / No)
 *       kg: { barbell: 2.5, dumbbell: 1, machine: 5, cable: 2.5 },   // subida por
 *       lb: { barbell: 5, dumbbell: 2.5, machine: 10, cable: 5 }     // equipo
 *     }
 *   },
 *   routines: [                        // "Mis rutinas"; viaja en la copia
 *     { id: "r_...", name: "Mi semana",
 *       active: true,                  // la que sale en "Hoy toca" (solo una)
 *       example: true,                 // opcional: copiada de la rutina de ejemplo
 *       days: [                        // un día por día de la semana, de lunes a domingo
 *         { id: "d_...", weekday: 1,   // 1 = lunes ... 7 = domingo
 *           split: "push",             // división (o null si aún no se ha elegido)
 *           exercises: [               // en orden; objetivo de cada uno:
 *             { exerciseId: "x_...", name: "Press banca", sets: 3, min: 8, max: 12 }
 *           ] }                        // por tiempo: min/max en segundos; cardio:
 *       ],                             // en minutos y sets 0
 *       createdAt: "..." }
 *   ],
 *   bodyWeights: [                     // "Mi peso": un peso por día, del más antiguo
 *     { date: "2026-12-20", kg: 78.4 } //   al más nuevo; viaja en la copia
 *   ],
 *   exercises: [                       // catálogo: cada ejercicio una sola vez
 *     {
 *       id: "x_...",
 *       name: "Sentadilla",
 *       muscle: "chest",               // músculo principal (código de catalog.js) o null
 *       musclePart: "upper",           // parte del músculo (código de catalog.js) o null = "Todo"
 *       secondaryMuscles: [],          // preparado para el futuro
 *       equipment: "barbell",          // tipo de equipo (código de catalog.js) o null
 *       restSeconds: 90,               // opcional: último descanso usado en este ejercicio
 *       cardio: "treadmill",           // solo en las máquinas de cardio: qué máquina es
 *                                      // (código de catalog.js); su muscle es null
 *       hidden: true,                  // opcional: máquina quitada de "Tus máquinas"
 *                                      // (su historial no se toca)
 *       note: "Sillín en el 5",        // opcional: "Nota de la máquina" (hasta 60 letras)
 *       measure: "time",               // opcional: se apuntan segundos, no repeticiones
 *                                      // (Plancha); sin él, repeticiones
 *       perSide: true,                 // opcional: repeticiones (o segundos) por lado
 *                                      // (Zancadas, Remo a una mano)
 *       createdAt: "..."
 *     }
 *   ],
 *   workouts: [
 *     {
 *       id: "w_...",
 *       date: "2026-12-04",            // fecha del entreno (AAAA-MM-DD)
 *       name: "Pierna",                // opcional ("" si no hay)
 *       notes: "",                     // opcional
 *       split: "push",                 // división (código de catalog.js); "custom" = Personalizado
 *       muscles: ["chest", "triceps"], // músculos elegidos para el entreno (códigos)
 *       routineDay: { routineId: "r_...", dayId: "d_..." },  // opcional: creado desde
 *                                      // un día de una rutina ("Hoy toca")
 *       exercises: [
 *         { id: "e_...",
 *           exerciseId: "x_...",       // a qué ejercicio del catálogo corresponde
 *           name: "Sentadilla",
 *           sets: [ { reps: 8, kg: 60, done: true }, ... ] },  // done: opcional, serie hecha (✓)
 *                                      // en los ejercicios por tiempo: { reps: 0, kg: 0, seconds: 45 }
 *                                      // (kg: lastre o peso opcional)
 *                                      // suggested: true = serie sugerida (copiada de la
 *                                      // última vez, en gris): no cuenta hasta tocarla
 *           superset: { id: "g_...", order: 1 },  // opcional: superserie de 2
 *                                      // ejercicios (order 1 = el primero, 2 = el segundo)
 *           target: { sets: 3, min: 8, max: 12 },  // opcional: objetivo copiado de la
 *                                      // rutina (así no cambia si se cambia la rutina)
 *           progressionKept: true,     // opcional: "Seguir con 40 kg" (no subir hoy)
 *         { id: "e_...",               // un bloque de cardio: sin series (sets vacío)
 *           exerciseId: "x_...", name: "Cinta", sets: [],
 *           cardio: { seconds: 1500, distance: 3.2, speed: 8.5, incline: 2,
 *                     calories: 250, heartRate: 140 } }
 *                                      // solo lo apuntado (también level, floors, steps
 *                                      // y done); distance en km, speed en km/h
 *       ],
 *       createdAt: "...",
 *       updatedAt: "..."
 *     }
 *   ]
 * }
 *
 * Historial de versiones:
 *   1 → solo "workouts" (los ejercicios eran solo un nombre)
 *   2 → se añade el catálogo "exercises" y cada ejercicio del entreno
 *       apunta a él con "exerciseId"
 *   3 → cada ejercicio del catálogo tiene "musclePart" (parte del músculo;
 *       null = el músculo entero, "Todo")
 *   4 → cada entreno tiene "split" (división) y "muscles" (músculos elegidos)
 *   5 → se añade "profile" (perfil vacío; los entrenos no cambian)
 *   6 → máquinas de cardio: "cardio" en el catálogo y en los bloques del
 *       entreno (los datos antiguos no cambian: no tenían cardio). Sube la
 *       versión para que una app sin actualizar no acepte una copia con
 *       cardio y lo pierda sin avisar.
 *   7 → ejercicios por tiempo y por lado: "measure" y "perSide" en el
 *       catálogo y "seconds" en las series (los datos antiguos no cambian:
 *       siguen siendo repeticiones). Sube por lo mismo que la 6.
 *   8 → "Mi peso" (bodyWeights y goalWeightKg en el perfil), series
 *       sugeridas (suggested) y superseries (superset). Si el perfil ya
 *       tenía peso, pasa a ser el primero de bodyWeights (con la fecha del
 *       día de la conversión). Lo demás no cambia.
 *   9 → "Mis rutinas" (routines), objetivo de los ejercicios (target),
 *       entrenos de rutina (routineDay) y progresión (progression en el
 *       perfil, con sus valores de siempre). Lo antiguo no cambia: solo se
 *       añade una lista de rutinas vacía.
 *
 * Las fotos de los ejercicios NO van aquí: se guardan aparte en IndexedDB
 * (base "gymapp-photos"), con el id del ejercicio del catálogo como clave.
 * Los ajustes de este móvil (fecha de la última copia...) tampoco: van en
 * la clave "gymapp:device" (ver "Ajustes de este móvil", abajo).
 */
(function () {
  'use strict';

  const { nameKey } = window.GymApp.utils;

  const STORAGE_KEY = 'gymapp:data';
  const SCHEMA_VERSION = 9;
  const CUSTOM_SPLIT = 'custom';
  const NOTE_MAX = 60;   // letras de la "Nota de la máquina"

  function emptyData() {
    return { schemaVersion: SCHEMA_VERSION, profile: cleanProfile(), bodyWeights: [], routines: [], exercises: [], workouts: [] };
  }

  // Perfil con la forma correcta: lo que falte o esté mal se queda vacío.
  function cleanProfile(p) {
    const src = p && typeof p === 'object' ? p : {};
    const positive = v => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
    return {
      name: typeof src.name === 'string' ? src.name.trim().slice(0, 40) : '',
      bodyWeightKg: positive(src.bodyWeightKg),
      goalWeightKg: positive(src.goalWeightKg),
      heightCm: positive(src.heightCm),
      units: src.units === 'lb' ? 'lb' : 'kg',
      progression: cleanProgression(src.progression)
    };
  }

  // Progresión (Ajustes): Sí / No y cuánto se propone subir con cada equipo,
  // en kilos y en libras (cada unidad con sus propios números redondos).
  const PROGRESSION_STEPS = {
    kg: { barbell: 2.5, dumbbell: 1, machine: 5, cable: 2.5 },
    lb: { barbell: 5, dumbbell: 2.5, machine: 10, cable: 5 }
  };
  const PROGRESSION_MAX = { kg: 10, lb: 20 };
  function cleanProgression(p) {
    const src = p && typeof p === 'object' ? p : {};
    const out = { enabled: src.enabled !== false };
    ['kg', 'lb'].forEach(unit => {
      const given = src[unit] && typeof src[unit] === 'object' ? src[unit] : {};
      out[unit] = {};
      Object.keys(PROGRESSION_STEPS[unit]).forEach(eq => {
        const v = Number(given[eq]);
        out[unit][eq] = Number.isFinite(v) && v > 0 && v <= PROGRESSION_MAX[unit]
          ? Math.round(v * 2) / 2 : PROGRESSION_STEPS[unit][eq];
      });
    });
    return out;
  }

  // ---------- Rutinas ----------

  const ROUTINE_NAME_MAX = 40;

  // Objetivo { sets, min, max } con la forma correcta: series de 0 a 10
  // (0 = cardio) y min ≤ max, enteros de 1 a 600. null si no vale.
  function cleanTarget(t) {
    if (!t || typeof t !== 'object') return null;
    const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || 0));
    let min = int(t.min, 0, 600), max = int(t.max, 0, 600);
    if (min <= 0 && max <= 0) return null;
    if (min <= 0) min = max;
    if (max <= 0) max = min;
    if (min > max) [min, max] = [max, min];
    return { sets: int(t.sets, 0, 10), min, max };
  }

  // Lista de rutinas con la forma correcta: un día por día de la semana
  // (de lunes a domingo) y como mucho una rutina activa.
  function cleanRoutines(list) {
    let activeSeen = false;
    return (Array.isArray(list) ? list : []).filter(r => r && typeof r === 'object').map(r => {
      const seen = new Set();
      const days = [];
      (Array.isArray(r.days) ? r.days : []).forEach(d => {
        const weekday = Number(d && d.weekday);
        if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7 || seen.has(weekday)) return;
        seen.add(weekday);
        days.push({
          id: typeof d.id === 'string' && d.id ? d.id : newId('d'),
          weekday,
          split: typeof d.split === 'string' && d.split ? d.split : null,
          exercises: (Array.isArray(d.exercises) ? d.exercises : [])
            .filter(x => x && typeof x.name === 'string' && x.name.trim())
            .map(x => ({
              exerciseId: typeof x.exerciseId === 'string' && x.exerciseId ? x.exerciseId : null,
              name: x.name.trim(),
              ...(cleanTarget(x) || { sets: 2, min: 10, max: 15 })
            }))
        });
      });
      days.sort((a, b) => a.weekday - b.weekday);
      const active = r.active === true && !activeSeen;
      if (active) activeSeen = true;
      const out = {
        id: typeof r.id === 'string' && r.id ? r.id : newId('r'),
        name: (typeof r.name === 'string' ? r.name.replace(/\s+/g, ' ').trim().slice(0, ROUTINE_NAME_MAX) : '') || 'Mi rutina',
        active,
        days,
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString()
      };
      if (r.example === true) out.example = true;
      return out;
    });
  }

  // Crea un identificador único, p. ej. "w_lx3k9a_4f2b"
  function newId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function newCatalogExercise(name, createdAt) {
    return {
      id: newId('x'),
      name,
      muscle: null,
      musclePart: null,
      secondaryMuscles: [],
      equipment: null,
      createdAt: createdAt || new Date().toISOString()
    };
  }

  // ---------- Conversión de datos antiguos ----------

  // Versión 1 → 2: crea el catálogo a partir de los nombres ya usados.
  function migrateV1toV2(data) {
    const byKey = new Map();
    data.exercises = [];
    data.workouts.forEach(w => {
      (w.exercises || []).forEach(ex => {
        const key = nameKey(ex.name);
        if (!byKey.has(key)) {
          const entry = newCatalogExercise(ex.name.trim(), w.createdAt);
          byKey.set(key, entry);
          data.exercises.push(entry);
        }
        ex.exerciseId = byKey.get(key).id;
      });
    });
    data.schemaVersion = 2;
    return data;
  }

  // Versión 2 → 3: todos los ejercicios empiezan con la parte "Todo" (null),
  // así se ven igual que antes.
  function migrateV2toV3(data) {
    data.exercises.forEach(entry => {
      if (!('musclePart' in entry)) entry.musclePart = null;
    });
    data.schemaVersion = 3;
    return data;
  }

  // Versión 3 → 4: los entrenos antiguos pasan a "Personalizado", con los
  // músculos de sus ejercicios ya elegidos. Así se ven igual que antes.
  function migrateV3toV4(data) {
    const muscleOf = new Map(data.exercises.map(entry => [entry.id, entry.muscle]));
    data.workouts.forEach(w => {
      if (!w.split) w.split = CUSTOM_SPLIT;
      if (!Array.isArray(w.muscles)) {
        w.muscles = uniqueCodes((w.exercises || []).map(ex => muscleOf.get(ex.exerciseId)));
      }
    });
    data.schemaVersion = 4;
    return data;
  }

  // Versión 4 → 5: se añade el perfil, vacío. Los entrenos no se tocan.
  function migrateV4toV5(data) {
    data.profile = cleanProfile(data.profile);
    data.schemaVersion = 5;
    return data;
  }

  // Versión 5 → 6: llega el cardio. Los datos antiguos no tienen cardio,
  // así que no cambia nada más que el número de versión.
  function migrateV5toV6(data) {
    data.schemaVersion = 6;
    return data;
  }

  // Versión 6 → 7: llegan los ejercicios por tiempo y por lado. Lo antiguo
  // sigue siendo por repeticiones y sin lado: no cambia nada más que el
  // número de versión.
  function migrateV6toV7(data) {
    data.schemaVersion = 7;
    return data;
  }

  // Fecha de hoy (AAAA-MM-DD, hora del móvil).
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // Versión 7 → 8: llega "Mi peso". Si el perfil ya tenía un peso, es el
  // primero de la lista (con la fecha de hoy: no se sabe cuándo se apuntó).
  // Los entrenos no cambian (no tenían series sugeridas ni superseries).
  function migrateV7toV8(data) {
    if (!Array.isArray(data.bodyWeights)) data.bodyWeights = [];
    const kg = data.profile && data.profile.bodyWeightKg;
    if (data.bodyWeights.length === 0 && typeof kg === 'number' && kg > 0) {
      data.bodyWeights.push({ date: todayISO(), kg });
    }
    data.schemaVersion = 8;
    return data;
  }

  // Versión 8 → 9: llegan "Mis rutinas". Se añade una lista vacía; lo
  // demás no cambia (la progresión del perfil la pone cleanProfile).
  function migrateV8toV9(data) {
    if (!Array.isArray(data.routines)) data.routines = [];
    data.schemaVersion = 9;
    return data;
  }

  // Lista de pesos con la forma correcta: fechas válidas, kilos > 0, uno
  // por día (el último gana), de la más antigua a la más nueva.
  function cleanBodyWeights(list) {
    const byDate = new Map();
    (Array.isArray(list) ? list : []).forEach(item => {
      if (!item || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return;
      const kg = Number(item.kg);
      if (Number.isFinite(kg) && kg > 0) byDate.set(item.date, { date: item.date, kg });
    });
    return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  // Lo apuntado en un bloque de cardio: solo números mayores que 0 de la
  // lista CARDIO_KEYS (lo demás se quita), y done si está marcado.
  const CARDIO_KEYS = ['seconds', 'distance', 'speed', 'incline', 'level', 'floors', 'steps', 'calories', 'heartRate'];
  function cleanCardio(c) {
    const out = {};
    CARDIO_KEYS.forEach(key => {
      const v = Number(c[key]);
      if (Number.isFinite(v) && v > 0) out[key] = v;
    });
    if (c.done === true) out.done = true;
    return out;
  }

  // Lista de códigos sin vacíos ni repetidos, en el mismo orden.
  function uniqueCodes(list) {
    return [...new Set(list.filter(code => typeof code === 'string' && code))];
  }

  // Lleva cualquier versión anterior a la actual, paso a paso.
  function migrate(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.workouts)) {
      throw new Error('Los datos no tienen el formato esperado.');
    }
    const version = data.schemaVersion || 1;
    if (version > SCHEMA_VERSION) {
      throw new Error('Estos datos son de una versión más nueva de la app.');
    }
    if (version < 2) migrateV1toV2(data);
    if (!Array.isArray(data.exercises)) {
      throw new Error('Los datos no tienen el formato esperado.');
    }
    if (version < 3) migrateV2toV3(data);
    if (version < 4) migrateV3toV4(data);
    if (version < 5) migrateV4toV5(data);
    if (version < 6) migrateV5toV6(data);
    if (version < 7) migrateV6toV7(data);
    data.profile = cleanProfile(data.profile);   // por si una copia lo trae estropeado
    if (version < 8) migrateV7toV8(data);
    data.bodyWeights = cleanBodyWeights(data.bodyWeights);
    // El peso del perfil es siempre el último apuntado.
    if (data.bodyWeights.length) data.profile.bodyWeightKg = data.bodyWeights[data.bodyWeights.length - 1].kg;
    if (version < 9) migrateV8toV9(data);
    data.routines = cleanRoutines(data.routines);
    return data;
  }

  // ---------- Leer y escribir ----------

  function readAll() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    const parsed = JSON.parse(raw);
    const wasOld = (parsed.schemaVersion || 1) < SCHEMA_VERSION;
    const data = migrate(parsed);
    // Si se han convertido datos antiguos, se guardan ya convertidos.
    if (wasOld) writeAll(data);
    return data;
  }

  function writeAll(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  // Copia profunda, para que nadie modifique los datos guardados "por accidente".
  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // Ordena del más reciente al más antiguo.
  function byNewest(a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  }

  // ---------- Entrenos ----------

  async function getAllWorkouts() {
    return clone(readAll().workouts).sort(byNewest);
  }

  async function getWorkout(id) {
    const found = readAll().workouts.find(w => w.id === id);
    return found ? clone(found) : null;
  }

  // Guarda un entreno: si no tiene id, lo crea; si lo tiene, lo actualiza.
  async function saveWorkout(workout) {
    const data = readAll();
    const now = new Date().toISOString();
    const w = clone(workout);

    w.name = w.name || '';
    w.notes = w.notes || '';
    w.split = w.split || CUSTOM_SPLIT;
    w.muscles = uniqueCodes(Array.isArray(w.muscles) ? w.muscles : []);
    w.exercises = (w.exercises || []).map(ex => {
      const item = {
        id: ex.id || newId('e'),
        exerciseId: ex.exerciseId || null,
        name: ex.name,
        // done (serie hecha, el ✓) solo se guarda si está marcada.
        sets: (ex.sets || []).map(s => {
          const set = { reps: Number(s.reps) || 0, kg: Number(s.kg) || 0 };
          // seconds (ejercicios por tiempo) solo se guarda si hay tiempo.
          const seconds = Math.round(Number(s.seconds));
          if (seconds > 0) set.seconds = seconds;
          if (s.done === true) set.done = true;
          else if (s.suggested === true) set.suggested = true;   // una serie hecha no es sugerida
          return set;
        })
      };
      // Objetivo copiado de la rutina y "Seguir con 40 kg".
      const target = cleanTarget(ex.target);
      if (target) item.target = target;
      if (ex.progressionKept === true) item.progressionKept = true;
      // Superserie: { id, order } (order 1 o 2).
      const sup = ex.superset;
      if (sup && typeof sup.id === 'string' && (sup.order === 1 || sup.order === 2)) {
        item.superset = { id: sup.id, order: sup.order };
      }
      // Bloque de cardio: lo apuntado en la máquina (sin series).
      if (ex.cardio && typeof ex.cardio === 'object') {
        item.sets = [];
        item.cardio = cleanCardio(ex.cardio);
      }
      return item;
    });
    // Día de rutina del que salió (para "Hoy toca").
    const rd = w.routineDay;
    if (rd && typeof rd.routineId === 'string' && typeof rd.dayId === 'string') {
      w.routineDay = { routineId: rd.routineId, dayId: rd.dayId };
    } else {
      delete w.routineDay;
    }
    w.updatedAt = now;

    const index = w.id ? data.workouts.findIndex(x => x.id === w.id) : -1;
    if (index >= 0) {
      w.createdAt = data.workouts[index].createdAt;
      data.workouts[index] = w;
    } else {
      w.id = w.id || newId('w');
      w.createdAt = now;
      data.workouts.push(w);
    }

    writeAll(data);
    return clone(w);
  }

  async function deleteWorkout(id) {
    const data = readAll();
    data.workouts = data.workouts.filter(w => w.id !== id);
    writeAll(data);
  }

  // Borra varios entrenos de una vez. Devuelve cuántos se han borrado.
  async function deleteWorkouts(ids) {
    const data = readAll();
    const remove = new Set(ids);
    const before = data.workouts.length;
    data.workouts = data.workouts.filter(w => !remove.has(w.id));
    writeAll(data);
    return before - data.workouts.length;
  }

  // ---------- Catálogo de ejercicios ----------

  async function getCatalog() {
    return clone(readAll().exercises);
  }

  // Devuelve el ejercicio del catálogo con ese nombre; si no existe, lo crea.
  // Respuesta: { entry, created } (created = true si es nuevo).
  async function findOrCreateCatalogExercise(name) {
    const data = readAll();
    const key = nameKey(name);
    let entry = data.exercises.find(x => nameKey(x.name) === key);
    let created = false;
    if (!entry) {
      entry = newCatalogExercise(name.trim());
      data.exercises.push(entry);
      writeAll(data);
      created = true;
    }
    return { entry: clone(entry), created };
  }

  // Cambia datos de un ejercicio del catálogo (músculo, equipo...).
  // El nombre y el id no se cambian aquí.
  async function updateCatalogExercise(id, changes) {
    const data = readAll();
    const entry = data.exercises.find(x => x.id === id);
    if (!entry) throw new Error('No se encuentra ese ejercicio en el catálogo.');
    ['muscle', 'musclePart', 'secondaryMuscles', 'equipment', 'restSeconds', 'cardio'].forEach(field => {
      if (field in changes) entry[field] = changes[field];
    });
    // hidden: escondida de "Tus máquinas"; perSide: por lado (solo se
    // guardan si son true).
    ['hidden', 'perSide'].forEach(field => {
      if (!(field in changes)) return;
      if (changes[field] === true) entry[field] = true;
      else delete entry[field];
    });
    // measure: "time" = por tiempo; cualquier otra cosa = repeticiones (sin campo).
    if ('measure' in changes) {
      if (changes.measure === 'time') entry.measure = 'time';
      else delete entry.measure;
    }
    // note: "Nota de la máquina" (texto corto; vacía = sin nota).
    if ('note' in changes) {
      const note = typeof changes.note === 'string' ? changes.note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX) : '';
      if (note) entry.note = note;
      else delete entry.note;
    }
    writeAll(data);
    return clone(entry);
  }

  // Cambia el nombre de un ejercicio del catálogo (p. ej. "elíptica" →
  // "Elíptica") y el de todas sus veces en los entrenos.
  // Si por lo que fuera hubiera otro ejercicio del catálogo con el mismo
  // nombre (sin mirar mayúsculas ni tildes), se juntan en uno: sus entrenos
  // pasan a este y se completa lo que le falte (nota, descanso...).
  // Su foto se conserva solo si este no tiene.
  async function renameCatalogExercise(id, newName) {
    const data = readAll();
    const entry = data.exercises.find(x => x.id === id);
    if (!entry) throw new Error('No se encuentra ese ejercicio en el catálogo.');
    const key = nameKey(newName);
    const twins = data.exercises.filter(x => x.id !== id && nameKey(x.name) === key);
    // Se completa lo que le falte (no el id, el nombre ni "escondida").
    twins.forEach(twin => {
      Object.keys(twin).forEach(field => {
        if (['id', 'name', 'hidden'].includes(field)) return;
        if (!(field in entry) || entry[field] == null) entry[field] = twin[field];
      });
    });
    const twinIds = new Set(twins.map(t => t.id));
    entry.name = newName;
    data.exercises = data.exercises.filter(x => !twinIds.has(x.id));
    data.workouts.forEach(w => w.exercises.forEach(ex => {
      if (twinIds.has(ex.exerciseId)) ex.exerciseId = id;
      if (ex.exerciseId === id) ex.name = newName;
    }));
    data.routines.forEach(r => r.days.forEach(d => d.exercises.forEach(ex => {
      if (twinIds.has(ex.exerciseId)) ex.exerciseId = id;
      if (ex.exerciseId === id) ex.name = newName;
    })));
    writeAll(data);
    // Fotos de los ejercicios juntados: si este no tiene, se queda con la
    // primera que haya; las demás se borran. Va aparte (sin esperar), para
    // no frenar la app; si el almacén de fotos no se abre, da igual.
    if (twinIds.size) {
      (async () => {
        let has = Boolean(await getPhoto(id));
        for (const twinId of twinIds) {
          const record = await photoTask('readonly', store => store.get(twinId));
          if (record && !has) {
            await photoTask('readwrite', store => store.put(record, id));
            has = true;
          }
          await deletePhoto(twinId);
        }
      })().catch(() => {});
    }
    return clone(entry);
  }

  // ---------- Fotos de los ejercicios ----------
  // Van aparte, en IndexedDB (localStorage tiene poco espacio para imágenes).
  // Una foto por ejercicio del catálogo: la clave es su id ("x_...") y se
  // guarda { blob, updatedAt }. Las fotos nunca salen del móvil.

  const PHOTO_DB = 'gymapp-photos';
  const PHOTO_STORE = 'photos';
  let photoDbPromise = null;

  function openPhotoDb() {
    if (!photoDbPromise) {
      photoDbPromise = new Promise((resolve, reject) => {
        if (!window.indexedDB) { reject(new Error('Este navegador no puede guardar fotos.')); return; }
        const request = indexedDB.open(PHOTO_DB, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(PHOTO_STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error('No se ha podido abrir el almacén de fotos.'));
      });
      // Si falla, se vuelve a intentar la próxima vez.
      photoDbPromise.catch(() => { photoDbPromise = null; });
    }
    return photoDbPromise;
  }

  // Hace una operación en el almacén de fotos y espera a que quede guardada.
  async function photoTask(mode, work) {
    const db = await openPhotoDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE, mode);
      const request = work(tx.objectStore(PHOTO_STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(new Error('No se ha podido guardar la foto (¿móvil sin espacio?).'));
      tx.onabort = tx.onerror;
    });
  }

  // Pide al móvil que no borre por su cuenta lo que guarda la app
  // (los navegadores pueden hacerlo si falta espacio). Si dice que no, da igual.
  let persistAsked = false;
  function askPersistence() {
    if (persistAsked) return;
    persistAsked = true;
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
  }

  // Foto (Blob) de un ejercicio del catálogo, o null si no tiene.
  async function getPhoto(exerciseId) {
    const record = await photoTask('readonly', store => store.get(exerciseId));
    return record ? record.blob : null;
  }

  // Guarda (o sustituye) la foto de un ejercicio del catálogo.
  async function savePhoto(exerciseId, blob) {
    askPersistence();
    await photoTask('readwrite', store => store.put({ blob, updatedAt: new Date().toISOString() }, exerciseId));
  }

  // Borra la foto de un ejercicio del catálogo (si no tenía, no pasa nada).
  async function deletePhoto(exerciseId) {
    await photoTask('readwrite', store => store.delete(exerciseId));
  }

  // Todas las fotos: [{ exerciseId, blob, updatedAt }] (para la copia de seguridad).
  async function getAllPhotos() {
    return photoTask('readonly', store => {
      const keys = store.getAllKeys();
      const values = store.getAll();
      return { get result() { return keys.result.map((key, i) => ({ exerciseId: key, ...values.result[i] })); } };
    });
  }

  // Cuántas fotos hay y cuánto ocupan (en bytes). Si el almacén no se
  // puede abrir, cuenta como sin fotos.
  async function getPhotoStats() {
    try {
      const photos = await getAllPhotos();
      return { count: photos.length, bytes: photos.reduce((sum, p) => sum + p.blob.size, 0) };
    } catch (err) {
      return { count: 0, bytes: 0 };
    }
  }

  // Borra las fotos de ejercicios que ya no están en el catálogo
  // (no se verían nunca y ocuparían sitio).
  async function removeOrphanPhotos(catalogIds) {
    const keep = new Set(catalogIds);
    const ids = await photoTask('readonly', store => store.getAllKeys());
    const orphans = ids.filter(id => !keep.has(id));
    if (orphans.length) {
      await photoTask('readwrite', store => { orphans.forEach(id => store.delete(id)); return {}; });
    }
  }

  // ---------- Perfil ----------

  async function getProfile() {
    return clone(readAll().profile);
  }

  // changes: solo los campos que cambian, p. ej. { name: "Franklin" }.
  // Devuelve el perfil guardado.
  async function saveProfile(changes) {
    const data = readAll();
    data.profile = cleanProfile({ ...data.profile, ...changes });
    writeAll(data);
    return clone(data.profile);
  }

  // ---------- Mi peso ----------

  async function getBodyWeights() {
    return clone(readAll().bodyWeights);
  }

  // El peso del perfil es siempre el último apuntado (o null si no hay).
  function syncProfileWeight(data) {
    const last = data.bodyWeights[data.bodyWeights.length - 1];
    data.profile.bodyWeightKg = last ? last.kg : null;
  }

  // Apunta el peso de un día (si ese día ya tenía, lo sustituye).
  // Devuelve la lista guardada.
  async function saveBodyWeight(date, kg) {
    const data = readAll();
    data.bodyWeights = cleanBodyWeights([...data.bodyWeights.filter(x => x.date !== date), { date, kg }]);
    syncProfileWeight(data);
    writeAll(data);
    return clone(data.bodyWeights);
  }

  async function deleteBodyWeight(date) {
    const data = readAll();
    data.bodyWeights = data.bodyWeights.filter(x => x.date !== date);
    syncProfileWeight(data);
    writeAll(data);
    return clone(data.bodyWeights);
  }

  // ---------- Mis rutinas ----------

  async function getRoutines() {
    return clone(readAll().routines);
  }

  // Guarda la lista entera de rutinas (la lógica de cambiarlas está en
  // routines.js). Devuelve la lista guardada, ya comprobada.
  async function saveRoutines(list) {
    const data = readAll();
    data.routines = cleanRoutines(clone(list));
    writeAll(data);
    return clone(data.routines);
  }

  // ---------- Copia de seguridad ----------

  // Todo junto, para la copia de seguridad (sin fotos: van aparte con getAllPhotos).
  async function exportData() {
    return clone(readAll());
  }

  // Sustituye todos los datos por los de una copia de seguridad
  // (si la copia es de una versión antigua, se convierte).
  // photos: [{ exerciseId, blob, updatedAt }] si la copia trae fotos; sustituyen
  // a las del móvil de esos ejercicios. Las demás fotos del móvil se conservan,
  // salvo las de ejercicios que ya no existen en los datos importados.
  // Si la copia es anterior al perfil (no trae "profile"), se conserva el del móvil.
  async function importData(data, photos) {
    const hasProfile = data && typeof data.profile === 'object' && data.profile !== null;
    const hasRoutines = data && Array.isArray(data.routines);
    const checked = migrate(clone(data));
    // Copia anterior a las rutinas (versión 8 o antes): se conservan las del móvil.
    if (!hasRoutines) checked.routines = readAll().routines;
    if (!hasProfile) {
      // Copia anterior al perfil: se conservan el perfil y los pesos del móvil.
      const current = readAll();
      checked.profile = current.profile;
      checked.bodyWeights = current.bodyWeights;
    }
    // Primero las fotos (todas o ninguna): si no caben, no se ha tocado nada.
    if (photos && photos.length) {
      askPersistence();
      await photoTask('readwrite', store => {
        photos.forEach(p => store.put({ blob: p.blob, updatedAt: p.updatedAt || new Date().toISOString() }, p.exerciseId));
        return {};
      });
    }
    writeAll(checked);
    try {
      await removeOrphanPhotos(checked.exercises.map(entry => entry.id));
    } catch (err) {
      // Si el almacén de fotos no se puede abrir, los datos ya están importados.
    }
  }

  // ---------- Borrar todo ----------

  // Borra entrenos, catálogo, perfil y fotos: la app queda como recién
  // instalada. Los ajustes de este móvil (tema, bienvenida vista, fecha de
  // la última copia) se conservan.
  async function deleteAllData() {
    // Primero las fotos: si el almacén no se puede abrir, se borra lo demás igual.
    try {
      await photoTask('readwrite', store => store.clear());
    } catch (err) {
      // Sin almacén de fotos no hay fotos que borrar.
    }
    writeAll(emptyData());
  }

  // ---------- Ajustes de este móvil ----------
  // Cosas de cada móvil que NO van en la copia de seguridad: fecha de la
  // última copia exportada (lastBackupAt), tema (theme) y bienvenida vista
  // (welcomeSeen). Van en una clave aparte de los datos.
  const DEVICE_KEY = 'gymapp:device';

  function readDevice() {
    try {
      const parsed = JSON.parse(localStorage.getItem(DEVICE_KEY));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
      return {};   // si estuviera estropeado, se empieza de cero (no son datos de entrenos)
    }
  }

  async function getDeviceSettings() {
    return readDevice();
  }

  async function setDeviceSetting(key, value) {
    const settings = readDevice();
    settings[key] = value;
    localStorage.setItem(DEVICE_KEY, JSON.stringify(settings));
    return clone(settings);
  }

  window.GymApp.storage = {
    deleteAllData,
    getDeviceSettings,
    setDeviceSetting,
    getProfile,
    getBodyWeights,
    saveBodyWeight,
    getRoutines,
    saveRoutines,
    deleteBodyWeight,
    saveProfile,
    getAllWorkouts,
    getWorkout,
    saveWorkout,
    deleteWorkout,
    deleteWorkouts,
    getCatalog,
    findOrCreateCatalogExercise,
    updateCatalogExercise,
    renameCatalogExercise,
    getPhoto,
    savePhoto,
    deletePhoto,
    getAllPhotos,
    getPhotoStats,
    exportData,
    importData
  };
})();
