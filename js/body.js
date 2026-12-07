/*
 * body.js — dibuja la figura del cuerpo (frente y espalda) y colorea
 * los músculos que se le pidan.
 *
 * Todo se dibuja aquí mismo con SVG (sin imágenes ni internet).
 * Cada zona lleva el código del músculo de catalog.js (p. ej. "chest").
 * Las zonas de la mitad derecha se calculan solas "en espejo".
 */
(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const WIDTH = 100;   // ancho del dibujo (unidades internas)
  const HEIGHT = 210;  // alto del dibujo

  // ---------- Formas (solo la mitad izquierda; la derecha se hace en espejo) ----------
  // ['rect', x, y, ancho, alto, redondeo] · ['circle', x, y, radio]
  // ['ellipse', x, y, radioX, radioY] · ['poly', [x, y, x, y, ...]]
  // ['half', x, y, radioX, radioY, lado]: media elipse (lado -1 = mitad
  //   izquierda, 1 = mitad derecha)
  // Una forma con center: true está en el centro y no se duplica.
  // "part" (opcional) es la parte del músculo (códigos de catalog.js);
  // una zona con parte solo se colorea si se pide esa parte o el músculo entero.

  // La silueta gris de fondo (no son músculos).
  const SILHOUETTE = [
    { shape: ['circle', 50, 14, 10], center: true },          // cabeza
    { shape: ['rect', 45, 22, 10, 10, 2], center: true },     // cuello
    { shape: ['rect', 33, 31, 34, 70, 10], center: true },    // tronco
    { shape: ['poly', [34, 94, 66, 94, 65, 114, 35, 114]], center: true }, // cadera
    { shape: ['circle', 27, 41, 8] },                         // hombro
    { shape: ['rect', 19, 40, 12, 38, 6] },                   // brazo
    { shape: ['rect', 16, 76, 12, 34, 6] },                   // antebrazo
    { shape: ['circle', 22, 114, 5] },                        // mano
    { shape: ['rect', 35, 106, 14, 54, 7] },                  // muslo
    { shape: ['rect', 37, 158, 11, 38, 5] },                  // pierna
    { shape: ['ellipse', 42, 200, 6, 3.5] }                   // pie
  ];

  // Zonas de músculo, de frente.
  const FRONT = [
    { muscle: 'traps', shape: ['poly', [38, 34, 45, 28, 45, 34]] },
    { muscle: 'shoulders', part: 'side', shape: ['half', 26.5, 41, 9, 8.5, -1] },  // por fuera
    { muscle: 'shoulders', part: 'front', shape: ['half', 26.5, 41, 9, 8.5, 1] },  // por dentro
    { muscle: 'chest', part: 'upper', shape: ['rect', 35, 36, 14, 6.5, 3] },
    { muscle: 'chest', part: 'middle', shape: ['rect', 35, 42.5, 14, 5.5, 1] },
    { muscle: 'chest', part: 'lower', shape: ['rect', 35, 48, 14, 6, 3] },
    { muscle: 'abs', shape: ['rect', 41, 57, 18, 36, 4], center: true },
    // Bíceps (brazo de frente: por fuera = x pequeña, por dentro = hacia el pecho).
    // Cabeza larga por fuera, cabeza corta por dentro; el braquial asoma
    // abajo y por fuera, cerca del codo.
    { muscle: 'biceps', part: 'long', shape: ['poly', [21.3, 51, 25.5, 49.5, 25.5, 74, 24.3, 74, 23, 64, 21.3, 60]] },
    { muscle: 'biceps', part: 'short', shape: ['poly', [25.5, 49.5, 29.8, 51.5, 29.8, 69, 27.6, 74, 25.5, 74]] },
    { muscle: 'biceps', part: 'brachialis', shape: ['poly', [20, 61.5, 21.4, 61, 23, 65.5, 24, 76, 20, 76.5]] },
    { muscle: 'forearms', shape: ['rect', 17.5, 79, 9, 28, 4.5] },
    { muscle: 'abductors', shape: ['poly', [31.5, 93, 38.5, 93, 38.5, 104, 35.5, 117, 32, 110]] },
    { muscle: 'quads', shape: ['poly', [38.5, 110, 42.2, 110, 46.6, 143, 46.6, 157, 36, 157, 36, 119]] },
    { muscle: 'adductors', shape: ['poly', [43.6, 110, 49.8, 110, 49.8, 143, 47.6, 143]] }
  ];

  // Zonas de músculo, de espaldas.
  const BACK = [
    { muscle: 'traps', shape: ['poly', [50, 27, 62, 34, 50, 46, 38, 34]], center: true },
    { muscle: 'shoulders', part: 'side', shape: ['half', 26.5, 41, 9, 8.5, -1] },  // por fuera
    { muscle: 'shoulders', part: 'rear', shape: ['half', 26.5, 41, 9, 8.5, 1] },   // por dentro
    { muscle: 'back', part: 'lats', shape: ['poly', [34, 40, 39, 38, 44, 52, 46, 78, 38, 72]] },
    { muscle: 'back', part: 'mid', center: true,
      shape: ['poly', [41, 41, 50, 47.5, 59, 41, 55, 52, 53, 76, 47, 76, 45, 52]] },
    { muscle: 'lower_back', shape: ['rect', 42, 81, 16, 13, 3], center: true },
    // Tríceps (brazo de espaldas: por fuera = x pequeña). Herradura:
    // cabeza larga por dentro (hacia el cuerpo); lateral por fuera; medial
    // abajo, encima del codo. Lateral y medial son una sola parte.
    { muscle: 'triceps', part: 'long', shape: ['poly', [25.5, 47, 29.8, 49, 29.8, 66, 26.8, 69.5]] },
    { muscle: 'triceps', part: 'lat_med', shape: ['poly', [21.2, 49.5, 25.5, 47, 26.8, 69.5, 25, 74.5, 21.2, 73]] },
    { muscle: 'triceps', part: 'lat_med', shape: ['poly', [26.8, 69.5, 29.8, 66, 29.8, 72, 27.6, 74.5]] },
    { muscle: 'forearms', shape: ['rect', 17.5, 79, 9, 28, 4.5] },
    { muscle: 'abductors', shape: ['rect', 31.5, 93, 6.5, 22, 3] },
    { muscle: 'glutes', shape: ['rect', 38, 97, 11, 17, 5.5] },
    { muscle: 'hamstrings', shape: ['rect', 37, 118, 11, 36, 5] },
    { muscle: 'calves', shape: ['rect', 38, 163, 9, 25, 4.5] }
  ];

  // Lado que se enseña en la figura pequeña de un ejercicio.
  // (El hombro posterior se ve de espaldas; el tríceps, de espaldas.)
  const FRONT_MUSCLES = ['chest', 'shoulders', 'biceps', 'forearms', 'abs', 'quads', 'adductors'];
  function sideFor(muscleCode, partCode) {
    if (muscleCode === 'shoulders' && partCode === 'rear') return 'back';
    return FRONT_MUSCLES.includes(muscleCode) ? 'front' : 'back';
  }

  // ---------- Dibujo ----------
  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }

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

  // ¿Hay que colorear esta zona? Sí, si se pide su músculo entero
  // (parte null = "Todo") o justo su parte.
  function isOn(zone, active) {
    return active.some(a => a.muscle === zone.muscle && (!a.part || a.part === zone.part));
  }

  // Un lado ('front' o 'back') con los músculos de "active" en verde.
  function sideSvg(side, active) {
    const svg = svgEl('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: 'body-svg', 'aria-hidden': 'true' });
    SILHOUETTE.forEach(item => both(item).forEach(shape => {
      const node = shapeEl(shape);
      node.setAttribute('class', 'body-base');
      svg.append(node);
    }));
    (side === 'front' ? FRONT : BACK).forEach(item => both(item).forEach(shape => {
      const node = shapeEl(shape);
      node.setAttribute('class', isOn(item, active) ? 'body-zone is-on' : 'body-zone');
      node.setAttribute('data-muscle', item.muscle);
      if (item.part) node.setAttribute('data-part', item.part);
      svg.append(node);
    }));
    return svg;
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
