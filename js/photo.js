/*
 * photo.js — elegir una foto (cámara o galería) y reducirla de tamaño.
 * No guarda nada: eso lo hace storage.js.
 */
(function () {
  'use strict';

  const MAX_SIDE = 1200;   // lado más largo de la foto guardada, en píxeles
  const QUALITY = 0.8;     // calidad JPEG (0–1): buena vista y poco peso

  // Abre la cámara o la galería del móvil. Devuelve el archivo elegido.
  //   source 'camera'  → abre directamente la cámara trasera
  //   source 'gallery' → abre el selector de fotos
  // (En Android, sin "capture" solo sale el selector de fotos, sin cámara;
  // por eso hay dos opciones.) En el ordenador, las dos abren el selector
  // de archivos. Si se cancela, la promesa no termina nunca: no hay nada que hacer.
  function pickImage(source) {
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      if (source === 'camera') input.setAttribute('capture', 'environment');
      input.addEventListener('change', () => {
        if (input.files && input.files[0]) resolve(input.files[0]);
      });
      input.click();
    });
  }

  // Abre la imagen (girada según la tenga el móvil, por eso
  // imageOrientation 'from-image').
  async function decode(file) {
    if (window.createImageBitmap) {
      try {
        return await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch (err) {
        // Algunos navegadores no aceptan la opción: se prueba de la otra forma.
      }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // Devuelve la foto reducida (JPEG, lado más largo MAX_SIDE).
  async function shrink(file) {
    if (!file.type.startsWith('image/')) throw new Error('El archivo elegido no es una imagen.');
    let image;
    try {
      image = await decode(file);
    } catch (err) {
      throw new Error('No se ha podido abrir la imagen.');
    }
    const width = image.width;
    const height = image.height;
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (image.close) image.close();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob) throw new Error('No se ha podido reducir la imagen.');
    return blob;
  }

  window.GymApp.photo = { pickImage, shrink };
})();
