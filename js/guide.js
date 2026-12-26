/*
 * guide.js — fichas de "Ver ejercicio": equipo necesario, consejos de
 * técnica y el vídeo de cada ejercicio. Solo datos.
 * Los músculos (principal y secundarios) están en library.js.
 *
 * Cada ficha va por el nombre exacto del ejercicio en Recomendados:
 *   equipment: texto del equipo necesario
 *   tips: 3 o 4 consejos cortos de técnica
 *   media (opcional): vídeo grabado por Franklin, que sale arriba en bucle
 *     y sin sonido; en Recomendados el ejercicio lleva "▶". Sin media, arriba
 *     sale directamente la figura de los músculos. Ejemplo:
 *       media: { type: 'video', src: 'videos/press-banca-con-barra.mp4' }
 *     (los vídeos irían en la carpeta videos/ y en APP_FILES de sw.js).
 *     Sin vídeo, también una pareja de imágenes (inicio y final) que se
 *     alternan con un fundido:
 *       media: { type: 'images', start: 'media/HOM-001-inicio.png', end: '...' }
 */
(function () {
  'use strict';

  const { nameKey } = window.GymApp.utils;

  const GUIDE = {
    // ----- Pecho -----
    'Press banca con barra': {
      equipment: 'Barra + banco plano',
      tips: [
        'Junta los omóplatos y llévalos hacia abajo, con el pecho alto.',
        'Baja la barra controlada hasta la parte baja del pecho.',
        'Codos a unos 45° del cuerpo, no abiertos en cruz.',
        'Pies firmes en el suelo y glúteos en el banco.'
      ]
    },
    'Press inclinado con mancuernas': {
      equipment: 'Mancuernas + banco inclinado',
      tips: [
        'Banco a 30–45°: cuanto más inclinado, más trabaja el hombro.',
        'Baja hasta notar estiramiento en el pecho.',
        'Sube acercando las mancuernas, sin chocarlas.',
        'Muñecas rectas, encima de los codos.'
      ]
    },

    // ----- Espalda -----
    'Dominadas': {
      equipment: 'Barra de dominadas',
      tips: [
        'Empieza colgado, con los brazos estirados y los hombros sin encoger.',
        'Tira llevando los codos hacia las costillas.',
        'Sube hasta pasar la barbilla por encima de la barra, sin balancearte.',
        'Baja despacio hasta estirar del todo.'
      ]
    },
    'Jalón al pecho': {
      equipment: 'Polea alta con barra',
      tips: [
        'Muslos bien sujetos bajo el rodillo.',
        'Pecho alto y el cuerpo un poco inclinado hacia atrás.',
        'Baja la barra a la parte alta del pecho, nunca detrás de la nuca.',
        'Sube controlando hasta estirar los brazos.'
      ]
    },
    'Remo con barra': {
      equipment: 'Barra',
      tips: [
        'Tronco inclinado unos 45°, con la espalda recta.',
        'Rodillas un poco flexionadas.',
        'Lleva la barra al ombligo juntando los omóplatos.',
        'No tires con impulso del cuerpo.'
      ]
    },

    // ----- Hombros -----
    'Press militar con barra': {
      equipment: 'Barra',
      tips: [
        'Aprieta glúteos y abdomen para no arquear la espalda.',
        'Sube la barra en línea recta desde la clavícula hasta encima de la cabeza.',
        'Aparta un poco la cabeza al pasar la barra y vuelve a meterla debajo.',
        'Antebrazos verticales.'
      ]
    },
    'Elevaciones laterales con mancuernas': {
      equipment: 'Mancuernas',
      tips: [
        'Codos un poco doblados y fijos.',
        'Sube hasta la altura de los hombros, no más.',
        'Piensa en llevar los codos hacia fuera, no las manos hacia arriba.',
        'Peso ligero y bajada lenta, sin balanceo.'
      ]
      // Sin imágenes todavía: las de prueba (media/prueba-HOM-001-…) no tienen
      // licencia. Cuando haya definitivas: media: { type: 'images', start, end }.
    },

    // ----- Bíceps y tríceps -----
    'Curl con barra': {
      equipment: 'Barra',
      tips: [
        'Codos pegados al cuerpo y quietos.',
        'Sube sin balancear la espalda.',
        'Aprieta arriba y baja despacio.',
        'Muñecas rectas.'
      ]
    },
    'Curl martillo': {
      equipment: 'Mancuernas',
      tips: [
        'Palmas mirándose entre sí todo el recorrido.',
        'Codos fijos a los lados.',
        'Sube sin girar la muñeca.',
        'Baja controlado.'
      ]
    },
    'Extensión en polea con cuerda': {
      equipment: 'Polea alta con cuerda',
      tips: [
        'Codos pegados a los costados, sin moverlos.',
        'Estira del todo y separa la cuerda al final.',
        'Sube hasta que el antebrazo pase de la horizontal.',
        'Tronco un poco inclinado y quieto.'
      ]
    },
    'Fondos en paralelas': {
      equipment: 'Paralelas',
      tips: [
        'Con el cuerpo recto trabaja más el tríceps; inclinado, más el pecho.',
        'Baja hasta que los codos estén a unos 90°.',
        'Hombros abajo, lejos de las orejas.',
        'Sube sin bloquear los codos de golpe.'
      ]
    },

    // ----- Piernas -----
    'Sentadilla con barra': {
      equipment: 'Barra + jaula o soportes',
      tips: [
        'Barra sobre los trapecios, no sobre el cuello.',
        'Pies al ancho de los hombros, con las puntas un poco hacia fuera.',
        'Rodillas en la dirección de las puntas de los pies.',
        'Espalda recta y talones en el suelo.'
      ]
    },
    'Prensa de piernas': {
      equipment: 'Máquina de prensa',
      tips: [
        'Espalda y cadera pegadas al respaldo.',
        'Pies al ancho de los hombros, en el centro de la plataforma.',
        'Baja hasta unos 90° sin que se despegue la cadera.',
        'No bloquees las rodillas arriba.'
      ]
    },
    'Extensión de cuádriceps': {
      equipment: 'Máquina de extensiones',
      tips: [
        'Rodilla alineada con el eje de la máquina.',
        'Rodillo justo encima del tobillo.',
        'Estira del todo y aprieta un segundo.',
        'Baja despacio, sin dejar caer el peso.'
      ]
    },
    'Peso muerto rumano con barra': {
      equipment: 'Barra',
      tips: [
        'Rodillas un poco flexionadas y fijas.',
        'Lleva la cadera atrás, con la barra pegada a las piernas.',
        'Baja hasta notar estiramiento detrás del muslo.',
        'Espalda recta todo el recorrido.'
      ]
    },
    'Curl femoral tumbado': {
      equipment: 'Máquina de curl femoral',
      tips: [
        'Rodilla justo en el borde del banco.',
        'Cadera pegada al banco.',
        'Lleva el rodillo hacia los glúteos y aprieta.',
        'Baja despacio.'
      ]
    },
    'Hip thrust con barra': {
      equipment: 'Barra + banco',
      tips: [
        'Parte alta de la espalda apoyada en el borde del banco.',
        'Arriba, las espinillas quedan verticales.',
        'Sube hasta alinear rodillas, cadera y hombros, y aprieta los glúteos.',
        'Barbilla hacia el pecho, sin arquear la zona lumbar.'
      ]
    },
    'Elevación de talones de pie en máquina': {
      equipment: 'Máquina de gemelos de pie',
      tips: [
        'Apoya la parte delantera del pie en el borde, con los talones libres.',
        'Rodillas estiradas, sin bloquearlas.',
        'Baja el talón todo lo que puedas para estirar.',
        'Sube hasta ponerte de puntillas y aguanta un segundo.'
      ]
    },

    // ----- Lumbares y abdominales -----
    'Peso muerto con barra': {
      equipment: 'Barra',
      tips: [
        'Barra sobre la mitad del pie, pegada a las espinillas.',
        'Espalda recta y pecho alto antes de despegar la barra.',
        'Empuja el suelo y estira la cadera a la vez.',
        'Al bajar, primero la cadera atrás y la barra pegada al cuerpo.'
      ]
    },
    'Crunch': {
      equipment: 'Peso corporal (esterilla)',
      tips: [
        'Rodillas dobladas y pies en el suelo.',
        'Manos en el pecho o junto a la cabeza, sin tirar del cuello.',
        'Sube despegando solo los hombros, acercando las costillas a la cadera.',
        'Suelta el aire al subir y baja despacio.'
      ]
    }
  };

  const BY_KEY = new Map(Object.entries(GUIDE).map(([name, entry]) =>
    [nameKey(name), { media: null, ...entry }]));

  // Ficha de un ejercicio por su nombre (sin mirar mayúsculas ni tildes), o null.
  function guideFor(name) {
    return BY_KEY.get(nameKey(name)) || null;
  }

  // ¿Tiene vídeo (o pareja de imágenes animada)? (para el "▶" de Recomendados)
  function hasVideo(name) {
    const entry = guideFor(name);
    return Boolean(entry && entry.media &&
      (entry.media.type === 'video' || entry.media.type === 'images'));
  }

  window.GymApp.guide = { guideFor, hasVideo };
})();
