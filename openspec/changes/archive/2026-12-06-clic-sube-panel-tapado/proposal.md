# Proposal

## Why

En la beta.0030, el usuario abrió el panel sin chincheta y otra ventana lo tapó. Un clic en el
icono lo **cerraba** (era el toggle), y para volver a verlo hacían falta dos clics: el panel no
gana el foco (es `focusable:false`) ni va siempre encima sin la chincheta. Pidió: «El clic en el
icono lo sube si está tapado».

Tras la primera versión, decidió además: el umbral del 10 % se queda; **ningún PowerShell vivo**
(la primera versión dejaba un servidor arrancado mientras el panel estaba abierto): un proceso por
clic, aceptando ~0,5 s por clic; y **con chincheta el clic también sube el panel** si lo tapa
otra ventana «siempre encima».

## What Changes

- **Clic con el panel abierto y tapado** → lo sube al frente en vez de cerrarlo, sin robar foco, y
  el ocultado a los 10 s vuelve a contar desde ahí. Sin chincheta, con `raiseOnce` (topmost un
  instante y soltar). Con chincheta (solo lo tapa otra ventana «siempre encima»), reafirmando
  topmost y `moveTop()` sin soltarlo: sigue siempre encima. A la vista o cerrado: igual que antes
  (cerrar / abrir). La decisión es la función pura `panelLogic.accionAlClicar({visible, covered})`.
- **Detección de «tapado»** (Windows): `scripts/panel-covered.ps1 -Hwnd <n>` recorre el z-order
  desde arriba hasta el HWND del panel y mide, en una rejilla de 24×24 puntos, cuánto tapan las
  ventanas visibles, no minimizadas, no *cloaked* por DWM, sin `WS_EX_TOOLWINDOW`/
  `WS_EX_TRANSPARENT`, que no son de Usagia ni del shell. Tapado = ≥ 10 %. `src/main/covered.js`
  lo lanza **una vez por clic** (400–450 ms medidos); el script responde y sale.
- **Respaldo**: si el detector falla, no existe (macOS/Linux) o tarda más de 1,5 s
  (`COVER_TIMEOUT_MS`), se mata el proceso y el clic cierra como siempre. Un clic mientras se
  evalúa no cuenta; el filtro de doble clic de 400 ms se mantiene.
- **Traza** `clic-icono` en `debug.log`: `{accion, covered, por, ms, error?}`.

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `panel-uso`: cambia «Tooltip al pasar el ratón y clic para abrir y cerrar» (el clic sube un
  panel tapado en vez de cerrarlo, con chincheta o sin ella).

## Impact

- **Código:** `src/main/{panel-logic,card,main}.js`, `src/main/covered.js` (nuevo),
  `scripts/panel-covered.ps1` (nuevo, viaja desempaquetado por `asarUnpack: scripts/*.ps1`).
- **Pruebas:** `scripts/test-main.js` (detector falso: tapado, a la vista, cerrado, chincheta a la
  vista y tapada, fallo, tiempo agotado, doble clic, clic durante la evaluación, rearmado del
  ocultado, traza), `scripts/test-local.js` (`accionAlClicar`, `debeConsultarTapado`, `hwndOf`,
  un proceso por consulta, el hijo se mata al pasar el tope, sin modo servidor) y
  `scripts/test-package.js` (el `.ps1` viaja desempaquetado).
- **Docs:** `README.md` (Uso diario) y `docs/desarrollo.md` (Detalles finos del panel).
- **Coste:** un `powershell.exe` de ~0,4 s por clic con el panel abierto; ninguno vivo entre clics.
