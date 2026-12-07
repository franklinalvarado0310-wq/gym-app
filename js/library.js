/*
 * library.js — biblioteca de ejercicios recomendados, por músculo.
 * Solo datos: nombre, parte (o null) y equipo, con los códigos de catalog.js.
 * Al añadir uno al entreno se guarda como un ejercicio más del catálogo.
 *
 * Regla: cada nombre sale en UN solo músculo (así "la última vez" no se mezcla).
 */
(function () {
  'use strict';

  const { nameKey } = window.GymApp.utils;

  // Atajo para escribir las listas: [nombre, equipo, parte]
  function list(items) {
    return items.map(([name, equipment, part = null]) => ({ name, equipment, part }));
  }

  const LIBRARY = {
    chest: list([
      ['Press inclinado con barra', 'barbell', 'upper'],
      ['Press inclinado con mancuernas', 'dumbbell', 'upper'],
      ['Press inclinado en máquina', 'machine', 'upper'],
      ['Aperturas inclinadas con mancuernas', 'dumbbell', 'upper'],
      ['Cruce de poleas de abajo arriba', 'cable', 'upper'],
      ['Press banca con barra', 'barbell', 'middle'],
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
      ['Dominadas', 'bodyweight', 'lats'],
      ['Dominadas supinas', 'bodyweight', 'lats'],
      ['Dominadas asistidas', 'machine', 'lats'],
      ['Jalón al pecho', 'cable', 'lats'],
      ['Jalón con agarre estrecho', 'cable', 'lats'],
      ['Pullover en polea alta', 'cable', 'lats'],
      ['Remo con mancuerna a una mano', 'dumbbell', 'lats'],
      ['Remo con barra', 'barbell', 'mid'],
      ['Remo en T', 'barbell', 'mid'],
      ['Remo en polea baja', 'cable', 'mid'],
      ['Remo en máquina', 'machine', 'mid'],
      ['Remo con pecho apoyado', 'dumbbell', 'mid'],
      ['Remo invertido', 'bodyweight', 'mid']
    ]),
    shoulders: list([
      ['Press militar con barra', 'barbell', 'front'],
      ['Press de hombros con mancuernas', 'dumbbell', 'front'],
      ['Press de hombros en máquina', 'machine', 'front'],
      ['Press Arnold', 'dumbbell', 'front'],
      ['Elevaciones frontales con mancuernas', 'dumbbell', 'front'],
      ['Elevaciones frontales en polea', 'cable', 'front'],
      ['Elevaciones laterales con mancuernas', 'dumbbell', 'side'],
      ['Elevaciones laterales en polea', 'cable', 'side'],
      ['Elevaciones laterales en máquina', 'machine', 'side'],
      ['Remo al mentón con agarre ancho', 'barbell', 'side'],
      ['Pájaros con mancuernas', 'dumbbell', 'rear'],
      ['Contractor invertido (reverse pec deck)', 'machine', 'rear'],
      ['Face pull', 'cable', 'rear'],
      ['Cruce de poleas invertido', 'cable', 'rear']
    ]),
    traps: list([
      ['Encogimientos con barra', 'barbell'],
      ['Encogimientos con mancuernas', 'dumbbell'],
      ['Encogimientos en máquina', 'machine'],
      ['Encogimientos en multipower', 'machine'],
      ['Encogimientos en polea', 'cable'],
      ['Encogimientos con barra por detrás', 'barbell'],
      ['Paseo del granjero', 'dumbbell'],
      ['Remo al mentón con agarre estrecho', 'barbell'],
      ['Remo alto en polea', 'cable'],
      ['Elevaciones en Y en banco inclinado', 'dumbbell']
    ]),
    biceps: list([
      ['Curl con barra', 'barbell'],
      ['Curl con barra Z', 'barbell'],
      ['Curl con mancuernas', 'dumbbell'],
      ['Curl martillo', 'dumbbell'],
      ['Curl inclinado con mancuernas', 'dumbbell'],
      ['Curl concentrado', 'dumbbell'],
      ['Curl araña', 'dumbbell'],
      ['Curl en banco Scott', 'barbell'],
      ['Curl en máquina', 'machine'],
      ['Curl en polea', 'cable']
    ]),
    triceps: list([
      ['Extensión en polea con cuerda', 'cable'],
      ['Extensión en polea con barra', 'cable'],
      ['Extensión por encima de la cabeza en polea', 'cable'],
      ['Press francés con barra Z', 'barbell'],
      ['Extensión por encima de la cabeza con mancuerna', 'dumbbell'],
      ['Patada de tríceps', 'dumbbell'],
      ['Press banca agarre cerrado', 'barbell'],
      ['Extensión de tríceps en máquina', 'machine'],
      ['Fondos en paralelas', 'bodyweight'],
      ['Fondos en banco', 'bodyweight'],
      ['Flexiones diamante', 'bodyweight']
    ]),
    forearms: list([
      ['Curl de muñeca con barra', 'barbell'],
      ['Curl de muñeca con mancuernas', 'dumbbell'],
      ['Curl de muñeca invertido con barra', 'barbell'],
      ['Curl de muñeca invertido con mancuernas', 'dumbbell'],
      ['Curl de muñeca por detrás de la espalda', 'barbell'],
      ['Curl de muñeca en polea', 'cable'],
      ['Curl invertido con barra', 'barbell'],
      ['Curl invertido en polea', 'cable'],
      ['Curl Zottman', 'dumbbell'],
      ['Pronación y supinación con mancuerna', 'dumbbell'],
      ['Colgarse de la barra', 'bodyweight']
    ]),
    abs: list([
      ['Crunch', 'bodyweight'],
      ['Crunch inverso', 'bodyweight'],
      ['Crunch en polea', 'cable'],
      ['Crunch en máquina', 'machine'],
      ['Elevación de piernas colgado', 'bodyweight'],
      ['Elevación de rodillas en paralelas', 'bodyweight'],
      ['Plancha', 'bodyweight'],
      ['Plancha lateral', 'bodyweight'],
      ['Rueda abdominal', 'bodyweight'],
      ['Bicicleta', 'bodyweight'],
      ['Giro ruso', 'dumbbell'],
      ['Leñador en polea', 'cable'],
      ['Press Pallof', 'cable']
    ]),
    lower_back: list([
      ['Hiperextensiones en banco romano', 'bodyweight'],
      ['Hiperextensiones con mancuerna', 'dumbbell'],
      ['Extensión lumbar en máquina', 'machine'],
      ['Hiperextensión inversa', 'machine'],
      ['Peso muerto con barra', 'barbell'],
      ['Peso muerto con mancuernas', 'dumbbell'],
      ['Rack pull (peso muerto desde soportes)', 'barbell'],
      ['Buenos días con barra', 'barbell'],
      ['Superman', 'bodyweight'],
      ['Perro de caza (bird dog)', 'bodyweight']
    ]),
    glutes: list([
      ['Hip thrust con barra', 'barbell'],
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
      ['Sentadilla con barra', 'barbell'],
      ['Sentadilla frontal', 'barbell'],
      ['Sentadilla en multipower', 'machine'],
      ['Sentadilla hack', 'machine'],
      ['Sentadilla péndulo', 'machine'],
      ['Prensa de piernas', 'machine'],
      ['Extensión de cuádriceps', 'machine'],
      ['Sentadilla goblet', 'dumbbell'],
      ['Zancadas con mancuernas', 'dumbbell'],
      ['Zancadas con barra', 'barbell'],
      ['Sentadilla sissy', 'bodyweight'],
      ['Sentadilla con peso corporal', 'bodyweight']
    ]),
    hamstrings: list([
      ['Peso muerto rumano con barra', 'barbell'],
      ['Peso muerto rumano con mancuernas', 'dumbbell'],
      ['Peso muerto con piernas rígidas', 'barbell'],
      ['Curl femoral tumbado', 'machine'],
      ['Curl femoral sentado', 'machine'],
      ['Curl femoral de pie', 'machine'],
      ['Curl femoral en polea', 'cable'],
      ['Curl nórdico', 'bodyweight'],
      ['Curl femoral en fitball', 'bodyweight'],
      ['Puente de isquios con talones elevados', 'bodyweight']
    ]),
    calves: list([
      ['Elevación de talones de pie en máquina', 'machine'],
      ['Elevación de talones sentado', 'machine'],
      ['Elevación de talones en prensa', 'machine'],
      ['Elevación de talones en multipower', 'machine'],
      ['Elevación de talones tipo burro', 'machine'],
      ['Elevación de talones con barra', 'barbell'],
      ['Elevación de talones con mancuernas', 'dumbbell'],
      ['Elevación de talones a una pierna', 'dumbbell'],
      ['Elevación de talones en escalón', 'bodyweight']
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

  // Todos los recomendados en una lista: [{ name, key, muscle, part, equipment }].
  const ALL = Object.entries(LIBRARY).flatMap(([muscle, items]) =>
    items.map(item => ({ ...item, muscle, key: nameKey(item.name) })));

  // Busca un recomendado por su nombre (sin mirar mayúsculas ni tildes).
  function findRecommended(name) {
    const key = nameKey(name);
    return ALL.find(item => item.key === key) || null;
  }

  window.GymApp.library = { LIBRARY, all: () => ALL.slice(), findRecommended };
})();
