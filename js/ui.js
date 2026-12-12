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
    children.flat().forEach(child => {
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
  function showHome({ recent, lastBySplit, backup, greeting }, { onStartSplit, onCustom, onBackup }) {
    const B = window.GymApp.body;

    // Botón grande de una división: figura (frente y espalda), nombre y
    // cuándo se entrenó por última vez (si nunca, nada).
    function splitTile(s) {
      const figure = B.bodyFigure(s.muscles);
      figure.setAttribute('aria-hidden', 'true');
      const ago = lastBySplit[s.code];
      return el('button', { class: 'split-tile', type: 'button', onclick: () => onStartSplit(s.code) },
        figure,
        el('span', { class: 'split-tile-name', text: s.label }),
        ago ? el('span', { class: 'split-tile-ago', text: ago }) : null
      );
    }

    const shown = recent.slice(0, 3);
    screen('home',
      greeting ? el('h2', { class: 'home-greeting', text: greeting }) : null,
      backup.overdue ? backupBanner(backup, onBackup) : null,
      el('h2', { class: 'section-title home-title', text: 'Entrenar hoy' }),
      el('div', { class: 'split-grid' }, C.SPLITS.filter(s => s.code !== 'custom').map(splitTile)),
      el('button', { class: 'btn btn-secondary btn-block custom-btn', type: 'button', onclick: onCustom }, 'Personalizado'),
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
    // Si arriba no hay ninguno (p. ej. Personalizado), los demás se ven ya.
    let othersOpen = shown.size === 0;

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
        othersOpen = shown.size === 0;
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
  //          onToggleSetDone(exId, index, catalogId) → true si queda marcada
  function showWorkout(view, actions, options = {}) {
    const { workout, lastTimes, details, suggestions, recommended, sections } = view;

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
    const chosen = sections.map(s => s.muscle).filter(Boolean);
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
                message: 'Tiene ' + exercisesText(n) + '.',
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
                  message: 'Se borrará con ' + (n === 1 ? 'su ejercicio' : 'sus ' + n + ' ejercicios') + '. No se puede deshacer.',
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
      workout.notes ? el('p', { class: 'notes', text: workout.notes }) : null,
      summary,
      workout.exercises.length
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

    // Una sección por músculo: se abre y se cierra tocando su nombre.
    function muscleSection(section) {
      const key = sectionKey(section.muscle);
      const n = section.exercises.length;
      const box = el('details', { class: 'muscle-section' },
        el('summary', { class: 'muscle-head' },
          el('span', { class: 'muscle-name', text: section.label }),
          el('span', { class: 'muscle-count', text: n === 0 ? 'Sin ejercicios' : n === 1 ? '1 ejercicio' : n + ' ejercicios' })
        ),
        el('div', { class: 'muscle-body' },
          section.exercises.map(ex => exerciseCard({
            ex,
            lastTime: lastTimes[ex.id],
            info: details[ex.exerciseId],
            openDetails: ex.exerciseId === options.openDetailsFor,
            actions,
            run,
            onDetailsChanged
          })),
          addExerciseForm(section.muscle, section.label),
          recommendedBox(section.muscle)
        )
      );
      box.open = opened.has(key) ? opened.get(key) : n > 0;
      box.addEventListener('toggle', () => opened.set(key, box.open));
      return box;
    }

    // "Añadir ejercicio" dentro de un músculo. Sin escribir nada, sugiere los
    // del catálogo de ese músculo; al escribir, primero los de ese músculo y
    // después los demás que coincidan. Pulsar una sugerencia la añade.
    function addExerciseForm(muscle, label) {
      const id = 'f-exercise-' + sectionKey(muscle);
      const nameInput = el('input', {
        type: 'text', id, placeholder: 'Nombre del ejercicio',
        maxlength: '60', autocomplete: 'off', enterkeyhint: 'done'
      });
      const form = el('form', {
        class: 'add-exercise',
        onsubmit: (event) => {
          event.preventDefault();
          run(() => actions.onAddExercise(nameInput.value, muscle));
        }
      },
        el('label', { class: 'field', for: id },
          el('span', { text: muscle ? 'Añadir ejercicio de ' + label.toLowerCase() : 'Añadir ejercicio' }),
          el('div', { class: 'inline-row' },
            nameInput,
            el('button', { class: 'btn btn-primary', type: 'submit' }, 'Añadir')
          )
        )
      );

      // En "Sin músculo" se sugieren todos.
      const own = muscle ? suggestions.filter(s => s.muscle === muscle) : suggestions;
      const others = muscle ? suggestions.filter(s => s.muscle !== muscle) : [];
      // Al escribir, después de los tuyos salen los recomendados que coincidan
      // (primero los de este músculo).
      const recOwn = recommended.filter(r => r.muscle === muscle);
      const recOthers = recommended.filter(r => r.muscle !== muscle);
      const suggestionBox = el('div', { class: 'suggestions' });
      function updateSuggestions() {
        const typed = window.GymApp.utils.nameKey(nameInput.value);
        const mine = (typed ? [...own, ...others].filter(s => s.key.includes(typed)) : own).slice(0, 6);
        const recs = typed ? [...recOwn, ...recOthers].filter(r => r.key.includes(typed)).slice(0, 6) : [];
        suggestionBox.replaceChildren(
          ...mine.map(s =>
            el('button', {
              class: 'suggestion', type: 'button',
              onclick: () => run(() => actions.onAddExercise(s.name, muscle))
            },
              el('span', { class: 'suggestion-name', text: s.name }),
              s.detailsText ? el('span', { class: 'suggestion-last', text: s.detailsText }) : null,
              s.lastTime
                ? el('span', { class: 'suggestion-last', text: 'Última vez: ' + s.lastTime.setsText })
                : null
            )),
          ...recs.map(r =>
            el('button', {
              class: 'suggestion', type: 'button',
              onclick: () => run(() => actions.onAddExercise(r.name, muscle))
            },
              el('span', { class: 'suggestion-name', text: r.name }),
              el('span', { class: 'suggestion-last', text: 'Recomendado · ' + r.detailsText })
            ))
        );
      }
      nameInput.addEventListener('input', updateSuggestions);
      updateSuggestions();

      return el('div', { class: 'add-exercise-box' }, form, suggestionBox);
    }

    // "Recomendados (N)": lista plegable (empieza cerrada) con los ejercicios
    // recomendados de este músculo que aún no tienes. En Hombros, Pecho y
    // Espalda van agrupados por parte, con el color de su parte.
    // Tocar uno lo añade al entreno.
    function recommendedBox(muscle) {
      const items = muscle ? recommended.filter(r => r.muscle === muscle) : [];
      if (items.length === 0) return null;

      // Tocar el nombre abre "Ver ejercicio"; el "+" lo añade al entreno.
      const button = r => el('div', { class: 'rec-row' },
        el('button', {
          class: 'suggestion', type: 'button',
          'aria-label': 'Ver ejercicio: ' + r.name + (r.hasVideo ? ' (con vídeo)' : ''),
          onclick: () => run(() => actions.onOpenExercise(r.name))
        },
          el('span', { class: 'suggestion-name' },
            r.hasVideo ? el('span', { class: 'video-mark', title: 'Tiene vídeo', text: '▶ ' }) : null,
            r.name,
            el('span', { class: 'title-link-arrow', 'aria-hidden': 'true', text: '›' })),
          r.equipmentText ? el('span', { class: 'suggestion-last', text: r.equipmentText }) : null
        ),
        el('button', {
          class: 'rec-add', type: 'button', 'aria-label': 'Añadir ' + r.name + ' al entreno',
          onclick: () => run(() => actions.onAddExercise(r.name, muscle))
        }, '+')
      );

      const parts = C.partsOf(muscle);
      const groups = parts.length === 0
        ? [el('div', { class: 'suggestions' }, items.map(button))]
        : [...parts.map((p, i) => ({ label: p.label, color: i + 1, list: items.filter(r => r.part === p.code) })),
           { label: 'Todo', color: 0, list: items.filter(r => !r.part) }]
            .filter(g => g.list.length)
            .map(g => el('div', { class: 'rec-group' },
              el('div', { class: 'rec-group-title rec-color-' + g.color, text: g.label }),
              el('div', { class: 'suggestions' }, g.list.map(button))
            ));

      const key = 'rec:' + muscle;
      const box = el('details', { class: 'rec-section' },
        el('summary', { class: 'rec-head', text: 'Recomendados (' + items.length + ')' }),
        groups
      );
      box.open = opened.get(key) === true;
      box.addEventListener('toggle', () => opened.set(key, box.open));
      return box;
    }

    const sectionList = el('div', { class: 'muscle-sections' }, sections.map(muscleSection));
    const editMuscles = el('a', {
      class: 'link-btn', href: '#/entreno/' + encodeURIComponent(workout.id) + '/editar'
    }, '+ Añadir otro músculo');

    screen('workout:' + workout.id, header, errorBox, sectionList, editMuscles);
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

  // Aviso corto abajo de la pantalla, que desaparece solo.
  // { celebrate: true }: aviso de récord (borde amarillo y dura un poco más).
  let toastTimer = null;
  function showToast(text, { celebrate = false } = {}) {
    let toast = document.getElementById('toast');
    if (!toast) {
      toast = el('div', { id: 'toast', class: 'toast', role: 'status' });
      document.body.append(toast);
    }
    toast.textContent = text;
    toast.classList.toggle('toast-record', celebrate);
    toast.classList.add('toast-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('toast-on'), celebrate ? 4500 : 3500);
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
      equipment: (info && info.equipment) || null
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

    const partField = selectField('musclePart', 'Parte', [], 'Todo');
    const partDiagramSlot = el('div', { class: 'part-diagram-slot' });
    const editor = el('div', { class: 'details-editor' },
      selectField('muscle', 'Músculo principal', C.MUSCLES).wrap,
      partField.wrap,
      partDiagramSlot,
      selectField('equipment', 'Equipo', C.EQUIPMENT).wrap,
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

  function exerciseCard({ ex, lastTime, info, openDetails, actions, run, onDetailsChanged }) {
    const details = detailsBlock({ ex, info, openDetails, actions, run, onDetailsChanged });
    const rows = ex.sets.map((set, index) => {
      const repsInput = numberInput(set.reps, 'numeric', 'Repeticiones de la serie ' + (index + 1));
      // El peso se guarda en kilos y se ve en las unidades del perfil (kg o lb).
      const kgInput = numberInput(set.kg, 'decimal', 'Peso de la serie ' + (index + 1) + ' en ' + U.get(), U.display);

      // Al terminar de escribir, se guarda y se muestra el número "limpio".
      [[repsInput, 'reps'], [kgInput, 'kg']].forEach(([input, field]) => {
        input.addEventListener('change', async () => {
          const saved = await run(() => actions.onUpdateSet(ex.id, index, field, input.value));
          if (saved !== undefined) input.value = field === 'kg' ? U.display(saved) : W.displayNumber(saved);
        });
      });

      // ✓ = serie hecha (la fila se pone verde). Al marcarla puede empezar
      // el descanso (lo decide app.js). Se cambia aquí mismo, sin redibujar.
      const row = el('div', { class: 'set-row' + (set.done ? ' is-done' : '') });
      const doneBtn = el('button', {
        class: 'icon-btn set-done-btn', type: 'button',
        'aria-label': 'Serie ' + (index + 1) + ' hecha', 'aria-pressed': String(!!set.done),
        onclick: async () => {
          const done = await run(() => actions.onToggleSetDone(ex.id, index, ex.exerciseId));
          if (done === undefined) return;
          row.classList.toggle('is-done', done);
          doneBtn.setAttribute('aria-pressed', String(done));
        }
      }, '✓');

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

    return el('section', { class: 'card exercise' },
      el('div', { class: 'exercise-head' },
        // El nombre abre la pantalla "Ver ejercicio".
        el('h3', { class: 'card-title' },
          el('button', {
            class: 'title-link', type: 'button', 'aria-label': 'Ver ejercicio: ' + ex.name,
            onclick: () => run(() => actions.onOpenExercise(ex.name))
          }, ex.name, el('span', { class: 'title-link-arrow', 'aria-hidden': 'true', text: '›' }))),
        el('div', { class: 'exercise-head-actions' },
          // Empieza el descanso sin marcar ninguna serie.
          el('button', {
            class: 'icon-btn rest-start', type: 'button', 'aria-label': 'Empezar descanso', title: 'Empezar descanso',
            onclick: () => actions.onStartRest(ex.exerciseId, ex.name)
          }, stopwatchIcon()),
          el('button', {
            class: 'text-btn danger', type: 'button',
            onclick: () => {
              if (confirm('¿Quitar «' + ex.name + '» y todas sus series?')) {
                run(() => actions.onRemoveExercise(ex.id));
              }
            }
          }, 'Quitar'))
      ),
      // Figura a la izquierda; músculo/equipo y "última vez" en el centro;
      // foto de la máquina a la derecha.
      el('div', { class: 'exercise-info' },
        details.figure,
        el('div', { class: 'exercise-info-main' },
          details.toggle,
          lastTime
            ? el('div', { class: 'last-time' },
                el('span', { class: 'last-time-label', text: 'Última vez · ' + lastTime.dateText }),
                el('span', { text: lastTime.setsText }))
            : el('div', { class: 'last-time last-time-none', text: 'Primera vez que lo apuntas' })
        ),
        photoSlot({ ex, actions, run })
      ),
      details.editor,
      ex.sets.length
        ? el('div', { class: 'set-row set-head' },
            el('span', { text: 'Serie' }), el('span', { text: 'Reps' }),
            el('span', { text: U.columnLabel() }), el('span'), el('span'))
        : null,
      rows,
      el('button', {
        class: 'btn btn-secondary btn-block', type: 'button',
        onclick: () => run(() => actions.onAddSet(ex.id))
      }, '+ Añadir serie')
    );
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
          class: 'photo-add', type: 'button', 'aria-label': 'Hacer o elegir una foto de ' + ex.name,
          onclick: choosePhoto
        }, el('span', { class: 'photo-add-icon', 'aria-hidden': 'true', text: '📷' }), 'Foto'));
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
      window.removeEventListener('popstate', close);
      document.removeEventListener('keydown', onKey);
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
    window.addEventListener('popstate', close);
    document.addEventListener('keydown', onKey);
    document.body.append(overlay);
    overlay.querySelector('.photo-viewer-close').focus();
  }

  // show: cómo se escribe el número en la casilla (por defecto, tal cual con coma).
  function numberInput(value, mode, label, show = W.displayNumber) {
    return el('input', {
      type: 'text', inputmode: mode, class: 'num-input',
      value: show(value), placeholder: '0', 'aria-label': label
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

    // Músculos: figura (principal fuerte, secundarios apagados) y en texto.
    const muscles = el('section', { class: 'exercise-block' },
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

    screen('exercise:' + view.name,
      el('div', { class: 'detail-nav' },
        el('a', { class: 'back-link', href: '#/', onclick: event => { event.preventDefault(); actions.onBack(); } }, '‹ Volver')),
      el('h2', { class: 'screen-title', text: view.name }),
      exerciseVideo(view.media, view.name),
      muscles,
      progressSection(view.progress),
      equipment,
      tips,
      errorBox,
      view.inWorkout
        ? null
        : el('button', {
            class: 'btn btn-primary btn-block', type: 'button',
            onclick: () => run(() => actions.onAdd())
          }, '+ Añadir a este entreno')
    );
  }

  // ---------- "Tu progreso" (en Ver ejercicio) ----------
  // progress: ver workouts.getExerciseView (null si nunca se ha hecho).

  // Un valor de la gráfica en texto: "100 kg", "220,5 lb" o "15 reps".
  function progressValueText(progress, value) {
    return progress.byReps ? value + ' reps' : U.format(value);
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
      block.append(progressChart(progress));
    }
    block.append(recordCards(progress));
    return block;
  }

  // Récords: peso máximo y mejor serie (o más repeticiones, en peso corporal).
  function recordCards(progress) {
    const r = progress.records;
    const card = (label, value, date) => el('div', { class: 'record-card' },
      el('span', { class: 'record-label', text: label }),
      el('strong', { class: 'record-value', text: value }),
      el('span', { class: 'record-date', text: W.shortDate(date) }));
    const setText = rec => U.format(rec.kg) + ' × ' + rec.reps;
    return el('div', { class: 'record-cards' },
      progress.byReps
        ? card('Más repeticiones', r.maxReps.reps + ' reps', r.maxReps.date)
        : [card('Peso máximo', U.format(r.maxWeight.kg), r.maxWeight.date),
           card('Mejor serie', setText(r.bestSet), r.bestSet.date)]);
  }

  // Marcas de un eje con números redondos (1, 2, 2,5 o 5 × 10ⁿ).
  function niceTicks(min, max) {
    if (min === max) { min = Math.max(0, min - 1); max = max + 1; }
    const rough = (max - min) / 3;
    const mag = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(s => s >= rough);
    const from = Math.floor(min / step) * step;
    const to = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = from; v <= to + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
    return ticks;
  }

  // Gráfica de líneas (SVG dibujado aquí: sin internet). Colores con las
  // variables del tema, así sigue el oscuro / claro. Tocar un punto
  // enseña su fecha y valor debajo.
  function progressChart(progress) {
    const NS = 'http://www.w3.org/2000/svg';
    const svgEl = (tag, attrs) => {
      const node = document.createElementNS(NS, tag);
      Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
      return node;
    };
    // Valores en las unidades que se ven (kg o lb).
    const shown = v => (progress.byReps ? v : U.fromKg(v));
    const pts = progress.points.map(p => ({ ...p, y: shown(p.value), t: Date.parse(p.date) }));

    const Wd = 320, Ht = 180, left = 40, right = 14, top = 22, bottom = 26;
    const ticks = niceTicks(Math.min(...pts.map(p => p.y)), Math.max(...pts.map(p => p.y)));
    const yMin = ticks[0], yMax = ticks[ticks.length - 1];
    const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    const x = t => left + (t - t0) / (t1 - t0) * (Wd - left - right);
    const y = v => top + (yMax - v) / (yMax - yMin) * (Ht - top - bottom);

    const svg = svgEl('svg', { viewBox: `0 0 ${Wd} ${Ht}`, class: 'progress-chart', role: 'img' });
    ticks.forEach(v => {
      svg.append(svgEl('line', { x1: left, x2: Wd - right, y1: y(v), y2: y(v), class: 'chart-grid' }));
      const label = svgEl('text', { x: left - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'chart-text' });
      label.textContent = String(v).replace('.', ',');
      svg.append(label);
    });
    [[pts[0], 'start'], [pts[pts.length - 1], 'end']].forEach(([p, anchor]) => {
      const label = svgEl('text', { x: x(p.t), y: Ht - 6, 'text-anchor': anchor, class: 'chart-text' });
      label.textContent = W.shortDate(p.date);
      svg.append(label);
    });
    svg.append(svgEl('polyline', {
      points: pts.map(p => x(p.t) + ',' + y(p.y)).join(' '), class: 'chart-line'
    }));

    // El punto más alto (el primero, si se repite) lleva su valor encima.
    const best = pts.reduce((a, b) => (b.y > a.y ? b : a));
    const bestLabel = svgEl('text', {
      x: Math.min(Math.max(x(best.t), left + 20), Wd - right - 20), y: y(best.y) - 10,
      'text-anchor': 'middle', class: 'chart-text chart-best'
    });
    bestLabel.textContent = progressValueText(progress, best.value);
    svg.append(bestLabel);

    const readout = el('p', { class: 'chart-readout', 'aria-live': 'polite' });
    const marks = [];
    function select(i) {
      const p = pts[i];
      marks.forEach((m, j) => m.classList.toggle('chart-dot-on', j === i));
      readout.textContent = (i === pts.length - 1 ? 'Último: ' : '') +
        W.shortDate(p.date) + ' · ' + progressValueText(progress, p.value);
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
      progressValueText(progress, pts[0].value) + ' a ' + progressValueText(progress, pts[pts.length - 1].value));
    select(pts.length - 1);

    const title = progress.byReps ? 'Repeticiones máximas por entreno'
      : 'Peso máximo por entreno (' + U.get() + ')';
    return el('div', { class: 'progress-chart-box' },
      el('p', { class: 'chart-title', text: title }), svg, readout);
  }

  // Vídeo de arriba de "Ver ejercicio" (en bucle y sin sonido), si el
  // ejercicio tiene uno en guide.js. Si no, nada: arriba queda la figura.
  function exerciseVideo(media, name) {
    if (!media || media.type !== 'video') return null;
    const video = el('video', {
      src: media.src, class: 'exercise-video', 'aria-label': 'Vídeo: ' + name,
      muted: '', loop: '', autoplay: '', playsinline: ''
    });
    video.muted = true;   // sin sonido, para que el móvil deje reproducirlo solo
    return el('div', { class: 'exercise-media' }, video);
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
        label: 'Tema', wide: true,
        options: [
          { value: 'dark', text: 'Oscuro' },
          { value: 'light', text: 'Claro' },
          { value: 'auto', text: 'Como el móvil' }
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
        field({ label: 'Peso corporal', key: 'bodyWeight', suffix: info.profile.units, inputmode: 'decimal', placeholder: '0' }),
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

  // ---------- Bienvenida (3 pantallas, encima de todo) ----------
  // healthNotice: texto del aviso de salud (va en la última pantalla).
  // Devuelve una promesa que se cumple al tocar "Empezar" o "Saltar".
  function showWelcome({ healthNotice }) {
    // El mismo engranaje del botón de Ajustes, en pequeño dentro del texto.
    const gearIcon = () => {
      const svg = document.querySelector('.settings-btn svg');
      if (!svg) return '⚙';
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
            + 'Haz una copia de seguridad de vez en cuando en Ajustes (', gearIcon(), ' arriba a la derecha).'),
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

  // ---------- Pantalla: error ----------
  function showError(message) {
    screen('error',
      el('p', { class: 'form-error', text: 'Ha ocurrido un problema: ' + message }),
      el('a', { class: 'back-link', href: '#/' }, '‹ Volver al inicio'));
  }

  window.GymApp.ui = { showHome, showList, showWorkoutForm, showWorkout, showExercise, showSettings, showWelcome, showToast, restBar, restPicker, showError, ask, forgetPhotos };
})();
