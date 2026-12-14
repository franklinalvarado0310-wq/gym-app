# Fibra a Fibra — registro de entrenos de gimnasio

App web para el móvil para apuntar entrenos de gimnasio. Se llama **"Fibra a Fibra"** (nombre completo en la ficha de instalación: "Fibra a Fibra · Gym"; antes se llamaba "Mis Entrenos"). El dueño (Franklin) no sabe programar.

- **App publicada:** https://franklinalvarado0310-wq.github.io/gym-app/
- **Repositorio:** https://github.com/franklinalvarado0310-wq/gym-app (público, rama `main`, GitHub Pages desde `main` / raíz)
- **Estado:** todos los pasos (1–21) publicados en GitHub Pages; el último, el paso 21 ("Tu progreso" y récords, versión 1.5, con los textos de Descanso sin vibración), el 12 dic 2026, `CACHE_VERSION` = `v12`.

## Dónde lo dejamos (12 dic 2026)
- **Paso 21 "Tu progreso" (versión 1.5), terminado y publicado** (12 dic 2026, `CACHE_VERSION` v12). **Pendiente: que Franklin lo pruebe en el móvil.** Plan aprobado por Franklin el 12 dic 2026; sin cambios en los datos guardados (todo se calcula con los entrenos).
  - Series que cuentan en cada entreno: las marcadas con ✓; si en ese entreno no hay ninguna marcada, todas las que tienen repeticiones (`countedSets` en `workouts.js`).
  - "Mejor serie" = la más dura (decisión de Franklin): kg × (1 + reps/30) (`strength`); 70 × 10 gana a 76 × 6.
  - `progressOf` (en `getExerciseView` → `progress`, solo si el ejercicio está en el catálogo): un punto por día con el peso máximo; récords `maxWeight` y `bestSet` con la fecha de la primera vez. Sin ningún peso apuntado (peso corporal): en repeticiones (`byReps`, récord "Más repeticiones").
  - "Ver ejercicio": sección "Tu progreso" entre Músculos y Equipo (`progressSection`, `progressChart`, `recordCards` en `ui.js`): gráfica SVG con colores del tema (`--accent`, `--surface-2`, `--text-dim`), eje vertical con números redondos en kg o lb, primera y última fecha (`workouts.shortDate`), valor encima del punto más alto, tocar un punto enseña su fecha y valor debajo. Sin hacer: "Aún no has hecho este ejercicio…"; 1 entreno: "Haz este ejercicio en un entreno más para ver la gráfica" + récords.
  - Aviso de récord **al marcar ✓** (decisión de Franklin; no al escribir): `workouts.checkRecord` compara la serie con todas las demás que cuentan (otros entrenos + las otras ✓ de este); la primera vez que se hace un ejercicio y los empates no cuentan. `celebrateRecord` en `app.js`: "🏆 ¡Nuevo récord en X!" / "¡Nueva mejor serie en X!" con el peso en otra línea; `ui.showToast(text, { celebrate: true })` (borde `--warning`, 4,5 s).
  - Además (pedido por Franklin): textos de Ajustes › Descanso sin vibración ("Probar aviso … comprobar que llega", "¿Ha llegado el aviso?" / "Sí, ha llegado", ayuda sin vibrar). "Aviso al terminar" ya venía en No por defecto (`restNotify`: solo `true` lo enciende); sin cambios.
  - `APP_VERSION` '1.5', `CACHE_VERSION` v12 → ✅ publicado el 12 dic 2026.
- **Paso 20 "Temporizador de descanso" (versión 1.4), terminado y publicado** (11 dic 2026, `CACHE_VERSION` v8). **Pendiente: que Franklin lo pruebe en el móvil** (vibración al terminar, pantalla encendida mientras cuenta, bloquear a mano y ver al volver el tiempo correcto o "terminado hace…", sonido). Plan aprobado por Franklin el 11 dic 2026: barra fija abajo (`⏱ 1:12 [−15] [+15] [Saltar]`, línea que se vacía), fuera de `#app`, así que sigue contando en todas las pantallas; deja hueco al final de la página (`body.has-rest-bar`) y sube el aviso y la barra de "Seleccionar". `js/timer.js` guarda la HORA DE FIN (`restEndsAt`, `restTotal` en los ajustes del móvil), no un contador: al volver de pantalla bloqueada o al reabrir la app sigue bien; si acabó mientras estaba dormida: "Descanso terminado hace 0:40" sin vibrar (más de 5 min: se olvida). Al terminar: vibración, barra verde "¡Descanso terminado!" (se quita al tocarla o a los 10 s), pitido opcional (generado con `AudioContext`). Pantalla encendida mientras cuenta (`navigator.wakeLock`, solo con https; se vuelve a pedir al volver a la app). Con la pantalla bloqueada una app web no puede vibrar ni sonar (haría falta un servidor de notificaciones: descartado).
  - 20a barra + botón de cronómetro en la cabecera de cada ejercicio, junto a "Quitar" (dibujo SVG del color de la app, `stopwatchIcon` en `ui.js`; el emoji ⏱ salía de colores). Cambio pedido por Franklin: el botón no empieza al instante, abre un panel (`ui.restPicker`): "Descanso" + nombre del ejercicio, tiempo grande con −15 / +15 (15 s–10 min), tiempos rápidos 1:00 / 1:30 / 2:00 / 3:00 y botón grande "Comenzar" (Cancelar o tocar fuera no hace nada). Propone el último tiempo usado en ese ejercicio; si nunca, el de Ajustes (90 s); "Comenzar" lo recuerda. Ese tiempo va en el ejercicio del catálogo (`restSeconds`, opcional, sin cambiar la versión de los datos) para que **viaje en la copia de seguridad** (pedido por Franklin); `timer.secondsFor` / `timer.remember` lo leen y guardan con `storage.getCatalog` / `updateCatalogExercise`; "Borrar todo" lo borra con el catálogo. Barra: −15/+15/Saltar (restar hasta 0 = termina) → ✅ aprobado y con commit.
  - 20b ✓ en cada serie, entre la casilla de kilos y la ✕ (fila: número 40 px | reps | kg | ✓ 48 px | ✕ 36 px, separación 4 px y casillas con menos margen interior, para que las casillas sigan midiendo lo mismo que antes). `done: true` opcional en la serie (solo se guarda si está marcada; `saveWorkout` en `storage.js` lo conserva; sin cambiar la versión de los datos; viaja en la copia). `workouts.toggleSetDone`; la fila se pone en verde suave y el ✓ relleno, sin redibujar. Repetir y "+ Añadir serie" crean series sin ✓. Al marcar, el descanso empieza al momento, sin panel, con el tiempo recordado de ese ejercicio (`timer.secondsFor`), si `restAuto` (Ajustes, paso 20c); desmarcar no toca el descanso → ✅ aprobado y con commit. Detalle anterior a este paso: en un móvil de 360 px un peso con dos decimales ("102,25") no cabe entero en la casilla.
  - 20c Ajustes › "Descanso" (debajo de Apariencia): tiempo `[−15] 1:30 [+15]` (15 s–10 min, por defecto 90), Empezar al marcar una serie (Sí), Sonido (No; desde el 20g, Sí), Pantalla encendida (Sí); claves `restSeconds`, `restAuto`, `restSound`, `restWakeLock` en `gymapp:device` (no viajan en la copia; "Borrar todo" las conserva). El tiempo es el que se propone en ejercicios sin tiempo guardado; cada toque de −15/+15 se guarda sin redibujar; los Sí / No redibujan Ajustes y avisan "Guardado" (`timer.setSetting`; pantalla encendida se aplica al momento si hay un descanso contando). Al poner Sonido en Sí suena una vez (`timer.testSound`) → ✅ aprobado y con commit.
  - 20d publicar (`CACHE_VERSION` v8, `APP_VERSION` '1.4', CLAUDE.md, push) → ✅ publicado el 11 dic 2026.
  - 20e (pedido por Franklin: en su Android, con la app instalada, al terminar suena pero no vibra). La app sí pide vibrar (vibración y pitido van juntos en `finish`), así que el fallo es de Chrome o de los ajustes del móvil. Arreglo: vibración más larga (`[400, 150, 400, 150, 400]`; antes 200 ms, apenas se notaba) y fila "Probar vibración" en Ajustes › Descanso (`timer.testVibration` devuelve sent / blocked / unsupported; `testVibration` en `app.js` explica cada caso con `ui.ask`; si "sent", pregunta "¿Ha vibrado el móvil?" y, si no, da los ajustes del móvil que revisar: silencio / No molestar, intensidad de "Respuesta táctil", ahorro de batería). `.modal-text` admite saltos de línea. `APP_VERSION` '1.4.1', `CACHE_VERSION` v9 → ✅ publicado el 11 dic 2026. Resultado en el móvil de Franklin: "Probar vibración" tampoco vibra → 20f.
  - 20f aviso del sistema al terminar (pedido por Franklin, alternativa a la vibración de la página): `js/notify.js` (`permission`, `askPermission`, `show`, `close`), siempre con `registration.showNotification` del service worker (en Android el `new Notification()` no vale); solo con http(s), no con doble clic. Aviso "Descanso terminado / ¡A por la siguiente serie!", `tag: 'rest-done'`, `renotify`, `vibrate`; tocarlo abre o trae delante la app (`notificationclick` en `sw.js`). Permiso: se pide la primera vez que empieza un descanso (es al tocar ✓ o "Comenzar") y al poner "Aviso al terminar" en Sí. Sale al terminar (con la app delante, además del sonido) y también con la app en segundo plano si el final llega con menos de 2 min de retraso (`NOTICE_LATE_MS`); no con el móvil dormido (los temporizadores se paran). Se quita al empezar otro descanso, al tocar la barra verde o al Saltar (no cuando la barra se quita sola a los 10 s). Ajustes › Descanso: "Aviso al terminar" Sí / No (`restNotify`, por defecto Sí; texto pequeño según el permiso: permitido / pedirá permiso / bloqueado / solo en la app instalada) y "Probar aviso" (`testNotification` en `app.js`: bloqueado → cómo permitirlo desde el icono › Información de la aplicación › Notificaciones; mostrado → "¿Ha llegado el aviso y ha vibrado?" y, si no, qué revisar en las notificaciones del móvil). Probado con el service worker simulado (en Edge sin ventana el service worker real no llega a activarse, ni con `servidor-local.ps1`). `APP_VERSION` '1.4.2', `CACHE_VERSION` v10 → ✅ publicado el 11 dic 2026. (Los valores por defecto y la petición de permiso cambiaron en el 20g.)
  - 20g **decisión de Franklin: el aviso del fin del descanso es solo el sonido.** "Sonido al terminar" activado por defecto (`restSound`: solo `false` lo apaga); "Aviso al terminar" desactivado por defecto (`restNotify`: solo `true` lo enciende) y el permiso de notificaciones solo se pide si el usuario lo activa (al ponerlo en Sí, con "Probar aviso" o al empezar un descanso con él activado); "Probar aviso" se queda. Quitado el botón "Probar vibración" (y `timer.testVibration` / `testVibration` en `app.js`); la vibración se sigue intentando al terminar, sin ajustes ni botones (en el Android de Franklin Chrome no vibra). Además: si la app se abre con un descanso en marcha, el sonido se prepara con el primer toque en la pantalla (`pointerdown` en `timer.js`; el móvil solo deja preparar el sonido al tocar). `APP_VERSION` '1.4.3', `CACHE_VERSION` v11 → ✅ publicado el 11 dic 2026.
  - Nota de pruebas: en Edge sin ventana la ventana real es 492×768 (usar `--window-size=492,768` para las capturas); las capturas con la página bajada salen mal: medir posiciones con `--dump-dom`.
- **Paso 19 "Ajustes y bienvenida", terminado y publicado** (11 dic 2026, `CACHE_VERSION` v7). **Pendiente: el correo de "Enviar opinión"** (`FEEDBACK_EMAIL` en `app.js`, vacío) cuando Franklin cree el correo de la app. Plan aprobado por Franklin el 11 dic 2026: botón ⚙️ arriba a la derecha → `#/ajustes`, pantalla con grupos de filas tipo ajustes del móvil; sin botón Guardar (cada cambio se guarda solo, aviso "Guardado"). Perfil (nombre → saludo "Hola, …" en la portada; peso corporal; altura siempre en cm; unidades kg/lb: por dentro todo sigue en kilos, lb solo cambia lo que se ve y se escribe). Copia de seguridad (Exportar/Importar salen de "Ver todos"; "Última copia: hace X días"; franja en la portada si hace más de 14 días, o desde el primer entreno si nunca, y nada si no hay entrenos). Apariencia: Oscuro / Claro / Como el móvil (por defecto Oscuro; la figura con verdes más oscuros en claro). Borrar todos los datos con dos `ui.ask` (1.ª: cuántos entrenos, ejercicios y fotos; Borrar / Hacer copia antes / Cancelar; 2.ª: Sí, borrar todo / Cancelar); borra entrenos, catálogo, fotos y perfil; conserva tema y "bienvenida vista". Acerca de: versión, Créditos, aviso de salud, `privacidad.html` (página fija). Enviar opinión: `mailto:` con asunto y versión. Bienvenida de 3 pantallas, una vez a todos (también a quien ya tiene datos), "Ver la bienvenida otra vez" en Ajustes. Datos: el perfil va con los entrenos (datos v5 con migración, viaja en la copia); tema, fecha de la última copia y "bienvenida vista" son del móvil (aparte, no viajan); todo por `storage.js`.
  - 19a ⚙️ + Ajustes con Copia de seguridad (Exportar/Importar; ya no hay barra de abajo en "Ver todos"), Ayuda (Enviar opinión) y Acerca de (Versión `APP_VERSION` = '1.3' en `app.js`, Política de privacidad, Créditos, aviso de salud) + `privacidad.html`; el ⚙️ es un dibujo SVG del color del título (el emoji salía lila) → ✅ probado y con commit. **Correo de "Enviar opinión" aún sin poner**: `FEEDBACK_EMAIL` vacío en `app.js` (el botón avisa "aún no está disponible"); Franklin lo dará cuando cree el correo de la app (será público).
  - 19b última copia: al exportar se guarda `lastBackupAt` en los ajustes del móvil (`storage.getDeviceSettings` / `setDeviceSetting`, clave `gymapp:device`, aparte de los datos); `backup.backupStatus(workouts)` calcula los días (desde la última copia o, si nunca, desde el `createdAt` del primer entreno). Portada: franja amarilla arriba ("Hace 20 días que no haces copia de seguridad." / "Aún no has hecho ninguna…" + "Hacer copia ahora") si hay entrenos y más de 14 días; Ajustes: fila "Última copia" ("Hace 3 días" / "Nunca", en amarillo si toca). Tras exportar se redibuja la pantalla → ✅ probado y con commit.
  - 19c perfil: datos v5 (`profile: { name, bodyWeightKg, heightCm, units }`, migración que añade un perfil vacío; `cleanProfile` en `storage.js`; al importar una copia sin perfil, anterior a la v5, se conserva el del móvil). `js/profile.js` comprueba y guarda (peso 20–400 kg, guardado siempre en kg y ya preparado para lb; altura 80–250 cm, entera; coma decimal). Ajustes: grupo "Perfil" arriba con casillas que se guardan al salir de ellas o con Intro (aviso "Guardado"; si no vale, vuelve a lo guardado y sale el aviso en rojo debajo). Portada: "Hola, Franklin" arriba si hay nombre. `profile.js` y `privacidad.html` ya están en `APP_FILES` → ✅ probado y con commit.
  - Nota de pruebas: en el Edge sin ventana (headless) que uso para probar, el almacén de fotos (IndexedDB) no responde con `file://`; para probar importaciones, desactivar `indexedDB` en la página de prueba.
  - 19d kg/lb: `js/units.js` (unidades actuales; `app.js` hace `units.set(perfil.units)` antes de dibujar cada pantalla). Se guarda siempre en kg: lo escrito en lb se pasa a kg con 6 decimales (135 lb → 61,23497 kg). Se muestra en kg con 2 decimales como mucho; en lb con 1 decimal (60 kg = 132,3 lb, pedido por Franklin), salvo lo escrito en lb, que sale tal cual (100,25 lb): se reconoce porque al volver a lb da un número de 2 decimales casi exacto (diferencia < 0,000002; entre 2.400 pesos en kg habituales, solo 4 salen por casualidad con 2 decimales, sin ser un error). Cambia: casillas de peso de las series y su columna ("Kg"/"Lb"), "Última vez" y sugerencias ("8 × 132,3 lb"), peso corporal (`displayIn` / `toKgIn`). Ajustes: fila "Unidades de peso" con botones kg / lb (redibuja Ajustes, aviso "Pesos en libras"/"Pesos en kilos") → ✅ probado y con commit.
  - 19e tema: todos los colores son variables en `styles.css` (`:root` = oscuro, `:root[data-theme="light"]` = claro; también los de la figura: `--zone`, `--figure-on`, `--planned`, `--part-1..3`, `--part-2-on`, `--part-3-on`; en claro el verde de texto y botones es `#12884a` con letra blanca y el de la figura `#1fb562`). `js/theme.js` pone `data-theme` en `<html>`, cambia la barra del móvil (`theme-color`) y sigue al sistema en "Como el móvil"; se carga en el `<head>` con `utils.js` y `storage.js` para que no haya destello oscuro. La elección (`theme`: dark/light/auto, por defecto dark) va en los ajustes del móvil. Créditos y Privacidad cargan esos tres scripts para seguir el tema. Ajustes: grupo "Apariencia" con "Tema": Oscuro / Claro / Como el móvil (botones a todo lo ancho; `choiceRow` en `ui.js`, que usa también kg/lb) → ✅ probado y con commit.
  - 19f borrar todo: grupo "Tus datos" en Ajustes con "Borrar todos los datos" en rojo (debajo de Copia de seguridad). 1.ª pregunta: "Se borrarán 3 entrenos, 12 ejercicios del catálogo, 2 fotos y tu perfil…" con Borrar / Hacer copia antes / Cancelar ("Hacer copia antes" exporta y, si la copia sale bien, pasa a la 2.ª; si se cancela, no se borra nada). 2.ª: Sí, borrar todo / Cancelar. `storage.deleteAllData()` vacía las fotos y deja los datos como recién instalada (perfil vacío, kg); conserva los ajustes del móvil (tema, última copia, bienvenida). Después: aviso "Datos borrados" y a la portada. También en el apartado "Borrar tus datos" de `privacidad.html` → ✅ probado y con commit.
  - 19g bienvenida: `ui.showWelcome` (capa a pantalla completa encima de la portada, con el fondo del tema): 1) icono grande + "Bienvenido a Fibra a Fibra"; 2) "Cómo funciona" (elegir división, añadir ejercicios recomendados, apuntar series); 3) "Tus datos, en tu móvil" (sin cuentas, copia en Ajustes) + aviso de salud. "Saltar" arriba (no en la última), puntos, "Atrás" / "Siguiente" → "Empezar"; también se pasa deslizando el dedo o con las flechas. `welcomeOnce` en `app.js`: sale si no está `welcomeSeen` en los ajustes del móvil y se marca al tocar Empezar o Saltar (si se cierra la app antes, vuelve a salir). En Ajustes › Ayuda: "Ver la bienvenida otra vez" → ✅ probado y con commit.
  - 19h publicar (`CACHE_VERSION` v7, CLAUDE.md, push) → ✅ publicado el 11 dic 2026.
- **Resumen para retomar:** paso 18 **publicado** el 11 dic 2026 (`CACHE_VERSION` v6) tal cual: ficha "Ver ejercicio" sin animaciones, con la figura de músculos grande arriba y el hueco para vídeos y "▶" en Recomendados ya preparados (ningún ejercicio tiene vídeo). Pendiente (cuando Franklin quiera):
  1. Decidir de dónde salen los vídeos: posible licencia de Gym Visual o vídeos grabados por Franklin.
  2. Decidir cómo se cargan: dentro de la app, comprimidos, o bajo demanda (descargar solo el que se abre).
  Además, Franklin aún tiene que probar en el móvil el arreglo de cámara/galería (v5) y el paso 18.
  - No subir a GitHub `lista-ejercicios.csv` si aparece en la carpeta (petición de Franklin).
- **Paso 18 "Ver ejercicio", publicado sin animaciones; falta decidir los vídeos.** Plan aprobado por Franklin el 9 dic 2026: tocar el nombre de un ejercicio (en su tarjeta del entreno y en Recomendados, donde ahora el "+" de la derecha es lo que añade) abre `#/entreno/<id>/ejercicio/<nombre>` (dentro del entreno: no cuenta como salir de él, así un entreno vacío no se borra). Pantalla: nombre, vídeo si lo hay, figura con el principal en verde fuerte y los secundarios en verde apagado (`bodyFigure(..., { planned, labels })`; `planned` admite partes), "Principal / Secundarios" en texto, equipo, 4 consejos; "+ Añadir a este entreno" si aún no está. Músculo/parte/equipo del catálogo del usuario si ya lo tiene; secundarios en `library.js` (4.º dato: `'shoulders/front'`); consejos, equipo y vídeo en `js/guide.js`, por nombre exacto de Recomendados (Franklin usará esos nombres; sin equivalentes). Sin cambio de versión de datos. Hueco para vídeos grabados por Franklin: `media: { type: 'video', src }` en `guide.js` (ya se reproduce en bucle y sin sonido); falta decidir si irán en la carpeta `videos/` de la app o se añadirán desde el móvil como las fotos.
  - 20 ejercicios aprobados: Press banca con barra, Press inclinado con mancuernas, Dominadas, Jalón al pecho, Remo con barra, Press militar con barra, Elevaciones laterales con mancuernas, Curl con barra, Curl martillo, Extensión en polea con cuerda, Fondos en paralelas, Sentadilla con barra, Prensa de piernas, Extensión de cuádriceps, Peso muerto rumano con barra, Curl femoral tumbado, Hip thrust con barra, Elevación de talones de pie en máquina, Peso muerto con barra, Crunch ("Remo en polea baja" y "Face pull" cambiados por talones y Crunch; Plancha no, porque es estática).
  - 18a pantalla sin animación ("Animación próximamente"); al volver al entreno se recupera la altura de la pantalla → ✅ probado y con commit.
  - 18b **sin animaciones dibujadas** (decisión de Franklin, 9 dic 2026): se probaron un muñeco de palos y luego la figura de body-muscles moviendo los brazos; no quedaban profesionales (el deltoides no se mueve con el brazo, formas puntiagudas). No volver a proponerlas. Ahora: sin vídeo, debajo del título va directamente la figura de músculos grande (sin recuadro vacío); con vídeo (`media: { type: 'video', src }` en `guide.js`), el vídeo arriba en bucle y sin sonido, y en Recomendados el nombre lleva "▶" (`guide.hasVideo`). Ningún ejercicio tiene vídeo todavía. Además, criterio de Franklin para el principal: el músculo entero si el ejercicio lo trabaja entero → Press banca con barra (secundarios Tríceps y Hombros anterior), Remo con barra, Fondos en paralelas y Extensión de cuádriceps pasan a "Todo" (aprobado; en Recomendados salen en el grupo "Todo"); "Ver ejercicio" toma los músculos de Recomendados aunque el ejercicio ya esté en el catálogo (las tarjetas antiguas conservan su parte). → con commit, **pendiente de que Franklin lo pruebe**.
  - 18c (pendiente de acordar) vídeos: fuente (licencia de Gym Visual o propios) y forma de carga (en la app, comprimidos o bajo demanda). 18d publicar → ✅ publicado el 11 dic 2026 (`CACHE_VERSION` v6), sin vídeos.
  - Ojo al editar con PowerShell 5.1: un `.ps1` sin BOM se lee como ANSI y estropea tildes y "›" (pasó en el 18a); usar la herramienta Edit o pasar el texto en el propio comando.
- **Paso 13 (foto de la máquina), terminado y publicado.** Plan aprobado por Franklin el 9 dic 2026: una foto por ejercicio del catálogo (sale en todos los entrenos con ese ejercicio), solo en la tarjeta del ejercicio, móvil Android. Fotos en IndexedDB (base `gymapp-photos`, almacén `photos`, clave = id del catálogo, valor `{ blob, updatedAt }`), solo desde `storage.js`; sin cambio de versión de datos.
  - 13a hacer/elegir la foto (`<input type="file" accept="image/*">`; al tocar "📷 Foto" o "Cambiar foto" se pregunta con `ui.ask`: "📷 Hacer foto" = `capture="environment"`, abre directamente la cámara trasera; "🖼️ Galería" = sin `capture`, selector de fotos. Arreglo del 9 dic 2026: en el Android de Franklin, sin `capture` solo salía el selector de Fotos, sin cámara; v5), reducirla (`js/photo.js`: lado mayor 1200 px, JPEG 0.8, ~100–250 KB), cuadradito de 72 px a la derecha de la tarjeta ("📷 Foto" si no hay), verla en grande al tocarla ("atrás" del móvil la cierra con `history.pushState`, sin salir del entreno). Se pide `navigator.storage.persist()` al guardar la primera. → ✅ probado y con commit.
  - 13b "Cambiar foto" / "Borrar foto" / "Cerrar" en la foto en grande (borrar pregunta con `ui.ask`, que va por encima de la foto: z-index 50). → ✅ probado y con commit.
  - 13c copia de seguridad: opción C aprobada: al exportar, si hay fotos, se pregunta "¿Incluir fotos?" con `ui.ask` (Con fotos (+tamaño) / Sin fotos / Cancelar; archivo `...-con-fotos.json`). Las fotos van en el campo `photos` del archivo (`{ exerciseId, updatedAt, image: "data:image/jpeg;base64,..." }`, ~1/3 más que la foto). Al importar: las fotos de la copia sustituyen a las de esos ejercicios (todas o ninguna, antes de tocar los datos); si no trae, se conservan las del móvil; se borran las fotos de ejercicios que ya no existen. Además, singular/plural en los avisos de la copia (`countText` en `utils.js`). → ✅ probado y con commit.
  - 13d publicar (`CACHE_VERSION` v4, CLAUDE.md, push) → ✅ publicado el 9 dic 2026. Arreglo de cámara/galería publicado con `CACHE_VERSION` v5. Falta que Franklin lo pruebe en el móvil.
- Pasos 14, 15, 16 y 17 terminados y publicados juntos (14e, `CACHE_VERSION` v3). No queda ningún paso del plan. Opcional pendiente: pasar las demás confirmaciones del navegador (`confirm`) a `ui.ask`.
- **Paso 14 (divisiones de entrenamiento), terminado y publicado.** Plan aprobado por Franklin el 7 dic 2026:
  - 14a datos v4 + lista de divisiones (`SPLITS` en `catalog.js`); en la lista sale la división bajo cada entreno → ✅ probado y con commit.
  - 14b elegir división al crear/editar (músculos como botones que se encienden/apagan; la división es obligatoria al crear; elegir otra división sustituye los músculos marcados salvo los que tienen ejercicios; no se puede desmarcar un músculo con ejercicios: avisa "Quita antes sus ejercicios"). Solo se ven los músculos de la división (y los ya marcados); el resto, tras "+ Añadir otro músculo". Además: "Seleccionar" en la lista para borrar varios entrenos de una vez (confirma cuántos) → ✅ con commit; Franklin probó la primera versión, los dos añadidos (solo músculos de la división + borrar varios) **pendientes de que los pruebe**.
  - 14c entreno organizado por músculo (secciones que se abren/cierran: abiertas si tienen ejercicios, cerradas si están vacías; "Sin músculo" va la PRIMERA: al final pasaba desapercibida debajo de las secciones vacías y Franklin creyó que un ejercicio había desaparecido). "+ Añadir ejercicio" dentro de cada músculo sugiere primero los de ese músculo. Ejercicio nuevo o sin músculo → toma el músculo de la sección. Ejercicio que en el catálogo es de otro músculo → va a su músculo (que se añade al entreno si no estaba) y aviso corto: "Fondos se ha guardado en Tríceps". Cambiar el músculo de un ejercicio lo pasa a su sección. Abajo, "+ Añadir otro músculo" lleva a Editar. → ✅ probado y con commit (si una prueba falla sin motivo, recargar con Ctrl + F5: Chrome puede tener la versión anterior).
  - 14c-2 ejercicios recomendados (`js/library.js`, 168 ejercicios, lista revisada y aprobada por Franklin): en cada sección de músculo, plegable "Recomendados (N)" cerrado al empezar, agrupado por parte con su color en Hombros/Pecho/Espalda; tocar uno lo añade con músculo, parte y equipo. No salen los que ya están en el catálogo (los suyos van primero, en sus sugerencias). Al escribir, salen también los recomendados que coincidan ("Recomendado · …"). Escribir a mano el nombre de un recomendado también lo rellena. Cada nombre en un solo músculo. Sin cambio de versión de datos. → ✅ probado y con commit.
  - 14c-3 "Descartar" arriba del entreno, junto a "Editar": borra el entreno y vuelve a la pantalla JUSTO anterior (al crear un entreno, el formulario se queda en el historial, así "Descartar" o "atrás" vuelven a él); si tiene ejercicios pide confirmación diciendo cuántos, si está vacío no pregunta. "Inicio": va a la pantalla principal; si tiene ejercicios pregunta "¿Guardar este entreno?" (Guardar / No guardar = lo borra / Cancelar); si está vacío no pregunta. Estas preguntas usan `ui.ask` (aviso con el estilo de la app); las demás confirmaciones siguen con la ventana del navegador. Al salir de un entreno sin ejercicios a otra pantalla (no cuenta ir a su "Editar"), se borra solo y sale el aviso "Entreno vacío descartado" (`leaveEmptyWorkout` en `app.js`). Solo al salir dentro de la app: los entrenos vacíos antiguos se borran al abrirlos y salir. → ✅ probado y con commit.
  - **17 Figuras de body-muscles** (Franklin eligió el mapa SVG `body-muscles` de Ivan Vulović, licencia Apache 2.0, https://github.com/vulovix/body-muscles, v1.0.0; comparado con la figura actual el 7 dic 2026). Plan aprobado por Franklin el 7 dic 2026:
    - 17a trazos en `js/body-paths.js` + figura grande y pequeña dibujadas con ellos (`ZONES` en `body.js` dice qué músculo/parte es cada trozo; el trapecio medio es también "Espalda media"; glúteo medio = Abductores; una parte sin trozo propio colorea el músculo entero) → ✅ aprobado y con commit.
    - 17b dividir a mano (`CUTS` en `body.js`: cada trozo se corta con una línea recta; el bíceps original, que eran 3 piezas en un trazo, va separado en `body-paths.js`): pectorales redibujados en tres franjas en abanico (salen del esternón y se juntan en la axila; el superior a lo largo de la clavícula; en `body-paths.js`), Bíceps cabeza larga (por fuera) / corta (por dentro) / braquial (junto al codo, a los dos lados), Tríceps medial (abajo, encima del codo; mismo color que el lateral), Hombro posterior (el deltoides posterior del original es casi una línea: se le da la parte de fuera de `lats-upper`). `sideFor` elige solo el lado donde se ve lo pedido (si se ve por los dos, frente para `FRONT_MUSCLES`) → ✅ aprobado y con commit.
    - 17c dibujos de detalle como zoom de la misma figura (`partDiagram` en `body.js`: recuadro calculado alrededor de las partes; un solo brazo en hombro/bíceps/tríceps/antebrazo; hombro = frente y espalda juntos; `DETAIL_CONTEXT` mete en el zoom el hombro y el codo en el bíceps y el cuello en los hombros; ocupa el ancho disponible), sustituye los dibujos hechos a mano. Arreglado además el hombro de frente: en el original la pieza de dentro de "shoulder-side" es el deltoides anterior (va separada como `shoulder-front`) y lo que llamaba "shoulder-front" es el trapecio visto de frente (`traps-front`) → ✅ aprobado y con commit.
    - 17d pantalla "Créditos" (`creditos.html`, página fija sin JavaScript; enlace "Créditos" al pie de la lista, y en el paso 15 también al pie de la portada): "Figuras del cuerpo basadas en body-muscles, de Ivan Vulović, licencia Apache 2.0", enlace, nota de que hemos modificado los dibujos, texto completo de LICENSE y NOTICE; copia literal en `licencias/`; todo en `APP_FILES` → ✅ aprobado y con commit. **Paso 17 terminado.**
    Va antes del 16b. Solo se copian los trazos (sin instalar la librería ni usar su código).
  - **16 "Parte" para más músculos** (orden aprobado: 16 antes del 14d). Igual que Hombros/Pecho/Espalda: desplegable "Parte" (null = "Todo"), zonas en la figura en su sitio anatómico, dibujo de detalle con colores, recomendados agrupados por parte. Sin cambio de versión de datos (los ejercicios existentes quedan en "Todo"). Antes de cada paso, enseñar a Franklin la lista de ejercicios por parte; al terminar, enseñarle los dibujos.
    - 16a Bíceps (cabeza larga `long` / cabeza corta `short` / braquial `brachialis`; reglas: brazo detrás = larga, delante = corta, agarre neutro = braquial, brazo junto al cuerpo = "Todo") y Tríceps (solo dos partes elegibles: cabeza larga `long` = brazo por encima de la cabeza o hacia atrás, y "Lateral y medial" `lat_med`; en el dibujo de detalle se ven las tres cabezas). Lista aprobada (+9 ejercicios nuevos, 177 en total). → ✅ con commit. Sus dibujos ya son los de body-muscles (paso 17).
    - 16b Antebrazos: flexores `flexors` (muñeca con la palma arriba y agarre), extensores `extensors` (muñeca con la palma abajo), braquiorradial `brachioradialis` (curl con la palma abajo); girar la muñeca y enrollador = "Todo". Lista aprobada (+5 ejercicios, 182 en total; "Curl martillo" sigue en Bíceps y "Paseo del granjero" en Trapecio). Figura: de frente la pieza de dentro = flexores y la del lado del pulgar (`forearm-outer`) = braquiorradial; de espaldas, flexores y extensores como en el original. → ✅ aprobado y con commit.
    - 16c Cuádriceps: recto femoral `rectus` (extensiones, sissy; +"reclinado" y "a una pierna") y vastos `vasti` (sentadillas, prensa, zancadas). Gemelos: gemelo `gastroc` (rodilla estirada) y sóleo `soleus` (sentado; +con mancuernas y en multipower). Lista aprobada (+4, 186 en total; búlgara y subidas al cajón siguen en Glúteos). Figura: el trozo del centro del muslo (`quads-center`) = recto femoral; los de fuera y la "gota" de dentro (`vastus-medialis`, antes en Aductores) = vastos; pantorrilla como en el original. → ✅ aprobado y con commit.
    - 16d Trapecio: superior `upper` (encogimientos), medio `middle` (juntar omóplatos con codos abiertos), inferior `lower` (bajar omóplatos, "Y"); la zona del medio de la espalda (`traps-mid`) queda compartida con "Espalda media" (aprobado). Abdominales: recto `rectus` y oblicuos `obliques`; Plancha = "Todo". Lista aprobada (+6, 192 en total; "Face pull" sigue en Hombros posterior). Figura: en el original los nombres del abdomen están cruzados; ahora la tableta (`abs-top`, `abs-mid`, `abs-lower`) = recto y los costados (`abs-upper`, `obliques`) = oblicuos; el serrato sigue en gris. Con frente y espalda juntos, los dos recuadros del detalle tienen la misma forma (el más bajo crece centrado). → ✅ aprobado y con commit. **Paso 16 terminado.**
  - 14d figura grande: lo trabajado (músculo y parte de cada ejercicio) en verde fuerte; los músculos elegidos sin ejercicios, y las partes que faltan de un músculo ya empezado, en verde apagado (`--planned` = #23824f, bien distinto del gris); la figura sale aunque el entreno esté vacío; leyenda "Con ejercicios · Sin ejercicios" debajo (`bodyFigure(muscles, { planned })`). → ✅ aprobado y con commit.
  - 15 portada (plan aprobado): 15a pantalla de inicio con 6 botones grandes de división (2 columnas, figura frente+espalda pequeña), "Personalizado" más pequeño (abre el formulario con Personalizado elegido y músculos abiertos), 3 últimos entrenos y "Ver todos" → lista completa en su propia pantalla (con "+ Nuevo entreno" para otras fechas, Seleccionar, Exportar e Importar; Exportar/Importar solo ahí). 15b tocar una división crea el entreno de hoy (o abre el vacío de hoy de esa división si ya existe) y lo abre; título "Fibra a Fibra" lleva a la portada; "‹ Volver" vuelve a la pantalla anterior. Sin cambio de datos.
    - 15a hecho (rutas `#/` portada, `#/entrenos` lista, `#/nuevo/personalizado`; `showHome` en `ui.js`; `startToday` y `lastTrainedBySplit` en `workouts.js`). Añadidos de Franklin: "Inicio" del entreno lleva a la portada y "Descartar" en un entreno creado desde la portada vuelve a ella (por eso tocar una división, que era del 15b, ya va en el 15a); en cada botón de división, en pequeño, cuándo se entrenó por última vez ("Hoy", "Ayer", "Hace 3 días", "Hace 2 semanas", "Hace 3 meses"; solo entrenos con ejercicios; si nunca, nada). Arreglo pedido por Franklin ("en Piernas no aparecen los Gemelos"): las listas de músculos de las divisiones estaban bien, pero de frente los gemelos no se veían nunca: el "tibialis-anterior" del original son dos piezas y la tira de dentro de la espinilla es el gemelo y el sóleo vistos de frente (va aparte como `calves-front`, cortada en `CUTS`: arriba gemelo, abajo sóleo). El dibujo de detalle de los gemelos sigue solo de espaldas (`DETAIL_SIDES`). Figuras de los botones a 132 px de alto (Franklin las quiso más grandes). → ✅ aprobado y con commit.
    - 15b título "Fibra a Fibra" = enlace a la portada (sin preguntar nada: los datos ya están guardados); "‹ Volver" (en el entreno, sustituye a "‹ Entrenos", y en "Ver todos") vuelve a la pantalla anterior; si no hay anterior en la app, a la portada. Si el entreno se acaba de crear con el formulario, "‹ Volver" se salta el formulario (`createdWithForm` en `app.js`); "Descartar" sigue volviendo a él. Además, Gemelos añadido a "Cuerpo completo" (pedido por Franklin). → ✅ aprobado y con commit.
  - 14e publicar todo junto (14 + 15 + 16 + 17): `CACHE_VERSION` v3, CLAUDE.md, push → ✅ publicado el 7 dic 2026.
  - Los músculos del entreno que se muestran son siempre `muscles` + los músculos de sus ejercicios (por si se cambió el músculo de un ejercicio en el catálogo).
- Después: paso 13, foto de la máquina → hecho y publicado el 9 dic 2026 (ver arriba).

## Nombre e icono
- Nombre interno que NO se cambia aunque la app se llame "Fibra a Fibra": la marca de las copias de seguridad (`APP_ID = 'mis-entrenos'` en `backup.js`), el prefijo de la caché en `sw.js` y la clave de los datos en `storage.js` (`STORAGE_KEY = 'gymapp:data'`). Cambiarlos rompería las copias antiguas o borraría datos.
- Icono: fibras de músculo verdes `#3ddc84` sobre `#0d0f12`, curvas de (50,12) a (50,88) en un lienzo de 100 con puntos de control en x = c (`M50 12 C c 34 c 66 50 88`). Generado con System.Drawing (PowerShell):
  - 512, 192, 180 (`apple-touch-icon`): 6 líneas, c = 18, 31, 43, 57, 69, 82, grosor **2.5** (con 4.5 parecía una hoja; Franklin lo quiso más fino).
  - `icon-maskable-512.png`: el mismo dibujo reducido al 78 % para que Android no corte las puntas.
  - 32 (`favicon-32`) y el icono del título (SVG en `index.html`): 4 líneas, c = 18, 40, 60, 82, grosor 8.

## Para probar en el ordenador
Doble clic en `index.html`. El servidor local (`servidor-local.ps1`) también vale, pero el service worker puede servir la versión guardada hasta que se suba `CACHE_VERSION`.

## Más adelante
Pendiente de decidir: los vídeos de "Ver ejercicio" (paso 18c). Ideas que Franklin podría pedir: varias fotos por ejercicio, pasar los `confirm` restantes a `ui.ask`.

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
- Foto de la máquina hecha con el móvil (cámara o galería), una por ejercicio del catálogo: en pequeño en la tarjeta del ejercicio, en grande al tocarla, con "Cambiar foto" y "Borrar foto". Reducida de tamaño y guardada en IndexedDB (solo en el móvil). Al exportar la copia de seguridad se elige si van las fotos.

### Versión 1.2 — divisiones de entrenamiento
- Al crear un entreno se elige una división; trae sus músculos ya marcados y se pueden desmarcar o añadir otros. Sin nombre, el entreno se llama como su división.
- El entreno se organiza por músculo; cada músculo despliega sus ejercicios y series.
- "Repetir este entreno" copia también la división y los músculos.
- En la lista, "Seleccionar" permite marcar varios entrenos y borrarlos de una vez (pide confirmación diciendo cuántos).
- Portada: un botón grande por división (con su figura y cuándo se entrenó por última vez) que abre el entreno de hoy; "Personalizado"; los 3 últimos entrenos y "Ver todos" (lista completa, con Exportar e Importar). El título lleva a la portada y "‹ Volver" a la pantalla anterior.

| División | Músculos ya marcados |
|---|---|
| Tren superior | Pecho, Espalda, Trapecio, Hombros, Bíceps, Tríceps, Antebrazos |
| Tren inferior | Glúteos, Cuádriceps, Isquiotibiales, Gemelos, Aductores, Abductores, Lumbares, Abdominales |
| Piernas | Cuádriceps, Isquiotibiales, Glúteos, Gemelos |
| Empuje | Pecho, Hombros, Tríceps |
| Jalón | Espalda, Trapecio, Bíceps, Antebrazos |
| Cuerpo completo | Pecho, Espalda, Hombros, Bíceps, Tríceps, Cuádriceps, Isquiotibiales, Glúteos, Gemelos, Abdominales |
| Personalizado (`custom`) | ninguno |

### Versión 1.3 — ajustes y bienvenida
- Botón ⚙️ arriba a la derecha → Ajustes (cada cambio se guarda solo):
  - Perfil: nombre (saludo "Hola, …" en la portada), peso corporal, altura (cm) y unidades kg / lb.
  - Apariencia: tema Oscuro / Claro / Como el móvil.
  - Copia de seguridad: última copia, Exportar e Importar (ya no están en "Ver todos"); franja de aviso en la portada si hace más de 2 semanas.
  - Tus datos: Borrar todos los datos (dos preguntas, con "Hacer copia antes").
  - Ayuda: Enviar opinión (correo; aún sin dirección) y Ver la bienvenida otra vez.
  - Acerca de: versión, Política de privacidad (`privacidad.html`), Créditos y aviso de salud.
- Bienvenida de 3 pantallas la primera vez que se abre la app en cada móvil.

### Versión 1.4 — temporizador de descanso
- Botón de cronómetro en cada ejercicio: panel con tiempos rápidos (1:00, 1:30, 2:00, 3:00), −15 / +15 y "Comenzar". Cada ejercicio recuerda su último tiempo (viaja en la copia de seguridad).
- ✓ en cada serie (serie hecha, fila en verde): el descanso empieza solo con el tiempo de ese ejercicio.
- Barra abajo con la cuenta atrás, −15 / +15 y Saltar; sigue contando al cambiar de pantalla o cerrar la app. Al terminar: sonido (tres pitidos, activado por defecto), barra verde y, si el móvil lo permite, vibración. Opcional, desactivado por defecto: aviso del sistema (notificación; pide permiso al activarlo).
- Ajustes › Descanso: tiempo por defecto, empezar al marcar una serie, sonido, aviso al terminar, pantalla encendida mientras cuenta y Probar aviso.
- Con la pantalla bloqueada no puede vibrar ni sonar (límite de las apps web); al volver, la barra enseña el tiempo correcto.

### Versión 1.5 — tu progreso
- En "Ver ejercicio", sección "Tu progreso": gráfica del peso máximo de cada entreno (series con ✓, o todas si en ese entreno no hay ninguna marcada), en kg o lb y con el tema claro/oscuro. En ejercicios sin peso, repeticiones.
- Récords: peso máximo y mejor serie (la más dura contando kilos y repeticiones), con su fecha.
- Con pocos datos, un mensaje en vez de la gráfica.
- Al marcar ✓ una serie que bate un récord: aviso "🏆 ¡Nuevo récord en Press banca!".

Peso guardado siempre en **kilos**; en Ajustes se puede elegir verlo y escribirlo en libras (`js/units.js` convierte).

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
12. ✅ Figura del cuerpo (versión 1.1) + nombre "Fibra a Fibra" e icono nuevo — publicado
13. ✅ Foto de la máquina (versión 1.1) — publicado
14. ✅ Divisiones de entrenamiento (versión 1.2) — publicado
15. ✅ Portada (divisiones como botones, últimos entrenos, "Ver todos") — publicado
16. ✅ "Parte" para más músculos — publicado
17. ✅ Figuras de body-muscles y pantalla "Créditos" — publicado
18. ✅ "Ver ejercicio" (músculos, equipo y consejos; hueco para vídeos) — publicado sin vídeos
19. ✅ Ajustes (perfil, kg/lb, tema, copia de seguridad, borrar todo, acerca de) y bienvenida (versión 1.3) — publicado
20. ✅ Temporizador de descanso (versión 1.4) — publicado
21. ✅ Tu progreso: gráfica, récords y aviso de récord (versión 1.5) — publicado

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
icons/          iconos (fibras verdes sobre #0d0f12; ver "Nombre e icono")
servidor-local.ps1  servidor de pruebas en http://localhost:8080 (no hay Python ni Node en este PC)
creditos.html   pantalla "Créditos" (origen y licencia de los dibujos de la figura)
privacidad.html política de privacidad (página fija, se abre desde Ajustes)
licencias/      copia literal de LICENSE y NOTICE de body-muscles
js/utils.js     pequeñas ayudas compartidas (comparar nombres, etc.)
js/units.js     kilos o libras: convertir y escribir los pesos (se guardan siempre en kg)
js/storage.js   ÚNICO módulo que lee/escribe datos
js/theme.js     tema oscuro / claro / como el móvil (pone data-theme en <html>)
js/catalog.js   listas de músculos, partes, equipos y divisiones (códigos fijos + nombre visible) y cambiarlos
js/library.js   ejercicios recomendados por músculo (solo datos: nombre, parte, equipo, secundarios)
js/guide.js     fichas de "Ver ejercicio": equipo necesario, consejos y vídeo (solo datos)
js/body-paths.js  trazos SVG de la figura (de body-muscles, Apache 2.0; solo datos)
js/body.js      figura del cuerpo (qué músculo es cada trazo y colorearlo) y dibujos de detalle de las partes
js/photo.js     elegir una foto (cámara o galería) y reducirla de tamaño (no guarda nada)
js/workouts.js  lógica de entrenos, ejercicios, series, sugerencias, "la última vez", progreso y récords
js/notify.js    avisos del sistema (notificaciones) al terminar el descanso: permiso, mostrar y quitar
js/timer.js     temporizador de descanso (cuenta con la hora de fin; vibración, pitido, pantalla encendida; no dibuja)
js/profile.js   perfil de Ajustes (nombre, peso corporal, altura): comprobar y guardar
js/ui.js        dibuja las pantallas
js/backup.js    exportar / importar
js/app.js       arranque y cambio de pantallas
```
Los JS son scripts clásicos (no `type="module"`), para que la app se pueda abrir con doble clic (`file://`) al probar. Cada archivo se cuelga del objeto global `window.GymApp` (p. ej. `GymApp.storage`) y se cargan en orden en `index.html`: en el `<head>`, utils → storage → theme (para poner el tema antes de dibujar); al final del `<body>`, units → catalog → library → guide → body-paths → body → photo → workouts → notify → timer → profile → ui → backup → app.

Músculos, partes y equipos se guardan por su **código** (p. ej. `chest`, `upper`, `barbell`), nunca por el nombre visible; la figura del cuerpo usa esos códigos. Las divisiones igual (`upper`, `push`, `custom`...). Datos en la versión 5 (`schemaVersion: 5`: la 3 añadió `musclePart`; la 4 añade `split` y `muscles` a cada entreno, y los entrenos antiguos pasan a `custom` con los músculos de sus ejercicios; la 5 añade `profile`, el perfil de Ajustes, que viaja en la copia). Los ajustes de cada móvil (fecha de la última copia, tema y bienvenida vista) van aparte, en la clave `gymapp:device`, y no viajan en la copia.

Las funciones de `storage.js` devuelven promesas (async) aunque localStorage sea síncrono, para poder cambiar a un servidor en el futuro sin tocar el resto.

## Publicar una actualización
Solo cuando Franklin lo pida (regla 9).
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
8. Al terminar cada paso confirmado, guardarlo con un commit de Git **solo cuando Franklin lo pida** (ver regla 9).
9. **Antes de cambiar cualquier archivo, enséñame siempre un plan y espera a que yo lo apruebe. Nunca hagas commit ni publiques sin que yo lo pida.**

## Imágenes y vídeos de ejercicios
1. **Código de cada ejercicio:** cada ejercicio tiene un código fijo de tres letras y tres números (PEC-001, BIC-001, HOM-001, PIE-001...). Sus archivos se llaman con ese código (por ejemplo `PEC-001.png` y `PEC-001.mp4`).
2. **Imágenes:**
   - Cuadradas (1:1).
   - Siempre el mismo personaje.
   - Sin texto ni logos.
   - Rojo = músculo principal; naranja = músculo secundario. Solo se colorean los músculos que se ven en la imagen.
3. **El recuadro con el código, el nombre y la leyenda lo pone la app**, nunca la imagen.
4. **Vídeos:**
   - De 5 a 6 segundos.
   - Cuadrados (1:1) y sin sonido.
   - En bucle: un movimiento completo (subida + bajada) que empieza y acaba en la misma postura.
5. **Carpeta:** las imágenes y los vídeos van en la carpeta `media/` de la app.
6. **Antes de generar imágenes o vídeos con una IA conectada**, decirle a Franklin cuántos se van a hacer y si gastan cuota o dinero, y esperar su permiso.
