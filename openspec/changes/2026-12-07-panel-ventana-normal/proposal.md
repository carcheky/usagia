# Proposal

## Why

En la beta.0031 instalada, el usuario abrió el panel con la chincheta, la quitó con el panel
abierto y ninguna ventana podía taparlo: «sin chincheta, que no es always top, NINGUNA ventana
puede superponerse». Medido en Windows real (docs/panel.md, «Ventana normal»): el panel era
`focusable:false` (WS_EX_NOACTIVATE) y se subía sin activarlo (topmost un instante y soltar, con
`showInactive`). La ventana del usuario seguía siendo la activa, y Windows no reordena una
ventana ya activa al hacer clic en ella: el panel quedaba delante aunque no fuera «siempre
encima». La restricción de «no robar el foco» no la pidió el usuario; antes dijo que el panel
debía ganar el foco.

## What Changes

- **Sin chincheta, ventana normal**: `focusable`, `alwaysOnTop:false` siempre (nunca topmost, ni
  un instante). Al abrirlo o subirlo con el icono se muestra y se activa (`show()` + `focus()`).
  Cualquier otra ventana a la que se haga clic, también la que estaba activa, lo tapa.
- **Quitar la chincheta con el panel abierto**: `alwaysOnTop:false`; el clic en 📌 ya activa el
  panel (es focusable), así que queda como ventana normal activa.
- **Con chincheta**: `alwaysOnTop(true, 'screen-saver')`; al abrirlo o subirlo también se activa.
  Se quita `moveTop()`.
- **Sin click-through**: el sondeo del puntero (150 ms) ya no cambia `setIgnoreMouseEvents`; solo
  anota si está encima y caduca un arrastre colgado.
- Sin cierre al perder el foco. El clic en el icono sigue decidiéndose por el z-order (detector de
  tapado), no por el foco.

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `panel-uso`: cambian «Tooltip al pasar el ratón y clic para abrir y cerrar», «Panel movible con
  posición guardada» y «Chincheta para tenerlo siempre encima».

## Impact

- `src/main/card.js` (`create`, `setInteractive`, `show`, `raise`, `bringToFront`).
- Comentarios en `src/main/main.js`, `src/main/covered.js`, `src/main/panel-logic.js`,
  `src/renderer/card.js` y `scripts/panel-covered.ps1`.
- `scripts/test-main.js`: el contrato nuevo; las pruebas del contrato anterior cambian a propósito.
- `docs/panel.md` y `README.md`.
