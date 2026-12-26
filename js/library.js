/*
 * library.js — biblioteca de ejercicios recomendados, por músculo.
 * Solo datos: nombre, parte (o null), equipo y músculos secundarios, con los
 * códigos de catalog.js.
 * Al añadir uno al entreno se guarda como un ejercicio más del catálogo.
 *
 * Regla: cada nombre sale en UN solo músculo (así "la última vez" no se mezcla).
 */
(function () {
  'use strict';

  const { nameKey } = window.GymApp.utils;

  // Atajo para escribir las listas: [nombre, equipo, parte, secundarios]
  // secundarios: músculos que ayudan, como 'triceps' (el músculo entero) o
  // 'shoulders/front' (músculo/parte). Por ahora solo los tienen los 20
  // ejercicios con ficha en guide.js; los demás, [] (sin datos todavía).
  function list(items) {
    return items.map(([name, equipment, part = null, secondary = []]) => ({
      name, equipment, part,
      secondary: secondary.map(code => {
        const [muscle, musclePart = null] = code.split('/');
        return { muscle, part: musclePart };
      })
    }));
  }

  const LIBRARY = {
    chest: list([
      ['Press inclinado con barra', 'barbell', 'upper'],
      ['Press inclinado con mancuernas', 'dumbbell', 'upper', ['shoulders/front', 'triceps']],
      ['Press inclinado en máquina', 'machine', 'upper'],
      ['Aperturas inclinadas con mancuernas', 'dumbbell', 'upper'],
      ['Cruce de poleas de abajo arriba', 'cable', 'upper'],
      ['Press banca con barra', 'barbell', null, ['triceps', 'shoulders/front']],
      ['Press banca con mancuernas', 'dumbbell', 'middle'],
      ['Press de pecho en máquina', 'machine', 'middle'],
      ['Aperturas con mancuernas', 'dumbbell', 'middle'],
      ['Contractor de pecho (pec deck)', 'machine', 'middle'],
      ['Flexiones', 'bodyweight', 'middle'],
      ['Press declinado con barra', 'barbell', 'lower'],
      ['Press declinado con mancuernas', 'dumbbell', 'lower'],
      ['Fondos en paralelas inclinado', 'bodyweight', 'lower'],
      ['Cruce de poleas de arriba abajo', 'cable', 'lower']
    ]),
    back: list([
      ['Dominadas', 'bodyweight', 'lats', ['biceps', 'forearms', 'traps/lower']],
      ['Dominadas supinas', 'bodyweight', 'lats'],
      ['Dominadas asistidas', 'machine', 'lats'],
      ['Jalón al pecho', 'cable', 'lats', ['biceps', 'shoulders/rear']],
      ['Jalón con agarre estrecho', 'cable', 'lats'],
      ['Pullover en polea alta', 'cable', 'lats'],
      ['Remo con mancuerna a una mano', 'dumbbell', 'lats'],
      ['Remo con barra', 'barbell', null, ['biceps', 'shoulders/rear', 'lower_back']],
      ['Remo en T', 'barbell', 'mid'],
      ['Remo en polea baja', 'cable', 'mid'],
      ['Remo en máquina', 'machine', 'mid'],
      ['Remo con pecho apoyado', 'dumbbell', 'mid'],
      ['Remo invertido', 'bodyweight', 'mid']
    ]),
    shoulders: list([
      // Los press de hombro trabajan el hombro entero (anterior, lateral y posterior): "Todo".
      ['Press militar con barra', 'barbell', null, ['triceps', 'traps/upper']],
      ['Press de hombros con mancuernas', 'dumbbell', null, ['triceps', 'traps/upper']],
      ['Press de hombros en máquina', 'machine', null, ['triceps', 'traps/upper']],
      ['Press Arnold', 'dumbbell', null, ['triceps', 'traps/upper']],
      ['Elevaciones frontales con mancuernas', 'dumbbell', 'front'],
      ['Elevaciones frontales en polea', 'cable', 'front'],
      ['Elevaciones laterales con mancuernas', 'dumbbell', 'side', ['traps/upper', 'shoulders/front']],
      ['Elevaciones laterales en polea', 'cable', 'side'],
      ['Elevaciones laterales en máquina', 'machine', 'side'],
      ['Remo al mentón con agarre ancho', 'barbell', 'side'],
      ['Pájaros con mancuernas', 'dumbbell', 'rear'],
      ['Contractor invertido (reverse pec deck)', 'machine', 'rear'],
      ['Face pull', 'cable', 'rear'],
      ['Cruce de poleas invertido', 'cable', 'rear']
    ]),
    traps: list([
      // Superior: subir los hombros.
      ['Encogimientos con barra', 'barbell', 'upper'],
      ['Encogimientos con mancuernas', 'dumbbell', 'upper'],
      ['Encogimientos en máquina', 'machine', 'upper'],
      ['Encogimientos en multipower', 'machine', 'upper'],
      ['Encogimientos en polea', 'cable', 'upper'],
      ['Encogimientos con barra por detrás', 'barbell', 'upper'],
      ['Paseo del granjero', 'dumbbell', 'upper'],
      ['Remo al mentón con agarre estrecho', 'barbell', 'upper'],
      // Medio: juntar los omóplatos con los codos abiertos.
      ['Remo alto en polea', 'cable', 'middle'],
      ['Elevaciones en T en banco inclinado', 'dumbbell', 'middle'],
      ['Retracción escapular en polea', 'cable', 'middle'],
      // Inferior: bajar los omóplatos, brazos en "Y".
      ['Elevaciones en Y en banco inclinado', 'dumbbell', 'lower'],
      ['Elevaciones en Y en polea', 'cable', 'lower'],
      ['Depresión escapular en paralelas', 'bodyweight', 'lower']
    ]),
    // Bíceps: brazo detrás del cuerpo = cabeza larga; delante = cabeza corta;
    // agarre neutro = braquial; brazo junto al cuerpo = las dos ("Todo", sin parte).
    biceps: list([
      ['Curl inclinado con mancuernas', 'dumbbell', 'long'],
      ['Curl bayesiano en polea', 'cable', 'long'],
      ['Curl de arrastre con barra', 'barbell', 'long'],
      ['Curl en banco Scott', 'barbell', 'short'],
      ['Curl en banco Scott con mancuerna', 'dumbbell', 'short'],
      ['Curl en máquina', 'machine', 'short'],
      ['Curl araña', 'dumbbell', 'short'],
      ['Curl concentrado', 'dumbbell', 'short'],
      ['Curl martillo', 'dumbbell', 'brachialis', ['forearms/brachioradialis']],
      ['Curl martillo en polea con cuerda', 'cable', 'brachialis'],
      ['Curl martillo cruzado', 'dumbbell', 'brachialis'],
      ['Curl con barra', 'barbell', null, ['forearms']],
      ['Curl con barra Z', 'barbell'],
      ['Curl con mancuernas', 'dumbbell'],
      ['Curl en polea', 'cable']
    ]),
    // Tríceps: brazo por encima de la cabeza (o inclinado hacia atrás) = cabeza larga.
    triceps: list([
      ['Extensión por encima de la cabeza en polea', 'cable', 'long'],
      ['Extensión por encima de la cabeza con mancuerna', 'dumbbell', 'long'],
      ['Extensión por encima de la cabeza con barra Z', 'barbell', 'long'],
      ['Extensión por encima de la cabeza en máquina', 'machine', 'long'],
      ['Press francés con barra Z', 'barbell', 'long'],
      ['Extensión en polea con barra', 'cable', 'lat_med'],
      ['Extensión en polea con cuerda', 'cable', 'lat_med'],
      ['Press banca agarre cerrado', 'barbell', 'lat_med'],
      ['Fondos en paralelas', 'bodyweight', null, ['chest/lower', 'shoulders/front']],
      ['Flexiones diamante', 'bodyweight', 'lat_med'],
      ['Extensión en polea con agarre invertido', 'cable', 'lat_med'],
      ['Extensión en polea a una mano con agarre invertido', 'cable', 'lat_med'],
      ['Patada de tríceps', 'dumbbell', 'lat_med'],
      ['Extensión de tríceps en máquina', 'machine', 'lat_med'],
      ['Fondos en banco', 'bodyweight', 'lat_med']
    ]),
    forearms: list([
      // Flexores: muñeca con la palma arriba, y el agarre.
      ['Curl de muñeca con barra', 'barbell', 'flexors'],
      ['Curl de muñeca con mancuernas', 'dumbbell', 'flexors'],
      ['Curl de muñeca por detrás de la espalda', 'barbell', 'flexors'],
      ['Curl de muñeca en polea', 'cable', 'flexors'],
      ['Colgarse de la barra', 'bodyweight', 'flexors'],
      ['Curl de dedos con barra', 'barbell', 'flexors'],
      // Extensores: muñeca con la palma abajo.
      ['Curl de muñeca invertido con barra', 'barbell', 'extensors'],
      ['Curl de muñeca invertido con mancuernas', 'dumbbell', 'extensors'],
      ['Curl de muñeca invertido en polea', 'cable', 'extensors'],
      // Braquiorradial: doblar el codo con la palma abajo.
      ['Curl invertido con barra', 'barbell', 'brachioradialis'],
      ['Curl invertido en polea', 'cable', 'brachioradialis'],
      ['Curl Zottman', 'dumbbell', 'brachioradialis'],
      ['Curl invertido con mancuernas', 'dumbbell', 'brachioradialis'],
      ['Curl invertido con barra Z', 'barbell', 'brachioradialis'],
      // Todo: girar la muñeca (músculos más profundos).
      ['Pronación y supinación con mancuerna', 'dumbbell'],
      ['Enrollador de muñeca', 'barbell']
    ]),
    abs: list([
      // Recto abdominal: encoger el tronco o subir las piernas.
      ['Crunch', 'bodyweight', 'rectus', ['abs/obliques']],
      ['Crunch inverso', 'bodyweight', 'rectus'],
      ['Crunch en polea', 'cable', 'rectus'],
      ['Crunch en máquina', 'machine', 'rectus'],
      ['Elevación de piernas colgado', 'bodyweight', 'rectus'],
      ['Elevación de rodillas en paralelas', 'bodyweight', 'rectus'],
      ['Rueda abdominal', 'bodyweight', 'rectus'],
      // Oblicuos: girar, doblarse de lado o aguantar sin girar.
      ['Plancha lateral', 'bodyweight', 'obliques'],
      ['Bicicleta', 'bodyweight', 'obliques'],
      ['Giro ruso', 'dumbbell', 'obliques'],
      ['Leñador en polea', 'cable', 'obliques'],
      ['Press Pallof', 'cable', 'obliques'],
      ['Flexión lateral con mancuerna', 'dumbbell', 'obliques'],
      ['Crunch oblicuo', 'bodyweight', 'obliques'],
      // Todo: trabaja todo el abdomen por igual.
      ['Plancha', 'bodyweight']
    ]),
    lower_back: list([
      ['Hiperextensiones en banco romano', 'bodyweight'],
      ['Hiperextensiones con mancuerna', 'dumbbell'],
      ['Extensión lumbar en máquina', 'machine'],
      ['Hiperextensión inversa', 'machine'],
      ['Peso muerto con barra', 'barbell', null, ['glutes', 'hamstrings', 'traps', 'forearms']],
      ['Peso muerto con mancuernas', 'dumbbell'],
      ['Rack pull (peso muerto desde soportes)', 'barbell'],
      ['Buenos días con barra', 'barbell'],
      ['Superman', 'bodyweight'],
      ['Perro de caza (bird dog)', 'bodyweight']
    ]),
    glutes: list([
      ['Hip thrust con barra', 'barbell', null, ['hamstrings', 'quads']],
      ['Hip thrust en máquina', 'machine'],
      ['Puente de glúteos', 'bodyweight'],
      ['Puente de glúteos a una pierna', 'bodyweight'],
      ['Patada de glúteo en polea', 'cable'],
      ['Patada de glúteo en máquina', 'machine'],
      ['Pull through en polea', 'cable'],
      ['Sentadilla búlgara con mancuernas', 'dumbbell'],
      ['Subidas al cajón con mancuernas', 'dumbbell'],
      ['Peso muerto sumo con barra', 'barbell']
    ]),
    quads: list([
      // Recto femoral: estirar la rodilla con la cadera estirada.
      ['Extensión de cuádriceps', 'machine'],
      ['Extensión de cuádriceps reclinado', 'machine', 'rectus'],
      ['Extensión de cuádriceps a una pierna', 'machine', 'rectus'],
      ['Sentadilla sissy', 'bodyweight', 'rectus'],
      // Vastos: sentadillas, prensa y zancadas.
      ['Sentadilla con barra', 'barbell', 'vasti', ['glutes', 'adductors', 'lower_back']],
      ['Sentadilla frontal', 'barbell', 'vasti'],
      ['Sentadilla en multipower', 'machine', 'vasti'],
      ['Sentadilla hack', 'machine', 'vasti'],
      ['Sentadilla péndulo', 'machine', 'vasti'],
      ['Prensa de piernas', 'machine', 'vasti', ['glutes', 'adductors']],
      ['Sentadilla goblet', 'dumbbell', 'vasti'],
      ['Zancadas con mancuernas', 'dumbbell', 'vasti'],
      ['Zancadas con barra', 'barbell', 'vasti'],
      ['Sentadilla con peso corporal', 'bodyweight', 'vasti'],
      ['Sentadilla en pared', 'bodyweight', 'vasti']
    ]),
    hamstrings: list([
      ['Peso muerto rumano con barra', 'barbell', null, ['glutes', 'lower_back', 'forearms']],
      ['Peso muerto rumano con mancuernas', 'dumbbell'],
      ['Peso muerto con piernas rígidas', 'barbell'],
      ['Curl femoral tumbado', 'machine', null, ['calves/gastroc']],
      ['Curl femoral sentado', 'machine'],
      ['Curl femoral de pie', 'machine'],
      ['Curl femoral en polea', 'cable'],
      ['Curl nórdico', 'bodyweight'],
      ['Curl femoral en fitball', 'bodyweight'],
      ['Puente de isquios con talones elevados', 'bodyweight']
    ]),
    calves: list([
      // Gemelo: con la rodilla estirada.
      ['Elevación de talones de pie en máquina', 'machine', 'gastroc', ['calves/soleus']],
      ['Elevación de talones en prensa', 'machine', 'gastroc'],
      ['Elevación de talones en multipower', 'machine', 'gastroc'],
      ['Elevación de talones tipo burro', 'machine', 'gastroc'],
      ['Elevación de talones con barra', 'barbell', 'gastroc'],
      ['Elevación de talones con mancuernas', 'dumbbell', 'gastroc'],
      ['Elevación de talones a una pierna', 'dumbbell', 'gastroc'],
      ['Elevación de talones en escalón', 'bodyweight', 'gastroc'],
      // Sóleo: con la rodilla doblada (sentado).
      ['Elevación de talones sentado', 'machine', 'soleus'],
      ['Elevación de talones sentado con mancuernas', 'dumbbell', 'soleus'],
      ['Elevación de talones sentado en multipower', 'machine', 'soleus']
    ]),
    adductors: list([
      ['Máquina de aductores', 'machine'],
      ['Aducción en polea', 'cable'],
      ['Prensa con piernas abiertas', 'machine'],
      ['Sentadilla sumo con mancuerna', 'dumbbell'],
      ['Sentadilla sumo con barra', 'barbell'],
      ['Zancada lateral con mancuernas', 'dumbbell'],
      ['Zancada lateral', 'bodyweight'],
      ['Plancha de Copenhague', 'bodyweight'],
      ['Aducción tumbado de lado', 'bodyweight'],
      ['Apretar balón entre las rodillas', 'bodyweight']
    ]),
    abductors: list([
      ['Máquina de abductores', 'machine'],
      ['Máquina de abductores inclinado hacia delante', 'machine'],
      ['Abducción en polea', 'cable'],
      ['Abducción tumbado de lado', 'bodyweight'],
      ['Almeja (clamshell) con banda', 'bodyweight'],
      ['Caminata lateral con banda', 'bodyweight'],
      ['Abducción de pie con banda', 'bodyweight'],
      ['Abducción sentado con banda', 'bodyweight'],
      ['Puente de glúteos con abducción', 'bodyweight'],
      ['Patada de perro (fire hydrant)', 'bodyweight']
    ])
  };

  // Ejercicios que se apuntan en segundos, no en repeticiones (aguantar
  // una postura).
  const TIMED = new Set([
    'Plancha', 'Plancha lateral', 'Plancha de Copenhague', 'Sentadilla en pared',
    'Colgarse de la barra', 'Paseo del granjero'
  ]);

  // Ejercicios que se hacen con un brazo o una pierna cada vez: las
  // repeticiones (o los segundos) se apuntan por lado.
  const PER_SIDE = new Set([
    'Remo con mancuerna a una mano', 'Curl concentrado', 'Curl en banco Scott con mancuerna',
    'Patada de tríceps', 'Extensión en polea a una mano con agarre invertido',
    'Pronación y supinación con mancuerna', 'Flexión lateral con mancuerna', 'Leñador en polea',
    'Press Pallof', 'Crunch oblicuo', 'Plancha lateral', 'Perro de caza (bird dog)',
    'Puente de glúteos a una pierna', 'Patada de glúteo en polea', 'Patada de glúteo en máquina',
    'Sentadilla búlgara con mancuernas', 'Subidas al cajón con mancuernas',
    'Extensión de cuádriceps a una pierna', 'Zancadas con mancuernas', 'Zancadas con barra',
    'Curl femoral de pie', 'Curl femoral en polea', 'Elevación de talones a una pierna',
    'Aducción en polea', 'Zancada lateral con mancuernas', 'Zancada lateral',
    'Plancha de Copenhague', 'Aducción tumbado de lado', 'Abducción en polea',
    'Abducción tumbado de lado', 'Almeja (clamshell) con banda', 'Abducción de pie con banda',
    'Patada de perro (fire hydrant)'
  ]);

  // Máquinas de cardio (de catalog.js), en la sección "Cardio": muscle es
  // "cardio" y "cardio" dice qué máquina es. "Otra máquina de cardio" no va
  // aquí: su nombre lo escribe el usuario.
  const catalogInfo = window.GymApp.catalog;
  const CARDIO_ITEMS = catalogInfo.CARDIO_MACHINES
    .filter(m => m.code !== catalogInfo.OTHER_MACHINE)
    .map(m => ({ name: m.label, equipment: null, part: null, secondary: [], cardio: m.code, note: m.note || '' }));

  // Todos los recomendados en una lista: [{ name, key, muscle, part, equipment,
  // measure, perSide }] (measure: "time" o null; los de cardio, además, con
  // cardio y note).
  // Al añadir uno se busca por su nombre exacto (sin mirar mayúsculas ni
  // tildes): "Bicicleta" sigue siendo de Abdominales y solo "Bicicleta
  // estática" es cardio.
  const ALL = [
    ...Object.entries(LIBRARY).flatMap(([muscle, items]) =>
      items.map(item => ({
        ...item, muscle, key: nameKey(item.name),
        measure: TIMED.has(item.name) ? 'time' : null,
        perSide: PER_SIDE.has(item.name)
      }))),
    ...CARDIO_ITEMS.map(item => ({ ...item, muscle: catalogInfo.CARDIO, key: nameKey(item.name) }))
  ];

  // Busca un recomendado por su nombre (sin mirar mayúsculas ni tildes).
  function findRecommended(name) {
    const key = nameKey(name);
    return ALL.find(item => item.key === key) || null;
  }

  window.GymApp.library = { LIBRARY, all: () => ALL.slice(), findRecommended };
})();
