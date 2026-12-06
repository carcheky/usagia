# Tasks

## 1. Decisión del clic y detector

- [x] 1.1 Escribir en `scripts/test-local.js` las pruebas de `accionAlClicar`, `debeConsultarTapado`, `COVER_TIMEOUT_MS` y `covered.hwndOf`/`check` fuera de Windows. Verificar: fallan antes de implementar.
- [x] 1.2 Escribir en `scripts/test-main.js`, con un detector falso, las secuencias: abierto + tapado → sube y no se cierra; abierto + a la vista → cierra; cerrado → abre sin preguntar; chincheta → cierra; fallo y tiempo agotado → cierra; doble clic; clic durante la evaluación; rearmado del ocultado; traza `clic-icono`. Verificar: fallan antes de implementar.
- [x] 1.3 Implementar `panel-logic` (`accionAlClicar`, `debeConsultarTapado`, `COVER_TIMEOUT_MS`), `card.raise`/`nativeHandle`, `covered.js` + `scripts/panel-covered.ps1` (modo servidor) y el manejador del clic en `main.js`. Verificar: `node scripts/test.js` y ESLint en verde.
- [x] 1.4 `scripts/test-package.js`: `panel-covered.ps1` viaja en el paquete y desempaquetado. Verificar: `node scripts/test-package.js`.

## 2. Verificación en Windows real

- [x] 2.1 Electron de Windows con un panel como el de la app (transparente, `focusable:false`, `skipTaskbar`, click-through): sin nada delante → `covered:false`; una ventana WinForms y `notepad.exe` delante → `covered:true` con su título; tras `raiseOnce` el píxel del panel sale delante (`CopyFromScreen`) y `covered:false`. Medir la latencia. Verificar: salida del script de verificación.
- [ ] 2.2 Pasada a mano con la app instalada: abrir el panel, taparlo con otra ventana, clic en el icono → sube; otro clic → se cierra; con chincheta → se cierra; `debug.log` con `clic-icono`. Verificar: pasada manual (no automatizable sin ratón en la bandeja).

## 3. Documentación

- [x] 3.1 `README.md` (Uso diario) y `docs/desarrollo.md` (Detalles finos del panel). Verificar: `test-docs.js` en verde.
- [x] 3.2 Commits `fix:` del código y `docs:` aparte. Verificar: `git status --porcelain` limpio.
