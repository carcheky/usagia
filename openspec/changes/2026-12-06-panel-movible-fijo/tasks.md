# Tasks

## 1. Ratón fijo: sin `hoverMode`

- [x] 1.1 Sustituir en `scripts/test-local.js` y `test-accounts.js` las pruebas de `hoverMode`/migración por las del comportamiento fijo (config vieja con `hoverMode`/`showOnHover` se sanea y desaparece al guardar; `generalPatch` los ignora). Verificar: las pruebas viejas ya no existen y las nuevas pasan.
- [x] 1.2 Quitar `hover-mode.js`, `hoverMode` de `config.js`, `settings.js`, la ventana de configuración y `main.js` (el hover solo refresca datos viejos; el clic abre/cierra). Verificar: `node scripts/test.js` en verde y `eslint` limpio.

## 2. Fijar y Releases

- [x] 2.1 Escribir las pruebas de `panel-logic` (URL de releases permitida, `normalizePinned`, cierre diferido con fijado) y de `pinned` en `config`. Verificar: fallan antes de implementar.
- [x] 2.2 Implementar `src/main/panel-logic.js`, la clave `pinned`, los IPC `card:pin` y `card:releases` y los botones del pie con su estado visual. Verificar: `scripts/test-renderer.js` en verde.

## 3. Panel movible

- [x] 3.1 Escribir las pruebas de `dragPosition`, `clampToArea`, `debeRecolocar` y del arrastre del renderer (no arrastra desde botones). Verificar: fallan antes de implementar.
- [x] 3.2 Implementar el arrastre manual por IPC en `card.js` (main y renderer) sin pisar la posición movida. Verificar: `node scripts/test.js` en verde.
- [ ] 3.3 Comprobar a mano con Windows real: arrastrar desde varios puntos, que los botones sigan funcionando, que el panel fijado sobreviva a clics fuera y que un clic en el icono lo cierre. Verificar: pasada manual (no automatizable sin ratón).

## 4. Documentación y cierre

- [x] 4.1 Actualizar `README.md` (tabla de interacción y `config.json`). Verificar: suite `test-docs.js` en verde.
- [x] 4.2 Commit `feat:` del código y `docs:` aparte para este cambio. Verificar: `git status --porcelain` limpio.
