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
  // Una forma con center: true está en el centro y no se duplica.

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
    { muscle: 'shoulders', shape: ['ellipse', 26.5, 41, 9, 8.5] },
    { muscle: 'chest', shape: ['rect', 35, 36, 14, 18, 5] },
    { muscle: 'abs', shape: ['rect', 41, 57, 18, 36, 4], center: true },
    { muscle: 'biceps', shape: ['rect', 21, 50, 9, 24, 4.5] },
    { muscle: 'forearms', shape: ['rect', 17.5, 79, 9, 28, 4.5] },
    { muscle: 'abductors', shape: ['poly', [31.5, 93, 38.5, 93, 38.5, 104, 35.5, 117, 32, 110]] },
    { muscle: 'quads', shape: ['poly', [38.5, 110, 42.2, 110, 46.6, 143, 46.6, 157, 36, 157, 36, 119]] },
    { muscle: 'adductors', shape: ['poly', [43.6, 110, 49.8, 110, 49.8, 143, 47.6, 143]] }
  ];

  // Zonas de músculo, de espaldas.
  const BACK = [
    { muscle: 'traps', shape: ['poly', [50, 27, 62, 34, 50, 54, 38, 34]], center: true },
    { muscle: 'shoulders', shape: ['ellipse', 26.5, 41, 9, 8.5] },
    { muscle: 'back', shape: ['poly', [35, 39, 40, 37, 48, 57, 47, 79, 38, 72]] },
    { muscle: 'lower_back', shape: ['rect', 42, 81, 16, 13, 3], center: true },
    { muscle: 'triceps', shape: ['rect', 21, 48, 9, 26, 4.5] },
    { muscle: 'forearms', shape: ['rect', 17.5, 79, 9, 28, 4.5] },
    { muscle: 'abductors', shape: ['rect', 31.5, 93, 6.5, 22, 3] },
    { muscle: 'glutes', shape: ['rect', 38, 97, 11, 17, 5.5] },
    { muscle: 'hamstrings', shape: ['rect', 37, 118, 11, 36, 5] },
    { muscle: 'calves', shape: ['rect', 38, 163, 9, 25, 4.5] }
  ];

  // Lado que se enseña en la figura pequeña de un ejercicio.
  const FRONT_MUSCLES = ['chest', 'shoulders', 'biceps', 'forearms', 'abs', 'quads', 'adductors'];
  function sideFor(muscleCode) {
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
    return svgEl('polygon', { points: v[0].join(' ') });
  }

  // La misma forma, reflejada al otro lado del cuerpo.
  function mirror([type, ...v]) {
    if (type === 'rect') return [type, WIDTH - v[0] - v[2], ...v.slice(1)];
    if (type === 'circle' || type === 'ellipse') return [type, WIDTH - v[0], ...v.slice(1)];
    return [type, v[0].map((n, i) => (i % 2 === 0 ? WIDTH - n : n))];
  }

  function both(item) {
    return item.center ? [item.shape] : [item.shape, mirror(item.shape)];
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
      node.setAttribute('class', active.has(item.muscle) ? 'body-zone is-on' : 'body-zone');
      node.setAttribute('data-muscle', item.muscle);
      svg.append(node);
    }));
    return svg;
  }

  // Figura completa, lista para poner en pantalla.
  // muscleCodes: lista de códigos a colorear (se ignoran los vacíos).
  // side: 'front', 'back' o 'both' (frente y espalda, con su rótulo).
  function bodyFigure(muscleCodes, { side = 'both' } = {}) {
    const active = new Set((muscleCodes || []).filter(Boolean));
    const C = window.GymApp.catalog;
    const names = [...active].map(C.muscleLabel).filter(Boolean);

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

  window.GymApp.body = { bodyFigure, sideFor };
})();
