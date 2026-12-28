/*
 * help.js — textos de la pantalla "Cómo se usa" (solo datos).
 * Cada tema: título y sus pasos cortos, en el orden en que se ven.
 */
(function () {
  'use strict';

  const TOPICS = [
    {
      title: 'Empezar un entreno',
      steps: [
        'En la portada, toca lo que vas a entrenar hoy: Empuje, Piernas, Cardio… Se abre el entreno de hoy con sus músculos. Si ya lo habías empezado, puedes seguir con él.',
        '¿Quieres elegir tú los músculos? Toca "Personalizado".',
        'Con la barra de abajo vas a Inicio, Rutinas y Progreso desde casi cualquier pantalla. "Entrenar" sigue el entreno de hoy o empieza otro. Dentro de un entreno la barra no sale, para dejarte más sitio.',
        'Para apuntar un entreno de otro día: "Ver todos" › "+ Nuevo entreno" y cambia la fecha.',
        'Al acabar, toca "Terminar entreno" (abajo del todo): verás un resumen con tus series, los kilos movidos y tus récords.',
        'Todo se guarda solo, no hay botón Guardar. Puedes preparar el entreno en casa: lo que dejes vacío se quita solo al día siguiente.'
      ]
    },
    {
      title: 'Apuntar series (reps, kg y ✓)',
      steps: [
        'Cada fila es una serie: escribe las repeticiones (Reps) y el peso (kg o lb).',
        'Al tocar una casilla salen debajo los botones − y +, para cambiar el número sin escribirlo. Cuánto cambia el peso se elige en Ajustes › Rutinas y progresión.',
        'Al terminar la serie, toca ✓: la fila se pone verde y empieza el descanso. Si no has puesto las repeticiones, te pregunta cuántas has hecho.',
        'Arriba del entreno de hoy, la barra se llena con cada ✓ y te dice cuántas series llevas ("5 de 12 series"). Las máquinas de cardio cuentan al tocar ✓ Hecho.',
        '"+ Añadir serie" copia la serie anterior. La ✕ de la fila la borra; si te equivocas, toca "Deshacer".',
        'En los ejercicios por tiempo, como la Plancha, se apuntan segundos (Seg) en vez de repeticiones: 90 es minuto y medio. Para cambiar cómo se apunta un ejercicio, toca la línea de su músculo (✎) › "Se apunta en".',
        'En los ejercicios con tu peso corporal (Dominadas, Flexiones, Fondos…), la columna del peso es "Lastre": déjala vacía o apunta el peso que añades (cinturón, chaleco…).',
        'En los ejercicios por lado (Zancadas, Remo a una mano…) la columna dice "Reps/lado": apunta las repeticiones de UN lado (si haces 10 con cada pierna, escribe 10).',
        'Encima de las series verás lo que hiciste la última vez en ese ejercicio.',
        'Al añadir un ejercicio que ya has hecho, salen las series de la última vez. Los números en gris son de la última vez. Toca ✓ al hacer cada serie (o cambia el número si hoy haces otra cosa). Las series en gris que no toques no cuentan.'
      ]
    },
    {
      title: 'Añadir y quitar ejercicios',
      steps: [
        'Toca el nombre de un músculo para abrirlo. Debajo verás "Tus ejercicios" (los que ya has hecho) y "Recomendados".',
        'Toca el + para añadir uno. ¿No está? Escribe su nombre y toca "Añadir".',
        'La ⓘ de un recomendado te enseña qué músculos trabaja y cómo se hace.',
        'Dentro de "Recomendados", los botones de "Equipo" (Máquina, Barra, Mancuernas…) enseñan solo los de ese equipo; "Todo" los enseña todos. El móvil recuerda lo que elijas.',
        '"Quitar" (en la tarjeta) lo quita del entreno de hoy. La ✕ de "Tus ejercicios" lo quita de tu lista; tus entrenos anteriores no se borran.'
      ]
    },
    {
      title: 'El descanso',
      steps: [
        'Al tocar ✓ en una serie, empieza la cuenta atrás abajo de la pantalla.',
        'El botón "⏱ Descanso" de cada ejercicio abre un panel para elegir el tiempo y tocar "Comenzar". Cada ejercicio recuerda su último tiempo.',
        'En la barra de abajo, −15 y +15 cambian el tiempo y "Saltar" quita el descanso.',
        'Al terminar suenan tres pitidos. Si no quieres que empiece solo: Ajustes › Descanso › "Empezar al marcar una serie" en No.',
        'Deja la pantalla encendida durante el descanso: con el móvil bloqueado puede que no suene.',
        'Superserie: dos ejercicios seguidos, sin descansar entre ellos. Toca "Unir" (el dibujo de la cadena) en el primero y elige el segundo. Al tocar ✓ en el 1.º no hay descanso y la app te lleva al 2.º; al tocar ✓ en el 2.º, descansas y vuelves al 1.º. "Separar" los deja sueltos otra vez.'
      ]
    },
    {
      title: 'Cardio',
      steps: [
        'En la portada, toca "Cardio". En un entreno de pesas, abajo, toca "+ Añadir cardio".',
        'Elige la máquina en "Tus máquinas" o "Recomendadas". ¿No está? Toca "Otra máquina de cardio…".',
        'Apunta al menos el tiempo (minutos y segundos). Lo demás (distancia, nivel, calorías…), solo si quieres.',
        'Al terminar, toca "✓ Hecho".'
      ]
    },
    {
      title: 'Tu progreso y récords',
      steps: [
        'Toca "Progreso" en la barra de abajo: verás todos tus ejercicios con su récord. Toca uno para ver su gráfica. Dentro de un entreno, toca el nombre del ejercicio (el que lleva ›).',
        'En "Tu progreso" verás una gráfica de tu peso máximo cada día (en cardio, minutos y distancia). Hace falta haberlo hecho al menos dos días.',
        'Debajo, tus récords: peso máximo y mejor serie (en cardio, más tiempo y más distancia).',
        'En "Tu progreso" verás también tu 1RM estimado: el peso que podrías levantar una sola vez, calculado con tus series. Es solo una estimación.',
        'Si al tocar ✓ superas un récord, sale un aviso con 🏆.',
        'En la portada, "Tu semana" pinta cada músculo según las series que le has hecho esa semana (de lunes a domingo): verde suave de 1 a 9 y verde fuerte 10 o más. Toca un músculo para ver sus series y usa ‹ › para ver otras semanas.',
        'Encima de la figura están los días de la semana: ✓ son los que has entrenado y el círculo de rayitas, los que te tocan según tu rutina.',
        'Debajo de "Tu semana", toca "Mi peso" para apuntar tu peso corporal (uno por día) y ver cómo cambia en una gráfica. Si quieres, pon un objetivo. También se abre desde Ajustes › Peso corporal.'
      ]
    },
    {
      title: 'Nota y foto de la máquina',
      steps: [
        'Toca "Nota" en la tarjeta de un ejercicio o una máquina y apunta cómo ajustas la máquina: "Asiento en el 3", "Sillín en el 5"… Para verla entera, cambiarla o borrarla, tócala.',
        'Toca "Foto" para hacer una foto de la máquina o elegirla de la galería.',
        'La nota y la foto salen en todos tus entrenos con ese ejercicio.',
        'Toca la foto para verla en grande, cambiarla o borrarla.'
      ]
    },
    {
      title: 'Repetir, editar y borrar un entreno',
      steps: [
        '"↻ Repetir este entreno" crea uno nuevo con fecha de hoy, con los mismos ejercicios y series en gris: toca ✓ al hacer cada serie o corrige los números.',
        '"Editar" (arriba del entreno) cambia la fecha, el nombre, las notas y los músculos. Abajo del todo está "Borrar entreno".',
        '"Descartar" borra el entreno abierto (si tiene ejercicios, antes te pregunta).',
        'Para borrar varios a la vez: "Ver todos" › "Seleccionar".'
      ]
    },
    {
      title: 'Mis rutinas y subir de peso',
      steps: [
        'Una rutina dice qué entrenas cada día de la semana. Ábrela desde la portada ("Mis rutinas") o desde Ajustes.',
        'Toca "+ Nueva rutina", marca los días que entrenas y, en cada día, elige qué entrenas (Empuje, Piernas…) y añade sus ejercicios.',
        'Cada ejercicio tiene un objetivo, por ejemplo "3 × 8–12": 3 series de 8 a 12 repeticiones. Tócalo (✎) para cambiarlo.',
        '¿Empiezas? En "Mis rutinas" hay una rutina de ejemplo (Cuerpo completo, lunes, miércoles y viernes, casi todo en máquina). Cópiala y cámbiala a tu gusto.',
        'Con una rutina en uso, la portada dice "Hoy toca: Empuje". Tócalo y el entreno sale preparado, con los números de la última vez en gris. Si un día no entrenas, no pasa nada.',
        '¿Hoy prefieres otro día de tu rutina? En la portada, toca "Hacer otro día" y elígelo. Solo cambia el entreno de hoy; la rutina se queda igual.',
        'Para pasarle tu rutina a alguien, ábrela y toca "Compartir rutina" (abajo): se manda un enlace, por ejemplo por WhatsApp. Solo lleva los días, los ejercicios y los objetivos; no tus entrenos ni tus kilos.',
        '¿Te han pasado una rutina? Toca el enlace, mírala y elige "Guardar en mis rutinas". Si no se abre en tu app (pasa en iPhone), copia el enlace y pégalo en "Mis rutinas" › "Me han pasado una rutina".',
        'Subir de peso: cuando haces todas las series del objetivo con ✓ al máximo de repeticiones (por ejemplo 3 × 12), la próxima vez la app te propone subir un poco (nunca más del 10 %). Tú decides: "Subir" (las repeticiones vuelven al mínimo, por ejemplo 3 × 8, y vas subiendo otra vez) o "Seguir".',
        'Cuánto se sube con cada equipo (barra, mancuernas, máquina, polea) se cambia en Ajustes › Rutinas y progresión.'
      ]
    },
    {
      title: 'Copia de seguridad',
      steps: [
        'Tus datos se guardan solo en este móvil. Si lo pierdes o lo cambias sin una copia, se pierden.',
        'Ajustes › Copia de seguridad › "Exportar copia" crea un archivo. Guárdalo fuera del móvil: Google Drive, correo…',
        'Para recuperar los datos: "Importar copia" y elige ese archivo. Ojo: sustituye todo lo que haya en el móvil.',
        'Si hace más de 2 semanas que no haces copia, la portada te avisa.'
      ]
    },
    // Tema 10: depende de si la app está instalada (ver topicsFor).
    {
      title: 'Instalar la app y actualizarla',
      steps: [
        'Para instalarla en Android: abre la app en Chrome, toca ⋮ (arriba a la derecha) y luego "Instalar aplicación" o "Añadir a pantalla de inicio". En iPhone: en Safari, botón Compartir › "Añadir a pantalla de inicio".',
        'En iPhone, instálala siempre en la pantalla de inicio: si la usas solo desde Safari, tus datos pueden borrarse tras unos días sin abrirla.',
        'Una vez instalada, funciona sin internet.',
        'Para actualizarla, ábrela con internet y se actualiza sola. Si no ves lo nuevo, ciérrala del todo y ábrela otra vez (a veces hace falta dos veces).',
        'No la desinstales para actualizarla: podrías perder tus datos. Si alguna vez tienes que hacerlo, haz antes una copia de seguridad.'
      ]
    }
  ];

  // Tema 10 cuando la app ya está instalada: solo actualizar.
  const UPDATE_TOPIC = {
    title: 'Actualizar la app',
    steps: [
      'Para actualizarla, ábrela con internet y se actualiza sola. Si no ves lo nuevo, ciérrala del todo y ábrela otra vez (a veces hace falta dos veces).',
      'No la desinstales para actualizarla: podrías perder tus datos. Si alguna vez tienes que hacerlo, haz antes una copia de seguridad.'
    ]
  };

  // Los temas que se ven: installed = la app está instalada (abierta desde
  // su icono, no desde el navegador).
  function topicsFor(installed) {
    return installed ? [...TOPICS.slice(0, -1), UPDATE_TOPIC] : TOPICS;
  }

  window.GymApp.help = { topicsFor };
})();
