/*
 * ui.js — dibuja las pantallas.
 * No decide qué hacer: recibe los datos y unas funciones ("qué hacer cuando
 * el usuario pulse...") desde app.js.
 */
(function () {
  'use strict';

  const W = window.GymApp.workouts;
  const C = window.GymApp.catalog;
  const U = window.GymApp.units;
  const { nameKey, countText } = window.GymApp.utils;

  // Alto de la barra del título, para lo que se queda pegado justo debajo.
  const topbar = document.querySelector('.topbar');
  new ResizeObserver(() => document.documentElement.style.setProperty('--topbar-height', topbar.offsetHeight + 'px')).observe(topbar);

  // Pequeña ayuda para crear elementos de la página.
  // Usa textContent, así un nombre raro nunca se interpreta como código.
  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([key, value]) => {
      if (key === 'class') node.className = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (key === 'text') node.textContent = value;
      else node.setAttribute(key, value);
    });
    children.flat(Infinity).forEach(child => {
      if (child == null) return;
      node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  // Cambia el contenido. Solo vuelve arriba del todo si es otra pantalla
  // (al añadir una serie no queremos que la página salte).
  // Al volver de "Ver ejercicio" al entreno, se vuelve a la misma altura.
  let currentScreen = null;
  const scrollMemory = new Map();
  function screen(key, ...children) {
    const root = document.getElementById('app');
    if (currentScreen) scrollMemory.set(currentScreen, window.scrollY);
    root.replaceChildren(...children.filter(child => child != null));
    if (key !== currentScreen) {
      const back = currentScreen && currentScreen.startsWith('exercise:') && scrollMemory.has(key);
      window.scrollTo(0, back ? scrollMemory.get(key) : 0);
    }
    currentScreen = key;
  }

  // ---------- Pantalla: lista de entrenos ----------
  // onDeleteMany(ids): borra varios entrenos (modo "Seleccionar").
  // onBack(): vuelve a la pantalla anterior (normalmente la portada).
  function showList(workouts, { onNew, onDeleteMany, onBack }) {
    let selecting = false;
    const chosen = new Set();

    function cardContent(w) {
      return [
        el('div', { class: 'card-title', text: W.workoutTitle(w) }),
        el('div', { class: 'card-sub', text: W.listSubtitle(w) })
      ];
    }

    // En modo normal, cada tarjeta abre el entreno; seleccionando, la marca.
    function item(w) {
      if (!selecting) {
        return el('li', {},
          el('a', { class: 'card card-link', href: '#/entreno/' + encodeURIComponent(w.id) }, cardContent(w)));
      }
      const on = chosen.has(w.id);
      return el('li', {},
        el('button', {
          class: 'card card-select' + (on ? ' card-chosen' : ''), type: 'button', 'aria-pressed': String(on),
          onclick: () => { if (on) chosen.delete(w.id); else chosen.add(w.id); render(); }
        },
          el('span', { class: 'check', 'aria-hidden': 'true', text: on ? '✓' : '' }),
          el('span', { class: 'card-body' }, cardContent(w))
        ));
    }

    async function deleteChosen() {
      const n = chosen.size;
      const text = n === 1 ? '¿Borrar 1 entreno' : '¿Borrar ' + n + ' entrenos';
      if (!confirm(text + ', con todos sus ejercicios? No se puede deshacer.')) return;
      try {
        await onDeleteMany([...chosen]);
      } catch (err) {
        alert('No se han podido borrar: ' + err.message);
      }
    }

    function render() {

      const content = workouts.length === 0
        ? el('p', { class: 'empty-hint', text: 'Aún no tienes entrenos. Pulsa «Nuevo entreno» para empezar.' })
        : el('ul', { class: 'list' }, workouts.map(item));

      const selectButton = workouts.length === 0 ? null : el('button', {
        class: 'link-btn', type: 'button',
        onclick: () => { selecting = !selecting; chosen.clear(); render(); }
      }, selecting ? 'Cancelar' : 'Seleccionar');

      const deleteBar = !selecting ? null : el('div', { class: 'select-bar' },
        el('button', {
          class: 'btn btn-danger btn-block', type: 'button', onclick: deleteChosen,
          ...(chosen.size === 0 ? { disabled: '' } : {})
        }, chosen.size === 0 ? 'Marca los entrenos que quieras borrar' : 'Borrar ' + chosen.size + (chosen.size === 1 ? ' entreno' : ' entrenos'))
      );

      screen('list',
        selecting ? null : el('a', { class: 'back-link', href: '#/', onclick: event => { event.preventDefault(); onBack(); } }, '‹ Volver'),
        selecting ? null : el('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: onNew }, '+ Nuevo entreno'),
        el('div', { class: 'list-header' },
          el('h2', { class: 'section-title', text: selecting ? 'Selecciona entrenos' : 'Entrenos anteriores' }),
          selectButton
        ),
        content,
        deleteBar,
        // Al pie: de dónde salen los dibujos y su licencia.
        selecting ? null : el('p', { class: 'credits-link' }, el('a', { href: 'creditos.html' }, 'Créditos'))
      );
    }
    render();
  }

  // ---------- Pantalla: portada ----------
  // recent: últimos entrenos (los más nuevos primero; se enseñan 3).
  // lastBySplit: { código de división: "Hace 3 días" } (ver workouts.lastTrainedBySplit).
  // onStartSplit(code): abre el entreno de hoy de esa división.
  // onCustom(): abre el formulario con "Personalizado" elegido.
  // backup: estado de la copia (ver backup.backupStatus); si toca hacer una,
  //   sale arriba un aviso con "Hacer copia ahora" (onBackup).
  // greeting: "Hola, Franklin" (o "" si no hay nombre en el perfil).
  // week: resumen de la semana para "Tu semana" (ver workouts.weekStats);
  //   onWeek(offset) da el de otra semana (flechas ‹ ›).
  // routine: lo de routines.todayInfo (null si no hay rutina activa).
  // firstTime: sin entrenos ni rutinas; ofrece la rutina de ejemplo (onExample).
  function showHome({ recent, lastBySplit, backup, greeting, week, weight, routine, firstTime }, { onExample, onStartSplit, onCustom, onBackup, onWeek, onRoutineToday, onOtherDay }) {
    const B = window.GymApp.body;

    // Botón de una división: figura (frente y espalda) y, a su lado, nombre y
    // cuándo se entrenó por última vez (si nunca, nada). Cardio y
    // Personalizado no tienen músculos fijos: llevan un dibujo (corazón y
    // lápiz). Personalizado abre el formulario para elegir los músculos.
    function splitTile(s) {
      const figure = SPLIT_ICONS[s.code] ? splitIcon(s.code) : B.bodyFigure(s.muscles);
      figure.setAttribute('aria-hidden', 'true');
      const ago = lastBySplit[s.code];
      return el('button', {
        class: 'split-tile' + (SPLIT_ICONS[s.code] ? ' split-tile-icon' : ''), type: 'button',
        onclick: () => (s.code === 'custom' ? onCustom() : onStartSplit(s.code))
      },
        figure,
        el('span', { class: 'split-tile-name', text: s.label }),
        // Si aún no se ha entrenado, qué músculos son ("Empuje" no lo dice).
        ago || s.hint ? el('span', { class: 'split-tile-ago', text: ago || s.hint }) : null
      );
    }

    // "Hoy toca: Empuje ›" (abre el entreno preparado) o, si hoy no hay
    // entreno en la rutina, "Hoy toca descansar · Mañana: Piernas".
    function routineCard() {
      if (!routine || !routine.hasDays) return null;
      const arrow = el('span', { class: 'weight-row-arrow', 'aria-hidden': 'true', text: '›' });
      if (routine.day) {
        return el('button', { class: 'card routine-today is-training', type: 'button', onclick: onRoutineToday },
          el('span', { class: 'routine-today-text' },
            el('span', { class: 'routine-today-title', text: 'Hoy toca: ' + routine.day.splitLabel }),
            el('span', { class: 'routine-today-sub', text: (routine.done ? 'Ya has entrenado hoy ✓' + (routine.doneOther ? ' ' + routine.doneOther : '') : countText(routine.count, 'ejercicio', 'ejercicios'))
              + ' · ' + routine.routine.name })),
          arrow);
      }
      return el('a', { class: 'card routine-today is-rest', href: '#/rutinas' },
        el('span', { class: 'routine-today-text' },
          el('span', { class: 'routine-today-title', text: 'Hoy toca descansar' }),
          el('span', { class: 'routine-today-sub', text: routine.next ? routine.next.when + ': ' + routine.next.day.splitLabel : routine.routine.name })),
        arrow);
    }

    const shown = recent.slice(0, 3);
    screen('home',
      greeting ? el('h2', { class: 'home-greeting', text: greeting }) : null,
      backup.overdue ? backupBanner(backup, onBackup) : null,
      routineCard(),
      firstTime
        ? el('button', { class: 'card routine-today is-training first-time', type: 'button', onclick: onExample },
            el('span', { class: 'routine-today-text' },
              el('span', { class: 'routine-today-title', text: '¿Primera vez?' }),
              el('span', { class: 'routine-today-sub', text: 'Empieza con la rutina de ejemplo' })),
            el('span', { class: 'weight-row-arrow', 'aria-hidden': 'true', text: '›' }))
        : null,
      // Con rutina: "Hacer otro día" para cambiar el de hoy sin tocar la rutina.
      el('div', { class: 'list-header home-title' },
        el('h2', { class: 'section-title', text: 'Entrenar hoy' }),
        routine && routine.days.some(d => !d.today)
          ? el('button', { class: 'link-btn', type: 'button', onclick: onOtherDay }, 'Hacer otro día') : null),
      // 8 botones de dos en dos; Cardio y Personalizado, juntos en la última fila.
      el('div', { class: 'split-grid' }, C.SPLITS.map(splitTile)),
      el('div', { class: 'list-header' },
        el('h2', { class: 'section-title', text: 'Tu semana' })),
      weekCard(week, onWeek),
      // "Mi peso: 78,4 kg · hace 5 días ›" (o "Apunta tu peso ›" si no hay ninguno).
      el('a', { class: 'card weight-row', href: '#/peso' },
        el('span', { class: 'weight-row-text', text: weight
          ? 'Mi peso: ' + U.format(weight.kg) + ' · ' + W.agoText(weight.date).toLowerCase()
          : 'Apunta tu peso' }),
        el('span', { class: 'weight-row-arrow', 'aria-hidden': 'true', text: '›' })),
      // "Mis rutinas: Mi semana ›" (o "organiza tu semana" si no hay ninguna en uso).
      el('a', { class: 'card weight-row routines-row', href: '#/rutinas' },
        el('span', { class: 'weight-row-text', text: 'Mis rutinas: ' + (routine ? routine.routine.name : 'organiza tu semana') }),
        el('span', { class: 'weight-row-arrow', 'aria-hidden': 'true', text: '›' })),
      el('div', { class: 'list-header' },
        el('h2', { class: 'section-title', text: 'Últimos entrenos' }),
        el('a', { class: 'link-btn', href: '#/entrenos' }, 'Ver todos')
      ),
      shown.length === 0
        ? el('p', { class: 'empty-hint', text: 'Aún no tienes entrenos. Toca una división para empezar.' })
        : el('ul', { class: 'list' }, shown.map(w => el('li', {},
            el('a', { class: 'card card-link', href: '#/entreno/' + encodeURIComponent(w.id) },
              el('div', { class: 'card-title', text: W.workoutTitle(w) }),
              el('div', { class: 'card-sub', text: W.listSubtitle(w) }))))),
      el('p', { class: 'credits-link' }, el('a', { href: 'creditos.html' }, 'Créditos'))
    );
  }

  // Fila de días de "Tu semana" (L M X J V S D): ✓ los entrenados y un círculo
  // de rayitas los que tocan por la rutina. Los demás, solo el número.
  function weekDaysRow(days) {
    const names = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    return el('ol', { class: 'week-days', 'aria-label': 'Días de la semana' }, days.map((day, i) => {
      const number = String(Number(day.date.slice(8)));
      const says = names[i] + ' ' + number + (day.today ? ', hoy' : '')
        + (day.trained ? ', entrenado' : day.planned ? ', te toca' : '');
      return el('li', {
        class: 'week-day' + (day.trained ? ' is-trained' : day.planned ? ' is-planned' : '') + (day.today ? ' is-today' : '')
      },
        el('span', { class: 'sr-only', text: says }),
        el('span', { class: 'week-day-letter', 'aria-hidden': 'true', text: 'LMXJVSD'[i] }),
        el('span', { class: 'week-day-mark', 'aria-hidden': 'true', text: day.trained ? '✓' : number }));
    }));
  }

  // Tarjeta "Tu semana" de la portada: qué semana es, la figura con cada
  // músculo pintado según sus series (gris / verde suave / verde fuerte),
  // la leyenda, una línea que dice las series del músculo tocado y, abajo,
  // entrenos, series y minutos de cardio de la semana.
  // Flechas ‹ › para cambiar de semana: onWeek(offset) devuelve el resumen
  // de esa semana y la tarjeta se cambia por la nueva (› no pasa de esta).
  function weekCard(week, onWeek) {
    const B = window.GymApp.body;
    const { countText } = window.GymApp.utils;
    const setsText = n => countText(n, 'serie', 'series');
    const levels = {};
    Object.entries(week.muscles).forEach(([code, n]) => { levels[code] = W.weekLevel(n); });

    const trained = C.sortMuscles(Object.keys(week.muscles));
    const label = trained.length
      ? 'Series por músculo: ' + trained.map(m => C.muscleLabel(m) + ' ' + setsText(week.muscles[m])).join(', ')
      : 'Ningún músculo entrenado';
    const figure = B.weekFigure(levels, label);

    const hint = 'Toca un músculo para ver sus series';
    const tapLine = el('p', { class: 'week-tap', 'aria-live': 'polite', text: hint });

    // Trozo de músculo de esta figura que hay en un punto de la pantalla (o null).
    const pieceAt = (x, y) => {
      const node = document.elementFromPoint(x, y);
      const piece = node && node.closest('[data-muscle]');
      return piece && figure.contains(piece) ? piece : null;
    };
    // Músculo tocado. Si el dedo cae en un hueco (p. ej. entre los dos
    // pectorales) o en algo que no es músculo (manos, rodillas...), se busca
    // alrededor, en círculos cada vez más grandes (hasta TAP_RADIUS píxeles),
    // y gana el músculo más cercano (si hay varios a la misma distancia, el
    // que más sale en ese círculo).
    const TAP_RADIUS = 18;
    // Trozos que no son músculo pero se entienden como uno: la mano es del
    // antebrazo (si no, con los brazos caídos, ganaría el muslo, que está pegado).
    const BASE_MUSCLE = { hand: 'forearms', 'hand-back': 'forearms' };
    // De los trozos de ese músculo en la misma figura, el más cercano al toque.
    function closestOf(svg, muscle, x, y) {
      let best = null, bestDistance = Infinity;
      svg.querySelectorAll('[data-muscle]').forEach(node => {
        if (!node.getAttribute('data-muscle').split(' ').includes(muscle)) return;
        const r = node.getBoundingClientRect();
        const distance = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
        if (distance < bestDistance) { best = node; bestDistance = distance; }
      });
      return best;
    }
    function pieceNear(event) {
      const direct = event.target.closest('[data-muscle]');
      if (direct) return direct;
      const base = event.target.closest('[data-piece]');
      const muscle = base && BASE_MUSCLE[base.getAttribute('data-piece')];
      if (muscle) return closestOf(base.ownerSVGElement, muscle, event.clientX, event.clientY);
      for (let r = 3; r <= TAP_RADIUS; r += 3) {
        const found = new Map();   // músculo(s) del trozo → { piece, hits }
        for (let i = 0; i < 16; i++) {
          const angle = i * Math.PI / 8;
          const piece = pieceAt(event.clientX + r * Math.cos(angle), event.clientY + r * Math.sin(angle));
          if (!piece) continue;
          const key = piece.getAttribute('data-muscle');
          const seen = found.get(key) || { piece, hits: 0 };
          seen.hits++;
          found.set(key, seen);
        }
        if (found.size) return [...found.values()].sort((a, b) => b.hits - a.hits)[0].piece;
      }
      return null;
    }

    // Tocar un músculo (o cerca): sus series en la línea de debajo y el
    // músculo remarcado. El centro de la espalda es de dos músculos: salen los dos.
    figure.addEventListener('click', (event) => {
      if (week.workouts === 0) return;   // semana vacía: no hay series que enseñar
      const piece = pieceNear(event);
      if (!piece) return;
      const codes = [...new Set(piece.getAttribute('data-muscle').split(' '))]
        .sort((a, b) => (week.muscles[b] || 0) - (week.muscles[a] || 0));
      tapLine.textContent = codes.map(m => C.muscleLabel(m) + ': ' + setsText(week.muscles[m] || 0)).join(' · ');
      tapLine.classList.add('is-picked');
      figure.querySelectorAll('[data-muscle]').forEach(node => {
        const mine = node.getAttribute('data-muscle').split(' ');
        node.classList.toggle('is-picked', mine.some(m => codes.includes(m)));
      });
    });

    const stat = (number, text) => el('div', { class: 'week-stat' },
      el('span', { class: 'week-stat-num', text: String(number) }),
      el('span', { class: 'week-stat-label', text: text }));

    let card;
    let busy = false;
    async function go(offset) {
      if (busy) return;
      busy = true;
      try {
        const next = weekCard(await onWeek(offset), onWeek);
        card.replaceWith(next);
        // Que el foco siga en la flecha tocada (para quien usa el lector de pantalla).
        const same = next.querySelector(offset < week.offset ? '.week-prev' : '.week-next');
        if (same && !same.disabled) same.focus({ preventScroll: true });
      } catch (err) {
        showError(err.message);
      } finally {
        busy = false;
      }
    }
    const isCurrent = week.offset >= 0;

    card = el('section', { class: 'week-card', 'aria-label': 'Tu semana' },
      el('div', { class: 'week-nav' },
        el('button', { class: 'week-arrow week-prev', type: 'button', 'aria-label': 'Semana anterior',
          onclick: () => go(week.offset - 1) }, '‹'),
        el('p', { class: 'week-label', 'aria-live': 'polite', text: week.label }),
        el('button', Object.assign({ class: 'week-arrow week-next', type: 'button', 'aria-label': 'Semana siguiente',
          onclick: () => go(week.offset + 1) }, isCurrent ? { disabled: '' } : {}), '›')),
      weekDaysRow(week.days),
      figure,
      // Semana sin entrenos: un mensaje en vez de la leyenda y los ceros.
      week.workouts === 0
        ? el('p', { class: 'week-empty', text: isCurrent
            ? 'Esta semana aún no has entrenado. ¡Empieza con uno de los botones de arriba!'
            : 'Esa semana no entrenaste' })
        : [
            el('div', { class: 'summary-legend week-legend' },
              el('span', { class: 'legend-dot legend-soft' }), '1–9 series',
              el('span', { class: 'legend-dot legend-on' }), '10 o más'),
            tapLine,
            el('div', { class: 'week-stats' },
              stat(week.workouts, week.workouts === 1 ? 'entreno' : 'entrenos'),
              stat(week.sets, week.sets === 1 ? 'serie' : 'series'),
              stat(week.cardioMinutes, 'min de cardio'))
          ]
    );
    return card;
  }

  // Dibujos de los botones sin figura del cuerpo, del verde de la app
  // (currentColor): corazón con la línea del pulso (Cardio) y lápiz
  // (Personalizado). Texto fijo nuestro, nunca datos del usuario.
  const SPLIT_ICONS = {
    cardio: '<svg class="split-icon" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" '
      + 'stroke-linecap="round" stroke-linejoin="round">'
      + '<path d="M50 86 C30 70 12 56 12 36 C12 23 22 14 33 14 C41 14 47 18 50 25 C53 18 59 14 67 14 '
      + 'C78 14 88 23 88 36 C88 56 70 70 50 86 Z"/>'
      + '<path d="M18 48 H36 L42 36 L50 62 L57 42 L62 48 H82"/></svg>',
    custom: '<svg class="split-icon" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" '
      + 'stroke-linecap="round" stroke-linejoin="round">'
      + '<path d="M66 16 L84 34 L38 80 L16 86 L22 64 Z"/>'
      + '<path d="M58 24 L76 42"/><path d="M22 64 L38 80"/></svg>'
  };
  function splitIcon(code) {
    const box = document.createElement('template');
    box.innerHTML = SPLIT_ICONS[code];
    return box.content.firstChild;
  }

  // Aviso de la portada cuando hace más de 2 semanas que no se hace copia.
  function backupBanner(backup, onBackup) {
    const text = backup.lastText
      ? 'Hace ' + backup.days + ' días que no haces copia de seguridad.'
      : 'Aún no has hecho ninguna copia de seguridad.';
    return el('section', { class: 'backup-banner', role: 'status' },
      el('p', { class: 'backup-banner-text' },
        el('strong', { text: text }),
        ' Si pierdes o cambias de móvil, perderías tus entrenos.'),
      el('button', { class: 'btn btn-secondary btn-block', type: 'button', onclick: onBackup }, 'Hacer copia ahora'));
  }

  // ---------- Elegir división y músculos (dentro del formulario) ----------
  // Devuelve { node, getValue }: getValue() -> { split, muscles }.
  // lockedMuscles: músculos con ejercicios, que no se pueden desmarcar.
  // Arriba se ven solo los músculos de la división (y los ya marcados);
  // el resto está detrás de "+ Añadir otro músculo".
  function splitPicker({ split, muscles, lockedMuscles, onMessage }) {
    let currentSplit = split || null;
    const selected = new Set(muscles || []);
    const locked = new Set(lockedMuscles || []);
    // Músculos que se ven arriba. Un músculo que se ve no se esconde al
    // desmarcarlo, para poder volver a marcarlo sin buscarlo.
    const shown = new Set([...C.splitMuscles(currentSplit), ...selected]);
    // Si arriba no hay ninguno (p. ej. Personalizado), los demás se ven ya
    // (en Cardio no: lo normal es no añadir músculos).
    let othersOpen = shown.size === 0 && currentSplit !== C.CARDIO;

    const splitButtons = C.SPLITS.map(s => el('button', {
      class: 'chip', type: 'button', 'data-code': s.code,
      onclick: () => {
        currentSplit = s.code;
        // La división trae sus músculos; los que tienen ejercicios se quedan.
        selected.clear();
        C.splitMuscles(s.code).forEach(m => selected.add(m));
        locked.forEach(m => selected.add(m));
        shown.clear();
        selected.forEach(m => shown.add(m));
        othersOpen = shown.size === 0 && s.code !== C.CARDIO;
        onMessage('');
        refresh();
      }
    }, s.label));

    function muscleChip(m) {
      return el('button', {
        class: 'chip', type: 'button', 'data-code': m.code,
        onclick: () => {
          if (selected.has(m.code) && locked.has(m.code)) {
            onMessage(m.label + ' tiene ejercicios en este entreno. Quita antes sus ejercicios.');
            return;
          }
          if (selected.has(m.code)) selected.delete(m.code);
          else { selected.add(m.code); shown.add(m.code); }
          onMessage('');
          refresh();
        }
      }, m.label);
    }

    // Cada músculo tiene un botón arriba y otro en "los demás"; se ve uno u otro.
    const mainButtons = C.MUSCLES.map(muscleChip);
    const otherButtons = C.MUSCLES.map(muscleChip);
    const othersBox = el('div', { class: 'chips' }, otherButtons);
    const othersToggle = el('button', {
      class: 'link-btn', type: 'button',
      onclick: () => { othersOpen = !othersOpen; refresh(); }
    });

    const musclesField = el('div', { class: 'field' },
      el('span', { text: 'Músculos (toca para marcar o desmarcar)' }),
      el('div', { class: 'chips' }, mainButtons),
      othersToggle,
      othersBox
    );

    function paint(button, on) {
      button.classList.toggle('chip-on', on);
      button.setAttribute('aria-pressed', String(on));
    }

    function refresh() {
      splitButtons.forEach(b => paint(b, b.dataset.code === currentSplit));
      mainButtons.forEach(b => {
        b.hidden = !shown.has(b.dataset.code);
        paint(b, selected.has(b.dataset.code));
      });
      otherButtons.forEach(b => {
        b.hidden = shown.has(b.dataset.code);
        paint(b, false);
      });
      const othersLeft = otherButtons.some(b => !b.hidden);
      othersToggle.hidden = !othersLeft;
      othersToggle.textContent = othersOpen ? 'Ocultar los demás músculos' : '+ Añadir otro músculo';
      othersBox.hidden = !othersLeft || !othersOpen;
      // Los músculos se muestran cuando ya hay una división elegida.
      musclesField.hidden = !currentSplit;
    }
    refresh();

    const node = el('div', { class: 'form' },
      el('div', { class: 'field' },
        el('span', { text: 'División' }),
        el('div', { class: 'chips' }, splitButtons)
      ),
      musclesField
    );
    return { node, getValue: () => ({ split: currentSplit, muscles: [...selected] }) };
  }

  // ---------- Pantalla: formulario de entreno (nuevo o editar) ----------
  // Si se pasa "workout", es para editarlo; si no, es uno nuevo.
  // lockedMuscles (al editar): músculos con ejercicios, no se pueden desmarcar.
  // onDelete solo se pasa al editar (muestra el botón "Borrar entreno").
  // presetSplit (al crear): división ya elegida (p. ej. "custom" desde la portada).
  function showWorkoutForm({ workout, lockedMuscles, presetSplit, onSave, onCancel, onDelete }) {
    const editing = Boolean(workout);

    const dateInput = el('input', { type: 'date', id: 'f-date', required: '', value: editing ? workout.date : W.todayISO() });
    const nameInput = el('input', { type: 'text', id: 'f-name', placeholder: 'Si no pones nada, el de la división', maxlength: '60', autocomplete: 'off' });
    const notesInput = el('textarea', { id: 'f-notes', rows: '3', placeholder: 'Cómo te has sentido, etc.' });
    if (editing) {
      nameInput.value = workout.name;
      notesInput.value = workout.notes;
    }
    const errorBox = el('p', { class: 'form-error', role: 'alert' });
    // Aviso junto a los músculos (p. ej. al intentar quitar uno con ejercicios).
    const muscleNote = el('p', { class: 'form-note', role: 'status' });

    const picker = splitPicker({
      split: editing ? workout.split : (presetSplit || null),
      muscles: editing ? workout.muscles : [],
      lockedMuscles: editing ? lockedMuscles : [],
      onMessage: text => { muscleNote.textContent = text; }
    });

    const form = el('form', {
      class: 'form',
      onsubmit: async (event) => {
        event.preventDefault();
        errorBox.textContent = '';
        try {
          await onSave({ date: dateInput.value, name: nameInput.value, notes: notesInput.value, ...picker.getValue() });
        } catch (err) {
          errorBox.textContent = err.message;
        }
      }
    },
      el('label', { class: 'field', for: 'f-date' }, el('span', { text: 'Fecha' }), dateInput),
      picker.node,
      muscleNote,
      el('label', { class: 'field', for: 'f-name' }, el('span', { text: 'Nombre (opcional)' }), nameInput),
      el('label', { class: 'field', for: 'f-notes' }, el('span', { text: 'Notas (opcional)' }), notesInput),
      errorBox,
      el('div', { class: 'form-actions' },
        el('button', { class: 'btn btn-secondary', type: 'button', onclick: onCancel }, 'Cancelar'),
        el('button', { class: 'btn btn-primary', type: 'submit' }, 'Guardar')
      )
    );

    const deleteButton = onDelete
      ? el('button', {
          class: 'btn btn-danger btn-block delete-workout', type: 'button',
          onclick: async () => {
            if (!confirm('¿Borrar este entreno entero, con todos sus ejercicios? No se puede deshacer.')) return;
            errorBox.textContent = '';
            try {
              await onDelete();
            } catch (err) {
              errorBox.textContent = err.message;
            }
          }
        }, 'Borrar entreno')
      : null;

    screen(editing ? 'edit:' + workout.id : 'new',
      el('h2', { class: 'screen-title', text: editing ? 'Editar entreno' : 'Nuevo entreno' }),
      form,
      deleteButton
    );
  }

  // "1 ejercicio", "3 ejercicios"
  function exercisesText(n) {
    return n === 1 ? '1 ejercicio' : n + ' ejercicios';
  }

  // Secciones abiertas o cerradas de cada entreno, para que no cambien al
  // redibujar (p. ej. al añadir una serie). Clave: id del entreno.
  const openSections = new Map();

  // ---------- Pantalla: detalle de un entreno ----------
  // view: { workout, lastTimes, details, suggestions, sections } (ver workouts.getWorkoutView)
  // options.openDetailsFor: id de catálogo cuyo selector de músculo/equipo
  //   se abre ya desplegado (un ejercicio recién creado)
  // options.openMuscle: sección de músculo que se abre (null = "Sin músculo")
  // actions: onAddExercise(name, muscle), onRemoveExercise(exId), onAddSet(exId),
  //          onRemoveSet(exId, index), onUpdateSet(exId, index, field, raw),
  //          onUpdateDetails(catalogId, { muscle | equipment }), onRepeat(),
  //          onDiscard(), onHome({ discard }), onBack(),
  //          onLoadPhoto(catalogId), onSavePhoto(catalogId, file), onDeletePhoto(catalogId),
  //          onOpenExercise(name), onStartRest(catalogId, name),
  //          onToggleSetDone(exId, index, catalogId) → true si queda marcada,
  //          onUpdateCardio(exId, field, value) → número guardado,
  //          onToggleCardioDone(exId) → true si queda marcado,
  //          onHideExercise(catalogId, name, isMachine) (quitarlo de "Tus ejercicios" / "Tus máquinas")
  function showWorkout(view, actions, options = {}) {
    const { workout, lastTimes, details, suggestions, recommended, sections } = view;
    // Filtro de equipo de "Recomendados" (null = Todo), el mismo en todas
    // las secciones; al cambiarlo se vuelven a dibujar sus listas.
    let recEquip = C.EQUIPMENT.some(e => e.code === view.recEquipment) ? view.recEquipment : null;
    const listUpdaters = [];
    function setRecEquip(code) {
      recEquip = code;
      if (actions.onRecEquipment) actions.onRecEquipment(code);
      listUpdaters.forEach(update => update());
    }

    // Botones "Equipo: Todo · Máquina · Barra…" encima de Recomendados: solo
    // los equipos que hay en esa sección (y el elegido, aunque no haya).
    function equipFilter(items) {
      const present = C.EQUIPMENT.filter(e => e.code === recEquip || items.some(r => r.equipment === e.code));
      if (present.length < 2 && !recEquip) return null;
      const chip = (code, text) => el('button', {
        class: 'equip-chip' + (recEquip === code ? ' is-on' : ''), type: 'button',
        'aria-pressed': String(recEquip === code), onclick: () => { if (recEquip !== code) setRecEquip(code); }
      }, text);
      return el('div', { class: 'equip-filter', role: 'group', 'aria-label': 'Filtrar por equipo' },
        el('span', { class: 'equip-filter-label', text: 'Equipo:' }),
        chip(null, 'Todo'), present.map(e => chip(e.code, e.label)));
    }
    const isCardioWorkout = workout.split === C.CARDIO;
    const hasCardioSection = sections.some(s => s.muscle === C.CARDIO);
    // "2 ejercicios" o, en un entreno solo de cardio, "2 máquinas".
    const onlyCardio = isCardioWorkout && workout.exercises.every(ex => ex.cardio);
    const countText = n => (onlyCardio ? (n === 1 ? '1 máquina' : n + ' máquinas') : exercisesText(n));

    // Sección abierta: lo que eligió el usuario; si no, abierta si tiene ejercicios.
    if (!openSections.has(workout.id)) openSections.set(workout.id, new Map());
    const opened = openSections.get(workout.id);
    const sectionKey = muscle => muscle || 'none';
    if ('openMuscle' in options) opened.set(sectionKey(options.openMuscle), true);

    // Muestra los errores sin romper la pantalla.
    const errorBox = el('p', { class: 'form-error', role: 'alert' });
    async function run(task) {
      // Si hay una casilla a medio escribir, se guarda primero lo escrito
      // (en algunos móviles, pulsar un botón no lo hace solo).
      if (document.activeElement && document.activeElement.classList.contains('num-input')) {
        document.activeElement.blur();
      }
      errorBox.textContent = '';
      try {
        return await task();
      } catch (err) {
        errorBox.textContent = err.message;
      }
    }

    // Figura resumen: todos los músculos trabajados en este entreno, en verde.
    // "worked" guarda músculo y parte de cada ejercicio (por su id de catálogo)
    // y se actualiza al cambiarlos, sin redibujar la pantalla.
    const worked = {};
    workout.exercises.forEach(ex => {
      const info = details[ex.exerciseId] || {};
      worked[ex.exerciseId] = { muscle: info.muscle || null, part: info.musclePart || null };
    });
    const summary = el('div', { class: 'workout-summary' });
    // (El cardio no colorea la figura.)
    const chosen = sections.map(s => s.muscle).filter(m => m && m !== C.CARDIO);
    function refreshSummary() {
      const muscles = Object.values(worked).filter(m => m.muscle);
      const planned = [...new Set([...chosen, ...muscles.map(m => m.muscle)])];
      summary.hidden = planned.length === 0;
      summary.replaceChildren(planned.length ? window.GymApp.body.bodyFigure(muscles, { planned }) : '',
        planned.length ? summaryLegend() : '');
    }
    // Leyenda de los dos verdes.
    function summaryLegend() {
      return el('p', { class: 'summary-legend' },
        el('span', { class: 'legend-dot legend-on', 'aria-hidden': 'true' }), 'Con ejercicios',
        el('span', { class: 'legend-dot legend-planned', 'aria-hidden': 'true' }), 'Sin ejercicios');
    }
    function onDetailsChanged(catalogId, current) {
      worked[catalogId] = { muscle: current.muscle, part: current.musclePart };
      refreshSummary();
    }
    refreshSummary();

    // Avance ("5 de 12 series" y una barra que se llena), solo en el entreno
    // de hoy. Se queda pegado debajo del título al bajar por la pantalla.
    const progressText = el('p', { class: 'workout-progress-text' });
    const progressFill = el('div', { class: 'workout-progress-fill' });
    const progressTrack = el('div', { class: 'workout-progress-track', role: 'progressbar', 'aria-label': 'Avance del entreno', 'aria-valuemin': '0', 'aria-valuemax': '100' }, progressFill);
    const progressBar = el('div', { class: 'workout-progress' }, progressText, progressTrack);
    function refreshProgress() {
      const progress = workout.date === W.todayISO()
        ? W.workoutProgress(sections.flatMap(s => s.exercises)) : null;
      progressBar.hidden = !progress;
      if (!progress) return;
      progressText.textContent = progress.text;
      progressBar.classList.toggle('is-complete', progress.complete);
      progressFill.style.width = progress.part * 100 + '%';
      progressTrack.setAttribute('aria-valuenow', String(Math.round(progress.part * 100)));
      progressTrack.setAttribute('aria-valuetext', progress.text);
    }
    refreshProgress();
    // Línea debajo solo mientras está pegado.
    const stickAt = topbar.offsetHeight + 1;
    new IntersectionObserver(([entry]) => progressBar.classList.toggle('is-stuck',
      entry.intersectionRatio < 1 && entry.boundingClientRect.top < stickAt),
    { rootMargin: -stickAt + 'px 0px 0px 0px', threshold: [1] }).observe(progressBar);

    const header = el('div', { class: 'detail-header' },
      el('div', { class: 'detail-nav' },
        // Vuelve a la pantalla anterior (sin pasar por el formulario de crearlo).
        el('a', { class: 'back-link', href: '#/', onclick: event => { event.preventDefault(); run(() => actions.onBack()); } }, '‹ Volver'),
        el('div', { class: 'detail-actions' },
          // Inicio: si tiene ejercicios, pregunta si guardarlo; si está vacío,
          // va directo (al salir se borra solo).
          el('button', {
            class: 'text-btn accent', type: 'button',
            onclick: async () => {
              const n = workout.exercises.length;
              if (n === 0) { run(() => actions.onHome({ discard: false })); return; }
              const choice = await ask({
                title: '¿Guardar este entreno?',
                message: 'Tiene ' + countText(n) + '. Si tocas «No guardar», se borra.',
                buttons: [
                  { label: 'Guardar', value: 'save', kind: 'primary', focus: true },
                  { label: 'No guardar', value: 'discard', kind: 'danger' },
                  { label: 'Cancelar', value: null }
                ]
              });
              if (choice) run(() => actions.onHome({ discard: choice === 'discard' }));
            }
          }, 'Inicio'),
          // Descartar: borra el entreno. Si tiene ejercicios, pregunta antes.
          el('button', {
            class: 'text-btn danger', type: 'button',
            onclick: async () => {
              const n = workout.exercises.length;
              if (n > 0) {
                const choice = await ask({
                  title: '¿Descartar este entreno?',
                  message: 'Se borrará con ' + (n === 1 ? (onlyCardio ? 'su máquina' : 'su ejercicio') : 'sus ' + countText(n)) + '. No se puede deshacer.',
                  buttons: [
                    { label: 'Descartar', value: 'discard', kind: 'danger' },
                    { label: 'Cancelar', value: null, focus: true }
                  ]
                });
                if (!choice) return;
              }
              run(() => actions.onDiscard());
            }
          }, 'Descartar'),
          el('a', { class: 'back-link', href: '#/entreno/' + encodeURIComponent(workout.id) + '/editar' }, 'Editar')
        )
      ),
      el('h2', { class: 'screen-title', text: W.workoutTitle(workout) }),
      el('div', { class: 'card-sub', text: W.formatDate(workout.date) }),
      workout.notes ? el('p', { class: 'notes', text: workout.notes }) : null
    );
    // Aparte de la cabecera, para que el avance pueda quedarse pegado arriba.
    const overview = el('div', { class: 'detail-overview' },
      summary,
      // "Repetir" solo en entrenos de días anteriores (no en el de hoy, que
      // se está haciendo, ni en uno con fecha futura).
      workout.exercises.length && workout.date < W.todayISO()
        ? el('button', {
            class: 'btn btn-secondary btn-block repeat-btn', type: 'button',
            onclick: () => {
              if (confirm('¿Crear un entreno nuevo con fecha de hoy copiando este?')) {
                run(() => actions.onRepeat());
              }
            }
          }, '↻ Repetir este entreno')
        : null
    );

    // Superserie de un ejercicio: { order (1 o 2), partnerId, partnerName } o null.
    function supersetInfo(ex) {
      if (!ex.superset) return null;
      const partner = workout.exercises.find(e => e.id !== ex.id && e.superset && e.superset.id === ex.superset.id);
      return partner ? { order: ex.superset.order, partnerId: partner.id, partnerName: partner.name } : null;
    }

    // La ayuda de los números en gris sale solo en el primer ejercicio que los tiene.
    const firstSuggested = sections.flatMap(s => s.exercises).find(ex => !ex.cardio && ex.sets.some(set => set.suggested));

    // Una sección por músculo: se abre y se cierra tocando su nombre.
    function muscleSection(section) {
      const key = sectionKey(section.muscle);
      const n = section.exercises.length;
      const box = el('details', { class: 'muscle-section' },
        el('summary', { class: 'muscle-head' },
          el('span', { class: 'muscle-name', text: section.label }),
          el('span', {
            class: 'muscle-count',
            text: section.muscle === C.CARDIO
              ? (n === 0 ? 'Sin máquinas' : n === 1 ? '1 máquina' : n + ' máquinas')
              : (n === 0 ? 'Sin ejercicios' : n === 1 ? '1 ejercicio' : n + ' ejercicios')
          })
        ),
        el('div', { class: 'muscle-body' },
          section.exercises.map(ex => ex.cardio
            ? cardioCard({ ex, lastTime: lastTimes[ex.id], info: details[ex.exerciseId], actions, run, onDoneChanged: refreshProgress })
            : exerciseCard({
                ex,
                lastTime: lastTimes[ex.id],
                info: details[ex.exerciseId],
                openDetails: ex.exerciseId === options.openDetailsFor,
                suggestHelpHere: ex === firstSuggested,
                superset: supersetInfo(ex),
                progression: (view.progression || {})[ex.id] || null,
                steps: view.steps,
                actions,
                run,
                onDetailsChanged,
                onDoneChanged: refreshProgress
              })),
          addBox(section.muscle, section.label)
        )
      );
      // En un entreno de cardio, la sección Cardio está siempre abierta al entrar.
      box.open = opened.has(key) ? opened.get(key) : n > 0 || (isCardioWorkout && section.muscle === C.CARDIO);
      box.addEventListener('toggle', () => opened.set(key, box.open));
      return box;
    }

    // ---------- Añadir ejercicios y máquinas ----------
    // En cada sección: casilla para escribir el nombre y, debajo, "Tus
    // ejercicios" (o "Tus máquinas") con ✕ y "+", y "Recomendados"
    // (plegable) con "+" (y ⓘ para "Ver ejercicio" en los de pesas).
    // Mientras se escribe, las listas se filtran y salen también los que
    // coinciden de otras secciones.
    const machines = view.cardioMachines;
    const nameKey = window.GymApp.utils.nameKey;

    // section: sección donde se añade (un músculo, null = "Sin músculo", o Cardio).
    // Si ya está en el entreno, pregunta antes (para no repetirlo sin querer).
    async function addTo(name, section) {
      const there = workout.exercises.find(ex => nameKey(ex.name) === nameKey(name));
      if (there) {
        const choice = await ask({
          title: there.name + ' ya está en este entreno',
          buttons: [
            { label: 'Ver el que ya está', value: 'go', kind: 'primary', focus: true },
            { label: 'Añadir otra vez', value: 'add' },
            { label: 'Cancelar', value: null }
          ]
        });
        if (choice === 'go') scrollToExercise(there.id);
        if (choice !== 'add') return undefined;
      }
      return run(() => actions.onAddExercise(name, section));
    }

    // "Otra máquina de cardio…": pide el nombre y la añade.
    async function addOtherMachine() {
      const name = await askText({
        title: 'Otra máquina de cardio',
        label: 'Nombre de la máquina',
        placeholder: 'Por ejemplo: Remo de agua',
        okLabel: 'Añadir'
      });
      if (name) addTo(name, C.CARDIO);
    }

    // ✕ de "Tus ejercicios" / "Tus máquinas": pregunta y lo quita de la
    // lista (el historial no se toca).
    async function hideItem(item, isMachine) {
      const list = isMachine ? 'tus máquinas' : 'tus ejercicios';
      const choice = await ask({
        title: '¿Quitar ' + item.name + ' de ' + list + '?',
        message: 'Tus entrenos anteriores con ' + item.name + ' no se borran.',
        buttons: [
          { label: 'Quitar', value: 'hide', kind: 'danger' },
          { label: 'Cancelar', value: null, focus: true }
        ]
      });
      if (choice) run(() => actions.onHideExercise(item.catalogId, item.name, isMachine));
    }

    // "Recomendados" abierto o cerrado (se recuerda mientras se ve el entreno).
    // Al empezar: cerrado; solo sale abierto el de Cardio en un entreno de Cardio.
    function recOpen(section) {
      const key = 'rec:' + sectionKey(section);
      if (opened.has(key)) return opened.get(key);
      return section === C.CARDIO && isCardioWorkout;
    }
    function recToggle(section) {
      return open => opened.set('rec:' + sectionKey(section), open);
    }

    // Una fila de "Tus ejercicios" (de pesas).
    function myRow(s, section, withDetails) {
      return listRow({
        name: s.name,
        sub: s.lastTime ? 'Última vez: ' + s.lastTime.setsText : (withDetails ? s.detailsText : ''),
        onAdd: () => addTo(s.name, section),
        onHide: () => hideItem(s, false),
        hideLabel: 'Quitar ' + s.name + ' de tus ejercicios'
      });
    }

    // Una fila de "Recomendados" (de pesas), con ⓘ para "Ver ejercicio".
    function recRow(r, section) {
      return listRow({
        name: r.name, sub: r.equipmentText, video: r.hasVideo,
        onAdd: () => addTo(r.name, section),
        onInfo: () => run(() => actions.onOpenExercise(r.name))
      });
    }

    // Recomendados de un músculo: en los músculos con partes, agrupados por
    // parte con el color de su parte.
    function recGroups(items, section) {
      const parts = C.partsOf(section);
      if (parts.length === 0) return [el('div', { class: 'suggestions' }, items.map(r => recRow(r, section)))];
      return [...parts.map((p, i) => ({ label: p.label, color: i + 1, list: items.filter(r => r.part === p.code) })),
        { label: 'Todo', color: 0, list: items.filter(r => !r.part) }]
        .filter(g => g.list.length)
        .map(g => el('div', { class: 'rec-group' },
          el('div', { class: 'rec-group-title rec-color-' + g.color, text: g.label }),
          el('div', { class: 'suggestions' }, g.list.map(r => recRow(r, section)))));
    }

    // Casilla + listas de una sección.
    function addBox(section, label) {
      const isCardio = section === C.CARDIO;
      const id = 'f-exercise-' + sectionKey(section);
      const nameInput = el('input', {
        type: 'text', id, placeholder: isCardio ? 'Nombre de la máquina' : 'Nombre del ejercicio',
        maxlength: '60', autocomplete: 'off', enterkeyhint: 'done'
      });
      const form = el('form', {
        class: 'add-exercise',
        onsubmit: event => { event.preventDefault(); addTo(nameInput.value, section); }
      },
        el('label', { class: 'field', for: id },
          el('span', { text: isCardio ? 'Añadir cardio' : section ? 'Añadir ejercicio de ' + label.toLowerCase() : 'Añadir ejercicio' }),
          el('div', { class: 'inline-row' },
            nameInput,
            el('button', { class: 'btn btn-primary', type: 'submit' }, 'Añadir'))));

      const lists = el('div');
      function update() {
        const typed = nameKey(nameInput.value);
        const match = item => !typed || nameKey(item.name).includes(typed);
        let main;
        if (isCardio) {
          main = machineList({
            mine: machines.mine.filter(match), recommended: machines.recommended.filter(match),
            onAdd: name => addTo(name, section), onHide: item => hideItem(item, true), onOther: addOtherMachine,
            typed: Boolean(typed), recOpen: recOpen(section), onRecToggle: recToggle(section)
          });
        } else {
          // "Sin músculo": todos tus ejercicios, sin Recomendados.
          const mine = (section ? suggestions.filter(s => s.muscle === section) : suggestions).filter(match);
          // Recomendados: con el filtro de equipo (al escribir no se filtra:
          // se busca en todos).
          const allRecs = section ? recommended.filter(r => r.muscle === section && match(r)) : [];
          const recs = typed || !recEquip ? allRecs : allRecs.filter(r => r.equipment === recEquip);
          const equipName = recEquip ? C.equipmentLabel(recEquip) : '';
          main = [
            mine.length ? [listTitle('Tus ejercicios'), el('div', { class: 'suggestions' }, mine.map(s => myRow(s, section, !section)))] : null,
            allRecs.length === 0 ? null
              : typed ? [listTitle('Recomendados'), recGroups(allRecs, section)]
              : recFold('Recomendados (' + (recs.length === allRecs.length ? allRecs.length : recs.length + ' de ' + allRecs.length) + ')',
                  recOpen(section), recToggle(section), [
                    equipFilter(allRecs),
                    recs.length ? recGroups(recs, section)
                      : el('p', { class: 'rec-empty', text: 'Ningún recomendado de ' + label.toLowerCase() + ' con ' + equipName.toLowerCase() + '. Toca "Todo" para verlos todos.' })
                  ])
          ];
        }
        // Al escribir: también los que coinciden de otras secciones (se
        // guardan en la suya, con aviso), hasta 6.
        // (En "Sin músculo" tus ejercicios ya salen todos arriba.)
        const others = !typed ? [] : [
          ...suggestions.filter(s => (isCardio || (section && s.muscle !== section)) && match(s))
            .map(s => ({ name: s.name, sub: s.detailsText })),
          ...(isCardio ? [] : machines.mine.filter(match).map(m => ({ name: m.name, sub: 'Cardio' }))),
          ...recommended.filter(r => r.muscle !== section && match(r))
            .map(r => ({ name: r.name, sub: 'Recomendado · ' + r.detailsText }))
        ].slice(0, 6);
        lists.replaceChildren(el('div', { class: 'machine-lists' },
          main,
          others.length
            ? [listTitle('De otras secciones'),
               el('div', { class: 'suggestions' }, others.map(o => listRow({ name: o.name, sub: o.sub, onAdd: () => addTo(o.name, section) })))]
            : null));
      }
      nameInput.addEventListener('input', update);
      listUpdaters.push(update);
      update();
      return el('div', { class: 'add-exercise-box' }, form, lists);
    }

    // "+ Añadir cardio" (entrenos de pesas sin cardio): las listas de máquinas en un panel.
    async function addCardio() {
      const choice = await pickMachine(machines);
      if (!choice) return;
      if (choice.add) addTo(choice.add, C.CARDIO);
      else if (choice.other) addOtherMachine();
      else if (choice.hide) hideItem(choice.hide, true);
    }

    const sectionList = el('div', { class: 'muscle-sections' }, sections.map(muscleSection));
    const editMuscles = el('a', {
      class: 'link-btn', href: '#/entreno/' + encodeURIComponent(workout.id) + '/editar'
    }, '+ Añadir otro músculo');
    const addCardioLink = hasCardioSection
      ? null
      : el('button', { class: 'link-btn', type: 'button', onclick: addCardio }, '+ Añadir cardio');

    screen('workout:' + workout.id, header, progressBar, overview, errorBox, sectionList,
      el('div', { class: 'workout-links' }, editMuscles, addCardioLink),
      // Solo en el entreno de hoy: enseña el resumen (todo está ya guardado).
      workout.date === W.todayISO() && workout.exercises.length > 0
        ? el('button', { class: 'btn btn-primary btn-block finish-btn', type: 'button', onclick: () => run(() => actions.onFinish()) }, 'Terminar entreno')
        : null);
  }

  // Resumen de "Terminar entreno". stats: [{ value, label }]; records: [{ name,
  // text }]; next: "Mañana: Piernas" o null. Devuelve true si se va a Inicio.
  function finishDialog({ title, stats, records, next }) {
    return new Promise(resolve => {
      const previous = document.activeElement;
      const onKey = event => { if (event.key === 'Escape') close(false); };
      function close(result) {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        if (previous && previous.focus) previous.focus();
        resolve(result);
      }
      const homeBtn = el('button', { class: 'btn btn-block btn-primary', type: 'button', onclick: () => close(true) }, 'Ir a Inicio');
      const overlay = el('div', { class: 'modal-backdrop', onclick: event => { if (event.target === overlay) close(false); } },
        el('div', { class: 'modal finish', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'finish-title' },
          el('h2', { class: 'modal-title', id: 'finish-title', text: '¡Buen trabajo! 💪' }),
          el('p', { class: 'modal-text', text: title + ' · hoy. Ya está todo guardado.' }),
          el('div', { class: 'finish-stats' }, stats.map(s => el('div', { class: 'finish-stat' },
            el('strong', { text: s.value }), el('span', { text: s.label })))),
          records.length ? el('div', { class: 'finish-records' },
            el('h3', { text: records.length === 1 ? '🏆 Un récord nuevo' : '🏆 ' + records.length + ' récords nuevos' }),
            records.map(r => el('p', {}, el('strong', { text: r.name }), el('span', { text: r.text })))) : null,
          next ? el('p', { class: 'finish-next', text: 'Lo próximo · ' + next }) : null,
          el('div', { class: 'modal-actions' }, homeBtn,
            el('button', { class: 'btn btn-block btn-secondary', type: 'button', onclick: () => close(false) }, 'Seguir en el entreno'))));
      document.body.append(overlay);
      document.addEventListener('keydown', onKey);
      homeBtn.focus();
    });
  }

  // Pregunta con el estilo de la app (en vez de la ventana del navegador).
  // buttons: [{ label, value, kind: 'primary' | 'danger' | 'secondary', focus }]
  // Devuelve una promesa con el "value" del botón pulsado; null si se cierra
  // sin elegir (tecla Esc o tocando fuera del aviso).
  function ask({ title, message, buttons }) {
    return new Promise(resolve => {
      const previous = document.activeElement;
      const onKey = event => { if (event.key === 'Escape') close(null); };
      function close(value) {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        if (previous && previous.focus) previous.focus();
        resolve(value);
      }
      const buttonEls = buttons.map(b => el('button', {
        class: 'btn btn-block btn-' + (b.kind || 'secondary'), type: 'button',
        onclick: () => close(b.value)
      }, b.label));
      const overlay = el('div', {
        class: 'modal-backdrop',
        onclick: event => { if (event.target === overlay) close(null); }
      },
        el('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'modal-title' },
          el('h2', { class: 'modal-title', id: 'modal-title', text: title }),
          message ? el('p', { class: 'modal-text', text: message }) : null,
          el('div', { class: 'modal-actions' }, buttonEls)
        )
      );
      document.body.append(overlay);
      document.addEventListener('keydown', onKey);
      const focusIndex = Math.max(0, buttons.findIndex(b => b.focus));
      buttonEls[focusIndex].focus();
    });
  }

  // ---------- Listas para añadir ejercicios y máquinas ----------
  // Iguales en pesas y en cardio: "Tus ejercicios" / "Tus máquinas" (con ✕
  // para quitarlo de la lista) y "Recomendados" / "Recomendadas" (plegable;
  // en pesas, con ⓘ para "Ver ejercicio"). Cada fila tiene un "+" verde a la
  // derecha; tocar la fila entera también añade.

  // Una fila. onHide: muestra la ✕; onInfo: muestra la ⓘ (una u otra).
  function listRow({ name, sub, video, onAdd, onHide, hideLabel, onInfo }) {
    const extra = onHide
      ? el('button', { class: 'row-icon', type: 'button', 'aria-label': hideLabel, onclick: onHide }, '✕')
      : onInfo
        ? el('button', { class: 'row-icon row-info', type: 'button', 'aria-label': 'Ver ejercicio: ' + name, onclick: onInfo }, 'ⓘ')
        : null;
    return el('div', { class: 'rec-row' + (extra ? ' rec-row-3' : '') },
      el('button', { class: 'suggestion', type: 'button', onclick: onAdd },
        el('span', { class: 'suggestion-name' },
          video ? el('span', { class: 'video-mark', title: 'Tiene vídeo', text: '▶ ' }) : null, name),
        sub ? el('span', { class: 'suggestion-last', text: sub }) : null),
      extra,
      el('button', { class: 'rec-add', type: 'button', 'aria-label': 'Añadir ' + name + ' al entreno', onclick: onAdd }, '+'));
  }

  function listTitle(text) {
    return el('h4', { class: 'list-title', text });
  }

  // "Recomendados (N)" plegable. open: si empieza abierto; onToggle(abierto).
  function recFold(title, open, onToggle, children) {
    const box = el('details', { class: 'rec-section' }, el('summary', { class: 'rec-head', text: title }), children);
    box.open = open;
    if (onToggle) box.addEventListener('toggle', () => onToggle(box.open));
    return box;
  }

  // Listas de máquinas de cardio (sección Cardio y panel "+ Añadir cardio").
  // mine / recommended: [{ name, sub, catalogId? }]. onAdd(name),
  // onHide(máquina), onOther() ("Otra máquina de cardio…", siempre al final).
  // typed: si se está escribiendo, "Recomendadas" sale sin plegar.
  // recOpen / onRecToggle: si "Recomendadas" está abierto, y avisar al cambiarlo.
  function machineList({ mine, recommended, onAdd, onHide, onOther, typed, recOpen, onRecToggle }) {
    const otherRow = listRow({ name: 'Otra máquina de cardio…', sub: 'Escribe su nombre', onAdd: onOther });
    const recRows = el('div', { class: 'suggestions' },
      recommended.map(item => listRow({ name: item.name, sub: item.sub, onAdd: () => onAdd(item.name) })), otherRow);
    return el('div', { class: 'machine-lists' },
      mine.length
        ? [listTitle('Tus máquinas'),
           el('div', { class: 'suggestions' }, mine.map(item => listRow({
             name: item.name, sub: item.sub, onAdd: () => onAdd(item.name),
             onHide: () => onHide(item), hideLabel: 'Quitar ' + item.name + ' de tus máquinas'
           })))]
        : null,
      typed
        ? [listTitle('Recomendadas'), recRows]
        : recFold('Recomendadas (' + (recommended.length + 1) + ')', recOpen, onRecToggle, recRows));
  }

  // Panel "Añadir cardio" (en los entrenos de pesas): las dos listas de máquinas.
  // Devuelve una promesa con { add: nombre }, { other: true } ("Otra máquina…"),
  // { hide: máquina } (la ✕), o null si se cierra sin elegir.
  function pickMachine({ mine, recommended }) {
    return new Promise(resolve => {
      const previous = document.activeElement;
      const onKey = event => { if (event.key === 'Escape') close(null); };
      function close(value) {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        if (previous && previous.focus) previous.focus();
        resolve(value);
      }
      const overlay = el('div', {
        class: 'modal-backdrop',
        onclick: event => { if (event.target === overlay) close(null); }
      },
        el('div', { class: 'modal machine-pick', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'machine-pick-title' },
          el('h2', { class: 'modal-title', id: 'machine-pick-title', text: 'Añadir cardio' }),
          // "Recomendadas" empieza abierto si aún no tienes máquinas tuyas.
          el('div', { class: 'machine-pick-list' }, machineList({
            mine, recommended,
            onAdd: name => close({ add: name }),
            onHide: item => close({ hide: item }),
            onOther: () => close({ other: true }),
            recOpen: mine.length === 0
          })),
          el('div', { class: 'modal-actions' },
            el('button', { class: 'btn btn-block btn-secondary', type: 'button', onclick: () => close(null) }, 'Cancelar')))
      );
      document.body.append(overlay);
      document.addEventListener('keydown', onKey);
      overlay.querySelector('.suggestion').focus();
    });
  }

  // La nota de cada tarjeta: si hay nota escrita, arriba, en una línea
  // (la larga se corta con "…"); y el botón "Nota", abajo. Tocar cualquiera de
  // los dos abre una ventana con la nota entera para cambiarla o borrarla.
  function noteButtons(ex, info, actions, run) {
    let saved = (info && info.note) || '';
    const text = el('span', { class: 'note-line-text' });
    const line = el('button', { class: 'note-line', type: 'button', onclick: edit }, pencilIcon(), text);
    const button = el('button', {
      class: 'btn btn-secondary', type: 'button', 'aria-label': 'Nota de la máquina de ' + ex.name, onclick: edit
    }, pencilIcon(), el('span', { text: 'Nota' }));
    function show() {
      text.textContent = saved;
      line.setAttribute('aria-label', 'Nota: ' + saved + '. Tocar para cambiarla');
      line.hidden = !saved;
    }
    async function edit() {
      const written = await askText({
        title: 'Nota de la máquina', label: ex.name, placeholder: ex.cardio ? 'Sillín en el 5' : 'Asiento en el 3',
        okLabel: 'Guardar', value: saved, multiline: true, deleteLabel: saved ? 'Borrar nota' : null
      });
      if (written === null || written === saved) return;
      const result = await run(() => actions.onSaveNote(ex.exerciseId, written));
      if (result !== undefined) saved = result || '';
      show();
    }
    show();
    return { line, button };
  }

  // "Última vez" de la tarjeta de pesas, en una línea: "Última vez · 24 dic ·
  // 4 series: 10 × 22,5 kg". Si no cabe, se quita la fecha y sale al tocarla.
  function lastTimeShort(lastTime) {
    const keep = text => text.replace(/ (×|kg|lb)/g, '\u00a0$1').replace(/× /g, '×\u00a0');
    const date = el('span', { class: 'last-line-date', text: lastTime.shortDate + ' · ' });
    const full = el('span', { class: 'last-line-full', text: lastTime.dateText });
    full.hidden = true;
    const line = el('button', {
      class: 'last-line', type: 'button',
      'aria-label': 'Última vez, ' + lastTime.dateText + ': ' + lastTime.setsText,
      onclick: () => { full.hidden = !full.hidden; }
    },
      el('span', { class: 'last-line-text' }, 'Última vez · ', date,
        el('strong', { text: keep(lastTime.setsText) })),
      full);
    // Mide si cabe cada vez que cambia el ancho (también al abrir su sección).
    let width = 0;
    new ResizeObserver(() => {
      if (!line.clientWidth || line.clientWidth === width) return;
      width = line.clientWidth;
      const text = line.firstChild;
      date.hidden = false;
      const fits = text.offsetHeight < 1.6 * parseFloat(getComputedStyle(text).lineHeight);
      date.hidden = !fits;
      line.disabled = fits;
      if (fits) full.hidden = true;
    }).observe(line);
    return line;
  }

  // "Última vez · fecha" + lo que se hizo; si nunca, una ayuda corta (help).
  // Texto pequeño y gris (no es una casilla).
  // Si no hay "Última vez", la ayuda corta; showHelp(false) la esconde (en
  // cuanto hay una serie con ✓ o la máquina tiene ✓ Hecho) y showHelp(true)
  // la vuelve a enseñar.
  function lastTimeLine(lastTime, help) {
    const line = lastTimeLineEl(lastTime, help);
    line.showHelp = visible => {
      if (line.classList.contains('last-time-none')) line.style.display = visible ? '' : 'none';
    };
    return line;
  }
  function lastTimeLineEl(lastTime, help) {
    return lastTime
      ? el('div', { class: 'last-time' },
          el('span', { class: 'last-time-label', text: 'Última vez · ' + lastTime.dateText }),
          el('span', { text: lastTime.setsText }))
      : el('div', { class: 'last-time last-time-none', text: help });
  }

  // Botón "Quitar" de la tarjeta de un ejercicio o de una máquina de cardio:
  // con borde rojo, y pregunta "¿Quitar Cinta?" antes de borrarlo.
  function removeButton(ex, actions, run) {
    return el('button', {
      class: 'btn-remove', type: 'button',
      onclick: async () => {
        const choice = await ask({
          title: '¿Quitar ' + ex.name + '?',
          message: ex.cardio ? 'Se borrará lo apuntado en este bloque.' : 'Se borrarán sus series de este entreno.',
          buttons: [
            { label: 'Quitar', value: 'remove', kind: 'danger' },
            { label: 'Cancelar', value: null, focus: true }
          ]
        });
        if (choice) run(() => actions.onRemoveExercise(ex.id));
      }
    }, 'Quitar');
  }

  // Pregunta que pide escribir un texto (con el estilo de ask).
  // Devuelve una promesa con lo escrito (sin espacios de más), o null si
  // se cancela o se deja vacío. value: texto que ya había; deleteLabel: botón
  // para borrarlo (devuelve ""; también al aceptar con la casilla vacía);
  // multiline: casilla de varias líneas, para ver entero un texto largo;
  // maxLength: letras como mucho.
  function askText({ title, label, placeholder, okLabel, value, deleteLabel, multiline, maxLength = 60 }) {
    return new Promise(resolve => {
      const previous = document.activeElement;
      const onKey = event => { if (event.key === 'Escape') close(null); };
      function close(value) {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        if (previous && previous.focus) previous.focus();
        resolve(value);
      }
      const input = el(multiline ? 'textarea' : 'input', {
        id: 'modal-text-input', maxlength: String(maxLength), autocomplete: 'off',
        enterkeyhint: 'done', placeholder: placeholder || ''
      });
      if (multiline) {
        input.rows = 3;
        // Intro guarda, como en una casilla de una línea.
        input.addEventListener('keydown', event => {
          if (event.key === 'Enter') { event.preventDefault(); form.requestSubmit(); }
        });
      } else input.type = 'text';
      input.value = value || '';
      const form = el('form', {
        class: 'modal-form',
        onsubmit: event => { event.preventDefault(); close(input.value.replace(/\s+/g, ' ').trim() || (deleteLabel ? '' : null)); }
      },
        el('label', { class: 'field', for: 'modal-text-input' }, el('span', { text: label }), input),
        el('div', { class: 'modal-actions' },
          el('button', { class: 'btn btn-block btn-primary', type: 'submit' }, okLabel || 'Aceptar'),
          el('button', { class: 'btn btn-block btn-secondary', type: 'button', onclick: () => close(null) }, 'Cancelar'),
          deleteLabel
            ? el('button', { class: 'btn btn-block btn-danger', type: 'button', onclick: () => close('') }, deleteLabel)
            : null)
      );
      const overlay = el('div', {
        class: 'modal-backdrop',
        onclick: event => { if (event.target === overlay) close(null); }
      },
        el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'modal-title' },
          el('h2', { class: 'modal-title', id: 'modal-title', text: title }),
          form)
      );
      document.body.append(overlay);
      document.addEventListener('keydown', onKey);
      input.focus();
    });
  }

  // Aviso corto abajo de la pantalla, que desaparece solo.
  // { celebrate: true }: aviso de récord (borde amarillo y dura un poco más).
  // { action: { label, onClick } }: con un botón ("Deshacer"); dura 6 segundos.
  let toastTimer = null, toastShownAt = 0;
  function showToast(text, { celebrate = false, action = null } = {}) {
    toastShownAt = Date.now();
    let toast = document.getElementById('toast');
    if (!toast) {
      toast = el('div', { id: 'toast', class: 'toast', role: 'status' });
      document.body.append(toast);
    }
    toast.textContent = text;
    if (action) {
      toast.append(el('button', { class: 'toast-action', type: 'button', onclick: () => {
        toast.classList.remove('toast-on');
        action.onClick();
      } }, action.label));
    }
    toast.classList.toggle('toast-with-action', Boolean(action));
    toast.classList.toggle('toast-record', celebrate);
    toast.classList.add('toast-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('toast-on'), action ? 6000 : celebrate ? 4500 : 3500);
  }

  // Quita el aviso corto al cambiar de pantalla. No quita uno que acaba de
  // salir (p. ej. "Datos borrados" justo antes de ir a la portada).
  function hideToast() {
    if (Date.now() - toastShownAt < 600) return;
    clearTimeout(toastTimer);
    const toast = document.getElementById('toast');
    if (toast) toast.classList.remove('toast-on');
  }

  // ---------- Barra de descanso (abajo, en todas las pantallas) ----------

  // Segundos como "1:05".
  function clockText(seconds) {
    const s = Math.max(0, seconds);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  // Dibujo de un cronómetro, del color del texto que lo rodea
  // (el emoji ⏱ sale de colores en el móvil).
  const STOPWATCH_SVG = '<svg class="stopwatch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    + 'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<circle cx="12" cy="13.5" r="8"/><path d="M9.5 2.5h5M12 2.5v3M18.2 7.3l1.6-1.6M12 13.5l3-3"/></svg>';
  function stopwatchIcon() {
    const box = document.createElement('template');
    box.innerHTML = STOPWATCH_SVG;   // texto fijo nuestro, nunca datos del usuario
    return box.content.firstChild;
  }

  // Dibujos de una cámara y un lápiz (botones "Foto" y "Nota"), del color
  // del texto que los rodea.
  const LINE_SVG = '<svg class="line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    + 'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  function lineIcon(shapes) {
    const box = document.createElement('template');
    box.innerHTML = LINE_SVG + shapes + '</svg>';   // texto fijo nuestro, nunca datos del usuario
    return box.content.firstChild;
  }
  const cameraIcon = () => lineIcon('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>');
  const pencilIcon = () => lineIcon('<path d="M4 20l1-4L16 5l3 3L8 19z"/>');

  // Dibujo de una cadena (dos eslabones) para las superseries, del color
  // del texto que lo rodea (como el cronómetro; sin emoji).
  const CHAIN_SVG = '<svg class="chain-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    + 'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<g transform="rotate(-45 12 12)"><rect x="1.5" y="8.5" width="12" height="7" rx="3.5"/>'
    + '<rect x="10.5" y="8.5" width="12" height="7" rx="3.5"/></g></svg>';
  function chainIcon() {
    const box = document.createElement('template');
    box.innerHTML = CHAIN_SVG;   // texto fijo nuestro, nunca datos del usuario
    return box.content.firstChild;
  }

  // Baja (o sube) hasta la tarjeta de un ejercicio del entreno y la resalta
  // un momento. Si su músculo está cerrado, lo abre.
  function scrollToExercise(exId) {
    const card = [...document.querySelectorAll('.card.exercise')].find(c => c.dataset.exId === exId);
    if (!card) return;
    const section = card.closest('details');
    if (section && !section.open) section.open = true;
    // Salto directo (sin animación): funciona igual en todos los móviles.
    // Un instante después, para que la tarjeta de la que venimos ya haya
    // cambiado (p. ej. al esconder su ayuda corta tras el ✓).
    setTimeout(() => {
      // Debajo del título y del avance, que tapan la parte de arriba.
      const covered = [...document.querySelectorAll('.topbar, .workout-progress')].reduce((sum, n) => sum + n.offsetHeight, 0);
      const top = card.getBoundingClientRect().top + window.scrollY - covered - 8;
      window.scrollTo(0, Math.max(0, top));
    }, 60);
    card.classList.remove('flash');
    void card.offsetWidth;   // para que el resaltado vuelva a empezar
    card.classList.add('flash');
  }

  // Barra fija de abajo: Inicio, Rutinas, Entrenar y Progreso. Va fuera de la
  // pantalla que se redibuja. En un entreno no sale: allí hace falta el sitio
  // para apuntar (y la barra del descanso). Devuelve update(activo): "home",
  // "routines", "progress", null (ninguno encendido) o false (sin barra).
  function navBar({ onTrain }) {
    const item = (key, text, href, shapes) => {
      const content = [lineIcon(shapes), el('span', { text })];
      return href
        ? el('a', { class: 'nav-item', href, 'data-nav': key }, content)
        : el('button', { class: 'nav-item nav-train', type: 'button', 'data-nav': key, onclick: onTrain }, content);
    };
    const bar = el('nav', { class: 'nav-bar', 'aria-label': 'Menú' },
      el('div', { class: 'nav-inner' },
        item('home', 'Inicio', '#/', '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'),
        item('routines', 'Rutinas', '#/rutinas', '<path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4"/>'),
        item('train', 'Entrenar', null, '<path d="M8 12h8M8 7v10M16 7v10M4.5 9.5v5M19.5 9.5v5"/>'),
        item('progress', 'Progreso', '#/progreso', '<path d="M4 20h16M4 16l5-5 4 3 7-8"/>')));
    document.body.append(bar);
    return function update(active) {
      bar.hidden = active === false;
      document.body.classList.toggle('has-nav', active !== false);
      bar.querySelectorAll('.nav-item').forEach(n => {
        if (n.dataset.nav === active) n.setAttribute('aria-current', 'page');
        else n.removeAttribute('aria-current');
      });
    };
  }

  // Panel de ⏱: elegir el tiempo de descanso antes de empezar.
  // seconds: tiempo propuesto (el último de este ejercicio).
  // limits: { presets, step, min, max }.
  // Devuelve una promesa con los segundos elegidos, o null si se cancela.
  function restPicker({ exerciseName, seconds, limits }) {
    const { presets, step, min, max } = limits;
    return new Promise(resolve => {
      const previous = document.activeElement;
      let value = seconds;
      const onKey = event => { if (event.key === 'Escape') close(null); };
      function close(result) {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        if (previous && previous.focus) previous.focus();
        resolve(result);
      }

      const time = el('span', { class: 'rest-pick-time', 'aria-live': 'polite' });
      const minus = el('button', {
        class: 'rest-btn rest-pick-step', type: 'button', 'aria-label': 'Restar 15 segundos',
        onclick: () => set(value - step)
      }, '−15');
      const plus = el('button', {
        class: 'rest-btn rest-pick-step', type: 'button', 'aria-label': 'Sumar 15 segundos',
        onclick: () => set(value + step)
      }, '+15');
      const presetButtons = presets.map(p => el('button', {
        class: 'segmented-btn', type: 'button', onclick: () => set(p)
      }, clockText(p)));

      function set(n) {
        value = Math.min(max, Math.max(min, n));
        time.textContent = clockText(value);
        minus.disabled = value <= min;
        plus.disabled = value >= max;
        presetButtons.forEach((b, i) => {
          const on = presets[i] === value;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', String(on));
        });
      }
      set(value);

      const startBtn = el('button', {
        class: 'btn btn-block btn-primary', type: 'button', onclick: () => close(value)
      }, 'Comenzar');
      const overlay = el('div', {
        class: 'modal-backdrop',
        onclick: event => { if (event.target === overlay) close(null); }
      },
        el('div', { class: 'modal rest-pick', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rest-pick-title' },
          el('h2', { class: 'modal-title rest-pick-title', id: 'rest-pick-title' }, stopwatchIcon(), 'Descanso'),
          el('p', { class: 'modal-text rest-pick-name', text: exerciseName }),
          el('div', { class: 'rest-pick-clock' }, minus, time, plus),
          el('div', { class: 'segmented rest-pick-presets', role: 'group', 'aria-label': 'Tiempos rápidos' }, presetButtons),
          el('div', { class: 'modal-actions' },
            startBtn,
            el('button', { class: 'btn btn-block btn-secondary', type: 'button', onclick: () => close(null) }, 'Cancelar'))
        )
      );
      document.body.append(overlay);
      document.addEventListener('keydown', onKey);
      startBtn.focus();
    });
  }

  // Crea la barra (una sola vez, fuera de la zona que se redibuja) y
  // devuelve update(estado), que app.js llama con cada cambio de timer.js.
  // actions: onMinus, onPlus, onSkip, onDismiss.
  function restBar(actions) {
    const time = el('span', { class: 'rest-time', role: 'timer' });
    const progress = el('span', { class: 'rest-progress-fill' });
    const running = el('div', { class: 'rest-running' },
      el('span', { class: 'rest-label' }, stopwatchIcon(), time),
      el('button', { class: 'rest-btn', type: 'button', 'aria-label': 'Restar 15 segundos', onclick: actions.onMinus }, '−15'),
      el('button', { class: 'rest-btn', type: 'button', 'aria-label': 'Sumar 15 segundos', onclick: actions.onPlus }, '+15'),
      el('button', { class: 'rest-btn rest-skip', type: 'button', onclick: actions.onSkip }, 'Saltar'));
    // Aviso que leen los lectores de pantalla al terminar.
    const doneText = el('span', { class: 'rest-done-text', role: 'status' });
    // Terminado: toda la barra es un botón que la cierra.
    const done = el('button', { class: 'rest-done', type: 'button', onclick: actions.onDismiss },
      doneText, el('span', { class: 'rest-close', 'aria-hidden': 'true', text: '✕' }));
    const bar = el('div', { class: 'rest-bar', role: 'region', 'aria-label': 'Descanso' },
      el('span', { class: 'rest-progress', 'aria-hidden': 'true' }, progress), running, done);
    document.body.append(bar);

    return function update(s) {
      bar.dataset.status = s.status;
      document.body.classList.toggle('has-rest-bar', s.status !== 'idle');
      if (s.status === 'running') {
        time.textContent = clockText(s.left);
        progress.style.transform = 'scaleX(' + s.fraction + ')';
      } else if (s.status === 'done') {
        doneText.textContent = s.late
          ? 'Descanso terminado hace ' + clockText(s.agoSeconds)
          : '¡Descanso terminado!';
      }
    };
  }

  // Músculo y equipo de un ejercicio: una línea que se pulsa para
  // abrir dos desplegables. Cada cambio se guarda al momento.
  // Devuelve { toggle, editor, figure }: figure es la figura pequeña
  // con el músculo en verde (vacía si no hay músculo elegido).
  // onDetailsChanged(catalogId, current) avisa de cada cambio guardado
  // (para la figura resumen del entreno).
  function detailsBlock({ ex, info, openDetails, actions, run, onDetailsChanged }) {
    const B = window.GymApp.body;
    const current = {
      muscle: (info && info.muscle) || null,
      musclePart: (info && info.musclePart) || null,
      equipment: (info && info.equipment) || null,
      measure: (info && info.measure) || 'reps',
      perSide: Boolean(info && info.perSide)
    };

    const toggle = el('button', { class: 'tags-btn', type: 'button' });
    const figure = el('div', { class: 'exercise-figure' });
    function refresh() {
      const text = C.detailsText(current);
      toggle.textContent = text ? text + '  ✎' : '+ Elegir músculo y equipo';
      toggle.classList.toggle('tags-empty', !text);

      figure.hidden = !current.muscle;
      figure.replaceChildren(current.muscle
        ? B.bodyFigure([{ muscle: current.muscle, part: current.musclePart }],
            { side: B.sideFor(current.muscle, current.musclePart) })
        : '');

      // "Parte" solo se ve si el músculo tiene partes; debajo, su dibujo
      // de detalle con la parte elegida en color.
      const parts = C.partsOf(current.muscle);
      partField.fill(parts);
      partField.wrap.hidden = parts.length === 0;
      const diagram = B.partDiagram(current.muscle, current.musclePart);
      partDiagramSlot.replaceChildren(diagram || '');
      partDiagramSlot.hidden = !diagram;
    }

    // Un desplegable. emptyText es la opción "vacía" (se guarda como null).
    function selectField(field, label, list, emptyText = '— Sin elegir —') {
      const id = 'd-' + field + '-' + ex.id;
      const select = el('select', { id, class: 'select' });
      function fill(items) {
        select.replaceChildren(
          el('option', { value: '', text: emptyText }),
          ...items.map(item => el('option', { value: item.code, text: item.label }))
        );
        select.value = current[field] || '';
      }
      fill(list);
      select.addEventListener('change', async () => {
        const saved = await run(() => actions.onUpdateDetails(ex.exerciseId, { [field]: select.value || null }));
        if (saved) {
          current.muscle = saved.muscle || null;
          current.musclePart = saved.musclePart || null;
          current.equipment = saved.equipment || null;
          refresh();
          if (onDetailsChanged) onDetailsChanged(ex.exerciseId, current);
        }
      });
      const wrap = el('label', { class: 'field', for: id }, el('span', { text: label }), select);
      return { wrap, fill };
    }

    // Dos o tres botones juntos, uno encendido (cómo se apunta). Al elegir
    // otro se guarda y la pantalla se vuelve a dibujar (cambian las casillas).
    function choiceField(field, label, sub, options) {
      const buttons = options.map(o => el('button', {
        class: 'segmented-btn' + (o.value === current[field] ? ' is-on' : ''), type: 'button',
        'aria-pressed': String(o.value === current[field]),
        onclick: () => {
          if (o.value === current[field]) return;
          run(() => actions.onUpdateDetails(ex.exerciseId, { [field]: o.value }));
        }
      }, o.text));
      return el('div', { class: 'field choice-field' },
        el('span', { text: label }),
        el('span', { class: 'segmented', role: 'group', 'aria-label': label }, buttons),
        sub ? el('span', { class: 'field-hint', text: sub }) : null);
    }

    const partField = selectField('musclePart', 'Parte', [], 'Todo');
    const partDiagramSlot = el('div', { class: 'part-diagram-slot' });
    const editor = el('div', { class: 'details-editor' },
      selectField('muscle', 'Músculo principal', C.MUSCLES).wrap,
      partField.wrap,
      partDiagramSlot,
      selectField('equipment', 'Equipo', C.EQUIPMENT).wrap,
      choiceField('measure', 'Se apunta en', 'Segundos: para aguantar una postura, como la plancha', [
        { value: 'reps', text: 'Repeticiones' }, { value: 'time', text: 'Segundos' }]),
      choiceField('perSide', 'Por lado', 'Sí: un brazo o una pierna cada vez; apuntas las de un lado', [
        { value: false, text: 'No' }, { value: true, text: 'Sí' }]),
      el('button', {
        class: 'btn btn-secondary btn-block', type: 'button',
        onclick: () => { editor.hidden = true; }
      }, 'Listo')
    );
    editor.hidden = !openDetails;
    toggle.addEventListener('click', () => { editor.hidden = !editor.hidden; });

    refresh();
    return { toggle, editor, figure };
  }

  // superset: { order, partnerId, partnerName } si está en una superserie.
  // progression: lo de routines.progressionFor para este ejercicio (o null).
  // suggestHelpHere: si esta tarjeta explica los números en gris (solo la primera).
  function exerciseCard({ ex, lastTime, info, openDetails, suggestHelpHere, superset, progression, steps, actions, run, onDetailsChanged, onDoneChanged }) {
    const details = detailsBlock({ ex, info, openDetails, actions, run, onDetailsChanged });
    // Cómo se apunta: repeticiones o segundos (por tiempo); el peso es
    // "lastre" (opcional) en los de peso corporal.
    const timed = Boolean(info && info.measure === 'time');
    const ballast = Boolean(info && info.equipment === 'bodyweight');
    const amountField = timed ? 'seconds' : 'reps';
    const note = noteButtons(ex, info, actions, run);
    const helpLine = lastTime ? null : lastTimeLine(null, timed ? 'Apunta los segundos y pulsa ✓'
      : ballast ? 'Apunta tus repeticiones y pulsa ✓ (el lastre es opcional)'
      : 'Apunta tus series y pulsa ✓');
    // La ayuda corta se va en cuanto hay alguna serie marcada.
    // Series sugeridas (de la última vez): números en gris y una ayuda corta
    // mientras quede alguna sin tocar.
    const suggestHelp = el('div', { class: 'last-time suggest-help',
      text: progression && progression.raised ? 'En gris, lo que te toca hoy. Toca ✓ al hacer cada serie.'
        : 'Los números en gris son de la última vez. Toca ✓ al hacer cada serie.' });
    const syncHelp = () => {
      if (helpLine) helpLine.showHelp(!rows.some(r => r.classList.contains('is-done')));
      suggestHelp.style.display = suggestHelpHere && rows.some(r => r.classList.contains('is-suggested')) ? '' : 'none';
    };
    // Botones − y + de la casilla que se está tocando: salen debajo de su
    // serie. Se quedan hasta tocar otra casilla o el ✓ (si se fueran al salir
    // de la casilla, la página se movería justo al ir a tocar otro botón).
    // El peso cambia lo mismo que en Ajustes › Rutinas y progresión.
    const kgStep = steps[(info && info.equipment) || 'machine'] || steps.cable;
    function showStepper(row, input, step, name, first) {
      const press = direction => {
        const now = parseFloat(input.value.replace(',', '.')) || 0;
        const next = now ? Math.max(0, Math.round((now + direction * step) * 100) / 100) : direction > 0 ? first : 0;
        if (next === now) return;
        input.value = next ? String(next).replace('.', ',') : '';
        input.dispatchEvent(new Event('change'));
      };
      const button = (direction, sign, verb) => el('button', {
        class: 'step-btn', type: 'button', 'aria-label': verb + ' ' + W.displayNumber(step) + ' ' + name,
        // Sin quitar el cursor de la casilla (el teclado no se cierra).
        onpointerdown: event => event.preventDefault(), onmousedown: event => event.preventDefault(),
        onclick: () => press(direction)
      }, sign + ' ' + W.displayNumber(step));
      document.querySelectorAll('.set-stepper').forEach(n => n.remove());
      row.after(el('div', { class: 'set-stepper', role: 'group', 'aria-label': 'Cambiar ' + name },
        button(-1, '−', 'Quitar'), el('span', { class: 'step-name', text: name }), button(1, '+', 'Sumar')));
    }
    const rows = ex.sets.map((set, index) => {
      const n = index + 1;
      // Con objetivo de rutina, la casilla vacía enseña el rango ("8–12").
      const rangeHint = ex.target ? (ex.target.min === ex.target.max ? String(ex.target.min) : ex.target.min + '–' + ex.target.max) : '0';
      const repsInput = timed
        ? numberInput(set.seconds, 'numeric', 'Segundos de la serie ' + n, W.displayNumber, rangeHint)
        : numberInput(set.reps, 'numeric', 'Repeticiones de la serie ' + n, W.displayNumber, rangeHint);
      // El peso se guarda en kilos y se ve en las unidades del perfil (kg o lb).
      const kgInput = numberInput(set.kg, 'decimal',
        (ballast ? 'Lastre de la serie ' : 'Peso de la serie ') + n + ' en ' + U.get(), U.display);

      // Al terminar de escribir, se guarda y se muestra el número "limpio".
      // Si no es un número, se deja el de antes; si es imposible (más de 500 kg
      // o de 100 repeticiones), pregunta "¿Seguro?".
      let pending = Promise.resolve();   // lo que se está guardando (✓ lo espera)
      [[repsInput, amountField], [kgInput, 'kg']].forEach(([input, field]) => {
        input.savedText = input.value;
        const save = async () => {
          const written = input.value;
          const check = W.checkSetInput(field, written);
          if (!check.valid) {
            input.value = input.savedText;
            showToast('«' + written.trim() + '» no es un número' + (input.savedText ? ': se queda ' + input.savedText : ''));
            return;
          }
          if (check.warning && !(await ask({
            title: '¿Seguro?', message: check.warning,
            buttons: [{ label: 'Sí, guardar', value: true, kind: 'primary' }, { label: 'Corregir', value: false, focus: true }]
          }))) {
            input.value = input.savedText;
            input.focus();
            input.select();
            return;
          }
          const saved = await run(() => actions.onUpdateSet(ex.id, index, field, written));
          if (saved !== undefined) {
            input.savedText = field === 'kg' ? U.display(saved) : W.displayNumber(saved);
            // Si mientras se guardaba ha cambiado otra vez (+ + +), no se pisa.
            if (input.value === written) input.value = input.savedText;
            row.classList.remove('is-suggested');
            syncHelp();
          }
        };
        input.addEventListener('change', () => { pending = save(); });
      });

      // ✓ = serie hecha (la fila se pone verde). Al marcarla puede empezar
      // el descanso (lo decide app.js). Se cambia aquí mismo, sin redibujar.
      const row = el('div', { class: 'set-row' + (set.done ? ' is-done' : '') + (set.suggested ? ' is-suggested' : '') });
      const doneBtn = el('button', {
        class: 'icon-btn set-done-btn', type: 'button',
        'aria-label': 'Serie ' + (index + 1) + ' hecha', 'aria-pressed': String(!!set.done),
        onclick: async () => {
          await pending;
          // Sin repeticiones (o segundos) apuntadas no se da por hecha: pregunta cuántas.
          if (!set.done && !(parseFloat(repsInput.value.replace(',', '.')) > 0) && !(await askAmount())) return;
          const done = await run(() => actions.onToggleSetDone(ex.id, index, ex.exerciseId));
          if (done === undefined) return;
          set.done = done;
          onDoneChanged();
          row.classList.toggle('is-done', done);
          row.classList.remove('is-suggested');
          doneBtn.setAttribute('aria-pressed', String(done));
          syncHelp();
          if (row.nextElementSibling && row.nextElementSibling.classList.contains('set-stepper')) row.nextElementSibling.remove();
        }
      }, '✓');
      // Pregunta lo que se ha hecho y lo guarda. Devuelve false si se cancela.
      // Propone lo de la serie de antes o, si no hay, el mínimo del objetivo.
      async function askAmount() {
        const before = index > 0 ? [...rows[index - 1].querySelectorAll('.num-input')].map(i => parseFloat(i.value.replace(',', '.')) || 0) : [0, 0];
        const askKg = !timed && !ballast && !(parseFloat(kgInput.value.replace(',', '.')) > 0);
        const answer = await amountPicker({
          name: ex.name + ' · Serie ' + n, timed, perSide: Boolean(info && info.perSide),
          amount: (!timed && before[0]) || (ex.target && ex.target.min) || (timed ? 30 : 10),
          kg: askKg ? before[1] : null, kgStep
        });
        if (!answer) return false;
        const amount = await run(() => actions.onUpdateSet(ex.id, index, amountField, String(answer.amount)));
        if (amount === undefined) return false;
        repsInput.value = repsInput.savedText = W.displayNumber(amount);
        if (answer.kg) {
          const kg = await run(() => actions.onUpdateSet(ex.id, index, 'kg', String(answer.kg).replace('.', ',')));
          if (kg !== undefined) kgInput.value = kgInput.savedText = U.display(kg);
        }
        return true;
      }
      // Con la casilla vacía, "+" empieza por el mínimo del objetivo (o por un paso).
      repsInput.addEventListener('focus', () => showStepper(row, repsInput, timed ? 5 : 1,
        timed ? 'segundos' : 'repeticiones', (ex.target && ex.target.min) || (timed ? 5 : 1)));
      kgInput.addEventListener('focus', () => showStepper(row, kgInput, kgStep,
        (ballast ? 'lastre' : 'peso') + ' (' + U.get() + ')', kgStep));

      row.append(
        el('span', { class: 'set-num', text: String(index + 1) }),
        repsInput,
        kgInput,
        doneBtn,
        el('button', {
          class: 'icon-btn', type: 'button', 'aria-label': 'Quitar serie ' + (index + 1),
          onclick: () => run(() => actions.onRemoveSet(ex.id, index))
        }, '✕')
      );
      return row;
    });
    syncHelp();

    // Arriba, a todo lo ancho (para que quepan en un móvil estrecho): el
    // nombre (abre "Ver ejercicio") y, debajo, músculo y equipo (✎ los cambia).
    // Después, lo justo para empezar (última vez y nota, si la hay) y las
    // series; la figura y los demás botones van al final.
    // Superserie: etiqueta arriba ("Superserie · 1.º con Remo", tocarla lleva
    // al otro); "Separar" va abajo, en el sitio de "Unir".
    const supersetLabel = superset
      ? el('div', { class: 'superset-label' },
          el('button', {
            class: 'superset-go', type: 'button', onclick: () => scrollToExercise(superset.partnerId)
          }, chainIcon(), el('span', { text: 'Superserie · ' + superset.order + '.º con ' + superset.partnerName })))
      : null;
    // Objetivo de la rutina ("Objetivo: 3 × 8–12") y, si toca, la propuesta
    // de subir peso (o una línea: "Cuando hagas 12 en todas…").
    const R = window.GymApp.routines;
    const targetLine = ex.target
      ? el('div', { class: 'target-line', text: 'Objetivo: ' + R.targetText(ex.target, timed ? 'time' : 'reps', Boolean(info && info.perSide)) })
      : null;
    const progressBox = !progression ? null : progression.kind === 'up'
      ? el('div', { class: 'progress-tip', role: 'status' },
          el('p', { class: 'progress-tip-text', text: '💪 ' + progression.text }),
          el('div', { class: 'progress-tip-actions' },
            el('button', {
              class: 'btn btn-primary', type: 'button',
              onclick: () => run(() => actions.onProgression(ex.id, true, progression.toKg))
            }, progression.upLabel.replace(/ (kg|lb)/, '\u00a0$1')),
            el('button', {
              class: 'btn btn-secondary', type: 'button',
              onclick: () => run(() => actions.onProgression(ex.id, false, progression.fromKg))
            }, progression.keepLabel.replace(/ (kg|lb)/, '\u00a0$1'))))
      : el('p', { class: 'progress-note', text: progression.text });
    return el('section', { class: 'card exercise' + (superset ? ' in-superset' : ''), 'data-ex-id': ex.id },
      supersetLabel,
      el('h3', { class: 'card-title exercise-name' },
        el('button', {
          class: 'title-link', type: 'button', 'aria-label': 'Ver ejercicio: ' + ex.name,
          onclick: () => run(() => actions.onOpenExercise(ex.name))
        }, ex.name, el('span', { class: 'title-link-arrow', 'aria-hidden': 'true', text: '›' }))),
      el('div', { class: 'exercise-tags' }, details.toggle, targetLine),
      details.editor,
      lastTime ? lastTimeShort(lastTime) : helpLine,
      note.line,
      progressBox,
      suggestHelp,
      ex.sets.length
        ? el('div', { class: 'set-row set-head' },
            el('span', { text: 'Serie' }),
            el('span', { text: (timed ? 'Seg' : 'Reps') + (info && info.perSide ? '/lado' : '') }),
            el('span', { text: ballast ? 'Lastre ' + U.get() : U.columnLabel() }), el('span'), el('span'))
        : null,
      rows,
      el('div', { class: 'exercise-main' },
        el('button', {
          class: 'btn btn-secondary add-set', type: 'button',
          onclick: () => run(() => actions.onAddSet(ex.id))
        }, '+ Añadir serie'),
        // Empieza el descanso sin marcar ninguna serie (abre el panel del tiempo).
        el('button', {
          class: 'btn btn-secondary rest-start', type: 'button', 'aria-label': 'Empezar descanso',
          onclick: () => actions.onStartRest(ex.exerciseId, ex.name)
        }, stopwatchIcon(), el('span', { text: 'Descanso' }))),
      // Lo que se usa menos: figura pequeña, foto, nota, unir y quitar.
      el('div', { class: 'exercise-foot' },
        details.figure,
        el('div', { class: 'exercise-foot-buttons' },
          photoSlot({ ex, actions, run }),
          note.button,
          // Unir con otro ejercicio en una superserie, o separarlos si ya lo está.
          superset
            ? el('button', {
                class: 'btn btn-secondary superset-split', type: 'button', 'aria-label': 'Separar la superserie',
                onclick: () => run(() => actions.onUnlink(ex.id))
              }, chainIcon(), el('span', { text: 'Separar' }))
            : el('button', {
                class: 'btn btn-secondary superset-start', type: 'button', 'aria-label': 'Unir en superserie',
                onclick: () => run(() => actions.onLink(ex.id, ex.name))
              }, chainIcon(), el('span', { text: 'Unir' })),
          removeButton(ex, actions, run)))
    );
  }

  // ---------- Tarjeta de un bloque de cardio ----------
  // Sin series: tiempo (minutos y segundos, a todo lo ancho) y, de dos en
  // dos, lo que se apunta en esa máquina, más calorías y pulso medio.
  // Cada casilla se guarda al terminar de escribir. Si el número es
  // imposible (p. ej. más de 300 min), pregunta "¿Seguro?" antes.
  // Sin cronómetro de descanso ni figura del cuerpo.
  function cardioCard({ ex, lastTime, info, actions, run, onDoneChanged }) {
    const machine = (info && info.cardio) || C.OTHER_MACHINE;
    const saved = { ...ex.cardio, time: (ex.cardio && ex.cardio.seconds) || 0 };

    // Guarda una casilla (field: "time" o un dato de C.CARDIO_FIELDS).
    // raw: lo escrito; show(valor): vuelve a escribir la casilla "limpia";
    // focus: la casilla a la que volver si se elige "Corregir".
    // Lo último que se está guardando (para que ✓ Hecho espere a la casilla
    // que se acaba de escribir).
    let pending = Promise.resolve();
    function save(field, raw, show, focus) {
      pending = saveNow(field, raw, show, focus);
      return pending;
    }
    async function saveNow(field, raw, show, focus) {
      const value = W.parseCardio(field, raw);
      const warning = W.cardioWarning(field, value);
      if (warning) {
        const ok = await ask({
          title: '¿Seguro?',
          message: warning,
          buttons: [
            { label: 'Sí, guardar', value: true, kind: 'primary' },
            { label: 'Corregir', value: false, focus: true }
          ]
        });
        if (!ok) {
          show(saved[field] || 0);
          focus.focus();
          if (focus.select) focus.select();
          return;
        }
      }
      const result = await run(() => actions.onUpdateCardio(ex.id, field, value));
      if (result !== undefined) {
        saved[field] = result;
        show(result);
        // Sin tiempo no puede estar hecho.
        if (field === 'time' && !result) setDone(false);
      }
    }

    // Tiempo: dos casillas, minutos y segundos (en el teclado de números
    // del móvil no hay ":"). 90 segundos se quedan en 1 min 30 s.
    const minInput = el('input', {
      type: 'text', inputmode: 'numeric', class: 'num-input', placeholder: '0',
      'aria-label': 'Minutos de ' + ex.name
    });
    const secInput = el('input', {
      type: 'text', inputmode: 'numeric', class: 'num-input', placeholder: '00',
      'aria-label': 'Segundos de ' + ex.name
    });
    const showTime = value => {
      const t = W.cardioDisplay('time', value);
      minInput.value = t.min;
      secInput.value = t.sec;
    };
    showTime(saved.time);
    [minInput, secInput].forEach(input => input.addEventListener('change', () =>
      save('time', { min: minInput.value, sec: secInput.value }, showTime, input)));

    const timeField = el('div', { class: 'cardio-field cardio-time' },
      el('span', { class: 'cardio-label', text: 'Tiempo' }),
      el('div', { class: 'cardio-time-inputs' },
        minInput, el('span', { class: 'cardio-unit', text: 'min' }),
        secInput, el('span', { class: 'cardio-unit', text: 's' })));

    // Las demás casillas: "Distancia (km)", "Nivel", "Pulso medio (ppm)"...
    const fields = C.cardioFields(machine).map(field => {
      const def = C.CARDIO_FIELDS[field];
      const unit = W.cardioUnit(field);
      const label = def.label + (unit ? ' (' + unit + ')' : '');
      const input = el('input', {
        type: 'text', inputmode: def.integer ? 'numeric' : 'decimal', class: 'num-input',
        placeholder: '—', 'aria-label': label + ' de ' + ex.name
      });
      const show = value => { input.value = W.cardioDisplay(field, value); };
      show(saved[field] || 0);
      input.addEventListener('change', () => save(field, input.value, show, input));
      return el('label', { class: 'cardio-field' }, el('span', { class: 'cardio-label', text: label }), input);
    });

    const lastLine = lastTimeLine(lastTime, 'Apunta al menos el tiempo y pulsa ✓ Hecho');
    const note = noteButtons(ex, info, actions, run);

    // ✓ Hecho: sin tiempo no se marca. No empieza el descanso.
    const doneBtn = el('button', {
      class: 'btn btn-block cardio-done-btn', type: 'button',
      onclick: async () => {
        if (document.activeElement && document.activeElement.classList.contains('num-input')) document.activeElement.blur();
        await pending;
        if (!card.classList.contains('is-done') && !saved.time) {
          await ask({
            title: 'Falta el tiempo',
            message: 'Apunta al menos el tiempo y después pulsa ✓ Hecho.',
            buttons: [{ label: 'Vale', value: true, kind: 'primary', focus: true }]
          });
          minInput.focus();
          return;
        }
        const done = await run(() => actions.onToggleCardioDone(ex.id));
        if (done !== undefined) setDone(done);
      }
    }, '✓ Hecho');
    function setDone(done) {
      ex.cardio.done = done;
      onDoneChanged();
      card.classList.toggle('is-done', done);
      doneBtn.setAttribute('aria-pressed', String(done));
      lastLine.showHelp(!done);
    }

    const card = el('section', { class: 'card exercise cardio-card' },
      el('div', { class: 'exercise-head' },
        // El nombre abre la pantalla "Ver ejercicio".
        el('h3', { class: 'card-title' },
          el('button', {
            class: 'title-link', type: 'button', 'aria-label': 'Ver ejercicio: ' + ex.name,
            onclick: () => run(() => actions.onOpenExercise(ex.name))
          }, ex.name, el('span', { class: 'title-link-arrow', 'aria-hidden': 'true', text: '›' })))
      ),
      ex.target ? el('div', { class: 'target-line', text: 'Objetivo: ' + window.GymApp.routines.targetText(ex.target, 'cardio') }) : null,
      lastLine,
      note.line,
      el('div', { class: 'cardio-grid' }, timeField, fields),
      doneBtn,
      el('div', { class: 'exercise-foot' },
        el('div', { class: 'exercise-foot-buttons cardio-foot-buttons' },
          photoSlot({ ex, actions, run }),
          note.button,
          removeButton(ex, actions, run)))
    );
    setDone(Boolean(ex.cardio && ex.cardio.done));
    return card;
  }

  // ---------- Foto de la máquina ----------

  // Fotos ya cargadas, por id de catálogo: la dirección para mostrarla
  // (o null si no tiene). Así, al redibujar el entreno (p. ej. al añadir una
  // serie) la foto sale al momento, sin parpadeos.
  const photoUrls = new Map();

  function rememberPhoto(catalogId, blob) {
    const old = photoUrls.get(catalogId);
    if (old) URL.revokeObjectURL(old);
    photoUrls.set(catalogId, blob ? URL.createObjectURL(blob) : null);
    return photoUrls.get(catalogId);
  }

  // Olvida las fotos ya cargadas (tras importar una copia, pueden ser otras).
  function forgetPhotos() {
    photoUrls.forEach(url => { if (url) URL.revokeObjectURL(url); });
    photoUrls.clear();
  }

  // Cuadradito de la foto en la tarjeta: la foto en pequeño (tocar = verla
  // en grande) o el botón "📷 Foto" para hacerla o elegirla de la galería.
  // wide: a lo ancho, como un botón más de la tarjeta de pesas (la miniatura
  // ocupa el sitio del botón "Foto").
  function photoSlot({ ex, actions, run }) {
    const slot = el('div', { class: 'photo-slot' });
    const catalogId = ex.exerciseId;

    function show(url) {
      if (url) {
        slot.replaceChildren(el('button', {
          class: 'photo-thumb', type: 'button', 'aria-label': 'Ver la foto de ' + ex.name,
          onclick: () => showPhoto(url, ex.name, { onChange: choosePhoto, onDelete: deletePhoto })
        }, el('img', { src: url, alt: '' })));
      } else {
        slot.replaceChildren(el('button', {
          class: 'btn btn-secondary', type: 'button', 'aria-label': 'Hacer o elegir una foto de ' + ex.name,
          onclick: choosePhoto
        }, cameraIcon(),
          el('span', { text: 'Foto' })));
      }
    }

    // Hacer o elegir una foto (nueva, o en lugar de la que había): primero
    // se pregunta si con la cámara o de la galería.
    async function choosePhoto() {
      const source = await ask({
        title: 'Foto de «' + ex.name + '»',
        buttons: [
          { label: '📷 Hacer foto', value: 'camera', kind: 'primary', focus: true },
          { label: '🖼️ Galería', value: 'gallery' },
          { label: 'Cancelar', value: null }
        ]
      });
      if (!source) return;
      const file = await window.GymApp.photo.pickImage(source);
      slot.replaceChildren(el('div', { class: 'photo-busy', text: 'Guardando…' }));
      const blob = await run(() => actions.onSavePhoto(catalogId, file));
      show(blob ? rememberPhoto(catalogId, blob) : photoUrls.get(catalogId) || null);
    }

    // Borrar la foto (la pregunta ya se ha hecho en la foto en grande).
    async function deletePhoto() {
      const done = await run(async () => { await actions.onDeletePhoto(catalogId); return true; });
      if (done) show(rememberPhoto(catalogId, null));
    }

    if (photoUrls.has(catalogId)) {
      show(photoUrls.get(catalogId));
    } else {
      // Hueco vacío mientras se busca la foto (casi instantáneo).
      slot.replaceChildren(el('div', { class: 'photo-busy' }));
      actions.onLoadPhoto(catalogId)
        .then(blob => show(rememberPhoto(catalogId, blob)))
        .catch(() => show(null));
    }
    return slot;
  }

  // Foto en grande, ocupando la pantalla, con "Cambiar foto", "Borrar foto"
  // y "Cerrar". Se cierra también tocando fuera de la foto o con el botón
  // "atrás" del móvil (que no sale del entreno).
  // onChange(): elegir otra foto. onDelete(): borrarla (aquí se pregunta antes).
  function showPhoto(url, title, { onChange, onDelete }) {
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      overlay.remove();
      window.removeEventListener('popstate', onBackKey);
      document.removeEventListener('keydown', onKey);
    }
    // "Atrás" del móvil: si hay una pregunta encima, se cierra solo la pregunta.
    function onBackKey() {
      if (closeDialog()) history.pushState({ photoViewer: true }, '');
      else close();
    }
    // Cerrar con el botón de la app: se quita también el paso añadido al historial.
    function closeAndBack() {
      close();
      history.back();
    }
    // Esc cierra la foto, salvo si hay una pregunta abierta encima (Esc es para ella).
    const onKey = event => {
      if (event.key === 'Escape' && !document.querySelector('.modal-backdrop')) closeAndBack();
    };

    // Cambiar: se cierra la foto en grande y se abre la cámara/galería; la
    // foto nueva sale en el cuadradito de la tarjeta.
    function change() {
      closeAndBack();
      onChange();
    }

    async function remove() {
      const choice = await ask({
        title: '¿Borrar la foto?',
        message: 'Se quitará la foto de «' + title + '» en todos los entrenos.',
        buttons: [
          { label: 'Borrar foto', value: 'delete', kind: 'danger' },
          { label: 'Cancelar', value: null, focus: true }
        ]
      });
      if (choice !== 'delete' || closed) return;
      closeAndBack();
      onDelete();
    }

    const overlay = el('div', {
      class: 'photo-viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Foto de ' + title,
      onclick: event => { if (event.target === overlay || event.target.tagName === 'FIGURE') closeAndBack(); }
    },
      el('h2', { class: 'photo-viewer-title', text: title }),
      el('figure', { class: 'photo-viewer-img' }, el('img', { src: url, alt: 'Foto de ' + title })),
      el('div', { class: 'photo-viewer-actions' },
        el('div', { class: 'photo-viewer-row' },
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: change }, 'Cambiar foto'),
          el('button', { class: 'btn btn-danger', type: 'button', onclick: remove }, 'Borrar foto')),
        el('button', { class: 'btn btn-primary btn-block photo-viewer-close', type: 'button', onclick: closeAndBack }, 'Cerrar'))
    );

    // El "atrás" del móvil cierra la foto: se añade un paso al historial
    // (sin cambiar la dirección, así la app no cambia de pantalla).
    history.pushState({ photoViewer: true }, '');
    window.addEventListener('popstate', onBackKey);
    document.addEventListener('keydown', onKey);
    document.body.append(overlay);
    overlay.querySelector('.photo-viewer-close').focus();
  }

  // show: cómo se escribe el número en la casilla (por defecto, tal cual con coma).
  function numberInput(value, mode, label, show = W.displayNumber, placeholder = '0') {
    return el('input', {
      type: 'text', inputmode: mode, class: 'num-input',
      value: show(value), placeholder, 'aria-label': label
    });
  }

  // ---------- Pantalla: ver ejercicio ----------
  // view: ver workouts.getExerciseView.
  // actions: onBack(), onAdd() (añadirlo al entreno del que se viene).
  function showExercise(view, actions) {
    const B = window.GymApp.body;
    const errorBox = el('p', { class: 'form-error', role: 'alert' });
    async function run(task) {
      errorBox.textContent = '';
      try { return await task(); } catch (err) { errorBox.textContent = err.message; }
    }

    const primary = view.muscle ? C.muscleText({ muscle: view.muscle, musclePart: view.part }) : '';
    const secondary = view.secondary.map(s => C.muscleText({ muscle: s.muscle, musclePart: s.part }));
    const hasGuide = view.tips.length > 0;

    // Músculos: figura (principal en rojo, secundarios en naranja claro, como
    // en las imágenes de los ejercicios; .exercise-muscles en styles.css) y en texto.
    const muscles = el('section', { class: 'exercise-block exercise-muscles' },
      el('h3', { class: 'block-title', text: 'Músculos' }),
      view.muscle
        ? [B.bodyFigure([{ muscle: view.muscle, part: view.part }],
            { planned: view.secondary, labels: ['Principal', 'Secundarios'] }),
           el('p', { class: 'summary-legend' },
             el('span', { class: 'legend-dot legend-on', 'aria-hidden': 'true' }), 'Principal',
             secondary.length ? [el('span', { class: 'legend-dot legend-planned', 'aria-hidden': 'true' }), 'Secundarios'] : null)]
        : null,
      el('p', { class: 'muscle-line' }, el('strong', { text: 'Principal: ' }), primary || 'sin elegir'),
      secondary.length || hasGuide
        ? el('p', { class: 'muscle-line' }, el('strong', { text: 'Secundarios: ' }),
            secondary.length ? secondary.join(', ') : 'ninguno destacado')
        : null
    );

    const equipment = view.equipmentText
      ? el('section', { class: 'exercise-block' },
          el('h3', { class: 'block-title', text: 'Equipo' }),
          el('p', { class: 'muscle-line', text: view.equipmentText }))
      : null;

    const tips = el('section', { class: 'exercise-block' },
      el('h3', { class: 'block-title', text: 'Técnica' }),
      hasGuide
        ? el('ol', { class: 'tips' }, view.tips.map(t => el('li', { text: t })))
        : el('p', { class: 'muscle-line dim', text: 'Todavía no hay consejos para este ejercicio.' })
    );

    // Máquina de cardio: en vez de músculos, equipo y técnica, lo que se apunta.
    const cardioInfo = view.cardio
      ? el('section', { class: 'exercise-block' },
          el('h3', { class: 'block-title', text: 'Qué se apunta' }),
          el('p', { class: 'muscle-line', text: view.cardioFieldsText + '.' }),
          el('p', { class: 'muscle-line dim', text: 'Solo el tiempo es obligatorio. Calorías y pulso, tal como los marca la máquina.' }))
      : null;

    screen('exercise:' + view.name,
      el('div', { class: 'detail-nav' },
        el('a', { class: 'back-link', href: '#/', onclick: event => { event.preventDefault(); actions.onBack(); } }, '‹ Volver')),
      el('h2', { class: 'screen-title', text: view.name }),
      exerciseVideo(view.media, view.name),
      view.cardio ? cardioInfo : muscles,
      view.cardio ? cardioProgressSection(view.progress) : progressSection(view.progress),
      view.cardio ? null : equipment,
      view.cardio ? null : tips,
      errorBox,
      view.inWorkout
        ? null
        : el('button', {
            class: 'btn btn-primary btn-block', type: 'button',
            onclick: () => run(() => actions.onAdd())
          }, '+ Añadir a este entreno')
    );
  }

  // ---------- Pantalla: Progreso ----------
  // list: ver workouts.progressList. Tocar uno abre su gráfica y sus récords.
  function showProgress({ list, weight }) {
    // El récord en una línea: "Récord: 72,5 kg × 10", "Más tiempo: 25 min".
    const recordText = ({ cardio, progress }) => {
      const r = progress.records;
      const side = progress.perSide ? ' por lado' : '';
      if (cardio) return 'Más tiempo: ' + W.secondsText(r.maxTime.seconds);
      if (progress.kind === 'time') return 'Récord: ' + W.secondsText(r.maxTime.seconds) + side;
      if (progress.byReps) return 'Récord: ' + r.maxReps.reps + ' reps' + side;
      return 'Récord: ' + U.format(r.maxWeight.kg) + ' × ' + r.maxWeight.reps + side;
    };
    const arrow = () => el('span', { class: 'weight-row-arrow', 'aria-hidden': 'true', text: '›' });
    const row = item => el('a', { class: 'card weight-row progress-row', href: '#/progreso/' + encodeURIComponent(item.name) },
      el('span', { class: 'progress-row-text' },
        el('span', { class: 'weight-row-text', text: item.name }),
        el('span', { class: 'card-sub', text: recordText(item) }),
        el('span', { class: 'card-sub', text: W.agoText(item.lastDate) + ' · ' + countText(item.days, 'entreno', 'entrenos') })),
      arrow());
    const rows = el('div', { class: 'progress-rows' });
    const search = el('input', { type: 'search', class: 'progress-search', placeholder: 'Buscar ejercicio', 'aria-label': 'Buscar ejercicio', autocomplete: 'off' });
    function update() {
      const typed = nameKey(search.value);
      const found = list.filter(item => nameKey(item.name).includes(typed));
      rows.replaceChildren(...(found.length ? found.map(row)
        : [el('p', { class: 'empty-hint', text: 'Ningún ejercicio con ese nombre.' })]));
    }
    search.addEventListener('input', update);
    if (list.length) update();
    screen('progress',
      el('h2', { class: 'screen-title', text: 'Progreso' }),
      el('a', { class: 'card weight-row', href: '#/peso' },
        el('span', { class: 'weight-row-text', text: weight ? 'Mi peso: ' + U.format(weight.kg) : 'Apunta tu peso' }), arrow()),
      el('a', { class: 'card weight-row', href: '#/entrenos' },
        el('span', { class: 'weight-row-text', text: 'Todos mis entrenos' }), arrow()),
      el('h3', { class: 'section-title progress-title', text: 'Tus ejercicios' }),
      list.length === 0
        ? el('p', { class: 'empty-hint', text: 'Aquí verás tus récords y tus gráficas. Apunta tu primer entreno para empezar.' })
        : el('div', {}, list.length > 8 ? search : null, rows));
  }

  // ---------- "Tu progreso" (en Ver ejercicio) ----------
  // progress: ver workouts.getExerciseView (null si nunca se ha hecho).

  // Un valor de la gráfica en texto: "100 kg", "220,5 lb" o "15 reps".
  // Por tiempo: "1 min 30 s"; por lado: "12 reps por lado".
  function progressValueText(progress, value) {
    const side = progress.perSide ? ' por lado' : '';
    if (progress.kind === 'time') return W.secondsText(value) + side;
    return progress.byReps ? value + ' reps' + side : U.format(value);
  }

  function progressSection(progress) {
    const points = progress ? progress.points : [];
    const block = el('section', { class: 'exercise-block' },
      el('h3', { class: 'block-title', text: 'Tu progreso' }));

    if (points.length === 0) {
      block.append(el('p', { class: 'muscle-line dim',
        text: 'Aún no has hecho este ejercicio. Apúntalo en un entreno y aquí verás tu progreso.' }));
      return block;
    }
    if (points.length === 1) {
      block.append(el('p', { class: 'muscle-line dim',
        text: 'Haz este ejercicio en un entreno más para ver la gráfica.' }));
    } else {
      const weightChart = () => progressChart({
        points,
        title: (progress.kind === 'time' ? 'Más tiempo por entreno (segundos)'
          : progress.byReps ? 'Repeticiones máximas por entreno'
          : 'Peso máximo por entreno (' + U.get() + ')') + (progress.perSide && progress.kind !== 'weight' ? ', por lado' : ''),
        // Valores en las unidades que se ven (kg o lb).
        shown: v => (progress.kind === 'weight' ? U.fromKg(v) : v),
        integer: progress.kind !== 'weight',
        text: v => progressValueText(progress, v)
      });
      const rm = progress.oneRm;
      if (rm && rm.points.length > 1) block.append(chartSwitch(weightChart, () => progressChart({
        points: rm.points,
        title: '1RM estimado por entreno (' + U.get() + ')',
        shown: v => Math.round(U.fromKg(v)),
        text: oneRmText,
        integer: true
      })));
      else block.append(weightChart());
    }
    block.append(recordCards(progress));
    if (progress.oneRm) {
      block.append(el('p', { class: 'muscle-line dim one-rm-note',
        text: 'El 1RM es lo que podrías levantar una sola vez, calculado con tus series de 1 a 12 repeticiones. Es una estimación: no intentes levantarlo sin ayuda.' }));
    }
    return block;
  }

  // 1RM en texto, redondeado (es un cálculo aproximado): "93 kg", "205 lb".
  function oneRmText(kg) {
    return Math.round(U.fromKg(kg)) + ' ' + U.get();
  }

  // Dos botones encima de la gráfica: "Peso máximo" (al entrar) y
  // "1RM estimado". Cambiar de botón cambia solo la gráfica.
  function chartSwitch(weightChart, oneRmChart) {
    const box = el('div', { class: 'chart-switch' });
    let chart = weightChart();
    const buttons = [['Peso máximo', weightChart], ['1RM estimado', oneRmChart]].map(([text, make], i) =>
      el('button', {
        class: 'segmented-btn' + (i === 0 ? ' is-on' : ''), type: 'button', 'aria-pressed': String(i === 0),
        onclick: () => {
          buttons.forEach((b, j) => {
            b.classList.toggle('is-on', j === i);
            b.setAttribute('aria-pressed', String(j === i));
          });
          const next = make();
          chart.replaceWith(next);
          chart = next;
        }
      }, text));
    box.append(el('div', { class: 'segmented chart-tabs', role: 'group', 'aria-label': 'Qué enseña la gráfica' }, buttons), chart);
    return box;
  }

  // Récords: peso máximo y mejor serie; en peso corporal, más repeticiones
  // y más lastre (si se ha usado); por tiempo, más tiempo.
  function recordCards(progress) {
    const r = progress.records;
    const card = recordCard;
    const side = progress.perSide ? ' por lado' : '';
    const setText = rec => U.format(rec.kg) + ' × ' + rec.reps + side;
    if (progress.kind === 'time') {
      return el('div', { class: 'record-cards' },
        card('Más tiempo', W.secondsText(r.maxTime.seconds) + side, r.maxTime.date));
    }
    return el('div', { class: 'record-cards' },
      progress.byReps
        ? [card('Más repeticiones', r.maxReps.reps + ' reps' + side, r.maxReps.date),
           r.maxBallast ? card('Más lastre', U.format(r.maxBallast.kg), r.maxBallast.date) : null]
        : [card('Peso máximo', U.format(r.maxWeight.kg), r.maxWeight.date),
           card('Mejor serie', setText(r.bestSet), r.bestSet.date),
           progress.oneRm ? oneRmCard(progress.oneRm.record, side) : null]);
  }

  // Tarjeta "1RM estimado" a todo lo ancho: "93 kg  con 70 kg × 10".
  // side: " por lado" en los ejercicios por lado.
  function oneRmCard(rec, side = '') {
    return el('div', { class: 'record-card record-card-wide' },
      el('span', { class: 'record-label', text: '1RM estimado' }),
      el('span', { class: 'record-value-line' },
        el('strong', { class: 'record-value', text: oneRmText(rec.value) }),
        el('span', { class: 'record-from', text: 'con ' + U.format(rec.kg) + ' × ' + rec.reps + side })),
      el('span', { class: 'record-date', text: W.shortDate(rec.date) }));
  }

  // "Tu progreso" de una máquina de cardio: minutos por día (total de la
  // máquina ese día) y, si se apunta, distancia por día; récords Más
  // tiempo y Más distancia.
  function cardioProgressSection(progress) {
    const points = progress ? progress.points : [];
    const block = el('section', { class: 'exercise-block' },
      el('h3', { class: 'block-title', text: 'Tu progreso' }));
    if (points.length === 0) {
      block.append(el('p', { class: 'muscle-line dim',
        text: 'Aún no has usado esta máquina. Apunta el tiempo en un entreno y aquí verás tu progreso.' }));
      return block;
    }
    if (points.length === 1) {
      block.append(el('p', { class: 'muscle-line dim',
        text: 'Usa esta máquina en un entreno más para ver la gráfica.' }));
    } else {
      block.append(progressChart({
        points, title: 'Minutos por día',
        shown: v => Math.round(v / 6) / 10,
        text: v => W.cardioValueText('time', v)
      }));
    }
    if (progress.distancePoints.length > 1) {
      block.append(progressChart({
        points: progress.distancePoints, title: 'Distancia por día (' + U.distanceUnit() + ')',
        shown: v => U.fromKm(v),
        text: v => W.cardioValueText('distance', v)
      }));
    }
    const r = progress.records;
    block.append(el('div', { class: 'record-cards' },
      recordCard('Más tiempo', W.cardioValueText('time', r.maxTime.seconds), r.maxTime.date),
      r.maxDistance ? recordCard('Más distancia', W.cardioValueText('distance', r.maxDistance.distance), r.maxDistance.date) : null));
    return block;
  }

  function recordCard(label, value, date) {
    return el('div', { class: 'record-card' },
      el('span', { class: 'record-label', text: label }),
      el('strong', { class: 'record-value', text: value }),
      el('span', { class: 'record-date', text: W.shortDate(date) }));
  }

  // Marcas de un eje con números redondos (1, 2, 2,5 o 5 × 10ⁿ).
  // integer: solo números enteros (sin 92,5).
  function niceTicks(min, max, integer = false) {
    if (min === max) { min = Math.max(0, min - 1); max = max + 1; }
    const rough = (max - min) / 3;
    const mag = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map(f => f * mag)
      .find(s => s >= rough && (!integer || Number.isInteger(s))) || 1;
    const from = Math.floor(min / step) * step;
    const to = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = from; v <= to + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
    return ticks;
  }

  // Gráfica de líneas (SVG dibujado aquí: sin internet). Colores con las
  // variables del tema, así sigue el oscuro / claro. Tocar un punto
  // enseña su fecha y valor debajo.
  // points: [{ date, value }] (lo guardado); shown(value): número del eje
  // (kg o lb, minutos...); text(value): el valor en texto ("100 kg", "25 min").
  // integer: eje vertical solo con números enteros.
  // goal: valor (en las unidades del eje) de una línea de objetivo a trazos,
  // con su texto goalText. best: false = sin el valor encima del punto más alto.
  function progressChart({ points, title, shown, text, integer = false, goal = null, goalText = '', best: showBest = true }) {
    const NS = 'http://www.w3.org/2000/svg';
    const svgEl = (tag, attrs) => {
      const node = document.createElementNS(NS, tag);
      Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
      return node;
    };
    const pts = points.map(p => ({ ...p, y: shown(p.value), t: Date.parse(p.date) }));

    const Wd = 320, Ht = 190, left = 46, right = 14, top = 26, bottom = 30;
    const ys = pts.map(p => p.y).concat(goal == null ? [] : [goal]);
    const ticks = niceTicks(Math.min(...ys), Math.max(...ys), integer);
    const yMin = ticks[0], yMax = ticks[ticks.length - 1];
    const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    const x = t => left + (t - t0) / (t1 - t0) * (Wd - left - right);
    const y = v => top + (yMax - v) / (yMax - yMin) * (Ht - top - bottom);

    const svg = svgEl('svg', { viewBox: `0 0 ${Wd} ${Ht}`, class: 'progress-chart', role: 'img' });
    ticks.forEach(v => {
      svg.append(svgEl('line', { x1: left, x2: Wd - right, y1: y(v), y2: y(v), class: 'chart-grid' }));
      const label = svgEl('text', { x: left - 6, y: y(v) + 5, 'text-anchor': 'end', class: 'chart-text' });
      label.textContent = String(v).replace('.', ',');
      svg.append(label);
    });
    [[pts[0], 'start'], [pts[pts.length - 1], 'end']].forEach(([p, anchor]) => {
      const label = svgEl('text', { x: x(p.t), y: Ht - 7, 'text-anchor': anchor, class: 'chart-text' });
      label.textContent = W.shortDate(p.date);
      svg.append(label);
    });
    if (goal != null) {
      svg.append(svgEl('line', { x1: left, x2: Wd - right, y1: y(goal), y2: y(goal), class: 'chart-goal' }));
      const label = svgEl('text', { x: Wd - right, y: y(goal) - 5, 'text-anchor': 'end', class: 'chart-text chart-goal-text' });
      label.textContent = goalText;
      svg.append(label);
    }
    svg.append(svgEl('polyline', {
      points: pts.map(p => x(p.t) + ',' + y(p.y)).join(' '), class: 'chart-line'
    }));

    // El punto más alto (el primero, si se repite) lleva su valor encima.
    const best = pts.reduce((a, b) => (b.y > a.y ? b : a));
    const bestLabel = svgEl('text', {
      x: Math.min(Math.max(x(best.t), left + 28), Wd - right - 22), y: y(best.y) - 11,
      'text-anchor': 'middle', class: 'chart-text chart-best'
    });
    bestLabel.textContent = text(best.value);
    if (showBest) svg.append(bestLabel);

    const readout = el('p', { class: 'chart-readout', 'aria-live': 'polite' });
    const marks = [];
    function select(i) {
      const p = pts[i];
      marks.forEach((m, j) => m.classList.toggle('chart-dot-on', j === i));
      readout.textContent = (i === pts.length - 1 ? 'Último: ' : '') +
        W.shortDate(p.date) + ' · ' + text(p.value);
    }
    pts.forEach((p, i) => {
      const dot = svgEl('circle', { cx: x(p.t), cy: y(p.y), r: 4.5, class: 'chart-dot' });
      // Zona de toque más grande que el punto.
      const hit = svgEl('circle', { cx: x(p.t), cy: y(p.y), r: 16, class: 'chart-hit' });
      hit.addEventListener('click', () => select(i));
      marks.push(dot);
      svg.append(dot, hit);
    });
    svg.setAttribute('aria-label', 'Gráfica: ' + pts.length + ' entrenos, de ' +
      text(pts[0].value) + ' a ' + text(pts[pts.length - 1].value));
    select(pts.length - 1);

    return el('div', { class: 'progress-chart-box' },
      el('p', { class: 'chart-title', text: title }), svg, readout);
  }

  // Vídeo de arriba de "Ver ejercicio" (en bucle y sin sonido), si el
  // ejercicio tiene uno en guide.js. Si no, nada: arriba queda la figura.
  function exerciseVideo(media, name) {
    if (media && media.type === 'images') return exerciseMove(media, name);
    if (!media || media.type !== 'video') return null;
    const video = el('video', {
      src: media.src, class: 'exercise-video', 'aria-label': 'Vídeo: ' + name,
      muted: '', loop: '', autoplay: '', playsinline: ''
    });
    video.muted = true;   // sin sonido, para que el móvil deje reproducirlo solo
    return el('div', { class: 'exercise-media' }, video);
  }

  // Sin vídeo: imagen inicial y final que se alternan con un fundido, en
  // bucle (el fundido lo hace styles.css: .move-end). Empieza cuando han
  // cargado las dos. Con "reducir movimiento" en el móvil: solo la final,
  // sin fundido ni botón.
  function exerciseMove(media, name) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = el('img', { src: media.start, class: 'move-img', alt: name + ': posición inicial' });
    const end = el('img', { src: media.end, class: 'move-img move-end', alt: name + ': posición final' });
    const box = el('div', { class: 'exercise-move' }, still ? null : start, end);
    if (still) {
      box.classList.add('is-still');
      return el('div', { class: 'exercise-move-wrap' }, box);
    }
    // Las dos cargadas (o falladas): empieza la animación.
    let pending = 2;
    const done = () => { pending -= 1; if (pending === 0) box.classList.add('is-ready'); };
    [start, end].forEach(img => {
      if (img.complete) done();
      else { img.addEventListener('load', done); img.addEventListener('error', done); }
    });
    const pause = el('button', {
      class: 'btn btn-secondary move-pause', type: 'button',
      onclick: () => {
        const paused = box.classList.toggle('is-paused');
        pause.textContent = paused ? '▶ Seguir' : '⏸ Pausar';
      }
    }, '⏸ Pausar');
    return el('div', { class: 'exercise-move-wrap' }, box, pause);
  }

  // ---------- Pantalla: ajustes ----------
  // info: { version, healthNotice, backup, profile, theme } (backup: ver
  //   backup.backupStatus; theme: "dark", "light" o "auto").
  // actions: onBack, onSaveProfile(field, raw), onSetUnits(units),
  //   onSetTheme(theme), onSetRest(key, value, { redraw }) → ajustes del descanso,
  //   onTestNotification,
  //   onExport, onImport, onDeleteAll, onFeedback, onWelcome.
  //   info.rest: ajustes del descanso; info.restLimits: { min, max, step };
  //   info.notifyPermission: "granted", "denied", "default" o "unsupported".
  function showSettings(info, actions) {
    const P = window.GymApp.profile;

    // ---- Perfil: cada casilla se guarda sola al terminar de escribir ----
    const profileError = el('p', { class: 'form-error settings-error', role: 'alert' });
    const shownValue = {
      name: p => p.name,
      bodyWeight: p => P.bodyWeightText(p),
      height: p => P.heightText(p)
    };

    // Fila con casilla: etiqueta a la izquierda; casilla (y unidad) a la derecha.
    function field({ label, key, suffix, inputmode, placeholder, maxlength }) {
      const input = el('input', {
        class: 'settings-input' + (key === 'name' ? ' settings-input-wide' : ''),
        type: 'text', inputmode, placeholder, autocomplete: 'off', 'aria-label': label,
        value: shownValue[key](info.profile),
        ...(maxlength ? { maxlength } : {})
      });
      let saved = input.value;
      // "change" salta al salir de la casilla (o al pulsar Intro).
      input.addEventListener('change', async () => {
        try {
          const p = await actions.onSaveProfile(key, input.value);
          saved = input.value = shownValue[key](p);
          profileError.textContent = '';
          showToast('Guardado');
        } catch (err) {
          // No se guarda: la casilla vuelve a lo que había y sale el aviso.
          input.value = saved;
          profileError.textContent = err.message;
        }
      });
      input.addEventListener('keydown', event => { if (event.key === 'Enter') input.blur(); });
      return el('label', { class: 'settings-row settings-field' },
        el('span', { class: 'settings-row-label', text: label }),
        el('span', { class: 'settings-input-wrap' },
          input,
          suffix ? el('span', { class: 'settings-input-suffix', text: suffix }) : null));
    }

    // Fila de un grupo: título, texto pequeño debajo y "›" si lleva a algo.
    // Con href es un enlace; con onclick, un botón; sin nada, solo texto
    // (value sale a la derecha, p. ej. la versión).
    // warn: el valor sale en color de aviso; danger: el título sale en rojo.
    function row({ label, sub, value, warn, danger, href, onclick }) {
      const content = [
        el('span', { class: 'settings-row-text' },
          el('span', { class: 'settings-row-label' + (danger ? ' danger' : ''), text: label }),
          sub ? el('span', { class: 'settings-row-sub', text: sub }) : null),
        value ? el('span', { class: 'settings-row-value' + (warn ? ' warn' : ''), text: value }) : null,
        href || onclick ? el('span', { class: 'settings-row-arrow', 'aria-hidden': 'true', text: '›' }) : null
      ];
      if (href) return el('a', { class: 'settings-row', href }, content);
      if (onclick) return el('button', { class: 'settings-row', type: 'button', onclick }, content);
      return el('div', { class: 'settings-row' }, content);
    }

    // Fila con botones juntos, uno encendido (kg / lb; oscuro / claro...).
    // options: [{ value, text, label }] (label: nombre completo para lectores
    // de pantalla). wide: los botones van debajo, a todo lo ancho.
    function choiceRow({ label, sub, options, current, onPick, wide = false }) {
      const buttons = options.map(o => el('button', {
        class: 'segmented-btn' + (o.value === current ? ' is-on' : ''), type: 'button',
        'aria-pressed': String(o.value === current), 'aria-label': o.label || o.text,
        onclick: () => { if (o.value !== current) onPick(o.value); }
      }, o.text));
      return el('div', { class: 'settings-row settings-choice' + (wide ? ' settings-choice-wide' : '') },
        el('span', { class: 'settings-row-text' },
          el('span', { class: 'settings-row-label', text: label }),
          sub ? el('span', { class: 'settings-row-sub', text: sub }) : null),
        el('span', { class: 'segmented', role: 'group', 'aria-label': label }, buttons));
    }

    function unitsRow() {
      return choiceRow({
        label: 'Unidades de peso', sub: 'Tus datos no cambian al pasar de una a otra',
        options: [{ value: 'kg', text: 'kg', label: 'Kilos' }, { value: 'lb', text: 'lb', label: 'Libras' }],
        current: info.profile.units, onPick: actions.onSetUnits
      });
    }

    function themeRow() {
      return choiceRow({
        label: 'Tema', sub: 'Automático: igual que tu móvil', wide: true,
        options: [
          { value: 'dark', text: 'Oscuro' },
          { value: 'light', text: 'Claro' },
          { value: 'auto', text: 'Automático' }
        ],
        current: info.theme, onPick: actions.onSetTheme
      });
    }

    // ---- Descanso ----
    // Tiempo por defecto: [−15] 1:30 [+15]. Cada toque se guarda (sin redibujar).
    function restTimeRow() {
      const { min, max, step } = info.restLimits;
      let value = info.rest.restSeconds;
      const time = el('span', { class: 'settings-stepper-value', 'aria-live': 'polite' });
      const minus = el('button', {
        class: 'rest-btn', type: 'button', 'aria-label': 'Restar 15 segundos', onclick: () => change(-step)
      }, '−15');
      const plus = el('button', {
        class: 'rest-btn', type: 'button', 'aria-label': 'Sumar 15 segundos', onclick: () => change(step)
      }, '+15');
      function paint() {
        time.textContent = clockText(value);
        minus.disabled = value <= min;
        plus.disabled = value >= max;
      }
      async function change(delta) {
        const next = Math.min(max, Math.max(min, value + delta));
        if (next === value) return;
        value = next;
        paint();
        const saved = await actions.onSetRest('restSeconds', value);
        value = saved.restSeconds;
        paint();
        showToast('Guardado');
      }
      paint();
      return el('div', { class: 'settings-row settings-choice' },
        el('span', { class: 'settings-row-text' },
          el('span', { class: 'settings-row-label', text: 'Tiempo de descanso' }),
          el('span', { class: 'settings-row-sub', text: 'Para ejercicios sin tiempo guardado' })),
        el('span', { class: 'settings-stepper', role: 'group', 'aria-label': 'Tiempo de descanso' }, minus, time, plus));
    }

    // Texto pequeño de "Aviso al terminar", según el permiso del móvil.
    const NOTICE_SUB = {
      granted: 'Notificación del móvil',
      default: 'Notificación del móvil; al activarlo pedirá permiso',
      denied: 'Bloqueado en el móvil: toca «Probar aviso» para ver cómo permitirlo',
      unsupported: 'Solo funciona en la app instalada'
    };

    // Fila Sí / No de un ajuste del descanso.
    function restYesNo(key, label, sub) {
      return choiceRow({
        label, sub,
        options: [{ value: true, text: 'Sí' }, { value: false, text: 'No' }],
        current: info.rest[key], onPick: value => actions.onSetRest(key, value, { redraw: true })
      });
    }

    // ---- Progresión: Sí / No y cuánto subir con cada equipo ----
    function progressionRows() {
      const p = info.progression;
      const unit = info.profile.units;
      const rows = [choiceRow({
        label: 'Proponer subir peso',
        sub: 'En tus rutinas, al llegar al máximo de repeticiones. Nunca más del 10 % del peso que usas',
        options: [{ value: true, text: 'Sí' }, { value: false, text: 'No' }],
        current: p.enabled, onPick: value => actions.onSetProgression({ enabled: value }, { redraw: true })
      })];
      if (!p.enabled) return rows;
      const max = unit === 'lb' ? 20 : 10;
      ['barbell', 'dumbbell', 'machine', 'cable'].forEach(eq => {
        let value = p[unit][eq];
        const shown = el('span', { class: 'settings-stepper-value step-value', 'aria-live': 'polite' });
        const minus = el('button', { class: 'rest-btn', type: 'button', 'aria-label': 'Menos', onclick: () => change(-0.5) }, '−');
        const plus = el('button', { class: 'rest-btn', type: 'button', 'aria-label': 'Más', onclick: () => change(0.5) }, '+');
        const paint = () => {
          shown.textContent = String(value).replace('.', ',') + ' ' + unit;
          minus.disabled = value <= 0.5;
          plus.disabled = value >= max;
        };
        async function change(delta) {
          const next = Math.min(max, Math.max(0.5, value + delta));
          if (next === value) return;
          value = next;
          paint();
          await actions.onSetProgression({ unit, equipment: eq, value });
          showToast('Guardado');
        }
        paint();
        rows.push(el('div', { class: 'settings-row settings-choice step-row' },
          el('span', { class: 'settings-row-text' },
            el('span', { class: 'settings-row-label', text: C.equipmentLabel(eq) })),
          el('span', { class: 'settings-stepper', role: 'group', 'aria-label': 'Subida con ' + C.equipmentLabel(eq) }, minus, shown, plus)));
      });
      return rows;
    }

    function group(title, ...rows) {
      return el('section', { class: 'settings-group' },
        el('h3', { class: 'section-title', text: title }),
        el('div', { class: 'settings-card' }, rows));
    }

    screen('settings',
      el('a', { class: 'back-link', href: '#/', onclick: event => { event.preventDefault(); actions.onBack(); } }, '‹ Volver'),
      el('h2', { class: 'screen-title', text: 'Ajustes' }),
      group('Perfil',
        field({ label: 'Nombre', key: 'name', placeholder: 'Tu nombre', maxlength: '40' }),
        // El peso corporal se apunta en "Mi peso" (con su gráfica y objetivo).
        row({
          label: 'Peso corporal', sub: 'Apúntalo y mira cómo cambia', onclick: actions.onWeight,
          value: info.profile.bodyWeightKg ? U.format(info.profile.bodyWeightKg) : 'Apuntar'
        }),
        field({ label: 'Altura', key: 'height', suffix: 'cm', inputmode: 'numeric', placeholder: '0' }),
        unitsRow()),
      profileError,
      group('Apariencia', themeRow()),
      group('Descanso',
        restTimeRow(),
        restYesNo('restAuto', 'Empezar al marcar una serie', 'Al tocar ✓, el descanso empieza solo'),
        restYesNo('restSound', 'Sonido al terminar', 'Tres pitidos cortos al acabar el descanso'),
        restYesNo('restNotify', 'Aviso al terminar', NOTICE_SUB[info.notifyPermission]),
        restYesNo('restWakeLock', 'Pantalla encendida', 'Mientras cuenta, el móvil no se bloquea solo'),
        row({ label: 'Probar aviso', sub: 'Muestra el aviso del final para comprobar que llega', onclick: actions.onTestNotification })),
      group('Rutinas y progresión',
        row({ label: 'Mis rutinas', sub: 'Qué entrenas cada día de la semana', onclick: actions.onRoutines }),
        progressionRows()),
      group('Copia de seguridad',
        row({
          label: 'Última copia',
          sub: info.backup.overdue ? 'Conviene hacer una cada 2 semanas' : null,
          value: info.backup.lastText || 'Nunca',
          warn: info.backup.overdue
        }),
        row({ label: 'Exportar copia', sub: 'Guarda todos tus entrenos en un archivo', onclick: actions.onExport }),
        row({ label: 'Importar copia', sub: 'Recupera tus datos desde un archivo', onclick: actions.onImport })),
      group('Tus datos',
        row({
          label: 'Borrar todos los datos', sub: 'Entrenos, ejercicios, fotos y perfil de este móvil',
          danger: true, onclick: actions.onDeleteAll
        })),
      group('Ayuda',
        row({ label: 'Cómo se usa', sub: 'Explicado paso a paso', onclick: actions.onHelp }),
        row({ label: 'Enviar opinión', sub: 'Cuéntanos ideas o fallos por correo', onclick: actions.onFeedback }),
        row({ label: 'Ver la bienvenida otra vez', sub: 'Las 3 pantallas del principio', onclick: actions.onWelcome })),
      group('Acerca de',
        row({ label: 'Versión', value: info.version }),
        row({ label: 'Política de privacidad', sub: 'Tus datos se guardan solo en este móvil', href: 'privacidad.html' }),
        row({ label: 'Créditos', sub: 'Origen y licencia de los dibujos', href: 'creditos.html' }),
        el('div', { class: 'settings-note' },
          el('strong', { text: 'Aviso de salud. ' }), info.healthNotice))
    );
  }

  // ---------- Pantalla "Cómo se usa" ----------
  // topics: [{ title, steps }] (ver help.js). Cada tema se abre y se cierra
  // tocándolo; dentro, sus pasos numerados. actions: onBack().
  function showHelp(topics, actions) {
    screen('help',
      el('a', { class: 'back-link', href: '#/', onclick: event => { event.preventDefault(); actions.onBack(); } }, '‹ Volver'),
      el('h2', { class: 'screen-title', text: 'Cómo se usa' }),
      el('p', { class: 'help-intro', text: 'Toca un tema para ver sus pasos.' }),
      el('div', { class: 'help-topics' },
        topics.map((topic, i) => el('details', { class: 'help-topic' },
          el('summary', { class: 'help-head' },
            el('span', { class: 'help-num', text: String(i + 1) }),
            el('span', { class: 'help-title', text: topic.title })),
          el('ol', { class: 'help-steps' }, topic.steps.map(step => el('li', { text: step })))))));
  }

  // ---------- Bienvenida (3 pantallas, encima de todo) ----------
  // healthNotice: texto del aviso de salud (va en la última pantalla).
  // Devuelve una promesa que se cumple al tocar "Empezar" o "Saltar".
  function showWelcome({ healthNotice }) {
    // Los mismos dibujos de los botones de arriba (Ajustes y "?"), en
    // pequeño dentro del texto.
    const topIcon = (selector, fallback) => {
      const svg = document.querySelector(selector);
      if (!svg) return fallback;
      const copy = svg.cloneNode(true);
      copy.setAttribute('class', 'inline-icon');
      return copy;
    };
    const ICON = '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" '
      + 'stroke-linecap="round" aria-hidden="true">'
      + [18, 31, 43, 57, 69, 82].map(c => '<path d="M50 12 C' + c + ' 34 ' + c + ' 66 50 88"/>').join('')
      + '</svg>';
    const pages = [
      {
        title: 'Bienvenido a Fibra a Fibra',
        body: [el('p', { class: 'welcome-text', text: 'Apunta tus entrenos de gimnasio y mira cómo progresas, serie a serie.' })]
      },
      {
        title: 'Cómo funciona',
        body: [el('ol', { class: 'welcome-steps' },
          el('li', {}, el('strong', { text: 'Elige qué entrenas hoy. ' }), 'En la portada, toca una división: Empuje, Piernas, Tren superior…'),
          el('li', {}, el('strong', { text: 'Añade ejercicios. ' }), 'Cada músculo trae ejercicios recomendados; toca uno para añadirlo.'),
          el('li', {}, el('strong', { text: 'Apunta tus series. ' }), 'Repeticiones y peso. La próxima vez verás lo que hiciste la última vez.'))]
      },
      {
        title: 'Tus datos, en tu móvil',
        body: [
          el('p', { class: 'welcome-text' }, 'Sin cuentas ni contraseñas: todo se guarda solo en este móvil. '
            + 'Haz una copia de seguridad de vez en cuando en Ajustes (', topIcon('a[href="#/ajustes"] svg', '⚙'), ' arriba a la derecha).'),
          el('p', { class: 'welcome-text' }, 'Puedes ver la ayuda cuando quieras con el botón ',
            topIcon('.help-btn svg', '?'), ' (arriba a la derecha).'),
          el('div', { class: 'settings-note welcome-note' }, el('strong', { text: 'Aviso de salud. ' }), healthNotice)
        ]
      }
    ];

    return new Promise(resolve => {
      let index = 0;
      const previous = document.activeElement;
      const onKey = event => {
        if (event.key === 'ArrowRight' && index < pages.length - 1) go(index + 1);
        if (event.key === 'ArrowLeft' && index > 0) go(index - 1);
      };
      function finish() {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        document.body.classList.remove('no-scroll');
        if (previous && previous.focus) previous.focus();
        resolve();
      }

      const content = el('div', { class: 'welcome-content', 'aria-live': 'polite' });
      const dots = el('div', { class: 'welcome-dots', 'aria-hidden': 'true' },
        pages.map(() => el('span', { class: 'welcome-dot' })));
      const skipBtn = el('button', { class: 'text-btn welcome-skip', type: 'button', onclick: finish }, 'Saltar');
      const backBtn = el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => go(index - 1) }, 'Atrás');
      const nextBtn = el('button', {
        class: 'btn btn-primary', type: 'button',
        onclick: () => (index < pages.length - 1 ? go(index + 1) : finish())
      });

      function go(i) {
        index = i;
        const page = pages[i];
        content.replaceChildren(
          ...(i === 0 ? [el('div', { class: 'welcome-icon' })] : []),
          el('h2', { class: 'welcome-title', id: 'welcome-title', text: page.title }),
          ...page.body);
        if (i === 0) content.firstChild.innerHTML = ICON;
        [...dots.children].forEach((dot, n) => dot.classList.toggle('is-on', n === i));
        skipBtn.style.visibility = i < pages.length - 1 ? 'visible' : 'hidden';
        backBtn.style.visibility = i > 0 ? 'visible' : 'hidden';
        nextBtn.textContent = i < pages.length - 1 ? 'Siguiente' : 'Empezar';
        nextBtn.focus();
      }

      // Deslizar el dedo a izquierda o derecha también cambia de pantalla.
      let touchX = null;
      const overlay = el('div', {
        class: 'welcome', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'welcome-title',
        ontouchstart: event => { touchX = event.touches[0].clientX; },
        ontouchend: event => {
          if (touchX === null) return;
          const dx = event.changedTouches[0].clientX - touchX;
          touchX = null;
          if (dx < -50 && index < pages.length - 1) go(index + 1);
          if (dx > 50 && index > 0) go(index - 1);
        }
      },
        el('div', { class: 'welcome-inner' },
          el('div', { class: 'welcome-top' }, skipBtn),
          content,
          dots,
          el('div', { class: 'welcome-actions' }, backBtn, nextBtn)));

      document.body.append(overlay);
      document.body.classList.add('no-scroll');
      document.addEventListener('keydown', onKey);
      go(0);
    });
  }

  // ---------- Pantalla: Mi peso ----------
  // view: ver profile.weightView. actions: onBack(), onAdd(raw, date) (devuelve
  // true si lo ha apuntado), onDelete(date, texto), onGoal(raw).
  function showWeight(view, actions) {
    const { list, latest, goalKg, changeText, goalText } = view;
    const errorBox = el('p', { class: 'form-error', role: 'alert' });
    async function run(task) {
      errorBox.textContent = '';
      try { return await task(); } catch (err) { errorBox.textContent = err.message; }
    }

    // Apuntar: peso y fecha (hoy, o un día anterior).
    const today = W.todayISO();
    const weightInput = el('input', {
      type: 'text', inputmode: 'decimal', class: 'weight-input', id: 'f-weight',
      placeholder: latest ? U.display(latest.kg) : '0', autocomplete: 'off'
    });
    const dateInput = el('input', { type: 'date', class: 'weight-date', value: today, max: today, 'aria-label': 'Fecha' });
    const form = el('form', {
      class: 'card weight-form',
      onsubmit: event => {
        event.preventDefault();
        run(async () => { if (await actions.onAdd(weightInput.value, dateInput.value)) weightInput.value = ''; });
      }
    },
      el('label', { class: 'field', for: 'f-weight' }, el('span', { text: 'Apunta tu peso (' + U.get() + ')' })),
      el('div', { class: 'weight-inputs' }, weightInput, dateInput),
      el('button', { class: 'btn btn-primary btn-block', type: 'submit' }, 'Apuntar'));

    // Gráfica (con 2 pesos o más) y el resumen en palabras.
    const chartBox = list.length >= 2
      ? progressChart({
          points: list.map(x => ({ date: x.date, value: x.kg })),
          title: 'Tu peso (' + U.get() + ')',
          shown: v => U.fromKg(v), text: v => U.format(v), best: false,
          goal: goalKg ? U.fromKg(goalKg) : null, goalText: goalKg ? 'Objetivo ' + U.format(goalKg) : ''
        })
      : el('p', { class: 'muscle-line dim', text: list.length
          ? 'Apunta tu peso otro día para ver la gráfica.'
          : 'Aún no has apuntado tu peso. Pésate cuando quieras: no hace falta todos los días.' });
    const summary = [changeText, goalText].filter(Boolean);

    // Objetivo (opcional): casilla + Guardar, y Quitar si hay.
    const goalInput = el('input', {
      type: 'text', inputmode: 'decimal', class: 'weight-input', id: 'f-goal',
      value: goalKg ? U.display(goalKg) : '', placeholder: '0', autocomplete: 'off'
    });
    goalInput.value = goalKg ? U.display(goalKg) : '';   // el objetivo actual, si hay
    const goalForm = el('form', {
      class: 'goal-form', onsubmit: event => { event.preventDefault(); run(() => actions.onGoal(goalInput.value)); }
    },
      el('label', { class: 'field', for: 'f-goal' }, el('span', { text: goalKg ? 'Tu objetivo: ' + U.format(goalKg) : 'Tu objetivo (' + U.get() + '), si quieres' })),
      el('div', { class: 'weight-inputs' }, goalInput, el('button', { class: 'btn btn-secondary', type: 'submit' }, 'Guardar')),
      goalKg ? el('button', { class: 'link-btn', type: 'button', onclick: () => run(() => actions.onGoal('')) }, 'Quitar objetivo') : null);

    // Historial, del más nuevo al más antiguo, con ✕ para borrar.
    const history = list.slice().reverse().map(x => {
      const text = W.formatDate(x.date) + ' · ' + U.format(x.kg);
      return el('li', { class: 'weight-item' },
        el('span', { text }),
        el('button', {
          class: 'weight-delete', type: 'button', 'aria-label': 'Borrar ' + text,
          onclick: () => run(() => actions.onDelete(x.date, text))
        }, '✕'));
    });

    screen('weight',
      el('a', { class: 'back-link', href: '#/', onclick: event => { event.preventDefault(); actions.onBack(); } }, '‹ Volver'),
      el('h2', { class: 'screen-title', text: 'Mi peso' }),
      form, errorBox,
      el('section', { class: 'card weight-chart' },
        chartBox,
        summary.map(t => el('p', { class: 'weight-summary', text: t }))),
      el('section', { class: 'card' }, goalForm),
      el('p', { class: 'weight-tip', text: '💡 El peso sube y baja de un día a otro (agua, comida). Fíjate en cómo va en varias semanas. Si mantienes tu fuerza en los ejercicios, estás cuidando tu músculo.' }),
      history.length ? el('h3', { class: 'section-title', text: 'Historial' }) : null,
      history.length ? el('ul', { class: 'card weight-list' }, ...history) : null
    );
  }

  // ---------- Pantalla: Mis rutinas ----------
  // view: { routines: [{ id, name, active, summary }], exampleText }.
  // actions: onBack, onOpen(id), onNew, onExample.
  function showRoutines({ routines, exampleText }, actions) {
    screen('routines',
      el('a', { class: 'back-link', href: '#/', onclick: event => { event.preventDefault(); actions.onBack(); } }, '‹ Volver'),
      el('h2', { class: 'screen-title', text: 'Mis rutinas' }),
      el('p', { class: 'routines-intro', text: 'Organiza tu semana: qué entrenas cada día, con cuántas series y repeticiones. Si un día no entrenas, no pasa nada.' }),
      routines.length
        ? el('ul', { class: 'list' }, routines.map(r => el('li', {},
            el('button', { class: 'card card-link routine-item', type: 'button', onclick: () => actions.onOpen(r.id) },
              el('span', { class: 'routine-item-text' },
                el('span', { class: 'card-title' }, r.name, r.active ? el('span', { class: 'routine-badge', text: 'En uso' }) : null),
                el('span', { class: 'card-sub', text: r.summary })),
              el('span', { class: 'weight-row-arrow', 'aria-hidden': 'true', text: '›' })))))
        : el('p', { class: 'empty-hint', text: 'Aún no tienes rutinas.' }),
      el('button', { class: 'btn btn-primary btn-block routines-new', type: 'button', onclick: actions.onNew }, '+ Nueva rutina'),
      el('section', { class: 'card routine-example' },
        el('h3', { class: 'card-title', text: 'Rutina de ejemplo para empezar' }),
        el('p', { class: 'card-sub', text: exampleText }),
        el('button', { class: 'btn btn-secondary btn-block', type: 'button', onclick: actions.onExample }, 'Ver y copiar')),
      el('button', { class: 'btn btn-secondary btn-block', type: 'button', onclick: actions.onPaste }, 'Me han pasado una rutina')
    );
  }

  // ---------- Pantalla: rutina recibida por un enlace ----------
  // received: share.read(...); tip: { text, copy } o null (copy: enseña
  // "Copiar enlace"). actions: onSave, onNo, onCopy.
  function showSharedRoutine({ received, healthNotice, tip }, actions) {
    const errorBox = el('p', { class: 'form-error', role: 'alert' });
    const saveBtn = el('button', { class: 'btn btn-primary btn-block', type: 'button' }, 'Guardar en mis rutinas');
    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true;   // para no guardarla dos veces
      try { await actions.onSave(); } catch (err) { errorBox.textContent = err.message; saveBtn.disabled = false; }
    });
    screen('shared',
      el('p', { class: 'shared-label', text: 'Te han pasado una rutina' }),
      el('h2', { class: 'screen-title', text: received.name }),
      tip ? el('div', { class: 'settings-note shared-tip' },
        el('p', { text: tip.text }),
        tip.copy ? el('button', { class: 'link-btn', type: 'button', onclick: actions.onCopy }, 'Copiar enlace') : null) : null,
      ...received.days.map(d => el('section', { class: 'card shared-day' },
        el('h3', { class: 'card-title', text: d.label + (d.splitLabel ? ' · ' + d.splitLabel : '') }),
        d.items.length
          ? el('ul', {}, d.items.map(x => el('li', {}, el('span', { text: x.name }), el('strong', { text: x.text }))))
          : el('p', { class: 'routine-empty', text: 'Sin ejercicios.' }))),
      el('div', { class: 'settings-note shared-tip' },
        el('p', {}, el('strong', { text: 'Aviso de salud. ' }), healthNotice)),
      el('p', { class: 'shared-what', text: (received.willBeActive
        ? 'Será tu rutina en uso.'
        : 'Se guarda como una más: la que usas ahora sigue en uso.')
        + (received.savedName ? ' Ya tienes una con ese nombre, así que se llamará «' + received.savedName + '».' : '')
        + ' Luego puedes cambiarla a tu gusto.' }),
      errorBox,
      el('div', { class: 'shared-actions' }, saveBtn,
        el('button', { class: 'btn btn-secondary btn-block', type: 'button', onclick: actions.onNo }, 'No, gracias')));
  }

  // ---------- Pantalla: una rutina ----------
  // view: routines.editorView + { healthNotice, exampleNote }.
  // actions: onBack, onRename(name), onActive(on), onToggleDay(weekday),
  //   onSplit(dayId, code), onAddExercise(dayId), onTarget(dayId, index),
  //   onMove(dayId, index, delta), onRemoveExercise(dayId, index),
  //   onTrain(dayId), onShare(), onDelete().
  // Qué días están abiertos (se recuerda al volver a dibujar).
  const openedDays = new Map();
  function showRoutineEditor({ routine, days, today, healthNotice, exampleNote }, actions) {
    const R = window.GymApp.routines;
    const errorBox = el('p', { class: 'form-error', role: 'alert' });
    async function run(task) {
      errorBox.textContent = '';
      try { return await task(); } catch (err) { errorBox.textContent = err.message; }
    }

    // Nombre: se guarda al salir de la casilla (o con Intro).
    const nameInput = el('input', { type: 'text', class: 'routine-name-input', id: 'f-routine-name', maxlength: '40', autocomplete: 'off' });
    nameInput.value = routine.name;
    nameInput.addEventListener('change', async () => {
      const ok = await run(async () => { await actions.onRename(nameInput.value); return true; });
      if (!ok) nameInput.value = routine.name;
    });
    nameInput.addEventListener('keydown', event => { if (event.key === 'Enter') nameInput.blur(); });

    // Botones juntos (Sí / No), uno encendido.
    const segmented = (label, options, current, onPick) => el('span', { class: 'segmented', role: 'group', 'aria-label': label },
      options.map(o => el('button', {
        class: 'segmented-btn' + (o.value === current ? ' is-on' : ''), type: 'button', 'aria-pressed': String(o.value === current),
        onclick: () => { if (o.value !== current) run(() => onPick(o.value)); }
      }, o.text)));

    const dayChips = el('div', { class: 'day-chips', role: 'group', 'aria-label': 'Días de la rutina' },
      [1, 2, 3, 4, 5, 6, 7].map(wd => {
        const on = days.some(d => d.weekday === wd);
        return el('button', {
          class: 'day-chip' + (on ? ' is-on' : ''), type: 'button', 'aria-pressed': String(on), 'aria-label': R.DAY_NAMES[wd],
          onclick: () => run(() => actions.onToggleDay(wd))
        }, R.DAY_SHORT[wd]);
      }));

    function daySection(day) {
      const splitButtons = el('div', { class: 'split-chips', role: 'group', 'aria-label': 'Qué entrenas el ' + day.label.toLowerCase() },
        C.SPLITS.map(sp => el('button', {
          class: 'split-chip' + (sp.code === day.split ? ' is-on' : ''), type: 'button', 'aria-pressed': String(sp.code === day.split),
          onclick: () => { if (sp.code !== day.split) run(() => actions.onSplit(day.id, sp.code)); }
        }, sp.label)));
      const items = day.items.map(item => el('li', { class: 'routine-ex' },
        el('span', { class: 'routine-ex-name', text: item.name }),
        el('div', { class: 'routine-ex-row' },
          el('button', {
            class: 'target-btn', type: 'button', 'aria-label': 'Cambiar objetivo de ' + item.name + ': ' + item.text,
            onclick: () => run(() => actions.onTarget(day.id, item.index))
          }, item.text + ' ✎'),
          el('span', { class: 'routine-ex-tools' },
            el('button', {
              class: 'icon-btn', type: 'button', 'aria-label': 'Subir ' + item.name,
              onclick: () => run(() => actions.onMove(day.id, item.index, -1))
            }, '↑'),
            el('button', {
              class: 'icon-btn', type: 'button', 'aria-label': 'Bajar ' + item.name,
              onclick: () => run(() => actions.onMove(day.id, item.index, 1))
            }, '↓'),
            el('button', {
              class: 'icon-btn', type: 'button', 'aria-label': 'Quitar ' + item.name + ' de este día',
              onclick: () => run(() => actions.onRemoveExercise(day.id, item.index))
            }, '✕')))));
      // El último no se puede bajar ni el primero subir.
      items.forEach((li, i) => {
        const [up, down] = li.querySelectorAll('.routine-ex-tools .icon-btn');
        up.disabled = i === 0;
        down.disabled = i === items.length - 1;
      });
      const box = el('details', { class: 'routine-day' },
        el('summary', { class: 'muscle-head' },
          el('span', { class: 'muscle-name', text: day.label + ' · ' + (day.splitLabel || 'sin elegir') }),
          el('span', { class: 'muscle-count', text: countText(day.items.length, 'ejercicio', 'ejercicios') })),
        el('div', { class: 'routine-day-body' },
          el('p', { class: 'routine-label', text: 'Qué entrenas este día' }),
          splitButtons,
          items.length ? el('ul', { class: 'routine-ex-list' }, items) : el('p', { class: 'routine-empty', text: 'Aún sin ejercicios.' }),
          el('button', { class: 'btn btn-secondary btn-block', type: 'button', onclick: () => run(() => actions.onAddExercise(day.id)) }, '+ Añadir ejercicio'),
          day.split
            ? el('button', { class: 'link-btn routine-train', type: 'button', onclick: () => run(() => actions.onTrain(day.id)) }, 'Entrenar este día ahora ›')
            : null));
      box.open = openedDays.has(day.id) ? openedDays.get(day.id) : (day.weekday === today || !day.split || days.length === 1);
      box.addEventListener('toggle', () => openedDays.set(day.id, box.open));
      return box;
    }

    screen('routine:' + routine.id,
      el('a', { class: 'back-link', href: '#/rutinas', onclick: event => { event.preventDefault(); actions.onBack(); } }, '‹ Volver'),
      el('h2', { class: 'screen-title', text: 'Rutina' }),
      routine.example
        ? el('div', { class: 'settings-note routine-example-note' },
            el('p', { text: exampleNote }),
            el('p', {}, el('strong', { text: 'Aviso de salud. ' }), healthNotice))
        : null,
      el('label', { class: 'field', for: 'f-routine-name' }, el('span', { text: 'Nombre' }), nameInput),
      el('div', { class: 'routine-active' },
        el('span', { class: 'routine-active-text' },
          el('span', { class: 'settings-row-label', text: 'Usar esta rutina' }),
          el('span', { class: 'settings-row-sub', text: 'Sale en la portada: "Hoy toca…"' })),
        segmented('Usar esta rutina', [{ value: true, text: 'Sí' }, { value: false, text: 'No' }], routine.active, actions.onActive)),
      el('p', { class: 'routine-label', text: 'Toca los días que entrenas' }),
      dayChips,
      errorBox,
      ...days.map(daySection),
      days.some(d => d.items.length)
        ? el('button', { class: 'btn btn-secondary btn-block routine-share', type: 'button', onclick: () => run(actions.onShare) }, 'Compartir rutina')
        : null,
      el('button', { class: 'link-btn danger routine-delete', type: 'button', onclick: () => run(actions.onDelete) }, 'Borrar rutina')
    );
  }

  // Ventana para elegir un ejercicio (rutinas): casilla para buscar o
  // escribir un nombre y, debajo, los grupos. Devuelve el nombre o null.
  // options: { title, groups: [{ title, items: [{ name, sub }] }], everything }.
  function pickExercise({ title, groups, everything }) {
    return new Promise(resolve => {
      const previous = document.activeElement;
      const onKey = event => { if (event.key === 'Escape') close(null); };
      function close(value) {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        if (previous && previous.focus) previous.focus();
        resolve(value);
      }
      const input = el('input', { type: 'text', class: 'pick-search', placeholder: 'Busca o escribe un nombre', autocomplete: 'off', 'aria-label': 'Buscar ejercicio' });
      const listBox = el('div', { class: 'pick-list' });
      const item = x => el('button', { class: 'pick-item', type: 'button', onclick: () => close(x.name) },
        el('span', { class: 'pick-name', text: x.name }),
        x.sub ? el('span', { class: 'pick-sub', text: x.sub }) : null);
      function paint() {
        const typed = input.value.replace(/\s+/g, ' ').trim();
        const q = nameKey(typed);
        listBox.replaceChildren();
        if (!q) {
          groups.forEach(g => listBox.append(el('h3', { class: 'pick-group', text: g.title }), ...g.items.map(item)));
          return;
        }
        const found = everything.filter(x => nameKey(x.name).includes(q)).slice(0, 40);
        found.forEach(x => listBox.append(item(x)));
        if (!everything.some(x => nameKey(x.name) === q)) {
          listBox.append(el('button', { class: 'pick-item pick-new', type: 'button', onclick: () => close(typed) }, '+ Añadir «' + typed + '»'));
        }
      }
      input.addEventListener('input', paint);
      const overlay = el('div', { class: 'modal-backdrop', onclick: event => { if (event.target === overlay) close(null); } },
        el('div', { class: 'modal pick-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pick-title' },
          el('h2', { class: 'modal-title', id: 'pick-title', text: title }),
          input,
          listBox,
          el('div', { class: 'modal-actions' },
            el('button', { class: 'btn btn-block btn-secondary', type: 'button', onclick: () => close(null) }, 'Cancelar'))));
      paint();
      document.body.append(overlay);
      document.addEventListener('keydown', onKey);
    });
  }

  // Ventana al tocar ✓ en una serie sin repeticiones: "¿Cuántas has hecho?"
  // con − y + grandes. kg: peso propuesto (null = no se pregunta).
  // Devuelve { amount, kg } o null si se cancela.
  function amountPicker({ name, timed, perSide, amount, kg, kgStep }) {
    return new Promise(resolve => {
      const value = { amount, kg };
      const previous = document.activeElement;
      const onKey = event => { if (event.key === 'Escape') close(null); };
      function close(result) {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        if (previous && previous.focus) previous.focus();
        resolve(result);
      }
      function stepper(key, label, step, lo, hi) {
        const shown = el('span', { class: 'amount-value', 'aria-live': 'polite' });
        const minus = el('button', { class: 'step-btn', type: 'button', 'aria-label': label + ': menos', onclick: () => change(-step) }, '−');
        const plus = el('button', { class: 'step-btn', type: 'button', 'aria-label': label + ': más', onclick: () => change(step) }, '+');
        function change(delta) {
          value[key] = Math.min(hi, Math.max(lo, Math.round((value[key] + delta) * 100) / 100));
          shown.textContent = W.displayNumber(value[key]) || '0';
          minus.disabled = value[key] <= lo;
          plus.disabled = value[key] >= hi;
        }
        change(0);
        return el('div', { class: 'amount-row', role: 'group', 'aria-label': label },
          el('span', { class: 'amount-label', text: label }), minus, shown, plus);
      }
      const side = perSide ? ' por lado' : '';
      const okBtn = el('button', { class: 'btn btn-block btn-primary', type: 'button', onclick: () => close({ ...value }) }, '✓ Hecha');
      const overlay = el('div', { class: 'modal-backdrop', onclick: event => { if (event.target === overlay) close(null); } },
        el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'amount-title' },
          el('h2', { class: 'modal-title', id: 'amount-title', text: timed ? '¿Cuántos segundos has aguantado?' : '¿Cuántas has hecho?' }),
          el('p', { class: 'modal-text', text: name }),
          timed ? stepper('amount', 'Segundos' + side, 5, 5, 600) : stepper('amount', 'Repeticiones' + side, 1, 1, 100),
          kg === null ? null : stepper('kg', 'Peso (' + U.get() + ')', kgStep, 0, 999),
          el('div', { class: 'modal-actions' },
            okBtn,
            el('button', { class: 'btn btn-block btn-secondary', type: 'button', onclick: () => close(null) }, 'Cancelar'))));
      document.body.append(overlay);
      document.addEventListener('keydown', onKey);
      okBtn.focus();
    });
  }

  // Si hay una ventana abierta (pregunta, elegir ejercicio...), la cierra
  // como "Cancelar" y devuelve true. Lo usa el "atrás" del móvil.
  function closeDialog() {
    if (!document.querySelector('.modal-backdrop')) return false;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return true;
  }

  // Ventana para cambiar el objetivo de un ejercicio de la rutina:
  // series (no en cardio), mínimo y máximo con −/+. Devuelve
  // { sets, min, max } o null.
  // kind: "reps", "time" (segundos) o "cardio" (minutos); limits: routines.LIMITS.
  function targetPicker({ name, kind, target, limits }) {
    return new Promise(resolve => {
      const value = { ...target };
      const range = limits[kind];
      const unit = kind === 'time' ? 's' : kind === 'cardio' ? 'min' : 'reps';
      const previous = document.activeElement;
      const onKey = event => { if (event.key === 'Escape') close(null); };
      function close(result) {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        if (previous && previous.focus) previous.focus();
        resolve(result);
      }
      const painters = [];
      function stepper(label, key, lo, hi, step, suffix) {
        const shown = el('span', { class: 'settings-stepper-value', 'aria-live': 'polite' });
        const minus = el('button', { class: 'rest-btn', type: 'button', 'aria-label': label + ': menos', onclick: () => change(-step) }, '−');
        const plus = el('button', { class: 'rest-btn', type: 'button', 'aria-label': label + ': más', onclick: () => change(step) }, '+');
        function change(delta) {
          value[key] = Math.min(hi, Math.max(lo, value[key] + delta));
          // El mínimo nunca pasa del máximo (y al revés).
          if (key === 'min' && value.min > value.max) value.max = value.min;
          if (key === 'max' && value.max < value.min) value.min = value.max;
          painters.forEach(p => p());
        }
        painters.push(() => {
          shown.textContent = value[key] + (suffix ? ' ' + suffix : '');
          minus.disabled = value[key] <= lo;
          plus.disabled = value[key] >= hi;
        });
        return el('div', { class: 'target-row' },
          el('span', { class: 'target-row-label', text: label }),
          el('span', { class: 'settings-stepper', role: 'group', 'aria-label': label }, minus, shown, plus));
      }
      const preview = el('p', { class: 'target-preview' });
      painters.push(() => { preview.textContent = window.GymApp.routines.targetText(value, kind); });
      const overlay = el('div', { class: 'modal-backdrop', onclick: event => { if (event.target === overlay) close(null); } },
        el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'target-title' },
          el('h2', { class: 'modal-title', id: 'target-title', text: 'Objetivo' }),
          el('p', { class: 'modal-text', text: name }),
          kind === 'cardio' ? null : stepper('Series', 'sets', limits.sets.min, limits.sets.max, 1, ''),
          stepper('Mínimo', 'min', range.min, range.max, range.step, unit),
          stepper('Máximo', 'max', range.min, range.max, range.step, unit),
          preview,
          el('div', { class: 'modal-actions' },
            el('button', { class: 'btn btn-block btn-primary', type: 'button', onclick: () => close({ ...value }) }, 'Listo'),
            el('button', { class: 'btn btn-block btn-secondary', type: 'button', onclick: () => close(null) }, 'Cancelar'))));
      painters.forEach(p => p());
      document.body.append(overlay);
      document.addEventListener('keydown', onKey);
    });
  }

  // ---------- Pantalla: error ----------
  function showError(message) {
    screen('error',
      el('p', { class: 'form-error', text: 'Ha ocurrido un problema: ' + message }),
      el('a', { class: 'back-link', href: '#/' }, '‹ Volver al inicio'));
  }

  window.GymApp.ui = { navBar, showProgress, showHome, showList, showWorkoutForm, showWorkout, showExercise, showSettings, showWeight, showRoutines, showRoutineEditor, showSharedRoutine, askText, pickExercise, targetPicker, closeDialog, finishDialog, showHelp, scrollToExercise, showWelcome, showToast, hideToast, restBar, restPicker, showError, ask, forgetPhotos };
})();
