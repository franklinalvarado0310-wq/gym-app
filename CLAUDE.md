# Gym App — registro de entrenos

App web para el móvil para apuntar entrenos de gimnasio. El dueño (Franklin) no sabe programar.

- **App publicada:** https://franklinalvarado0310-wq.github.io/gym-app/
- **Repositorio:** https://github.com/franklinalvarado0310-wq/gym-app (público, rama `main`, GitHub Pages desde `main` / raíz)
- **Estado:** versión 1 publicada (diciembre 2026). Paso 12 (figura del cuerpo) a medias: con commits en local, **sin subir a GitHub**.

## Dónde lo dejamos (7 dic 2026)
- Versión 1 (pasos 1–11) publicada en GitHub Pages; Franklin ya la usa en el gimnasio.
- Paso 12 hecho en local, con commit, **SIN `git push`** (Franklin no quiere que llegue al móvil sin probar):
  - ✅ 12a figura del cuerpo (`js/body.js`) · ✅ 12b figura pequeña en cada ejercicio · ✅ 12c "Parte" del músculo (hombros, pecho, espalda; datos a la versión 3) · ✅ 12d la figura colorea solo la parte.
  - ✅ 12d-2 dibujos de detalle (hombro de lado, pecho y espalda de cerca; un color por parte: 1.ª verde, 2.ª amarillo, 3.ª azul; elegida fuerte, demás apagadas) — probado por Franklin.
  - ✅ 12e figura grande arriba del entreno (frente + espalda, todos los músculos del día en verde, respeta las partes) — probado por Franklin.
  - **12e-2 nuevo nombre e icono** (antes de publicar): la app pasa a llamarse "Fibra a Fibra", icono nuevo de fibras verdes (#3ddc84 sobre #0d0f12) y el título de arriba con el icono pequeño al lado.
  - **12f publicar** (pendiente, después del 12e-2): subir `CACHE_VERSION` en `sw.js` a `v2` y añadir `./js/body.js` a `APP_FILES`; borrar `prueba-figura.html` (página de prueba temporal); marcar paso 12 ✅; commit y `git push`.
- Para probar en el ordenador: doble clic en `index.html` (no el servidor local: el service worker serviría la versión antigua hasta el 12f).
- Aviso: una copia exportada con la versión nueva (datos v3) no se puede importar en la app antigua del móvil hasta publicar.
- Después: paso 13, foto de la máquina (cámara del móvil, imagen reducida, guardada en IndexedDB desde `storage.js`). Proponer plan y esperar aprobación antes de programar.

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
- Figura sencilla del cuerpo (frente y espalda, dibujada en SVG dentro de la app) que resalta el músculo del ejercicio: pequeña (un lado) en cada ejercicio y grande (frente + espalda) arriba del entreno con todos los músculos del día. Siempre en verde.
- "Parte" opcional del músculo (`musclePart`; null = "Todo"): Hombros anterior/lateral/posterior, Pecho superior/medio/inferior, Espalda dorsales/espalda media. Con su dibujo de detalle de colores debajo del desplegable.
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
12. Figura del cuerpo (versión 1.1) — a medias: 12a–12d ✅, 12d-2 y 12e pendientes de probar, 12f publicar (ver "Dónde lo dejamos")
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
js/catalog.js   listas de músculos, partes y equipos (códigos fijos + nombre visible) y cambiarlos
js/body.js      dibujos SVG: figura del cuerpo (frente/espalda) y dibujos de detalle de las partes
prueba-figura.html  página de prueba TEMPORAL de los dibujos (se borra en el 12f; no va en sw.js)
js/workouts.js  lógica de entrenos, ejercicios, series, sugerencias y "la última vez"
js/ui.js        dibuja las pantallas
js/backup.js    exportar / importar
js/app.js       arranque y cambio de pantallas
```
Los JS son scripts clásicos (no `type="module"`), para que la app se pueda abrir con doble clic (`file://`) al probar. Cada archivo se cuelga del objeto global `window.GymApp` (p. ej. `GymApp.storage`) y se cargan en orden en `index.html`: utils → storage → catalog → body → workouts → ui → backup → app.

Músculos, partes y equipos se guardan por su **código** (p. ej. `chest`, `upper`, `barbell`), nunca por el nombre visible; la figura del cuerpo usa esos códigos. Datos en la versión 3 (`schemaVersion: 3`, añade `musclePart`).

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
