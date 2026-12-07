# Tasks

## 1. Ratón fijo: sin `hoverMode`

- [x] 1.1 Sustituir en `scripts/test-local.js` y `test-accounts.js` las pruebas de `hoverMode`/migración por las del comportamiento fijo (config vieja con `hoverMode`/`showOnHover` se sanea y desaparece al guardar; `generalPatch` los ignora). Verificar: las pruebas viejas ya no existen y las nuevas pasan.
- [x] 1.2 Quitar `hover-mode.js`, `hoverMode` de `config.js`, `settings.js`, la ventana de configuración y `main.js` (el hover solo refresca datos viejos; el clic abre/cierra). Verificar: `node scripts/test.js` en verde y `eslint` limpio.

## 2. Chincheta y Releases

- [x] 2.1 Escribir las pruebas de `panel-logic` (URL de releases permitida, `normalizePinned`) y de `pinned` en `config`. Verificar: fallan antes de implementar.
- [x] 2.2 Implementar `src/main/panel-logic.js`, la clave `pinned`, los IPC `card:pin` y `card:releases` y los botones del pie con su estado visual. Verificar: `scripts/test-renderer.js` en verde.
- [x] 2.3 Chincheta = solo «siempre encima»: `alwaysOnTop` sigue a `pinned` desde la creación de la ventana; sin chincheta el panel sale arriba al abrirlo (`moveTop`). Verificar: secuencias de `scripts/test-main.js` (pulsar → true, quitar → false, sobrevive a un reinicio).

## 3. Cierre: con clic, y a los 10 s solo sin chincheta

- [x] 3.1 Escribir en `scripts/test-main.js` «clic → apartar el ratón → 10 min → sigue abierto» y «clic → clic → cerrado». Verificar: la primera falla con el cierre diferido.
- [x] 3.2 Quitar el cierre diferido (`debeCerrarPorInactividad`, `hideTimer`), `hoverCloseDelayMs` (se descarta al leer y al guardar) y su control de la ventana de configuración. Verificar: `node scripts/test.js` en verde.

- [x] 3.3 Cambio de rumbo: sin chincheta el panel se oculta a los 10 s (`AUTO_HIDE_MS`, función pura `autoOcultar`) con el ratón fuera del icono y del panel; con chincheta no se cierra solo; fijar cancela y desfijar rearma; el arrastre no cuenta. Verificar: secuencias de `test-main.js` (clic → apartar → 10 s → cerrado; volver a los 9 s; fijar/desfijar; arrastre) y `autoOcultar` en `test-local.js`, en rojo y luego en verde.

## 4. Panel movible con posición guardada

- [x] 4.1 Escribir las pruebas de `dragPosition`, `clampToArea`, `posicionEnPantalla`, `panelPosition` y del arrastre del renderer (no arrastra desde botones), y las secuencias de `test-main.js` (arrastrar → cerrar → reabrir; reinicio; monitor quitado; cambio de resolución; «Colocar junto al icono»). Verificar: fallan antes de implementar.
- [x] 4.2 Implementar el arrastre manual por IPC, la posición guardada en `config.json`, su restauración ajustada a un monitor existente, la recolocación en `display-removed`/`display-metrics-changed` y la entrada «Colocar junto al icono». Verificar: `node scripts/test.js` en verde.
- [x] 4.3 Arrastre que caduca sin actividad en 2 s y se olvida al abrir. Verificar: secuencia «mousedown sin mouseup» de `test-main.js`.
- [ ] 4.4 Comprobar a mano con Windows real: arrastrar desde varios puntos, que los botones sigan funcionando, que la posición sobreviva a un reinicio, que el panel sin chincheta quede tapado por otra ventana y con chincheta no, y que solo un clic en el icono lo cierre. Verificar: pasada manual (no automatizable sin ratón).
  - En parte (usuario, 2026-12-07): arrastre, bien. **Sin comprobar** expresamente: que la posición sobreviva a un reinicio. El cierre «solo con clic» ya no aplica: sin chincheta se oculta a los 10 s (comprobado).

## 5. Fallos de la auditoría

- [x] 5.1 Ancla en los botones `SystemTray.*` (no el botón anclado de la barra de tareas) y sin buscarla con el panel abierto. Verificar: `pickTrayIcon` en `test-local.js` con el volcado real y la secuencia del ancla en `test-main.js`.
- [x] 5.2 «Buscar ahora» por la búsqueda del proceso principal y con el canal del desplegable; búsqueda manual con la automática apagada sin borrar el aviso; «Actualizar a X» empieza la descarga. Verificar: secuencias de actualizaciones de `test-main.js` en rojo y luego en verde.
- [x] 5.3 Campo vacío = no cambiar; menú sin «Actualizar datos». Verificar: `test-main.js`, `test-local.js` y `test-renderer.js`.
- [x] 5.4 Animación: cancelar el bucle `requestAnimationFrame` al repintar o cerrar y no reiniciarla con el refresco al abrir. Verificar: `test-renderer.js` en rojo y luego en verde.
- [x] 5.5 Trazas del panel en `debug.log` con el modo debug. Verificar: secuencia de trazas de `test-main.js`.

## 6. Documentación y cierre

- [x] 6.1 Actualizar `README.md` (introducción, configuración, actualizaciones, `config.json` e interacción), los textos del aviso de iconos ocultos y la etiqueta del modo debug. Verificar: suite `test-docs.js` en verde.
- [x] 6.2 Commits `feat:`/`fix:` del código y `docs:` aparte para este cambio. Verificar: `git status --porcelain` limpio.
