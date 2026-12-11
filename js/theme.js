/*
 * theme.js — tema de la app: oscuro, claro o como el móvil.
 * Pone data-theme="dark" o "light" en <html> (los colores están en
 * styles.css). Se carga en el <head>, antes de dibujar nada, para que al
 * abrir la app en tema claro no se vea un destello oscuro.
 * La elección es de cada móvil: se guarda en sus ajustes (storage.js), no
 * en la copia de seguridad.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;
  const CHOICES = ['dark', 'light', 'auto'];
  const BAR_COLOR = { dark: '#121417', light: '#f2f4f7' };   // = --bg de cada tema

  // "Como el móvil": sigue el modo claro/oscuro del sistema, también si cambia.
  const systemLight = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

  let choice = 'dark';

  function resolved() {
    if (choice === 'auto') return systemLight && systemLight.matches ? 'light' : 'dark';
    return choice;
  }

  // Aplica el tema a la página y a la barra del móvil.
  function paint() {
    const theme = resolved();
    document.documentElement.dataset.theme = theme;
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.setAttribute('content', BAR_COLOR[theme]);
    const scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.setAttribute('content', theme);
  }

  // "dark", "light" o "auto".
  function getTheme() {
    return choice;
  }

  async function setTheme(value) {
    choice = CHOICES.includes(value) ? value : 'dark';
    await storage.setDeviceSetting('theme', choice);
    paint();
    return choice;
  }

  if (systemLight) {
    systemLight.addEventListener('change', () => { if (choice === 'auto') paint(); });
  }

  // Al cargar: el tema guardado (por defecto, oscuro).
  const ready = storage.getDeviceSettings().then(settings => {
    choice = CHOICES.includes(settings.theme) ? settings.theme : 'dark';
    paint();
  });

  window.GymApp.theme = { getTheme, setTheme, ready };
})();
