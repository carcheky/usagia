# Tasks

## 1. Umbral de 30 s y cierre a 6 s

- [x] 1.1 Actualizar en `scripts/test-local.js` (rojo) las pruebas de `freshness.isStale` al umbral de 30 s (`>` y no `>=`) y añadir las de la migración de `hoverCloseDelayMs` (400 → 6000 una vez, respeta 0 y valores propios, no se repite). Verificar: `npm test` falla solo en esas pruebas.
- [x] 1.2 Implementar `STALE_MS = 30 s` en `src/main/freshness.js`, el valor por defecto 6000 y la migración con indicador en `src/main/config.js`, y quitar el `|| 400` de `main.js`. Verificar: las pruebas de 1.1 en verde y `npm run lint` limpio.
- [x] 1.3 Documentar en `README.md` (interacción) el refresco a 30 s y el cierre a 6 s. Verificar: `npm test` (suite `test-docs.js`) en verde.
- [x] 1.4 Commit `feat:` de 1.1 a 1.3 (`1f141ec`). Verificar: `git status --porcelain` limpio y commitlint aceptado.

## 2. %/h por métrica

- [x] 2.1 Escribir en `scripts/test-renderer.js` (rojo) las pruebas de `src/renderer/rate.js`: subida de 41 % a 56 % en 1,5 h da +10 %/h, % que baja no da ritmo, menos de 2 min no da ritmo, métricas sin `pct` se ignoran, formato con un decimal por debajo de 10. Verificar: fallan solo esas pruebas.
- [x] 2.2 Implementar `src/renderer/rate.js` y enseñar el ritmo junto a cada porcentaje en `src/renderer/card.js` (reusa el estilo del `+N/min` de tokens). Verificar: pruebas de 2.1 en verde y `npm run preview` con la captura mostrando el `%/h`.
- [x] 2.3 Commit `feat:` de 2.x. Verificar: `git status --porcelain` limpio.

## 3. Datos de la última visualización y animación diferida

- [x] 3.1 Escribir en `scripts/test-renderer.js` (rojo): al abrir se pinta la base, a 1 s se anima hasta los datos actuales, si los datos llegan a los 3 s la animación empieza al llegar, primera apertura sin animación, aperturas con menos de 2 min no mueven la base. Verificar: fallan solo esas pruebas.
- [x] 3.2 Añadir `card:shown`/`card:hidden` (`main.js`, `preload.js`) y la lógica de `baseline`/`shownState` en `src/renderer/card.js`. Verificar: pruebas de 3.1 en verde, `npm run lint` limpio y `npm run preview` sin errores.
- [x] 3.3 Commit `feat:` de 3.x. Verificar: `git status --porcelain` limpio.

## 4. Tooltip nativo y `hoverMode`

- [x] 4.1 Escribir en `scripts/test-local.js` y `test-accounts.js` (rojo): `hoverMode` se sanea (`panel` por defecto, solo `panel` o `tooltip`), se guarda y se lee, y la función pura que decide el texto del tooltip devuelve `''` con el panel visible. Verificar: fallan solo esas pruebas.
- [x] 4.2 Implementar el ajuste en `src/main/config.js` y `src/main/settings.js`, el selector en `src/renderer/settings.*`, el vaciado del tooltip con el panel visible y el modo `tooltip` en el sondeo del puntero (`main.js`). Verificar: pruebas de 4.1 en verde y `npm run lint` limpio.
  - **HECHA DE NUEVO (2026-12-06, commit `1beb18c`):** la casilla `showOnHover` desaparece (decisión del usuario) y `hoverMode` es el único control del ratón, con migración de una sola vez (`config.migrations.hoverModeFromShowOnHover`: `showOnHover === false` y sin `hoverMode` guardado → `hoverMode: 'tooltip'`). El comportamiento vive en el módulo puro `src/main/hover-mode.js` y `main.js` lo cablea: `tooltip.visibleText` vacía el tooltip nativo con el panel abierto (y vuelve al cerrarse, vía `card.onVisibilityChange`) y en modo `tooltip` el ratón no abre la tarjeta (un clic la abre y la fija; al entrar en el icono con datos de más de 30 s se refresca). El bloque "General" de la ventana se rehizo para que cada etiqueta diga la verdad. Pruebas: `scripts/test-local.js` (migración y regla del ratón) y `scripts/test-renderer.js` (ventana de configuración). La 4.3 (verificación a mano con Windows real) sigue pendiente.
- [ ] 4.3 Verificar a mano con la app real (no la cubren las pruebas): en modo `panel` no sale el tooltip encima de `↻`, `⚙` ni del aviso de actualización; en modo `tooltip` el hover solo enseña el tooltip y el clic fija el panel. Dejar el resultado, incluido si Windows tarda en quitar un tooltip ya pintado, en `FINDINGS.md`. Verificar: captura o nota con la fecha en `FINDINGS.md` y `npm test` en verde.
  - **SIN VERIFICAR en Windows real (2026-12-06):** el usuario decidió archivar el cambio sin esta verificación. Las sesiones automáticas no tienen display ni ratón real, así que no se puede comprobar si Windows quita de pantalla un tooltip ya pintado al vaciarlo ni el modo `tooltip` con puntero real. Solo está verificado en WSL + Xvfb (ver `FINDINGS.md` §5, "El tooltip nativo de la bandeja y el panel"). Si en uso real el tooltip se queda pegado, el plan de `design.md` es retrasar 150 ms la apertura del panel.
- [x] 4.4 Commit `feat:` de 4.x. Verificar: `git status --porcelain` limpio.

## 5. Cierre

- [x] 5.1 Actualizar `STATUS.md` con la fecha, apuntar la sesión en *Sesiones activas* y regenerar el índice (`node scripts/docs-metrics.js --fix STATUS.md`). Verificar: `npm test` en verde.
- [x] 5.2 Archivar con `openspec archive 2026-12-06-panel-refresco-intensidad` y actualizar la tabla de `openspec/README.md`. Verificar: `openspec validate` sin errores y `openspec/specs/panel-uso/spec.md` presente.
