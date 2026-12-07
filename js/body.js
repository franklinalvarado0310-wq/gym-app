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
  const WIDTH = 100;   // ancho de los dibujos de detalle (unidades internas)

  // ---------- Qué es cada trozo de la figura ----------
  // Clave: id del trozo sin "-left"/"-right". Valor: lista de músculos
  // (con su parte, o null) a los que pertenece. Un trozo puede ser de dos
  // músculos: el trapecio medio es también la "Espalda media".
  // Los trozos divididos a mano están en CUTS, más abajo.
  // Los trozos que no están en ninguno (cabeza, manos, rodillas...) van en gris.
  const ZONES = {
    'shoulder-front': [['shoulders', 'front']],
    'shoulder-side': [['shoulders', 'side']],
    'deltoid-rear': [['shoulders', 'rear']],    // muy fino; el resto, en CUTS
    'chest-upper': [['chest', 'upper']],     // pectorales redibujados en body-paths.js
    'chest-middle': [['chest', 'middle']],
    'chest-lower': [['chest', 'lower']],
    'biceps-elbow': [['biceps', 'brachialis']],   // junto al codo
    'forearm': [['forearms', null]],
    'forearm-flexors': [['forearms', null]],
    'forearm-extensors': [['forearms', null]],
    'abs-upper': [['abs', null]],
    'abs-lower': [['abs', null]],
    'obliques': [['abs', null]],
    'quads': [['quads', null]],
    'adductors': [['adductors', null]],
    'traps-upper': [['traps', null]],
    'traps-mid': [['traps', null], ['back', 'mid']],
    'traps-lower': [['traps', null]],
    'lats-mid': [['back', 'lats']],
    'lats-lower': [['back', 'lats']],
    'lower-back-erectors': [['lower_back', null]],
    'lower-back-ql': [['lower_back', null]],
    'gluteus-maximus': [['glutes', null]],
    'gluteus-medius': [['abductors', null]],
    'hamstrings-medial': [['hamstrings', null]],
    'hamstrings-lateral': [['hamstrings', null]],
    'calves-gastroc-medial': [['calves', null]],
    'calves-gastroc-lateral': [['calves', null]],
    'calves-soleus': [['calves', null]]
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
    'triceps-long': { line: [37, 27.6, 46, 27.6], a: [['triceps', 'lat_med']], b: [['triceps', 'long']] }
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

  // Un lado ('front' o 'back') con los músculos de "active" en verde.
  // Cada svg necesita nombres únicos para sus recortes (clipPath).
  let clipCount = 0;
  function sideSvg(side, active) {
    const svg = svgEl('svg', { viewBox: VIEWBOX[side], class: 'body-svg', 'aria-hidden': 'true' });
    const defs = svgEl('defs', {});
    svg.append(defs);
    const addClip = child => {
      const clipId = 'body-clip-' + (++clipCount);
      const clip = svgEl('clipPath', { id: clipId });
      clip.append(child);
      defs.append(clip);
      return 'url(#' + clipId + ')';
    };
    const paths = window.GymApp.bodyPaths[side === 'front' ? 'FRONT' : 'BACK'];
    paths.forEach(([id, d]) => {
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
        } else {
          node.setAttribute('class', isOn(targets, active) ? 'body-zone is-on' : 'body-zone');
          node.setAttribute('data-muscle', targets.map(t => t.muscle).join(' '));
          const parts = targets.map(t => t.part).filter(Boolean);
          if (parts.length) node.setAttribute('data-part', parts.join(' '));
        }
        svg.append(node);
      });
    });
    return svg;
  }

  // ---------- Ayudas de los dibujos de detalle (se sustituyen en el paso 17c) ----------
  // Convierte una forma de la lista en un elemento SVG.
  function shapeEl([type, ...v]) {
    if (type === 'rect') return svgEl('rect', { x: v[0], y: v[1], width: v[2], height: v[3], rx: v[4] });
    if (type === 'circle') return svgEl('circle', { cx: v[0], cy: v[1], r: v[2] });
    if (type === 'ellipse') return svgEl('ellipse', { cx: v[0], cy: v[1], rx: v[2], ry: v[3] });
    if (type === 'path') return svgEl('path', { d: v[0] });
    if (type === 'half') {
      // De arriba abajo por el lado pedido, y se cierra en línea recta.
      const [cx, cy, rx, ry, dir] = v;
      const sweep = dir < 0 ? 0 : 1;
      return svgEl('path', { d: `M ${cx} ${cy - ry} A ${rx} ${ry} 0 0 ${sweep} ${cx} ${cy + ry} Z` });
    }
    return svgEl('polygon', { points: v[0].join(' ') });
  }

  // La misma forma, reflejada al otro lado del cuerpo.
  function mirror([type, ...v]) {
    if (type === 'half') return [type, WIDTH - v[0], v[1], v[2], v[3], -v[4]];
    if (type === 'rect') return [type, WIDTH - v[0] - v[2], ...v.slice(1)];
    if (type === 'circle' || type === 'ellipse') return [type, WIDTH - v[0], ...v.slice(1)];
    return [type, v[0].map((n, i) => (i % 2 === 0 ? WIDTH - n : n))];
  }

  function both(item) {
    return item.center ? [item.shape] : [item.shape, mirror(item.shape)];
  }

  // Figura completa, lista para poner en pantalla.
  // muscles: lista de lo que hay que colorear. Cada elemento es un código
  //   ("chest" = el músculo entero) o { muscle, part } (part null = "Todo").
  //   Se ignoran los vacíos.
  // side: 'front', 'back' o 'both' (frente y espalda, con su rótulo).
  function bodyFigure(muscles, { side = 'both' } = {}) {
    const active = (muscles || [])
      .map(m => (typeof m === 'string' ? { muscle: m, part: null } : m))
      .filter(m => m && m.muscle);
    const C = window.GymApp.catalog;
    const names = [...new Set(active.map(a => C.muscleText({ muscle: a.muscle, musclePart: a.part })))]
      .filter(Boolean);

    const box = document.createElement('div');
    box.className = 'body-figure body-figure-' + side;
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', names.length ? 'Músculos: ' + names.join(', ') : 'Figura del cuerpo');

    const sides = side === 'both' ? ['front', 'back'] : [side];
    sides.forEach(s => {
      if (side !== 'both') return box.append(sideSvg(s, active));
      const part = document.createElement('div');
      part.className = 'body-side';
      const caption = document.createElement('span');
      caption.className = 'body-caption';
      caption.textContent = s === 'front' ? 'Frente' : 'Espalda';
      part.append(sideSvg(s, active), caption);
      box.append(part);
    });
    return box;
  }

  // ---------- Dibujos de detalle de las partes de un músculo ----------
  // Un dibujo de cerca para ver qué es cada parte (p. ej. las tres cabezas
  // del hombro). Mismo estilo que la figura.
  // symmetric: true = como en la figura, solo se dibuja la mitad izquierda
  //   (ancho 100) y la derecha sale en espejo (center: true no se duplica).
  // outline: true = silueta con borde oscuro, para separarla de lo de detrás.
  // ref: true = músculo de referencia en gris (no se elige; ayuda a situarse).
  const PART_DIAGRAMS = {
    // Hombro visto de lado, mirando a la derecha (el pecho está a la derecha).
    // El deltoides es una "hombrera" dividida en tres gajos que se juntan
    // abajo, en el brazo.
    shoulders: {
      viewBox: '0 0 120 150',
      base: [
        { shape: ['circle', 60, 16, 12] },                         // cabeza
        { shape: ['rect', 54, 25, 12, 14, 3] },                    // cuello
        { shape: ['rect', 34, 34, 52, 120, 16] },                  // tronco de lado
        { shape: ['ellipse', 85, 62, 6, 13] },                     // pecho (marca el frente)
        { shape: ['rect', 51, 50, 18, 62, 9], outline: true },     // brazo
        { shape: ['rect', 52.5, 106, 15, 44, 7.5], outline: true } // antebrazo
      ],
      zones: [
        { part: 'rear', shape: ['path', 'M 60 82 Q 46 74 43 58 A 18 18 0 0 1 50 37 Z'] },
        { part: 'side', shape: ['path', 'M 60 82 L 50 37 A 18 18 0 0 1 70 37 Z'] },
        { part: 'front', shape: ['path', 'M 60 82 L 70 37 A 18 18 0 0 1 77 58 Q 74 74 60 82 Z'] }
      ]
    },

    // Pecho de frente, de cerca. Cada pectoral es un abanico de tres franjas
    // que salen de la axila hacia el esternón.
    chest: {
      viewBox: '0 -4 100 104',
      symmetric: true,
      base: [
        { shape: ['circle', 50, 6, 9], center: true },             // cabeza
        { shape: ['rect', 44, 10, 12, 14, 3], center: true },      // cuello
        { shape: ['rect', 20, 20, 60, 90, 14], center: true },     // tronco
        { shape: ['circle', 16, 30, 9] },                          // hombro
        { shape: ['rect', 6, 30, 13, 70, 6.5], outline: true }     // brazo
      ],
      zones: [
        { part: 'upper', shape: ['poly', [25, 30, 28, 26.5, 48.5, 26, 48.5, 36, 25, 37]] },
        { part: 'middle', shape: ['poly', [25, 37, 48.5, 36, 48.5, 46, 25, 47]] },
        { part: 'lower', shape: ['poly', [25, 47, 48.5, 46, 48.5, 56, 40, 60, 30, 57, 25, 52]] },
        { ref: true, shape: ['rect', 38, 66, 24, 34, 4], center: true }   // abdominales
      ]
    },

    // Espalda, de cerca. Dorsales a los lados (las "alas") y espalda media
    // en el centro, bajo el trapecio.
    back: {
      viewBox: '0 -4 100 104',
      symmetric: true,
      base: [
        { shape: ['circle', 50, 6, 9], center: true },             // cabeza
        { shape: ['rect', 44, 10, 12, 14, 3], center: true },      // cuello
        { shape: ['rect', 20, 20, 60, 90, 14], center: true },     // tronco
        { shape: ['circle', 16, 30, 9] },                          // hombro
        { shape: ['rect', 6, 30, 13, 70, 6.5], outline: true }     // brazo
      ],
      zones: [
        { ref: true, shape: ['poly', [50, 14, 70, 26, 50, 44, 30, 26]], center: true }, // trapecio
        { part: 'lats', shape: ['poly', [22, 34, 30, 30, 37, 50, 41, 80, 30, 74, 22, 52]] },
        { part: 'mid', center: true,
          shape: ['poly', [33, 31, 50, 46, 67, 31, 60, 50, 55, 72, 45, 72, 40, 50]] },
        { ref: true, shape: ['rect', 43, 78, 14, 14, 3], center: true }   // lumbares
      ]
    },

    // Brazo derecho de frente, de cerca (el pecho queda a la derecha).
    // Las dos cabezas del bíceps salen separadas del hombro (la larga por
    // fuera, la corta por dentro) y se juntan en un tendón en el codo.
    // El braquial está debajo y asoma a los lados, cerca del codo.
    biceps: {
      viewBox: '0 0 120 170',
      base: [
        { shape: ['rect', 98, 0, 24, 30, 4] },                      // cuello (la cabeza, arriba a la derecha)
        { shape: ['rect', 62, 22, 70, 160, 20] },                   // tronco
        { shape: ['rect', 28, 30, 38, 92, 18], outline: true },     // brazo
        { shape: ['rect', 31, 114, 32, 56, 14], outline: true }     // antebrazo
      ],
      zones: [
        { ref: true, shape: ['path', 'M 66 42 Q 90 34 122 38 L 122 72 Q 92 80 68 64 Z'] },    // pectoral
        { ref: true, shape: ['path', 'M 25 50 Q 24 24 48 21 Q 68 19 76 31 L 64 45 Q 47 39 34 58 Z'] }, // deltoides
        { part: 'brachialis', shape: ['path', 'M 31 84 Q 30 100 36 112 L 45 120 L 39 104 Q 33 94 33 82 Z'] },
        { part: 'brachialis', shape: ['path', 'M 63 88 Q 64 104 58 114 L 50 120 L 56 104 Q 61 96 61 86 Z'] },
        { part: 'long', shape: ['path', 'M 44 38 C 35 52 33 78 38 100 Q 42 109 47 115 L 47 52 Q 46 44 44 38 Z'] },
        { part: 'short', shape: ['path', 'M 58 40 C 64 56 63 82 58 101 Q 53 110 47 115 L 47 52 Q 52 44 58 40 Z'] },
        { ref: true, shape: ['poly', [44.5, 113, 49.5, 113, 50.5, 125, 43.5, 125]] }          // tendón
      ]
    },

    // Brazo izquierdo de espaldas, de cerca (el cuerpo queda a la derecha).
    // Herradura del tríceps: cabeza lateral por fuera, cabeza larga por
    // dentro (sale del omóplato) y cabeza medial abajo, a los dos lados,
    // encima del codo. Lateral y medial son la misma parte (mismo color).
    triceps: {
      viewBox: '0 0 120 170',
      base: [
        { shape: ['rect', 98, 0, 24, 30, 4] },                      // cuello (la cabeza, arriba a la derecha)
        { shape: ['rect', 62, 22, 70, 160, 20] },                   // tronco
        { shape: ['rect', 28, 30, 38, 92, 18], outline: true },     // brazo
        { shape: ['rect', 31, 114, 32, 56, 14], outline: true }     // antebrazo
      ],
      zones: [
        { ref: true, shape: ['path', 'M 72 40 L 108 36 L 100 84 Z'] },                         // omóplato
        { ref: true, shape: ['path', 'M 25 50 Q 24 24 48 21 Q 68 19 76 31 L 64 45 Q 47 39 34 58 Z'] }, // deltoides
        { part: 'lat_med', shape: ['path', 'M 42 40 C 33 52 31 72 35 92 L 45 104 L 47 56 Q 46 47 42 40 Z'] },  // lateral
        { part: 'long', shape: ['path', 'M 57 38 C 65 54 65 78 60 96 L 50 106 L 48 55 Q 51 45 57 38 Z'] },
        { part: 'lat_med', shape: ['path', 'M 35 92 Q 36 106 44 116 L 45 104 Z'] },             // medial, por fuera
        { part: 'lat_med', shape: ['path', 'M 60 96 Q 59 108 51 116 L 50 106 Z'] },             // medial, por dentro
        { ref: true, shape: ['poly', [45, 104, 50, 106, 51, 117, 44, 117]] }                    // tendón
      ]
    }
  };

  // Dibujo de detalle de un músculo. Cada parte tiene su color, según su
  // orden en catalog.js: 1.ª verde, 2.ª amarillo, 3.ª azul (ver styles.css).
  // La parte elegida va en color fuerte y las demás en su color apagado
  // (sin parte = "Todo": todas fuertes). Devuelve null si no hay dibujo.
  function partDiagram(muscleCode, partCode) {
    const diagram = PART_DIAGRAMS[muscleCode];
    if (!diagram) return null;
    const order = window.GymApp.catalog.partsOf(muscleCode).map(p => p.code);

    const svg = svgEl('svg', { viewBox: diagram.viewBox, class: 'part-svg', 'aria-hidden': 'true' });
    // Las formas de un elemento (con su espejo, si el dibujo es simétrico).
    const shapesOf = item => (diagram.symmetric ? both(item) : [item.shape]);

    diagram.base.forEach(item => shapesOf(item).forEach(shape => {
      const node = shapeEl(shape);
      node.setAttribute('class', item.outline ? 'body-base body-outline' : 'body-base');
      svg.append(node);
    }));
    diagram.zones.forEach(zone => shapesOf(zone).forEach(shape => {
      const node = shapeEl(shape);
      if (zone.ref) {
        node.setAttribute('class', 'body-zone');
      } else {
        const on = !partCode || partCode === zone.part;
        const color = 'part-color-' + (order.indexOf(zone.part) + 1);
        node.setAttribute('class', 'part-zone ' + color + (on ? ' is-on' : ''));
        node.setAttribute('data-part', zone.part);
      }
      svg.append(node);
    }));

    const box = document.createElement('div');
    box.className = 'part-diagram';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', 'Detalle: ' + window.GymApp.catalog.muscleText({ muscle: muscleCode, musclePart: partCode }));
    box.append(svg);
    return box;
  }

  window.GymApp.body = { bodyFigure, sideFor, partDiagram };
})();
