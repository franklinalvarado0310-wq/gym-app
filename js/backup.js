/*
 * backup.js — copia de seguridad: exportar todos los datos a un archivo
 * y recuperarlos desde ese archivo.
 *
 * El archivo es un JSON con esta forma:
 *   { app: "mis-entrenos", exportedAt: "2026-12-04T18:00:00.000Z",
 *     data: { ...todos los datos... },
 *     photos: [ { exerciseId: "x_...", updatedAt: "...",
 *                 image: "data:image/jpeg;base64,..." } ] }   // solo "con fotos"
 * También se aceptan archivos con solo { ...datos... } por si acaso.
 * Las fotos van como texto (base64), que ocupa ~1/3 más que la foto.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;
  const W = window.GymApp.workouts;

  // APP_ID es una marca interna: NO cambiarla aunque la app se llame ahora
  // "Fibra a Fibra", o las copias antiguas dejarían de reconocerse.
  const APP_ID = 'mis-entrenos';
  const INVALID = 'Este archivo no es una copia de seguridad de Fibra a Fibra.';
  const BASE64_GROWTH = 4 / 3;   // cuánto crece una foto al pasarla a texto

  // ---------- Fotos ↔ texto ----------

  function blobToText(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('No se ha podido leer una foto.'));
      reader.readAsDataURL(blob);
    });
  }

  function textToBlob(text) {
    const [head, base64] = text.split(',');
    const type = head.slice(5, head.indexOf(';'));
    const bytes = atob(base64);
    const array = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) array[i] = bytes.charCodeAt(i);
    return new Blob([array], { type });
  }

  // ---------- Exportar ----------

  // Cuántas fotos hay y cuánto añadirían a la copia (en bytes), para preguntar.
  async function photoInfo() {
    const stats = await storage.getPhotoStats();
    return { count: stats.count, extraBytes: Math.round(stats.bytes * BASE64_GROWTH) };
  }

  // Descarga un archivo con todos los datos (y las fotos si withPhotos).
  // Devuelve { fileName, workoutCount, photoCount }.
  async function exportToFile({ withPhotos = false } = {}) {
    const data = await storage.exportData();
    const content = { app: APP_ID, exportedAt: new Date().toISOString(), data };
    if (withPhotos) {
      const photos = await storage.getAllPhotos();
      content.photos = await Promise.all(photos.map(async p => ({
        exerciseId: p.exerciseId,
        updatedAt: p.updatedAt,
        image: await blobToText(p.blob)
      })));
    }
    const fileName = 'fibra-a-fibra-' + W.todayISO() + (withPhotos ? '-con-fotos' : '') + '.json';

    const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    // Se apunta cuándo se hizo, para el aviso "hace X días que no haces copia".
    await storage.setDeviceSetting('lastBackupAt', content.exportedAt);

    return { fileName, workoutCount: data.workouts.length, photoCount: content.photos ? content.photos.length : 0 };
  }

  // ---------- ¿Toca hacer copia? ----------

  // Días sin copia a partir de los que se avisa en la portada (más de 2 semanas).
  const REMIND_AFTER_DAYS = 14;

  // workouts: todos los entrenos. Devuelve
  //   { lastText: "Hace 5 días" o null si nunca, days, overdue }
  // days: días desde la última copia; si nunca se hizo, desde el primer
  // entreno apuntado. overdue: hay entrenos y han pasado más de 14 días.
  async function backupStatus(workouts) {
    const { lastBackupAt } = await storage.getDeviceSettings();
    const last = lastBackupAt ? W.todayISO(new Date(lastBackupAt)) : null;
    let since = last;
    if (!since && workouts.length) {
      // Cuándo se apuntó el primer entreno (o su fecha, si no se sabe).
      since = workouts
        .map(w => (w.createdAt ? W.todayISO(new Date(w.createdAt)) : w.date))
        .reduce((a, b) => (a < b ? a : b));
    }
    const days = since ? Math.max(0, W.daysAgo(since)) : 0;
    return {
      lastText: last ? W.agoText(last) : null,
      days,
      overdue: workouts.length > 0 && days > REMIND_AFTER_DAYS
    };
  }

  // ---------- Importar ----------

  // Abre el selector de archivos del móvil/ordenador.
  // Devuelve el archivo elegido (o nada si se cancela).
  function pickFile() {
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      // Sin filtro de tipo a propósito: en algunos Android el filtro ".json"
      // deja los archivos en gris y no se pueden elegir.
      input.addEventListener('change', () => resolve(input.files[0] || null));
      input.click();
    });
  }

  // Comprueba que los datos tienen la forma de una copia válida.
  function validate(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.workouts)) throw new Error(INVALID);
    if ((data.schemaVersion || 1) >= 2 && !Array.isArray(data.exercises)) throw new Error(INVALID);
    data.workouts.forEach(w => {
      const ok = w && typeof w.id === 'string' && typeof w.date === 'string' && Array.isArray(w.exercises)
        && w.exercises.every(ex => ex && typeof ex.name === 'string' && Array.isArray(ex.sets));
      if (!ok) throw new Error(INVALID);
    });
  }

  // Fotos de la copia (si las trae), ya como imágenes. Si alguna está mal, error.
  function readPhotos(list) {
    if (list == null) return [];
    if (!Array.isArray(list)) throw new Error(INVALID);
    return list.map(p => {
      const ok = p && typeof p.exerciseId === 'string' && typeof p.image === 'string'
        && /^data:image\/[a-z+.-]+;base64,/.test(p.image);
      if (!ok) throw new Error(INVALID);
      try {
        return { exerciseId: p.exerciseId, updatedAt: p.updatedAt || null, blob: textToBlob(p.image) };
      } catch (err) {
        throw new Error(INVALID);
      }
    });
  }

  // Lee el archivo y lo comprueba, SIN guardar nada todavía.
  // Devuelve { data, photos, exportedAt, workoutCount, exerciseCount, photoCount }.
  async function readBackup(file) {
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (err) {
      throw new Error(INVALID);
    }
    const wrapped = parsed && parsed.app === APP_ID;
    const data = wrapped ? parsed.data : parsed;
    validate(data);
    const photos = wrapped ? readPhotos(parsed.photos) : [];

    const exerciseNames = new Set();
    data.workouts.forEach(w => w.exercises.forEach(ex => exerciseNames.add(ex.name.trim().toLowerCase())));

    return {
      data,
      photos,
      exportedAt: parsed.exportedAt || null,
      workoutCount: data.workouts.length,
      exerciseCount: Array.isArray(data.exercises) ? data.exercises.length : exerciseNames.size,
      photoCount: photos.length
    };
  }

  // Sustituye todos los datos actuales por los de la copia. Las fotos de la
  // copia (si trae) sustituyen a las de esos ejercicios; si no trae, se
  // conservan las del móvil.
  async function restore(info) {
    await storage.importData(info.data, info.photos);
  }

  window.GymApp.backup = { photoInfo, exportToFile, backupStatus, pickFile, readBackup, restore };
})();
