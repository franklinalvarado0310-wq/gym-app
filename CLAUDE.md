# Gym App — registro de entrenos

App web para el móvil para apuntar entrenos de gimnasio. El dueño (Franklin) no sabe programar.

## Qué hace (versión 1)
- Crear un entreno: fecha (obligatoria), nombre y notas (opcionales).
- Añadir ejercicios al entreno y, en cada uno, series con repeticiones y kilos.
- Ver la lista de entrenos anteriores (el más reciente arriba) y abrir el detalle.
- Editar y borrar entrenos (borrar siempre pide confirmación).
- Al añadir un ejercicio, sugerir los ya usados antes (la lista empieza vacía).
- Mostrar lo último que se hizo en ese ejercicio (kilos y repeticiones).
- Exportar e importar una copia de seguridad (archivo JSON).

Peso siempre en **kilos**.

## Requisitos técnicos
- Solo HTML, CSS y JavaScript puro. Sin frameworks, sin librerías, sin instalaciones ni paso de compilación.
- Datos guardados en el móvil (localStorage), sin cuentas ni servidor. Los datos llevan un número de versión (`schemaVersion`) para poder migrarlos en el futuro.
- PWA instalable que funciona sin internet (manifest.json + service worker `sw.js`).
- Pensada para móvil: botones grandes, letra legible, modo oscuro.
- Publicable gratis en GitHub Pages (rutas relativas, nada que necesite servidor).

## Estructura
```
index.html      esqueleto de la pantalla
styles.css      estilos (modo oscuro, móvil primero)
manifest.json   ficha de instalación de la PWA
sw.js           service worker (funcionamiento sin internet)
icons/          iconos
js/app.js       arranque y cambio de pantallas
js/storage.js   ÚNICO módulo que lee/escribe datos
js/workouts.js  lógica de entrenos, ejercicios y series
js/ui.js        dibuja las pantallas
js/backup.js    exportar / importar
```
Los JS son scripts clásicos (no `type="module"`), para que la app se pueda abrir con doble clic (`file://`) al probar. Cada archivo se cuelga del objeto global `window.GymApp` (p. ej. `GymApp.storage`) y se cargan en orden en `index.html`: storage → workouts → ui → backup → app.

Las funciones de `storage.js` devuelven promesas (async) aunque localStorage sea síncrono, para poder cambiar a un servidor en el futuro sin tocar el resto.

## Reglas
1. Explicar todo en **español sencillo, sin tecnicismos**, y decir siempre qué tiene que hacer Franklin.
2. Trabajar en **pasos pequeños**; al final de cada paso, explicar cómo probarlo y esperar su visto bueno.
3. **No escribir código nuevo sin que Franklin apruebe antes el plan.**
4. **Solo `js/storage.js` toca el almacenamiento.** El resto de la app usa sus funciones. Así, en el futuro se podrán añadir cuentas de usuario y pagos cambiando ese módulo sin rehacer lo demás.
5. Código ordenado: cada archivo con un único trabajo, nombres claros, comentarios breves en español.
6. Nunca hacer cambios que puedan borrar los datos guardados del usuario sin una migración y sin avisar.
7. Al cambiar archivos de la app, subir la versión de la caché en `sw.js` para que el móvil reciba la actualización.
