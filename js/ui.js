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

  function screen(...children) {
    const root = document.getElementById('app');
    root.replaceChildren(...children);
    window.scrollTo(0, 0);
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
            el('li', { class: 'card' },
              el('div', { class: 'card-title', text: W.workoutTitle(w) }),
              el('div', { class: 'card-sub', text: W.formatDate(w.date) + ' · ' + W.exerciseCountText(w) })
            )
          )
        );

    screen(
      el('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: onNew }, '+ Nuevo entreno'),
      el('h2', { class: 'section-title', text: 'Entrenos anteriores' }),
      content
    );
  }

  // ---------- Pantalla: nuevo entreno ----------
  function showNewWorkout({ onSave, onCancel }) {
    setFooterVisible(false);

    const dateInput = el('input', { type: 'date', id: 'f-date', required: '', value: W.todayISO() });
    const nameInput = el('input', { type: 'text', id: 'f-name', placeholder: 'Ej.: Pierna', maxlength: '60', autocomplete: 'off' });
    const notesInput = el('textarea', { id: 'f-notes', rows: '3', placeholder: 'Cómo te has sentido, etc.' });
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

    screen(el('h2', { class: 'screen-title', text: 'Nuevo entreno' }), form);
  }

  // ---------- Pantalla: error ----------
  function showError(message) {
    setFooterVisible(false);
    screen(el('p', { class: 'form-error', text: 'Ha ocurrido un problema: ' + message }));
  }

  window.GymApp.ui = { showList, showNewWorkout, showError };
})();
