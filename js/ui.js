/*
 * ui.js — dibuja las pantallas.
 * No decide qué hacer: recibe los datos y unas funciones ("qué hacer cuando
 * el usuario pulse...") desde app.js.
 */
(function () {
  'use strict';

  const W = window.GymApp.workouts;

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
  let currentScreen = null;
  function screen(key, ...children) {
    const root = document.getElementById('app');
    root.replaceChildren(...children.filter(child => child != null));
    if (key !== currentScreen) window.scrollTo(0, 0);
    currentScreen = key;
  }

  function setFooterVisible(visible) {
    document.getElementById('bottombar').hidden = !visible;
  }

  // ---------- Pantalla: lista de entrenos ----------
  function showList(workouts, { onNew }) {
    setFooterVisible(true);

    const content = workouts.length === 0
      ? el('p', { class: 'empty-hint', text: 'Aún no tienes entrenos. Pulsa «Nuevo entreno» para empezar.' })
      : el('ul', { class: 'list' },
          workouts.map(w =>
            el('li', {},
              el('a', { class: 'card card-link', href: '#/entreno/' + encodeURIComponent(w.id) },
                el('div', { class: 'card-title', text: W.workoutTitle(w) }),
                el('div', { class: 'card-sub', text: W.formatDate(w.date) + ' · ' + W.exerciseCountText(w) })
              )
            )
          )
        );

    screen('list',
      el('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: onNew }, '+ Nuevo entreno'),
      el('h2', { class: 'section-title', text: 'Entrenos anteriores' }),
      content
    );
  }

  // ---------- Pantalla: formulario de entreno (nuevo o editar) ----------
  // Si se pasa "workout", es para editarlo; si no, es uno nuevo.
  // onDelete solo se pasa al editar (muestra el botón "Borrar entreno").
  function showWorkoutForm({ workout, onSave, onCancel, onDelete }) {
    setFooterVisible(false);
    const editing = Boolean(workout);

    const dateInput = el('input', { type: 'date', id: 'f-date', required: '', value: editing ? workout.date : W.todayISO() });
    const nameInput = el('input', { type: 'text', id: 'f-name', placeholder: 'Ej.: Pierna', maxlength: '60', autocomplete: 'off' });
    const notesInput = el('textarea', { id: 'f-notes', rows: '3', placeholder: 'Cómo te has sentido, etc.' });
    if (editing) {
      nameInput.value = workout.name;
      notesInput.value = workout.notes;
    }
    const errorBox = el('p', { class: 'form-error', role: 'alert' });

    const form = el('form', {
      class: 'form',
      onsubmit: async (event) => {
        event.preventDefault();
        errorBox.textContent = '';
        try {
          await onSave({ date: dateInput.value, name: nameInput.value, notes: notesInput.value });
        } catch (err) {
          errorBox.textContent = err.message;
        }
      }
    },
      el('label', { class: 'field', for: 'f-date' }, el('span', { text: 'Fecha' }), dateInput),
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

  // ---------- Pantalla: detalle de un entreno ----------
  // view: { workout, lastTimes, details, suggestions } (ver workouts.getWorkoutView)
  // options.openDetailsFor: id de catálogo cuyo selector de músculo/equipo
  //   se abre ya desplegado (un ejercicio recién creado)
  // actions: onAddExercise(name), onRemoveExercise(exId), onAddSet(exId),
  //          onRemoveSet(exId, index), onUpdateSet(exId, index, field, raw),
  //          onUpdateDetails(catalogId, { muscle | equipment }), onRepeat()
  function showWorkout(view, actions, options = {}) {
    const { workout, lastTimes, details, suggestions } = view;
    setFooterVisible(false);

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
    function refreshSummary() {
      const muscles = Object.values(worked).filter(m => m.muscle);
      summary.hidden = muscles.length === 0;
      summary.replaceChildren(muscles.length ? window.GymApp.body.bodyFigure(muscles) : '');
    }
    function onDetailsChanged(catalogId, current) {
      worked[catalogId] = { muscle: current.muscle, part: current.musclePart };
      refreshSummary();
    }
    refreshSummary();

    const header = el('div', { class: 'detail-header' },
      el('div', { class: 'detail-nav' },
        el('a', { class: 'back-link', href: '#/' }, '‹ Entrenos'),
        el('a', { class: 'back-link', href: '#/entreno/' + encodeURIComponent(workout.id) + '/editar' }, 'Editar')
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

    const exercises = workout.exercises.length === 0
      ? el('p', { class: 'empty-hint', text: 'Todavía no hay ejercicios. Añade el primero abajo.' })
      : el('div', { class: 'list' }, workout.exercises.map(ex => exerciseCard({
          ex,
          lastTime: lastTimes[ex.id],
          info: details[ex.exerciseId],
          openDetails: ex.exerciseId === options.openDetailsFor,
          actions,
          run,
          onDetailsChanged
        })));

    const nameInput = el('input', {
      type: 'text', id: 'f-exercise', placeholder: 'Ej.: Sentadilla',
      maxlength: '60', autocomplete: 'off', enterkeyhint: 'done'
    });
    const addForm = el('form', {
      class: 'add-exercise',
      onsubmit: (event) => {
        event.preventDefault();
        run(() => actions.onAddExercise(nameInput.value));
      }
    },
      el('label', { class: 'field', for: 'f-exercise' },
        el('span', { text: 'Añadir ejercicio' }),
        el('div', { class: 'inline-row' },
          nameInput,
          el('button', { class: 'btn btn-primary', type: 'submit' }, 'Añadir')
        )
      )
    );

    // Sugerencias: los ejercicios ya usados, filtrados según lo que escribes.
    // Pulsar una la añade directamente.
    const suggestionBox = el('div', { class: 'suggestions' });
    function updateSuggestions() {
      const typed = window.GymApp.utils.nameKey(nameInput.value);
      const matches = suggestions.filter(s => s.key.includes(typed)).slice(0, 6);
      suggestionBox.replaceChildren(...matches.map(s =>
        el('button', {
          class: 'suggestion', type: 'button',
          onclick: () => run(() => actions.onAddExercise(s.name))
        },
          el('span', { class: 'suggestion-name', text: s.name }),
          s.detailsText ? el('span', { class: 'suggestion-last', text: s.detailsText }) : null,
          s.lastTime
            ? el('span', { class: 'suggestion-last', text: 'Última vez: ' + s.lastTime.setsText })
            : null
        )
      ));
    }
    nameInput.addEventListener('input', updateSuggestions);
    updateSuggestions();

    screen('workout:' + workout.id, header, exercises, errorBox, addForm, suggestionBox);
  }

  // Músculo y equipo de un ejercicio: una línea que se pulsa para
  // abrir dos desplegables. Cada cambio se guarda al momento.
  // Devuelve { toggle, editor, figure }: figure es la figura pequeña
  // con el músculo en verde (vacía si no hay músculo elegido).
  // onDetailsChanged(catalogId, current) avisa de cada cambio guardado
  // (para la figura resumen del entreno).
  function detailsBlock({ ex, info, openDetails, actions, run, onDetailsChanged }) {
    const C = window.GymApp.catalog;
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
      const kgInput = numberInput(set.kg, 'decimal', 'Kilos de la serie ' + (index + 1));

      // Al terminar de escribir, se guarda y se muestra el número "limpio".
      [[repsInput, 'reps'], [kgInput, 'kg']].forEach(([input, field]) => {
        input.addEventListener('change', async () => {
          const saved = await run(() => actions.onUpdateSet(ex.id, index, field, input.value));
          if (saved !== undefined) input.value = W.displayNumber(saved);
        });
      });

      return el('div', { class: 'set-row' },
        el('span', { class: 'set-num', text: String(index + 1) }),
        repsInput,
        kgInput,
        el('button', {
          class: 'icon-btn', type: 'button', 'aria-label': 'Quitar serie ' + (index + 1),
          onclick: () => run(() => actions.onRemoveSet(ex.id, index))
        }, '✕')
      );
    });

    return el('section', { class: 'card exercise' },
      el('div', { class: 'exercise-head' },
        el('h3', { class: 'card-title', text: ex.name }),
        el('button', {
          class: 'text-btn danger', type: 'button',
          onclick: () => {
            if (confirm('¿Quitar «' + ex.name + '» y todas sus series?')) {
              run(() => actions.onRemoveExercise(ex.id));
            }
          }
        }, 'Quitar')
      ),
      // Figura a la izquierda; músculo/equipo y "última vez" a la derecha.
      el('div', { class: 'exercise-info' },
        details.figure,
        el('div', { class: 'exercise-info-main' },
          details.toggle,
          lastTime
            ? el('div', { class: 'last-time' },
                el('span', { class: 'last-time-label', text: 'Última vez · ' + lastTime.dateText }),
                el('span', { text: lastTime.setsText }))
            : el('div', { class: 'last-time last-time-none', text: 'Primera vez que lo apuntas' })
        )
      ),
      details.editor,
      ex.sets.length
        ? el('div', { class: 'set-row set-head' },
            el('span', { text: 'Serie' }), el('span', { text: 'Reps' }),
            el('span', { text: 'Kg' }), el('span'))
        : null,
      rows,
      el('button', {
        class: 'btn btn-secondary btn-block', type: 'button',
        onclick: () => run(() => actions.onAddSet(ex.id))
      }, '+ Añadir serie')
    );
  }

  function numberInput(value, mode, label) {
    return el('input', {
      type: 'text', inputmode: mode, class: 'num-input',
      value: W.displayNumber(value), placeholder: '0', 'aria-label': label
    });
  }

  // ---------- Pantalla: error ----------
  function showError(message) {
    setFooterVisible(false);
    screen('error',
      el('p', { class: 'form-error', text: 'Ha ocurrido un problema: ' + message }),
      el('a', { class: 'back-link', href: '#/' }, '‹ Volver a la lista'));
  }

  window.GymApp.ui = { showList, showWorkoutForm, showWorkout, showError };
})();
