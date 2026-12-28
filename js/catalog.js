/*
 * catalog.js — el catálogo de ejercicios: listas de músculos, equipos y
 * divisiones de entrenamiento, y cambiar el músculo / equipo de un ejercicio.
 *
 * Cada músculo y equipo tiene un "código" fijo (p. ej. "chest") que es lo
 * que se guarda, y un nombre para mostrar ("Pecho"). Así se puede cambiar
 * el nombre que se ve sin estropear los datos guardados, y la futura
 * figura del cuerpo usará esos mismos códigos.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;

  const MUSCLES = [
    { code: 'chest', label: 'Pecho' },
    { code: 'back', label: 'Espalda' },
    { code: 'traps', label: 'Trapecio' },
    { code: 'shoulders', label: 'Hombros' },
    { code: 'biceps', label: 'Bíceps' },
    { code: 'triceps', label: 'Tríceps' },
    { code: 'forearms', label: 'Antebrazos' },
    { code: 'abs', label: 'Abdominales' },
    { code: 'lower_back', label: 'Lumbares' },
    { code: 'glutes', label: 'Glúteos' },
    { code: 'quads', label: 'Cuádriceps' },
    { code: 'hamstrings', label: 'Isquiotibiales' },
    { code: 'calves', label: 'Gemelos' },
    { code: 'adductors', label: 'Aductores' },
    { code: 'abductors', label: 'Abductores' }
  ];

  // Partes de algunos músculos (opcional). Sin parte (null) = "Todo".
  // "short" es lo que se ve entre paréntesis: "Espalda (media)".
  const MUSCLE_PARTS = {
    shoulders: [
      { code: 'front', label: 'Anterior', short: 'anterior' },
      { code: 'side', label: 'Lateral', short: 'lateral' },
      { code: 'rear', label: 'Posterior', short: 'posterior' }
    ],
    chest: [
      { code: 'upper', label: 'Superior', short: 'superior' },
      { code: 'middle', label: 'Medio', short: 'medio' },
      { code: 'lower', label: 'Inferior', short: 'inferior' }
    ],
    back: [
      { code: 'lats', label: 'Dorsales', short: 'dorsales' },
      { code: 'mid', label: 'Espalda media', short: 'media' }
    ],
    biceps: [
      { code: 'long', label: 'Cabeza larga', short: 'cabeza larga' },
      { code: 'short', label: 'Cabeza corta', short: 'cabeza corta' },
      { code: 'brachialis', label: 'Braquial', short: 'braquial' }
    ],
    // Lateral y medial van juntas (la diferencia entre ellas es pequeña);
    // en el dibujo de detalle sí se ven las tres cabezas.
    triceps: [
      { code: 'long', label: 'Cabeza larga', short: 'cabeza larga' },
      { code: 'lat_med', label: 'Lateral y medial', short: 'lateral y medial' }
    ],
    // Flexores: cara de la palma (y el agarre). Extensores: cara del dorso.
    // Braquiorradial: lado del pulgar, cerca del codo (curl con la palma abajo).
    forearms: [
      { code: 'flexors', label: 'Flexores', short: 'flexores' },
      { code: 'extensors', label: 'Extensores', short: 'extensores' },
      { code: 'brachioradialis', label: 'Braquiorradial', short: 'braquiorradial' }
    ],
    // Recto femoral: el del centro; trabaja más al estirar la rodilla con la
    // cadera estirada. Vastos: los de los lados (sentadillas, prensa, zancadas).
    quads: [
      { code: 'rectus', label: 'Recto femoral', short: 'recto femoral' },
      { code: 'vasti', label: 'Vastos', short: 'vastos' }
    ],
    // Gemelo: con la rodilla estirada. Sóleo: con la rodilla doblada (sentado).
    calves: [
      { code: 'gastroc', label: 'Gemelo', short: 'gemelo' },
      { code: 'soleus', label: 'Sóleo', short: 'sóleo' }
    ],
    // Superior: subir los hombros (encogimientos). Medio: juntar los omóplatos
    // con los codos abiertos. Inferior: bajar los omóplatos, brazos en "Y".
    traps: [
      { code: 'upper', label: 'Superior', short: 'superior' },
      { code: 'middle', label: 'Medio', short: 'medio' },
      { code: 'lower', label: 'Inferior', short: 'inferior' }
    ],
    // Recto: encoger el tronco o subir las piernas. Oblicuos: girar, doblarse
    // de lado o aguantar sin girar.
    abs: [
      { code: 'rectus', label: 'Recto abdominal', short: 'recto' },
      { code: 'obliques', label: 'Oblicuos', short: 'oblicuos' }
    ]
  };

  const EQUIPMENT = [
    { code: 'machine', label: 'Máquina' },
    { code: 'barbell', label: 'Barra' },
    { code: 'dumbbell', label: 'Mancuernas' },
    { code: 'cable', label: 'Polea' },
    { code: 'bodyweight', label: 'Peso corporal' }
  ];

  // Divisiones de entrenamiento y los músculos que traen ya marcados.
  // "custom" (Personalizado) no trae ninguno: los elige el usuario.
  // hint: qué se trabaja, en pocas palabras (portada, si aún no se ha entrenado).
  const SPLITS = [
    { code: 'upper', label: 'Tren superior', hint: 'Pecho, espalda y brazos',
      muscles: ['chest', 'back', 'traps', 'shoulders', 'biceps', 'triceps', 'forearms'] },
    { code: 'lower', label: 'Tren inferior', hint: 'Piernas y abdomen',
      muscles: ['glutes', 'quads', 'hamstrings', 'calves', 'adductors', 'abductors', 'lower_back', 'abs'] },
    { code: 'legs', label: 'Piernas', hint: 'Muslos y glúteos',
      muscles: ['quads', 'hamstrings', 'glutes', 'calves'] },
    { code: 'push', label: 'Empuje', hint: 'Pecho, hombros y tríceps',
      muscles: ['chest', 'shoulders', 'triceps'] },
    { code: 'pull', label: 'Jalón', hint: 'Espalda y bíceps',
      muscles: ['back', 'traps', 'biceps', 'forearms'] },
    { code: 'full', label: 'Cuerpo completo', hint: 'Un poco de todo',
      muscles: ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs'] },
    // Cardio: entreno solo de máquinas de cardio (sin músculos).
    { code: 'cardio', label: 'Cardio', muscles: [] },
    { code: 'custom', label: 'Personalizado', muscles: [] }
  ];

  // ---------- Cardio ----------
  // En el entreno, el cardio va en su propia sección, "Cardio" (código
  // CARDIO). No es un músculo: nunca va en la lista de músculos del entreno
  // ni colorea la figura del cuerpo.
  const CARDIO = 'cardio';

  // Lo que se puede apuntar en una máquina de cardio (además del tiempo,
  // que va siempre y se guarda en segundos). Se guarda con estos nombres.
  // max / min: fuera de estos números la app pregunta "¿Seguro?" antes de
  // guardar (para que un error al escribir no se quede como récord).
  // unit: 'distance' (se guarda en km; se ve en km o millas) o 'speed'
  // (se guarda en km/h; se ve en km/h o mph). suffix: lo que va detrás.
  const CARDIO_FIELDS = {
    distance: { label: 'Distancia', unit: 'distance', max: 100 },
    speed: { label: 'Velocidad', unit: 'speed', max: 25 },
    incline: { label: 'Inclinación', suffix: '%', max: 40 },
    level: { label: 'Nivel', integer: true, max: 30 },
    floors: { label: 'Pisos', integer: true, max: 300 },
    steps: { label: 'Pasos', integer: true, max: 20000 },
    calories: { label: 'Calorías', suffix: 'kcal', integer: true, max: 3000 },
    heartRate: { label: 'Pulso medio', suffix: 'ppm', integer: true, min: 40, max: 220 }
  };
  // Tiempo máximo antes de preguntar "¿Seguro?" (en segundos): 300 min.
  const CARDIO_MAX_SECONDS = 300 * 60;
  // Calorías y pulso medio salen en todas las máquinas (tal como los marca
  // la máquina; la app no calcula calorías).
  const CARDIO_COMMON = ['calories', 'heartRate'];

  // Máquinas de cardio: código fijo (se guarda en el ejercicio del catálogo,
  // campo "cardio"), nombre y qué se apunta en cada una. "note" sale debajo
  // del nombre en Recomendados. "other" = Otra máquina de cardio (el nombre
  // lo escribe el usuario).
  const CARDIO_MACHINES = [
    { code: 'treadmill', label: 'Cinta', fields: ['distance', 'speed', 'incline'] },
    { code: 'curved', label: 'Cinta curva', note: 'Sin motor', fields: ['distance'] },
    { code: 'elliptical', label: 'Elíptica', fields: ['distance', 'level'] },
    { code: 'bike', label: 'Bicicleta estática', fields: ['distance', 'level'] },
    { code: 'recumbent', label: 'Bicicleta reclinada', fields: ['distance', 'level'] },
    { code: 'spinning', label: 'Bicicleta de spinning', fields: ['level'] },
    { code: 'arm_bike', label: 'Bicicleta de brazos', fields: ['level'] },
    { code: 'stairs', label: 'Escaladora', note: 'Escalera de peldaños', fields: ['level', 'floors'] },
    { code: 'stepper', label: 'Stepper', fields: ['level', 'steps'] },
    { code: 'rower', label: 'Remo', fields: ['distance', 'level'] },
    { code: 'skierg', label: 'SkiErg', fields: ['distance', 'level'] },
    { code: 'air_bike', label: 'Air bike', fields: [] },
    { code: 'other', label: 'Otra máquina de cardio', fields: ['level'] }
  ];
  const OTHER_MACHINE = 'other';

  // La máquina de un código (si no se conoce, "Otra máquina de cardio").
  function cardioMachine(code) {
    return CARDIO_MACHINES.find(m => m.code === code) || CARDIO_MACHINES.find(m => m.code === OTHER_MACHINE);
  }

  // Lo que se apunta en una máquina, en orden: sus casillas + calorías y pulso.
  function cardioFields(code) {
    return [...cardioMachine(code).fields, ...CARDIO_COMMON];
  }

  // Nombre de una sección del entreno: un músculo ("Pecho") o "Cardio".
  function sectionLabel(code) {
    return code === CARDIO ? 'Cardio' : muscleLabel(code);
  }

  function labelOf(list, code) {
    const item = list.find(x => x.code === code);
    return item ? item.label : '';
  }

  function muscleLabel(code) { return labelOf(MUSCLES, code); }
  function equipmentLabel(code) { return labelOf(EQUIPMENT, code); }
  function splitLabel(code) { return labelOf(SPLITS, code); }

  // Músculos que trae marcados una división ([] si no existe o es Personalizado).
  function splitMuscles(code) {
    const split = SPLITS.find(x => x.code === code);
    return split ? split.muscles.slice() : [];
  }

  // Ordena códigos de músculos como en la lista MUSCLES (Pecho, Espalda...).
  function sortMuscles(codes) {
    const order = MUSCLES.map(m => m.code);
    return codes.filter(c => order.includes(c)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }

  // Partes de un músculo ([] si no tiene).
  function partsOf(muscleCode) { return MUSCLE_PARTS[muscleCode] || []; }

  function findPart(muscleCode, partCode) {
    return partsOf(muscleCode).find(p => p.code === partCode) || null;
  }

  // "Hombros (lateral)", "Hombros", "" ...
  function muscleText(entry) {
    const name = muscleLabel(entry.muscle);
    const part = findPart(entry.muscle, entry.musclePart);
    return name && part ? name + ' (' + part.short + ')' : name;
  }

  // "Hombros (lateral) · Mancuernas", "Pecho", "" ...
  // Por tiempo o por lado, al final: "Abdominales · Peso corporal · Por tiempo".
  // Las máquinas de cardio: "Cardio".
  function detailsText(entry) {
    if (entry.cardio) return 'Cardio';
    return [muscleText(entry), equipmentLabel(entry.equipment),
      entry.measure === 'time' ? 'Por tiempo' : '', entry.perSide ? 'Por lado' : '']
      .filter(Boolean).join(' · ');
  }

  // Cambia el músculo principal, su parte, el equipo, cómo se mide y/o si
  // es por lado, de un ejercicio del catálogo.
  // changes: { muscle?: código o null, musclePart?: código o null, equipment?: código o null,
  //   measure?: "time" o "reps", perSide?: true / false }
  // Al cambiar el músculo, la parte vuelve a "Todo" (salvo que venga también).
  async function updateDetails(exerciseId, changes) {
    const clean = {};
    if ('muscle' in changes) {
      if (changes.muscle && !muscleLabel(changes.muscle)) throw new Error('Músculo no válido.');
      clean.muscle = changes.muscle || null;
      clean.musclePart = null;
    }
    if (changes.musclePart) {
      let muscle = clean.muscle;
      if (!('muscle' in changes)) {
        const entry = (await storage.getCatalog()).find(x => x.id === exerciseId);
        muscle = entry ? entry.muscle : null;
      }
      if (!findPart(muscle, changes.musclePart)) throw new Error('Parte del músculo no válida.');
      clean.musclePart = changes.musclePart;
    } else if ('musclePart' in changes) {
      clean.musclePart = null;
    }
    if ('equipment' in changes) {
      if (changes.equipment && !equipmentLabel(changes.equipment)) throw new Error('Equipo no válido.');
      clean.equipment = changes.equipment || null;
    }
    if ('measure' in changes) clean.measure = changes.measure === 'time' ? 'time' : 'reps';
    if ('perSide' in changes) clean.perSide = changes.perSide === true;
    return storage.updateCatalogExercise(exerciseId, clean);
  }

  // Quita una máquina de "Tus máquinas" (se esconde). Sus entrenos y su
  // progreso no se tocan; si se vuelve a añadir, vuelve a la lista.
  function hideMachine(exerciseId) {
    return storage.updateCatalogExercise(exerciseId, { hidden: true });
  }

  window.GymApp.catalog = {
    hideMachine,
    MUSCLES,
    EQUIPMENT,
    MUSCLE_PARTS,
    SPLITS,
    CARDIO,
    CARDIO_FIELDS,
    CARDIO_MAX_SECONDS,
    CARDIO_MACHINES,
    OTHER_MACHINE,
    cardioMachine,
    cardioFields,
    sectionLabel,
    splitLabel,
    splitMuscles,
    sortMuscles,
    partsOf,
    muscleText,
    muscleLabel,
    equipmentLabel,
    detailsText,
    updateDetails
  };
})();
