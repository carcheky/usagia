# Tasks

## 1. Pruebas en rojo

- [x] 1.1 `scripts/test-renderer.js`: filas de la tarjeta en el orden recibido (también con la base vieja de la animación), `moveItem` con límites, ▲ ▼ en la ventana (extremos, `aria-label`, no guarda hasta «Guardar», Cancelar descarta, cuenta nueva al final). Verificar: fallan antes de implementar.
- [x] 1.2 `scripts/test-main.js`: guardar un orden desde la ventana rehace tarjeta, tooltip y menú sin esperar al refresco; respuestas en desorden no lo alteran; reinicio simulado lo conserva. `scripts/test-parsers.js`: el tooltip respeta el orden recibido. Verificar: fallan antes de implementar.
- [x] 1.3 `scripts/test-local.js` y `scripts/test-migracion.js`: el orden se guarda y se lee, los ids no cambian, la config de v1.0.0 conserva su orden al reordenar.

## 2. Implementación

- [x] 2.1 Ventana de configuración: botones ▲ ▼, `moveItem`, estado de los extremos y texto de ayuda. Verificar: `test-renderer.js` en verde.
- [x] 2.2 Tooltip sin orden por urgencia; `onSaved` rehace tooltip y tarjeta al momento; la base vieja de la tarjeta se reordena por id. Verificar: `test-main.js` y `test-parsers.js` en verde.

## 3. Cierre

- [x] 3.1 Documentar en `README.md` y `docs/desarrollo.md`. Verificar: `test-docs.js` en verde.
- [x] 3.2 Previsualizar la tarjeta y la ventana de ajustes con el Electron de Windows. Verificar: capturas revisadas.
- [x] 3.3 Que el usuario compruebe en Windows real el orden con ▲▼ en Configuración y su reflejo en panel, tooltip y menú.
  - Comprobado a mano: «funciona, recupera el foco si hago click en él y si hago en el iconito también. funciona el orden. todo parece funcionar. el tooltip también» (usuario, beta.0032, 2026-12-07).
