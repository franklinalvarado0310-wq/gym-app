# Gym App — registro de entrenos

App web para el móvil para apuntar entrenos de gimnasio. El dueño (Franklin) no sabe programar.

- **App publicada:** https://franklinalvarado0310-wq.github.io/gym-app/
- **Repositorio:** https://github.com/franklinalvarado0310-wq/gym-app (público, rama `main`, GitHub Pages desde `main` / raíz)
- **Estado:** versión 1 terminada y publicada (diciembre 2026). Siguiente: versión 1.1 (pasos 12 y 13).

## Dónde lo dejamos (4 dic 2026)
- Versión 1 (pasos 1–11) hecha, probada en el ordenador, con commit y subida a GitHub Pages.
- Pendiente de confirmar por Franklin: instalarla en el móvil, pasar los datos con Exportar/Importar copia y probarla en modo avión.
- **Siguiente paso: versión 1.1** → paso 12, figura del cuerpo (SVG frente/espalda que resalta el músculo, usando los códigos de `catalog.js`), y paso 13, foto de la máquina (cámara del móvil, imagen reducida, guardada en IndexedDB desde `storage.js`). Proponer plan y esperar aprobación antes de programar.

## Qué hace
### Versión 1
- Crear un entreno: fecha (obligatoria), nombre y notas (opcionales).
- Añadir ejercicios al entreno y, en cada uno, series con repeticiones y kilos. "+ Añadir serie" copia la serie anterior.
- Ver la lista de entrenos anteriores (el más reciente arriba) y abrir el detalle.
- Editar y borrar entrenos (borrar siempre pide confirmación).
- "Repetir este entreno": copia un entreno con fecha de hoy, mismo nombre, ejercicios y series (sin las notas); el original no se toca.
- **Catálogo de ejercicios**: cada ejercicio (p. ej. "Press banca") existe una sola vez, con su músculo y equipo. La lista empieza vacía y se llena al usarla.
- Al añadir un ejercicio, sugerir los del catálogo.
- Mostrar lo último que se hizo en ese ejercicio (kilos y repeticiones).
- Cada ejercicio del catálogo tiene **un músculo principal** y un **tipo de equipo**. Los datos ya dejan sitio para músculos secundarios en el futuro (`secondaryMuscles`).
- Exportar e importar una copia de seguridad (archivo JSON).

### Versión 1.1
- Figura sencilla del cuerpo (frente y espalda, dibujada en SVG dentro de la app) que resalta el músculo del ejercicio.
- Foto de la máquina hecha con el móvil, guardada con el ejercicio del catálogo (reducida de tamaño; necesitará IndexedDB porque localStorage tiene poco espacio).

Peso siempre en **kilos**.

**Músculos:** Pecho, Espalda, Trapecio, Hombros, Bíceps, Tríceps, Antebrazos, Abdominales, Lumbares, Glúteos, Cuádriceps, Isquiotibiales, Gemelos, Aductores, Abductores.

**Equipo:** Máquina, Barra, Mancuernas, Polea, Peso corporal.

## Plan de pasos
1. ✅ CLAUDE.md
2. ✅ Esqueleto visual (modo oscuro)
3. ✅ Almacén de datos (`storage.js`)
4. ✅ Crear entrenos y ver la lista
5. ✅ Ejercicios y series
6. ✅ Editar y borrar entrenos
7. ✅ Catálogo de ejercicios + sugerencias + "la última vez" (migra los datos a la versión 2)
8. ✅ Músculo y equipo en cada ejercicio del catálogo
9. ✅ Copia de seguridad (exportar / importar)
10. ✅ Instalable y sin internet (manifest + service worker)
11. ✅ Publicar en GitHub Pages — **fin de la versión 1**
12. Figura del cuerpo (versión 1.1)
13. Foto de la máquina (versión 1.1)

## Requisitos técnicos
- Solo HTML, CSS y JavaScript puro. Sin frameworks, sin librerías, sin instalaciones ni paso de compilación.
- Datos guardados en el móvil (localStorage), sin cuentas ni servidor. Los datos llevan un número de versión (`schemaVersion`) y `storage.js` convierte los datos antiguos (migración) al cargarlos o importarlos.
- PWA instalable que funciona sin internet (manifest.json + service worker `sw.js`).
- Pensada para móvil: botones grandes, letra legible, modo oscuro.
- Publicable gratis en GitHub Pages (rutas relativas, nada que necesite servidor).

## Estructura
```
index.html      esqueleto de la pantalla
styles.css      estilos (modo oscuro, móvil primero)
manifest.json   ficha de instalación de la PWA
sw.js           service worker (funcionamiento sin internet)
icons/          iconos (generados con System.Drawing: mancuerna verde sobre #121417)
servidor-local.ps1  servidor de pruebas en http://localhost:8080 (no hay Python ni Node en este PC)
js/utils.js     pequeñas ayudas compartidas (comparar nombres, etc.)
js/storage.js   ÚNICO módulo que lee/escribe datos
js/catalog.js   listas de músculos y equipos (códigos fijos + nombre visible) y cambiar músculo/equipo
js/workouts.js  lógica de entrenos, ejercicios, series, sugerencias y "la última vez"
js/ui.js        dibuja las pantallas
js/backup.js    exportar / importar
js/app.js       arranque y cambio de pantallas
```
Los JS son scripts clásicos (no `type="module"`), para que la app se pueda abrir con doble clic (`file://`) al probar. Cada archivo se cuelga del objeto global `window.GymApp` (p. ej. `GymApp.storage`) y se cargan en orden en `index.html`: utils → storage → catalog → workouts → ui → backup → app.

Músculos y equipos se guardan por su **código** (p. ej. `chest`, `barbell`), nunca por el nombre visible; la futura figura del cuerpo usará esos códigos.

Las funciones de `storage.js` devuelven promesas (async) aunque localStorage sea síncrono, para poder cambiar a un servidor en el futuro sin tocar el resto.

## Publicar una actualización
1. Subir `CACHE_VERSION` en `sw.js` si ha cambiado algún archivo de la app (y añadir a `APP_FILES` los archivos nuevos).
2. Commit y `git push`. GitHub Pages publica solo en 1–2 minutos.
3. En el móvil, la app instalada se actualiza al abrirla con internet (a veces hace falta cerrarla y abrirla dos veces).

**Conexión de este PC:** sale a internet por un móvil conectado por USB y ~50 % de las conexiones fallan ("Failed to connect to github.com:443 after 21 s"). No es proxy, ni Git, ni cortafuegos (comprobado). Para subir, reintentar en bucle:
`for ($i=1; $i -le 10; $i++) { git push; if ($LASTEXITCODE -eq 0) { break } }`
Las credenciales de GitHub las guarda Git Credential Manager (el primer inicio de sesión lo hizo Franklin en su terminal).

## Reglas
1. Explicar todo en **español sencillo, sin tecnicismos**, y decir siempre qué tiene que hacer Franklin.
2. Trabajar en **pasos pequeños**; al final de cada paso, explicar cómo probarlo y esperar su visto bueno.
3. **No escribir código nuevo sin que Franklin apruebe antes el plan.**
4. **Solo `js/storage.js` toca el almacenamiento.** El resto de la app usa sus funciones. Así, en el futuro se podrán añadir cuentas de usuario y pagos cambiando ese módulo sin rehacer lo demás.
5. Código ordenado: cada archivo con un único trabajo, nombres claros, comentarios breves en español.
6. Nunca hacer cambios que puedan borrar los datos guardados del usuario sin una migración y sin avisar.
7. Al cambiar archivos de la app, subir la versión de la caché en `sw.js` para que el móvil reciba la actualización.
8. Al terminar cada paso confirmado, guardarlo con un commit de Git.
