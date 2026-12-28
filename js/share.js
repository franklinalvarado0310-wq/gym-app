/*
 * share.js — compartir una rutina con un enlace, sin servidor.
 * La rutina va dentro del propio enlace: .../#/compartida/<datos>.<control>
 * No dibuja nada y no toca el almacenamiento directamente.
 *
 * <datos> es este JSON en base64 (con - y _ en vez de + y /):
 *   [1, "Mi semana", ejercicios, días]
 *   ejercicios: "Press banca con barra" (recomendado, tal cual) o
 *     [nombre, "reps"|"time"|"cardio", por lado 0|1, músculo, parte, equipo]
 *   días: [[día 1–7, división, [[nº de ejercicio, series, mín, máx], ...]], ...]
 * <control>: suma de comprobación, para notar un enlace cortado.
 *
 * NO cambiar este formato ni los nombres de los recomendados sin seguir
 * entendiendo los enlaces ya enviados (VERSION).
 * Solo viaja la rutina: ni nombre, ni entrenos, ni kilos, ni notas, ni fotos.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;
  const W = window.GymApp.workouts;
  const R = window.GymApp.routines;
  const C = window.GymApp.catalog;
  const library = window.GymApp.library;
  const { nameKey } = window.GymApp.utils;

  const VERSION = 1;
  const PATH = '/compartida/';
  const NAME_MAX = 40;        // nombre de la rutina
  const EXERCISE_MAX = 60;    // nombre de un ejercicio
  const PER_DAY_MAX = 40;     // ejercicios en un día
  const LINK_MAX = 20000;     // letras de un enlace
  const BROKEN = 'Este enlace no está completo o está mal copiado. Pide que te lo manden otra vez.';
  const NEWER = 'Esta rutina se ha hecho con una versión más nueva de la app. Actualiza la tuya (ciérrala y ábrela con internet) y toca el enlace otra vez.';

  // ---------- Texto ↔ enlace ----------

  function toBase64(text) {
    let binary = '';
    new TextEncoder().encode(text).forEach(b => { binary += String.fromCharCode(b); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64(text) {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
  }

  // Suma de comprobación corta (FNV-1a), en letras y números.
  function checksum(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    return (h >>> 0).toString(36);
  }

  // ---------- Enviar ----------

  function pack(entry, name) {
    const listed = library.findRecommended(name);
    const kind = R.kindOf(entry || listed);
    const perSide = Boolean((entry || listed || {}).perSide);
    if (listed && R.kindOf(listed) === kind && Boolean(listed.perSide) === perSide) return listed.name;
    const e = entry || {};
    return [name, kind, perSide ? 1 : 0, e.muscle || '', e.musclePart || '', e.equipment || ''];
  }

  // Lo que se manda de una rutina: { name, text, url }.
  async function linkFor(id) {
    const routine = await R.find(id);
    if (!routine.days.some(d => d.exercises.length)) throw new Error('Añade antes algún ejercicio a la rutina.');
    const catalog = await storage.getCatalog();
    const exercises = [], indexOf = new Map();
    const days = routine.days.map(d => [d.weekday, d.split || '', d.exercises.map(x => {
      const key = nameKey(x.name);
      if (!indexOf.has(key)) {
        indexOf.set(key, exercises.length);
        exercises.push(pack(catalog.find(c => c.id === x.exerciseId) || catalog.find(c => nameKey(c.name) === key), x.name));
      }
      return [indexOf.get(key), x.sets, x.min, x.max];
    })]);
    const data = toBase64(JSON.stringify([VERSION, routine.name, exercises, days]));
    return {
      name: routine.name,
      text: 'Te paso mi rutina «' + routine.name + '» de Fibra a Fibra. Toca el enlace para verla y guardarla:',
      url: location.href.split('#')[0].split('?')[0] + '#' + PATH + data + '.' + checksum(data)
    };
  }

  // ---------- Recibir ----------

  // El trozo de la rutina en un texto pegado (el enlace solo o el mensaje
  // entero), o null si no lo hay.
  function codeIn(text) {
    const match = String(text || '').match(/\/compartida\/([\w-]+(?:\.[a-z0-9]+)?)/);
    return match ? match[1] : null;
  }

  const tidy = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

  // Objetivo dentro de los límites de cómo se apunta el ejercicio.
  function cleanTarget([, sets, min, max], kind) {
    const clamp = (value, { min: low, max: high }) => Math.min(high, Math.max(low, Math.round(Number(value)) || low));
    const a = clamp(min, R.LIMITS[kind]), b = clamp(max, R.LIMITS[kind]);
    return { sets: kind === 'cardio' ? 0 : clamp(sets, R.LIMITS.sets), min: Math.min(a, b), max: Math.max(a, b) };
  }

  function unpack(item) {
    const [rawName, kind, perSide, muscle, part, equipment] = Array.isArray(item) ? item : [item];
    const name = tidy(rawName, EXERCISE_MAX);
    if (!name) throw new Error(BROKEN);
    const listed = library.findRecommended(name);
    if (!Array.isArray(item)) return { name, kind: R.kindOf(listed), perSide: Boolean(listed && listed.perSide), custom: null };
    const okMuscle = C.MUSCLES.some(m => m.code === muscle) ? muscle : null;
    return {
      name, kind: ['time', 'cardio'].includes(kind) ? kind : 'reps', perSide: perSide === 1,
      custom: {
        muscle: okMuscle,
        musclePart: okMuscle && C.partsOf(okMuscle).some(p => p.code === part) ? part : null,
        equipment: C.EQUIPMENT.some(q => q.code === equipment) ? equipment : null
      }
    };
  }

  // Lee la rutina de un enlace, comprobándolo todo (viene de fuera). Devuelve
  // { name, savedName (si ya hay otra con ese nombre), willBeActive,
  //   days: [{ weekday, label, split, splitLabel, items: [{ name, kind,
  //   perSide, custom, target, text }] }] }. Si no vale, error.
  async function read(code) {
    const [data, control] = String(code).split('.');
    if (!data || !control || code.length > LINK_MAX || checksum(data) !== control) throw new Error(BROKEN);
    let raw;
    try { raw = JSON.parse(fromBase64(data)); } catch (err) { throw new Error(BROKEN); }
    if (!Array.isArray(raw)) throw new Error(BROKEN);
    if (raw[0] > VERSION) throw new Error(NEWER);
    const [, rawName, rawExercises, rawDays] = raw;
    if (!Array.isArray(rawExercises) || !Array.isArray(rawDays)) throw new Error(BROKEN);

    const [catalog, all] = await Promise.all([storage.getCatalog(), storage.getRoutines()]);
    // Si quien la recibe ya tiene el ejercicio, manda cómo lo apunta él.
    const exercises = rawExercises.map(unpack).map(x => {
      const mine = catalog.find(c => nameKey(c.name) === nameKey(x.name));
      return mine ? { ...x, sentKind: x.kind, kind: R.kindOf(mine), perSide: Boolean(mine.perSide) } : { ...x, sentKind: x.kind };
    });
    const seen = new Set();
    const days = [];
    rawDays.forEach(d => {
      if (!Array.isArray(d) || !Array.isArray(d[2])) throw new Error(BROKEN);
      const weekday = d[0];
      if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7 || seen.has(weekday)) return;
      seen.add(weekday);
      const split = C.SPLITS.some(s => s.code === d[1]) ? d[1] : null;
      days.push({
        weekday, split, label: R.DAY_NAMES[weekday], splitLabel: R.splitLabel(split),
        items: d[2].slice(0, PER_DAY_MAX).map(t => {
          const x = Array.isArray(t) && exercises[t[0]];
          if (!x) throw new Error(BROKEN);
          // Lo apunta de otra forma (segundos en vez de repeticiones…): el
          // objetivo recibido no le sirve y se pone el de siempre.
          const target = x.kind === x.sentKind ? cleanTarget(t, x.kind) : { ...R.DEFAULT_TARGET[x.kind] };
          return { ...x, target, text: R.targetText(target, x.kind, x.perSide) };
        })
      });
    });
    if (!days.some(d => d.items.length)) throw new Error(BROKEN);
    days.sort((a, b) => a.weekday - b.weekday);
    const name = tidy(rawName, NAME_MAX) || 'Rutina recibida';
    const savedName = R.freeName(all, name);
    return { name, savedName: savedName === name ? null : savedName, willBeActive: !all.some(r => r.active), days };
  }

  // Guarda la rutina leída con read() como una más de "Mis rutinas". Solo
  // pasa a estar en uso si no hay otra. Devuelve su id.
  async function save(received) {
    const entries = new Map();
    for (const x of received.days.flatMap(d => d.items)) {
      const key = nameKey(x.name);
      if (entries.has(key)) continue;
      let { entry, created } = await W.prepareCatalogEntry(x.name, null);
      if (created && x.custom) {
        entry = await storage.updateCatalogExercise(entry.id, x.kind === 'cardio'
          ? { cardio: entry.cardio || C.OTHER_MACHINE }
          : { ...(entry.muscle ? {} : x.custom), measure: x.kind, perSide: x.perSide });
      }
      entries.set(key, entry);
    }
    const all = await storage.getRoutines();
    all.push({
      name: R.freeName(all, received.name), active: !all.some(r => r.active),
      days: received.days.map(d => ({
        weekday: d.weekday, split: d.split,
        exercises: d.items.map(x => {
          const entry = entries.get(nameKey(x.name));
          return { exerciseId: entry.id, name: entry.name, ...x.target };
        })
      }))
    });
    const saved = await storage.saveRoutines(all);
    return saved[saved.length - 1].id;
  }

  window.GymApp.share = { PATH, linkFor, codeIn, read, save };
})();
