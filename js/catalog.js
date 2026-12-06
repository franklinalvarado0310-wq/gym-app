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

  // Partes de algunos músculos (opcional). Sin parte (null) = "Todo".
  // "short" es lo que se ve entre paréntesis: "Espalda (media)".
  const MUSCLE_PARTS = {
    shoulders: [
      { code: 'front', label: 'Anterior', short: 'anterior' },
      { code: 'side', label: 'Lateral', short: 'lateral' },
      { code: 'rear', label: 'Posterior', short: 'posterior' }
    ],
    chest: [
      { code: 'upper', label: 'Superior', short: 'superior' },
      { code: 'middle', label: 'Medio', short: 'medio' },
      { code: 'lower', label: 'Inferior', short: 'inferior' }
    ],
    back: [
      { code: 'lats', label: 'Dorsales', short: 'dorsales' },
      { code: 'mid', label: 'Espalda media', short: 'media' }
    ]
  };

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

  // Partes de un músculo ([] si no tiene).
  function partsOf(muscleCode) { return MUSCLE_PARTS[muscleCode] || []; }

  function findPart(muscleCode, partCode) {
    return partsOf(muscleCode).find(p => p.code === partCode) || null;
  }

  // "Hombros (lateral)", "Hombros", "" ...
  function muscleText(entry) {
    const name = muscleLabel(entry.muscle);
    const part = findPart(entry.muscle, entry.musclePart);
    return name && part ? name + ' (' + part.short + ')' : name;
  }

  // "Hombros (lateral) · Mancuernas", "Pecho", "" ...
  function detailsText(entry) {
    return [muscleText(entry), equipmentLabel(entry.equipment)].filter(Boolean).join(' · ');
  }

  // Cambia el músculo principal, su parte y/o el equipo de un ejercicio del catálogo.
  // changes: { muscle?: código o null, musclePart?: código o null, equipment?: código o null }
  // Al cambiar el músculo, la parte vuelve a "Todo" (salvo que venga también).
  async function updateDetails(exerciseId, changes) {
    const clean = {};
    if ('muscle' in changes) {
      if (changes.muscle && !muscleLabel(changes.muscle)) throw new Error('Músculo no válido.');
      clean.muscle = changes.muscle || null;
      clean.musclePart = null;
    }
    if (changes.musclePart) {
      let muscle = clean.muscle;
      if (!('muscle' in changes)) {
        const entry = (await storage.getCatalog()).find(x => x.id === exerciseId);
        muscle = entry ? entry.muscle : null;
      }
      if (!findPart(muscle, changes.musclePart)) throw new Error('Parte del músculo no válida.');
      clean.musclePart = changes.musclePart;
    } else if ('musclePart' in changes) {
      clean.musclePart = null;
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
    MUSCLE_PARTS,
    partsOf,
    muscleText,
    muscleLabel,
    equipmentLabel,
    detailsText,
    updateDetails
  };
})();
