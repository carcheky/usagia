# Tasks

## 1. Pruebas

- [x] 1.1 `scripts/test-renderer.js` (formato, cuenta atrás, «actualizando…», sin temporizadores al ocultar, `title`, avisos) y `scripts/test-main.js` (`nextRefreshAt` con intervalo normal, rápido, tras guardar ajustes y tras refresco manual). Verificar: en rojo antes del cambio.

## 2. Cambio

- [x] 2.1 `main.js` manda `nextRefreshAt`, `refreshEverySeconds` y `refreshFailed`; la cabecera cuenta atrás. Verificar: `node scripts/test.js` y ESLint en verde.

## 3. Documentación

- [x] 3.1 `docs/panel.md`. Verificar: `node scripts/test-docs.js`.

## 4. Comprobación manual

- [ ] 4.1 Con la app en marcha: la cuenta baja cada segundo sin que baile el ancho, se reinicia con el doble clic en ↻ y al guardar ajustes, y el `title` enseña la antigüedad.
