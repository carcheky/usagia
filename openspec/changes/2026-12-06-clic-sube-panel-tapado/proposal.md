# Proposal

## Why

En la beta.0030, el usuario abrió el panel sin chincheta y otra ventana lo tapó. Un clic en el
icono lo **cerraba** (era el toggle), y para volver a verlo hacían falta dos clics: el panel no
gana el foco (es `focusable:false`) ni va siempre encima sin la chincheta. Pidió: «El clic en el
icono lo sube si está tapado».

## What Changes

- **Clic con el panel abierto, sin chincheta y tapado** → lo sube al frente (`raiseOnce`: topmost
  un instante y soltar, sin robar foco) en vez de cerrarlo, y el ocultado a los 10 s vuelve a
  contar desde ahí. A la vista, con chincheta o cerrado: igual que antes (cerrar / cerrar / abrir).
  La decisión es la función pura `panelLogic.accionAlClicar({visible, pinned, covered})`.
- **Detección de «tapado»** (Windows): `scripts/panel-covered.ps1` recorre el z-order desde arriba
  hasta el HWND del panel y mide, en una rejilla de 24×24 puntos, cuánto tapan las ventanas
  visibles, no minimizadas, no *cloaked* por DWM, sin `WS_EX_TOOLWINDOW`/`WS_EX_TRANSPARENT`, que no
  son de Usagia ni del shell. Tapado = ≥ 10 %. Corre como servidor de PowerShell (`-Serve`) que se
  arranca al abrir el panel y se para a los 60 s de cerrarlo (`src/main/covered.js`).
- **Respaldo**: si el detector falla, no existe (macOS/Linux) o tarda más de 1,5 s
  (`COVER_TIMEOUT_MS`), el clic cierra como siempre. Un clic mientras se evalúa no cuenta; el
  filtro de doble clic de 400 ms se mantiene.
- **Traza** `clic-icono` en `debug.log`: `{accion, covered, por, ms, error?}`.

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `panel-uso`: cambia «Tooltip al pasar el ratón y clic para abrir y cerrar» (el clic sube un
  panel tapado en vez de cerrarlo).

## Impact

- **Código:** `src/main/{panel-logic,card,main}.js`, `src/main/covered.js` (nuevo),
  `scripts/panel-covered.ps1` (nuevo, viaja desempaquetado por `asarUnpack: scripts/*.ps1`).
- **Pruebas:** `scripts/test-main.js` (detector falso: tapado, a la vista, cerrado, chincheta,
  fallo, tiempo agotado, doble clic, clic durante la evaluación, rearmado del ocultado, traza),
  `scripts/test-local.js` (`accionAlClicar`, `debeConsultarTapado`, `hwndOf`) y
  `scripts/test-package.js` (el `.ps1` viaja desempaquetado).
- **Docs:** `README.md` (Uso diario) y `docs/desarrollo.md` (Detalles finos del panel).
- **Coste:** un `powershell.exe` (~decenas de MB) vivo mientras el panel está abierto y hasta 60 s
  después; ~0,4 s de CPU al arrancarlo y ~1 ms por consulta.
