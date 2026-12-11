/*
 * timer.js — temporizador de descanso entre series (no dibuja nada).
 *
 * Guarda la HORA A LA QUE ACABA el descanso, no un contador: así la cuenta
 * sigue bien aunque el móvil deje la app "dormida" (pantalla bloqueada,
 * otra app) o aunque la app se cierre y se vuelva a abrir.
 * El descanso en marcha y sus ajustes son de cada móvil: van en los
 * ajustes del móvil (storage.js), no en la copia de seguridad. El último
 * tiempo de cada ejercicio sí viaja: va en el catálogo (restSeconds).
 *
 * Estados: "idle" (sin descanso), "running" (contando), "done" (terminado,
 * con el aviso en pantalla hasta que se cierra o pasan unos segundos).
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;
  const systemNotice = window.GymApp.notify;   // avisos del sistema (notify.js)

  const DEFAULT_SECONDS = 90;
  const MIN_SECONDS = 15;
  const MAX_SECONDS = 600;
  const STEP = 15;                 // botones −15 / +15
  const PRESETS = [60, 90, 120, 180];   // tiempos rápidos del panel de ⏱
  const DONE_SHOW_MS = 10000;      // el aviso "terminado" se quita solo a los 10 s
  const LATE_MS = 3000;            // si se ve el final más tarde que esto, el móvil estaba "dormido"
  const NOTICE_LATE_MS = 120000;   // con la app en segundo plano, el aviso del sistema aún sale si llega con menos de 2 min de retraso
  const FORGET_AFTER_MS = 5 * 60 * 1000;  // al abrir la app, un descanso acabado hace más de 5 min ya no se enseña

  // Ajustes por defecto (se cambian en Ajustes › Descanso).
  const DEFAULTS = { restSeconds: DEFAULT_SECONDS, restAuto: true, restSound: true, restWakeLock: true, restNotify: false };

  let settings = { ...DEFAULTS };
  let endsAt = null;       // hora (ms) a la que acaba el descanso
  let total = 0;           // duración total, para la línea que se vacía
  let doneAt = null;       // hora a la que acabó (estado "done")
  let late = false;        // terminó mientras la app estaba dormida
  let shownAt = null;      // cuándo se enseñó el aviso "terminado"
  let ticker = null;
  let wakeLock = null;
  let audio = null;
  const listeners = [];

  function clampSeconds(n) {
    return Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(n / STEP) * STEP));
  }

  function readSettings(device) {
    const s = Number(device.restSeconds);
    return {
      restSeconds: Number.isFinite(s) && s > 0 ? clampSeconds(s) : DEFAULT_SECONDS,
      restAuto: device.restAuto !== false,
      restSound: device.restSound !== false,
      restWakeLock: device.restWakeLock !== false,
      restNotify: device.restNotify === true
    };
  }

  // ---------- Tiempo de cada ejercicio ----------

  // Va con el ejercicio del catálogo (restSeconds), así viaja en la copia
  // de seguridad. exerciseId = id del catálogo ("x_...").

  // El último tiempo usado en ese ejercicio; si nunca, el de Ajustes.
  async function secondsFor(exerciseId) {
    const entry = exerciseId ? (await storage.getCatalog()).find(x => x.id === exerciseId) : null;
    const s = Number(entry && entry.restSeconds);
    return Number.isFinite(s) && s > 0 ? clampSeconds(s) : settings.restSeconds;
  }

  // Lo recuerda para la próxima vez.
  async function remember(exerciseId, seconds) {
    if (!exerciseId) return;
    await storage.updateCatalogExercise(exerciseId, { restSeconds: clampSeconds(seconds) });
  }

  // ---------- Lo que ve la pantalla ----------

  function state() {
    const now = Date.now();
    if (endsAt) {
      const leftMs = Math.max(0, endsAt - now);
      return { status: 'running', left: Math.ceil(leftMs / 1000), total, fraction: total ? leftMs / (total * 1000) : 0 };
    }
    if (doneAt) return { status: 'done', late, agoSeconds: Math.floor((now - doneAt) / 1000) };
    return { status: 'idle' };
  }

  function notify() {
    const s = state();
    listeners.forEach(fn => fn(s));
  }

  // fn(estado) se llama cada vez que cambia algo (y cada segundo mientras cuenta).
  function onChange(fn) {
    listeners.push(fn);
    fn(state());
  }

  // ---------- Reloj ----------

  function tick() {
    const now = Date.now();
    if (endsAt && now >= endsAt) finish(now - endsAt);
    else if (doneAt && now - shownAt >= DONE_SHOW_MS) dismiss({ keepNotice: true });
    else notify();
  }

  function startTicker() {
    if (!ticker) ticker = setInterval(tick, 250);
  }

  function stopTicker() {
    clearInterval(ticker);
    ticker = null;
  }

  // ---------- Empezar, cambiar, terminar ----------

  // Empieza un descanso (si ya había uno, lo sustituye).
  // Siempre se llama al tocar un botón: es el momento de preparar el sonido.
  function start(seconds = settings.restSeconds) {
    prepareSound();
    // La primera vez, el móvil pregunta si deja mostrar avisos (tiene que ser al tocar).
    if (settings.restNotify) systemNotice.askPermission();
    systemNotice.close();
    total = seconds;
    endsAt = Date.now() + seconds * 1000;
    doneAt = null;
    save();
    keepScreenOn();
    startTicker();
    notify();
  }

  // Suma o resta segundos (delta = +15 o −15). Si llega a 0, termina.
  function add(delta) {
    if (!endsAt) return;
    endsAt += delta * 1000;
    if (delta > 0) total += delta;
    if (endsAt <= Date.now()) { finish(0); return; }
    save();
    notify();
  }

  // "Saltar": se acaba sin avisar.
  function skip() {
    endsAt = null;
    doneAt = null;
    save();
    stopTicker();
    letScreenOff();
    systemNotice.close();
    notify();
  }

  // Quita el aviso "terminado". keepNotice: deja el aviso del sistema (al
  // quitarse solo a los 10 s, por si el usuario está en otra app).
  function dismiss({ keepNotice = false } = {}) {
    doneAt = null;
    if (!keepNotice) systemNotice.close();
    stopTicker();
    notify();
  }

  // lateMs: cuánto tarde se ha visto el final. Si el móvil estaba dormido
  // (más de 3 s), no vibra ni suena: el aviso solo tiene sentido en el momento.
  // Con la app en segundo plano (otra app abierta), el aviso del sistema sí
  // sale si llega con menos de 2 min de retraso.
  function finish(lateMs) {
    const isLate = lateMs > LATE_MS;
    doneAt = endsAt || Date.now();
    endsAt = null;
    late = isLate;
    shownAt = Date.now();
    save();
    letScreenOff();
    if (!isLate) {
      vibrate();
      if (settings.restSound) beep();
    }
    if (settings.restNotify && (!isLate || (document.hidden && lateMs < NOTICE_LATE_MS))) {
      systemNotice.show('Descanso terminado', '¡A por la siguiente serie!');
    }
    startTicker();
    notify();
  }

  function save() {
    storage.setDeviceSetting('restEndsAt', endsAt);
    storage.setDeviceSetting('restTotal', endsAt ? total : null);
  }

  // ---------- Pantalla encendida mientras cuenta ----------
  // Solo funciona en la app publicada (https), no con doble clic.

  async function keepScreenOn() {
    if (!settings.restWakeLock || !('wakeLock' in navigator) || wakeLock) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch (err) {
      wakeLock = null;   // el móvil no lo permite (p. ej. batería baja): se sigue sin ello
    }
  }

  function letScreenOff() {
    if (wakeLock) wakeLock.release().catch(() => {});
    wakeLock = null;
  }

  // ---------- Vibración ----------
  // Se intenta siempre al terminar, sin ajustes ni botones: hay móviles en
  // los que Chrome no deja vibrar a la página (el aviso principal es el sonido).
  const VIBRATION = [400, 150, 400, 150, 400];
  function vibrate() {
    if (typeof navigator.vibrate !== 'function') return;
    try { navigator.vibrate(VIBRATION); } catch (err) { /* sin vibración */ }
  }

  // ---------- Sonido (un pitido hecho por la app, sin archivo) ----------

  function prepareSound() {
    if (!settings.restSound) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audio) audio = new Ctx();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }

  // Tres pitidos cortos.
  function beep() {
    if (!audio) return;
    const t = audio.currentTime;
    [0, 0.25, 0.5].forEach(offset => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.4, t + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.18);
      osc.connect(gain).connect(audio.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.2);
    });
  }

  // ---------- Ajustes del descanso (Ajustes › Descanso) ----------
  // key: "restSeconds", "restAuto", "restSound", "restWakeLock" o "restNotify".
  // Devuelve los ajustes como han quedado.
  async function setSetting(key, value) {
    if (!(key in DEFAULTS)) throw new Error('Ajuste desconocido: ' + key);
    const clean = key === 'restSeconds' ? clampSeconds(Number(value) || DEFAULT_SECONDS) : value === true;
    settings[key] = clean;
    await storage.setDeviceSetting(key, clean);
    // Si hay un descanso contando, "pantalla encendida" se aplica ya.
    if (key === 'restWakeLock' && endsAt) {
      if (clean) keepScreenOn();
      else letScreenOff();
    }
    return { ...settings };
  }

  // Al activar el sonido en Ajustes, se oye una vez para saber cómo suena
  // (se llama al tocar el botón, así el móvil deja que suene).
  function testSound() {
    prepareSound();
    beep();
  }

  // Si la app se abre con un descanso ya en marcha, el sonido aún no está
  // preparado (el móvil solo deja prepararlo al tocar): se prepara con el
  // primer toque en cualquier sitio.
  document.addEventListener('pointerdown', () => { if (endsAt) prepareSound(); }, { passive: true });

  // ---------- Al volver a la app ----------
  // El móvil suelta "pantalla encendida" al salir de la app: se vuelve a pedir.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (endsAt) keepScreenOn();
    tick();
  });

  // ---------- Arranque: recuperar un descanso en marcha ----------
  const ready = storage.getDeviceSettings().then(device => {
    settings = readSettings(device);
    const savedEnd = Number(device.restEndsAt);
    if (!savedEnd) return;
    const now = Date.now();
    if (savedEnd > now) {
      endsAt = savedEnd;
      total = Number(device.restTotal) || Math.ceil((savedEnd - now) / 1000);
      keepScreenOn();
      startTicker();
    } else if (now - savedEnd < FORGET_AFTER_MS) {
      endsAt = savedEnd;
      finish(now - savedEnd);
    } else {
      save();   // muy antiguo: se olvida
    }
  });

  window.GymApp.timer = {
    ready,
    onChange,
    start,
    add,
    skip,
    dismiss,
    secondsFor,
    remember,
    setSetting,
    testSound,
    clampSeconds,
    STEP,
    PRESETS,
    MIN_SECONDS,
    MAX_SECONDS,
    getSettings: () => ({ ...settings })
  };
})();
