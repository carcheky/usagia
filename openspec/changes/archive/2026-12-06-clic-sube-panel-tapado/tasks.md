# Tasks

## 1. Decisión del clic y detector

- [x] 1.1 Escribir en `scripts/test-local.js` las pruebas de `accionAlClicar`, `debeConsultarTapado`, `COVER_TIMEOUT_MS` y `covered.hwndOf`/`check` fuera de Windows. Verificar: fallan antes de implementar.
- [x] 1.2 Escribir en `scripts/test-main.js`, con un detector falso, las secuencias: abierto + tapado → sube y no se cierra; abierto + a la vista → cierra; cerrado → abre sin preguntar; fallo y tiempo agotado → cierra; doble clic; clic durante la evaluación; rearmado del ocultado; traza `clic-icono`. Verificar: fallan antes de implementar.
- [x] 1.3 Implementar `panel-logic` (`accionAlClicar`, `debeConsultarTapado`, `COVER_TIMEOUT_MS`), `card.raise`/`nativeHandle`, `covered.js` + `scripts/panel-covered.ps1` y el manejador del clic en `main.js`. Verificar: `node scripts/test.js` y ESLint en verde.
- [x] 1.4 `scripts/test-package.js`: `panel-covered.ps1` viaja en el paquete y desempaquetado. Verificar: `node scripts/test-package.js`.

## 2. Sin PowerShell residente (decisión del usuario)

- [x] 2.1 Pruebas en `scripts/test-local.js` con un `execFile` falso: un proceso por consulta con `-Hwnd` y sin `-Serve`, stdin cerrado, el hijo se mata al pasar el tope, fallos con su motivo, y `covered.js` sin `warm`/`release`/`stop` ni el script con modo servidor. Verificar: fallan antes de implementar.
- [x] 2.2 Quitar el modo servidor de `panel-covered.ps1`, su arranque al abrir el panel, la parada a los 60 s y al salir; `covered.check` lanza el script una vez y lo mata al pasar `COVER_TIMEOUT_MS`. Verificar: `node scripts/test.js` en verde.

## 3. Con chincheta, el clic también sube el panel tapado

- [x] 3.1 Pruebas: `accionAlClicar` sube con chincheta si está tapado; `debeConsultarTapado` también con chincheta; en `test-main.js`, fijado y a la vista → cierra; fijado y tapado → sube con `moveTop`, sin `aot:false` y siempre encima. Verificar: fallan antes de implementar.
- [x] 3.2 `card.raise` con chincheta: reafirmar topmost + `showInactive` + `moveTop()`, sin soltarlo. Verificar: `node scripts/test.js` en verde.

## 4. Verificación en Windows real

- [x] 4.1 Electron de Windows con un panel como el de la app (transparente, `focusable:false`, `skipTaskbar`, click-through), sin chincheta: sin nada delante → `covered:false`; WinForms y `notepad.exe` delante → `covered:true` con su título; tras `raiseOnce` el píxel del panel sale delante (`CopyFromScreen`). Verificar: salida del script de verificación.
- [x] 4.2 Con chincheta y una WinForms `TopMost` activa delante (lanzada desde la shell, con derecho a primer plano): `covered:true`; tras `card.raise` el píxel es del panel, `isAlwaysOnTop()` sigue `true` y `covered:false`. Verificar: salida del script de verificación.
- [x] 4.3 Latencia por clic del detector de consulta única y ningún `powershell.exe` de `panel-covered` vivo tras un tope ni tras salir. Verificar: medida (400–450 ms; 0 procesos).
- [ ] 4.4 Pasada a mano con la app instalada: abrir el panel, taparlo con otra ventana, clic en el icono → sube; otro clic → se cierra; con chincheta y una ventana siempre encima (p. ej. el Administrador de tareas con «Siempre visible») → sube; `debug.log` con `clic-icono`. Verificar: pasada manual (no automatizable sin ratón en la bandeja).
  - En parte (usuario, 2026-12-07): el clic en el icono devuelve el panel al frente. **Sin comprobar:** con chincheta y una ventana «siempre encima», ni `debug.log`.

## 5. Documentación

- [x] 5.1 `README.md` (Uso diario) y `docs/desarrollo.md` (Detalles finos del panel). Verificar: `test-docs.js` en verde.
- [x] 5.2 Commits `fix:` del código y `docs:` aparte. Verificar: `git status --porcelain` limpio.
