/*
 * body.js — dibuja la figura del cuerpo (frente y espalda) y colorea
 * los músculos que se le pidan.
 *
 * Los trazos de la figura están en body-paths.js (de body-muscles, de
 * Ivan Vulović, licencia Apache 2.0; ver allí). Aquí se decide qué
 * músculo y parte de la app es cada trozo y se colorea.
 * Los códigos de músculo y parte son los de catalog.js (p. ej. "chest").
 */
(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // ---------- Qué es cada trozo de la figura ----------
  // Clave: id del trozo sin "-left"/"-right". Valor: lista de músculos
  // (con su parte, o null) a los que pertenece. Un trozo puede ser de dos
  // músculos: el trapecio medio es también la "Espalda media".
  // Los trozos divididos a mano están en CUTS, más abajo.
  // Los trozos que no están en ninguno (cabeza, manos, rodillas...) van en gris.
  const ZONES = {
    'shoulder-front': [['shoulders', 'front']],
    'traps-front': [['traps', 'upper']],          // trapecio visto de frente
    'shoulder-side': [['shoulders', 'side']],
    'deltoid-rear': [['shoulders', 'rear']],    // muy fino; el resto, en CUTS
    'shoulder-side-big': [['shoulders', 'side']],     // (MODIFICADO) hombro lateral grande, de frente
    'shoulder-side-back': [['shoulders', 'side']],    // (MODIFICADO) hombro lateral, de espaldas
    'chest-upper': [['chest', 'upper']],     // pectorales redibujados en body-paths.js
    'chest-middle': [['chest', 'middle']],
    'chest-lower': [['chest', 'lower']],
    'biceps-elbow': [['biceps', 'brachialis']],   // junto al codo
    'forearm': [['forearms', 'flexors']],           // de frente, la pieza de dentro
    'forearm-outer': [['forearms', 'brachioradialis']],  // de frente, lado del pulgar
    'forearm-flexors': [['forearms', 'flexors']],
    'forearm-extensors': [['forearms', 'extensors']],
    // Abdomen (los nombres del original están cruzados; ver body-paths.js):
    'abs-top': [['abs', 'rectus']],               // tableta: los cuadros de arriba
    'abs-mid': [['abs', 'rectus']],
    'abs-lower': [['abs', 'rectus']],             // tableta: las franjas de abajo
    'abs-upper': [['abs', 'obliques']],           // la pieza grande del costado
    'obliques': [['abs', 'obliques']],            // la pieza pequeña del costado
    'quads': [['quads', 'vasti']],                // vasto externo (por fuera)
    'quads-center': [['quads', 'rectus']],        // recto femoral (el del centro)
    'vastus-medialis': [['quads', 'vasti']],      // vasto interno (la "gota")
    'adductors': [['adductors', null]],
    'traps-upper': [['traps', 'upper']],
    'traps-mid': [['traps', 'middle'], ['back', 'mid']],   // compartida con "Espalda media"
    'traps-lower': [['traps', 'lower']],
    'lats-mid': [['back', 'lats']],
    'lats-lower': [['back', 'lats']],
    'lower-back-erectors': [['lower_back', null]],
    'lower-back-ql': [['lower_back', null]],
    'gluteus-maximus': [['glutes', null]],
    'gluteus-medius': [['abductors', null]],
    'hamstrings-medial': [['hamstrings', null]],
    'hamstrings-lateral': [['hamstrings', null]],
    'calves-gastroc-medial': [['calves', 'gastroc']],
    'calves-gastroc-lateral': [['calves', 'gastroc']],
    'calves-soleus': [['calves', 'soleus']],
    // De frente, la tira de dentro de la espinilla (se corta en CUTS).
    'calves-front': [['calves', 'gastroc']]
  };

  // ---------- Trozos divididos a mano (MODIFICADO) ----------
  // Algunas partes no tienen trozo propio en el dibujo original; aquí se
  // corta un trozo en dos con una línea recta. Coordenadas del lado
  // izquierdo del cuerpo (el derecho se hace en espejo).
  // line: [x1, y1, x2, y2]. "a" es lo que queda a la derecha de quien
  // camina del punto 1 al 2 visto en pantalla: si la línea va de izquierda
  // a derecha, "a" es lo de abajo; si va de arriba abajo, lo de la izquierda.
  // "b" es el otro lado. (En el brazo izquierdo, "por fuera" = x más grande.)
  const CUTS = {
    // Bíceps: el vientre, a lo largo; por dentro la cabeza corta, por fuera la larga.
    'biceps': { line: [23.59, 20, 27.34, 32], a: [['biceps', 'short']], b: [['biceps', 'long']] },
    // La tira de fuera: arriba cabeza larga; abajo, cerca del codo, asoma el braquial.
    'biceps-outer': { line: [25, 25.8, 30, 25.8], a: [['biceps', 'brachialis']], b: [['biceps', 'long']] },
    // Espalda: el trozo grande de arriba del original llega hasta el hombro;
    // su parte de fuera (del hombro al brazo) es el deltoides posterior.
    'lats-upper': { line: [44.6, 17, 41.6, 21.3], a: [['shoulders', 'rear']], b: [['back', 'lats']] },
    // Tríceps: la cabeza medial asoma abajo, encima del codo, a los dos lados.
    'triceps-lateral': { line: [37, 27.6, 46, 27.6], a: [['triceps', 'lat_med']], b: [['triceps', 'lat_med']] },
    'triceps-long': { line: [37, 27.6, 46, 27.6], a: [['triceps', 'lat_med']], b: [['triceps', 'long']] },
    // Gemelos de frente: arriba asoma el gemelo y abajo el sóleo.
    'calves-front': { line: [17, 78, 20, 78], a: [['calves', 'soleus']], b: [['calves', 'gastroc']] }
  };
  // Eje del cuerpo de cada lado, para el espejo.
  const CENTER = { front: 15.845, back: 52.49 };

  // Las piezas de un trozo: [{ targets, clip }] (clip = polígono o null).
  function piecesOf(id, side) {
    const base = id.replace(/-(left|right)$/, '');
    const toTargets = list => list.map(([muscle, part]) => ({ muscle, part }));
    const cut = CUTS[base];
    if (!cut) return [{ targets: toTargets(ZONES[base] || []), clip: null }];
    const flip = id.endsWith('-right') ? pts => pts.map((n, i) => (i % 2 === 0 ? 2 * CENTER[side] - n : n)) : pts => pts;
    return [
      { targets: toTargets(cut.a), clip: flip(halfPlane(cut.line, 1)) },
      { targets: toTargets(cut.b), clip: flip(halfPlane(cut.line, -1)) }
    ].concat([{ seam: flip(cut.line) }]);
  }

  // Polígono grande con todo lo que queda a un lado de la línea.
  function halfPlane([x1, y1, x2, y2], sign) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const dx = (x2 - x1) / len * 50, dy = (y2 - y1) / len * 50;
    const nx = -dy * sign, ny = dx * sign;
    return [x1 - dx, y1 - dy, x2 + dx, y2 + dy, x2 + dx + nx, y2 + dy + ny, x1 - dx + nx, y1 - dy + ny];
  }

  const VIEWBOX = { front: '0 0 35 93', back: '37 0 35 93' };

  // Partes que se ven en la figura (frente o espalda), p. ej. "chest/upper".
  const PARTS_IN_FIGURE = new Set();
  function partsInFigure() {
    if (!PARTS_IN_FIGURE.size) {
      const { FRONT, BACK } = window.GymApp.bodyPaths;
      [...FRONT.map(p => [p[0], 'front']), ...BACK.map(p => [p[0], 'back'])].forEach(([id, side]) =>
        piecesOf(id, side).forEach(piece => (piece.targets || []).forEach(t => {
          if (t.part) PARTS_IN_FIGURE.add(t.muscle + '/' + t.part);
        })));
    }
    return PARTS_IN_FIGURE;
  }

  // Lado que se enseña en la figura pequeña de un ejercicio: el lado donde
  // se ve lo pedido (p. ej. el hombro posterior solo se ve de espaldas). Si
  // se ve por los dos lados, frente para estos músculos y espalda para el resto.
  const FRONT_MUSCLES = ['chest', 'shoulders', 'biceps', 'forearms', 'abs', 'quads', 'adductors'];
  function sideFor(muscleCode, partCode) {
    const active = [{ muscle: muscleCode, part: partCode || null }];
    const seen = ['front', 'back'].filter(side =>
      window.GymApp.bodyPaths[side === 'front' ? 'FRONT' : 'BACK'].some(([id]) =>
        piecesOf(id, side).some(piece => piece.targets && isOn(piece.targets, active))));
    if (seen.length === 1) return seen[0];
    return FRONT_MUSCLES.includes(muscleCode) ? 'front' : 'back';
  }

  // ---------- Dibujo ----------
  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }

  // ¿Hay que colorear este trozo? Sí, si es de un músculo pedido y:
  // se pide el músculo entero (parte null = "Todo"), o justo su parte, o
  // una parte que la figura no tiene dibujada (entonces, todo el músculo).
  function isOn(targets, active) {
    const drawn = partsInFigure();
    return targets.some(t => active.some(a => a.muscle === t.muscle &&
      (!a.part || a.part === t.part || !drawn.has(a.muscle + '/' + a.part))));
  }

  // Un lado ('front' o 'back') de la figura. classFor(targets) da la clase
  // de cada trozo de músculo (los que no son músculo van en gris).
  // viewBox (opcional) enseña solo un recuadro: sirve para hacer zoom.
  // Cada svg necesita nombres únicos para sus recortes (clipPath).
  let clipCount = 0;
  // (MODIFICADO) Hombro lateral grande (una bola en el lado del hombro, de
  // frente y de espaldas): solo se dibuja si se pide bigSide, es decir, si el
  // hombro lateral (o el hombro entero) es lo principal. Si no, el hombro se ve como en el original
  // (el lateral, una tira fina; así el anterior, si es el principal, se ve grande).
  const BIG_SIDE = ['shoulder-side-big', 'shoulder-side-back'];
  function sideSvg(side, classFor, viewBox, svgClass = 'body-svg', bigSide = false) {
    const svg = svgEl('svg', { viewBox: viewBox || VIEWBOX[side], class: svgClass, 'aria-hidden': 'true' });
    const defs = svgEl('defs', {});
    svg.append(defs);
    const addClip = child => {
      const clipId = 'body-clip-' + (++clipCount);
      const clip = svgEl('clipPath', { id: clipId });
      clip.append(child);
      defs.append(clip);
      return 'url(#' + clipId + ')';
    };
    pathsOf(side).forEach(([id, d]) => {
      if (!bigSide && BIG_SIDE.includes(id.replace(/-(left|right)$/, ''))) return;
      piecesOf(id, side).forEach(piece => {
        if (piece.seam) {
          // Línea fina del color del fondo donde se ha cortado el trozo.
          const [x1, y1, x2, y2] = piece.seam;
          const line = svgEl('line', { x1, y1, x2, y2, class: 'body-seam' });
          line.setAttribute('clip-path', addClip(svgEl('path', { d })));
          return svg.append(line);
        }
        const targets = piece.targets;
        const node = svgEl('path', { d });
        if (piece.clip) node.setAttribute('clip-path', addClip(svgEl('polygon', { points: piece.clip.join(' ') })));
        if (!targets.length) {
          node.setAttribute('class', 'body-base');
          // Qué trozo es (p. ej. "hand"): "Tu semana" lo usa para saber qué
          // músculo elegir al tocar una mano.
          node.setAttribute('data-piece', id.replace(/-(left|right)$/, ''));
        } else {
          node.setAttribute('class', classFor(targets));
          node.setAttribute('data-muscle', targets.map(t => t.muscle).join(' '));
          const parts = targets.map(t => t.part).filter(Boolean);
          if (parts.length) node.setAttribute('data-part', parts.join(' '));
        }
        svg.append(node);
      });
    });
    return svg;
  }

  function pathsOf(side) {
    return window.GymApp.bodyPaths[side === 'front' ? 'FRONT' : 'BACK'];
  }

  // Figura en verde: los músculos de "active" en verde fuerte y los de
  // "planned" (si no están ya en verde fuerte) en verde apagado.
  // El hombro lateral sale grande solo si está en "active" (lo principal):
  // el lateral o el hombro entero ("Todo"); no si solo está en "planned" (secundarios).
  function greenSvg(side, active, planned) {
    const bigSide = active.some(a => a.muscle === 'shoulders' && (a.part === 'side' || !a.part));
    return sideSvg(side, targets => {
      if (isOn(targets, active)) return 'body-zone is-on';
      if (isOn(targets, planned)) return 'body-zone is-planned';
      return 'body-zone';
    }, undefined, 'body-svg', bigSide);
  }

  // "chest" o { muscle, part } → { muscle, part } (se quitan los vacíos).
  function asTargets(list) {
    return (list || [])
      .map(m => (typeof m === 'string' ? { muscle: m, part: null } : m))
      .filter(m => m && m.muscle);
  }

  // Figura completa, lista para poner en pantalla.
  // muscles: lista de lo que hay que colorear. Cada elemento es un código
  //   ("chest" = el músculo entero) o { muscle, part } (part null = "Todo").
  //   Se ignoran los vacíos.
  // side: 'front', 'back' o 'both' (frente y espalda, con su rótulo).
  // planned: lo que va en verde apagado (lo que no esté ya en verde fuerte),
  //   igual que "muscles": códigos o { muscle, part }. P. ej. los músculos
  //   elegidos sin ejercicios, o los secundarios de un ejercicio.
  // labels: cómo se leen los dos verdes para quien no ve la figura.
  function bodyFigure(muscles, { side = 'both', planned = [], labels = ['Músculos', 'Sin ejercicios'] } = {}) {
    const active = asTargets(muscles);
    const soft = asTargets(planned);
    const C = window.GymApp.catalog;
    const textOf = list => [...new Set(list.map(a => C.muscleText({ muscle: a.muscle, musclePart: a.part })))]
      .filter(Boolean);
    const names = textOf(active);

    const box = document.createElement('div');
    box.className = 'body-figure body-figure-' + side;
    box.setAttribute('role', 'img');
    const pending = textOf(soft.filter(m => !active.some(a => a.muscle === m.muscle &&
      (!a.part || !m.part || a.part === m.part))));
    const label = [names.length ? labels[0] + ': ' + names.join(', ') : '',
      pending.length ? labels[1] + ': ' + pending.join(', ') : ''].filter(Boolean).join('. ');
    box.setAttribute('aria-label', label || 'Figura del cuerpo');

    const sides = side === 'both' ? ['front', 'back'] : [side];
    sides.forEach(s => {
      if (side !== 'both') return box.append(greenSvg(s, active, soft));
      const part = document.createElement('div');
      part.className = 'body-side';
      const caption = document.createElement('span');
      caption.className = 'body-caption';
      caption.textContent = s === 'front' ? 'Frente' : 'Espalda';
      part.append(greenSvg(s, active, soft), caption);
      box.append(part);
    });
    return box;
  }

  // ---------- Figura de "Tu semana" (portada) ----------
  // levels: { código de músculo: 0 | 1 | 2 } (0 o sin poner = gris,
  //   1 = verde suave, 2 = verde fuerte; ver workouts.weekLevel).
  // label: texto para quien no ve la figura.
  // Un trozo de dos músculos (el centro de la espalda: Trapecio y Espalda)
  // toma el color del más alto. Frente y espalda, con su rótulo. El hombro
  // lateral sale siempre grande, para que la figura no cambie de forma.
  function weekFigure(levels, label) {
    const classFor = targets => {
      const level = Math.max(0, ...targets.map(t => levels[t.muscle] || 0));
      return level === 2 ? 'body-zone is-on' : level === 1 ? 'body-zone is-planned' : 'body-zone';
    };
    const box = document.createElement('div');
    box.className = 'body-figure body-figure-both week-figure';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', label || 'Figura del cuerpo');
    ['front', 'back'].forEach(s => {
      const part = document.createElement('div');
      part.className = 'body-side';
      const caption = document.createElement('span');
      caption.className = 'body-caption';
      caption.textContent = s === 'front' ? 'Frente' : 'Espalda';
      part.append(withUnderlay(sideSvg(s, classFor, undefined, 'body-svg', true)), caption);
      box.append(part);
    });
    return box;
  }

  // Silueta de fondo, del gris de lo no entrenado (.week-under en styles.css):
  // copia de todos los trozos, con un borde grueso, debajo de la figura. Tapa
  // los huecos entre trozos, por donde se veía el fondo de la tarjeta; el
  // frente tiene muchos más huecos y se veía más oscuro que la espalda. No se
  // puede tocar (los toques van a los trozos de encima).
  function withUnderlay(svg) {
    const under = svgEl('g', { class: 'week-under', 'aria-hidden': 'true' });
    svg.querySelectorAll(':scope > path').forEach(path => {
      under.append(svgEl('path', { d: path.getAttribute('d') }));
    });
    svg.querySelector('defs').after(under);
    return svg;
  }

  // ---------- Dibujos de detalle de las partes de un músculo ----------
  // Zoom de la misma figura sobre el músculo, con cada parte en su color
  // según su orden en catalog.js: 1.ª verde, 2.ª amarillo, 3.ª azul (ver
  // styles.css). La parte elegida va en color fuerte y las demás en su
  // color apagado (sin parte = "Todo": todas fuertes).
  // Se enseña cada lado donde se ve alguna parte (el hombro: frente y
  // espalda). En brazos y piernas, solo el brazo o la pierna izquierda.
  const ONE_LIMB = ['shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'calves'];
  // Lados del dibujo de detalle cuando no valen los dos: los gemelos se ven
  // de frente solo como una tira fina; el detalle se entiende mejor de espaldas.
  const DETAIL_SIDES = { calves: ['back'] };
  const DETAIL_MARGIN = 1.8;   // aire alrededor del músculo (unidades de la figura)
  const MIN_RATIO = 0.75;      // ancho mínimo respecto al alto, para ver algo de alrededor
  const NARROW = { forearms: 0.5, quads: 0.5, calves: 0.5 };   // músculos largos y estrechos: zoom más alto
  // Trozos de alrededor que también entran en el zoom, para ver de qué parte
  // del cuerpo se trata (id sin "-left"/"-right").
  const DETAIL_CONTEXT = {
    biceps: ['shoulder-front', 'shoulder-side', 'elbow'],   // del hombro al codo
    shoulders: ['neck', 'traps-front', 'nape', 'traps-upper'],   // que se vea el cuello
    forearms: ['elbow', 'hand', 'hand-back'],   // del codo a la mano
    quads: ['hip-flexor', 'knee'],                  // de la ingle a la rodilla
    calves: ['knee-back', 'foot-back'],              // de la rodilla al pie
    traps: ['neck', 'nape']                         // que se vea el cuello
  };

  // Trozos con alguna parte del músculo, en un lado.
  function partPieces(muscleCode, side) {
    const list = [];
    pathsOf(side).forEach(([id, d]) => {
      if (ONE_LIMB.includes(muscleCode) && id.endsWith('-right')) return;
      piecesOf(id, side).forEach(piece => {
        if ((piece.targets || []).some(t => t.muscle === muscleCode && t.part)) list.push(d);
      });
    });
    return list;
  }

  // Recuadro del zoom (se mide una vez dibujando los trozos sin verlos).
  const detailBoxes = new Map();
  function detailBox(muscleCode, side) {
    const key = muscleCode + '/' + side;
    if (detailBoxes.has(key)) return detailBoxes.get(key);
    const svg = svgEl('svg', { viewBox: VIEWBOX[side], style: 'position:absolute;visibility:hidden;width:10px;height:10px' });
    const context = DETAIL_CONTEXT[muscleCode] || [];
    pathsOf(side).forEach(([id, d]) => {
      if (ONE_LIMB.includes(muscleCode) && id.endsWith('-right')) return;
      if (context.includes(id.replace(/-(left|right)$/, ''))) svg.append(svgEl('path', { d }));
    });
    partPieces(muscleCode, side).forEach(d => svg.append(svgEl('path', { d })));
    document.body.append(svg);
    const b = svg.getBBox();
    svg.remove();
    let x = b.x - DETAIL_MARGIN, y = b.y - DETAIL_MARGIN;
    let w = b.width + 2 * DETAIL_MARGIN;
    const h = b.height + 2 * DETAIL_MARGIN;
    const ratio = NARROW[muscleCode] || MIN_RATIO;
    if (w < h * ratio) { x -= (h * ratio - w) / 2; w = h * ratio; }
    const box = [x, y, w, h].map(n => n.toFixed(2)).join(' ');
    detailBoxes.set(key, box);
    return box;
  }

  // Devuelve null si el músculo no tiene partes.
  function partDiagram(muscleCode, partCode) {
    const C = window.GymApp.catalog;
    const order = C.partsOf(muscleCode).map(p => p.code);
    if (!order.length) return null;
    const sides = (DETAIL_SIDES[muscleCode] || ['front', 'back']).filter(side => partPieces(muscleCode, side).length);
    if (!sides.length) return null;

    const classFor = targets => {
      const t = targets.find(x => x.muscle === muscleCode && order.includes(x.part));
      if (!t) return 'body-zone';
      const on = !partCode || partCode === t.part;
      return 'part-zone part-color-' + (order.indexOf(t.part) + 1) + (on ? ' is-on' : '');
    };

    const box = document.createElement('div');
    box.className = 'part-diagram';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', 'Detalle: ' + C.muscleText({ muscle: muscleCode, musclePart: partCode }));
    // Con frente y espalda juntos, los dos recuadros tienen la misma forma:
    // el más bajo crece por arriba y por abajo (centrado), para que no quede
    // un dibujo pequeño con hueco debajo.
    const boxes = sides.map(side => detailBox(muscleCode, side).split(' ').map(Number));
    const tallest = Math.max(...boxes.map(([, , w, h]) => h / w));
    const sameShape = ([x, y, w, h]) => {
      const newH = w * tallest;
      return [x, y - (newH - h) / 2, w, newH].map(n => n.toFixed(2)).join(' ');
    };
    sides.forEach((side, i) => {
      const svg = sideSvg(side, classFor, sameShape(boxes[i]), 'part-svg');
      if (sides.length === 1) return box.append(svg);
      const wrap = document.createElement('div');
      wrap.className = 'body-side';
      const caption = document.createElement('span');
      caption.className = 'body-caption';
      caption.textContent = side === 'front' ? 'Frente' : 'Espalda';
      wrap.append(svg, caption);
      box.append(wrap);
    });
    return box;
  }

  window.GymApp.body = { bodyFigure, weekFigure, sideFor, partDiagram };
})();
