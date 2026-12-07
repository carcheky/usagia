# Tasks

## 1. Pruebas en rojo

- [x] 1.1 Secuencias en `scripts/test-main.js`: doble clic → 0 refrescos extra y uno cada 30 s; otro doble clic → `refreshSeconds`; reinicio simulado → sigue activo; ajuste cambiado → nuevo intervalo, vacío no cambia, mínimo 15. Verificar: fallan antes de implementar.
- [x] 1.2 `scripts/test-local.js` (`fastRefresh`, `fastRefreshSeconds`, `generalPatch`, `snapshot`) y `scripts/test-renderer.js` (botón marcado, `dblclick`, sin refresco doble, no deshabilitado mientras refresca, campo de la ventana). Verificar: fallan antes de implementar.

## 2. Implementación

- [x] 2.1 Claves `fastRefresh` y `fastRefreshSeconds` en `config.js` (mínimo 15) y el campo en `settings.js` y la ventana de configuración. Verificar: `test-local.js` en verde.
- [x] 2.2 `scheduleRefresh` según el modo, IPC `card:fast-refresh` que guarda y reprograma, y el estado en el payload del panel. Verificar: `test-main.js` en verde.
- [x] 2.3 Renderer: clic aplazado 500 ms y cancelado por el segundo clic, `dblclick` que alterna, botón marcado como la chincheta y tooltip con el intervalo. Verificar: `test-renderer.js` en verde.
- [x] 2.4 Comprobar a mano en Windows que el doble clic real (con el umbral del sistema) alterna sin refrescar y que el clic simple refresca una vez. Verificar: pasada manual.
  - Comprobado a mano (usuario, 2026-12-07): el refresco rápido con doble clic funciona.

## 3. Documentación y cierre

- [x] 3.1 `README.md` (configuración, `config.json`, interacción). Verificar: `test-docs.js` en verde.
- [x] 3.2 Commit `feat:` del código y `docs:` aparte. Verificar: `git status --porcelain` limpio.
