/*
 * backup.js — copia de seguridad: exportar todos los datos a un archivo
 * y recuperarlos desde ese archivo.
 *
 * El archivo es un JSON con esta forma:
 *   { app: "mis-entrenos", exportedAt: "2026-12-04T18:00:00.000Z", data: { ...todos los datos... } }
 * También se aceptan archivos con solo { ...datos... } por si acaso.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;
  const W = window.GymApp.workouts;

  // APP_ID es una marca interna: NO cambiarla aunque la app se llame ahora
  // "Fibra a Fibra", o las copias antiguas dejarían de reconocerse.
  const APP_ID = 'mis-entrenos';
  const INVALID = 'Este archivo no es una copia de seguridad de Fibra a Fibra.';

  // ---------- Exportar ----------

  // Descarga un archivo con todos los datos. Devuelve el nombre del archivo.
  async function exportToFile() {
    const data = await storage.exportData();
    const content = { app: APP_ID, exportedAt: new Date().toISOString(), data };
    const fileName = 'fibra-a-fibra-' + W.todayISO() + '.json';

    const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    return { fileName, workoutCount: data.workouts.length };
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

  // Lee el archivo y lo comprueba, SIN guardar nada todavía.
  // Devuelve { data, exportedAt, workoutCount, exerciseCount }.
  async function readBackup(file) {
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (err) {
      throw new Error(INVALID);
    }
    const data = parsed && parsed.app === APP_ID ? parsed.data : parsed;
    validate(data);

    const exerciseNames = new Set();
    data.workouts.forEach(w => w.exercises.forEach(ex => exerciseNames.add(ex.name.trim().toLowerCase())));

    return {
      data,
      exportedAt: parsed.exportedAt || null,
      workoutCount: data.workouts.length,
      exerciseCount: Array.isArray(data.exercises) ? data.exercises.length : exerciseNames.size
    };
  }

  // Sustituye todos los datos actuales por los de la copia.
  async function restore(data) {
    await storage.importData(data);
  }

  window.GymApp.backup = { exportToFile, pickFile, readBackup, restore };
})();
