# Tasks

## 1. El estado llega a la ventana

- [x] 1.1 Escribir en `scripts/test-local.js` (rojo) las pruebas del payload: `snapshot()` con un
  estado `{phase, version, percent, error}` devuelve ese estado saneado, una fase desconocida vuelve
  a `idle`, el porcentaje se recorta a 0..100 y, sin hook, el estado es `idle`. Verificar: fallan
  solo esas pruebas.
- [x] 1.2 Implementar en `src/main/settings.js` el hook `updateState` de `register()` y el campo
  `update` de `snapshot()`, con el saneado. Verificar: pruebas de 1.1 en verde.
- [x] 1.3 Pasar el estado desde `src/main/main.js`
  (`settings.register({ updateState: () => ... })`). Verificar: la app arranca y la ventana no se
  rompe (`npm run preview:settings`).

## 2. El botón solo si hay algo listo

- [x] 2.1 Escribir en `scripts/test-renderer.js` (rojo) las pruebas de `zonaActualizacion(update)`
  (fase `ready` → botón visible y activo; `downloading` → visible y desactivado con el progreso;
  `available` → sin botón y texto con la versión; `idle`/`error` → sin botón) y las de la ventana
  (el botón sale oculto sin actualización y visible con una lista). Verificar: fallan solo esas
  pruebas.
- [x] 2.2 Implementar `zonaActualizacion()` en `src/renderer/settings.js` y pintar el botón y el
  texto de estado (`<p id="updateStatus">`) en `src/renderer/settings.html`. Verificar: pruebas de
  2.1 en verde.
- [x] 2.3 Refrescar el estado: al abrir (ya se pide en `init()`), tras "Buscar ahora" y con un
  sondeo corto mientras la ventana está abierta. Verificar: pruebas de 2.1 en verde y
  `npm run preview:settings` sin errores.

## 3. Cierre

- [x] 3.1 Documentar en `STATUS.md` (con la fecha y el índice regenerado) y en `FINDINGS.md` lo que
  se descubra. Verificar: `npm test` (suite `test-docs.js`) en verde.
- [ ] 3.2 Commit `fix:` con 1.x y 2.x (la prueba va en el mismo commit que el arreglo). Verificar:
  `git status --porcelain` limpio y `commitlint` aceptado.
