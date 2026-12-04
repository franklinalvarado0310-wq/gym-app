/*
 * catalog.js — el catálogo de ejercicios: listas de músculos y equipos,
 * y cambiar el músculo / equipo de un ejercicio.
 *
 * Cada músculo y equipo tiene un "código" fijo (p. ej. "chest") que es lo
 * que se guarda, y un nombre para mostrar ("Pecho"). Así se puede cambiar
 * el nombre que se ve sin estropear los datos guardados, y la futura
 * figura del cuerpo usará esos mismos códigos.
 */
(function () {
  'use strict';

  const storage = window.GymApp.storage;

  const MUSCLES = [
    { code: 'chest', label: 'Pecho' },
    { code: 'back', label: 'Espalda' },
    { code: 'traps', label: 'Trapecio' },
    { code: 'shoulders', label: 'Hombros' },
    { code: 'biceps', label: 'Bíceps' },
    { code: 'triceps', label: 'Tríceps' },
    { code: 'forearms', label: 'Antebrazos' },
    { code: 'abs', label: 'Abdominales' },
    { code: 'lower_back', label: 'Lumbares' },
    { code: 'glutes', label: 'Glúteos' },
    { code: 'quads', label: 'Cuádriceps' },
    { code: 'hamstrings', label: 'Isquiotibiales' },
    { code: 'calves', label: 'Gemelos' },
    { code: 'adductors', label: 'Aductores' },
    { code: 'abductors', label: 'Abductores' }
  ];

  const EQUIPMENT = [
    { code: 'machine', label: 'Máquina' },
    { code: 'barbell', label: 'Barra' },
    { code: 'dumbbell', label: 'Mancuernas' },
    { code: 'cable', label: 'Polea' },
    { code: 'bodyweight', label: 'Peso corporal' }
  ];

  function labelOf(list, code) {
    const item = list.find(x => x.code === code);
    return item ? item.label : '';
  }

  function muscleLabel(code) { return labelOf(MUSCLES, code); }
  function equipmentLabel(code) { return labelOf(EQUIPMENT, code); }

  // "Pecho · Barra", "Pecho", "" ...
  function detailsText(entry) {
    return [muscleLabel(entry.muscle), equipmentLabel(entry.equipment)].filter(Boolean).join(' · ');
  }

  // Cambia el músculo principal y/o el equipo de un ejercicio del catálogo.
  // changes: { muscle?: código o null, equipment?: código o null }
  async function updateDetails(exerciseId, changes) {
    const clean = {};
    if ('muscle' in changes) {
      if (changes.muscle && !muscleLabel(changes.muscle)) throw new Error('Músculo no válido.');
      clean.muscle = changes.muscle || null;
    }
    if ('equipment' in changes) {
      if (changes.equipment && !equipmentLabel(changes.equipment)) throw new Error('Equipo no válido.');
      clean.equipment = changes.equipment || null;
    }
    return storage.updateCatalogExercise(exerciseId, clean);
  }

  window.GymApp.catalog = {
    MUSCLES,
    EQUIPMENT,
    muscleLabel,
    equipmentLabel,
    detailsText,
    updateDetails
  };
})();
