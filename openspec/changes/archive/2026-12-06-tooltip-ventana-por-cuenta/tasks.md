# Tasks

## 1. Pruebas en rojo

- [x] 1.1 `scripts/test-parsers.js`: selección pura de ventana en `tooltipLine`/`buildTooltip` (auto, 5 h, semanal, ambos, ventana ausente con «—», varios grupos, cuenta sin ventanas, presupuesto y marcador). Verificar: fallan antes de implementar.
- [x] 1.2 `scripts/test-accounts.js`, `test-local.js`, `test-migracion.js`: `tooltipWindow` por defecto `auto`, inválido → `auto`, se conserva al guardar y reordenar, catálogo con `tooltipWindows`, v1.0.0 sin la clave → `auto`. Verificar: fallan antes de implementar.
- [x] 1.3 `scripts/test-renderer.js`: el selector solo sale en cuentas con ventanas y el valor viaja al guardar. `scripts/test-main.js`: guardar cambia el tooltip en caliente, el panel no cambia, el reinicio lo conserva. Verificar: fallan antes de implementar.

## 2. Implementación

- [x] 2.1 `tooltip.js` (`tooltipLine(result, mode)`), `instances.js` (saneado y catálogo) y `tooltipWindows` en los tres proveedores. Verificar: `test-parsers.js`, `test-accounts.js`, `test-local.js` y `test-migracion.js` en verde.
- [x] 2.2 `main.js` pasa la ventana de cada cuenta al tooltip; selector en la ventana de configuración. Verificar: `test-main.js` y `test-renderer.js` en verde.

## 3. Cierre

- [x] 3.1 Documentar en `README.md` y `docs/desarrollo.md`. Verificar: `test-docs.js` en verde.
- [x] 3.2 Que el usuario compruebe el texto real del tooltip con el ratón en Windows (el tooltip nativo no se puede capturar).
  - Comprobado a mano: «funciona, recupera el foco si hago click en él y si hago en el iconito también. funciona el orden. todo parece funcionar. el tooltip también» (usuario, beta.0032, 2026-12-07).
