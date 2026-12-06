# Design

## Context

Ver `proposal.md` (Why). Estado actual, leído del código el 2026-12-06:

- `src/main/freshness.js`: `isStale(updatedAt)` con umbral fijo de 60 s; `main.js` lo llama desde
  `refreshIfStale()` al abrir (hover, clic, activación).
- `main.js`: el sondeo del puntero cierra con `setTimeout(..., cfg.hoverCloseDelayMs || 400)`.
  Con `0` el `|| 400` lo convierte en 400: ojo al migrar.
- `broadcast(force)` no envía estado con el panel oculto (commit `3d6369b`); al abrir se
  llama a `broadcast()` justo tras `card.show()`. El renderer ya compara el payload nuevo con el
  anterior (`render(payload, previous)`) y anima barras y contadores 1,8 s.
- `src/renderer/card.js` calcula `+N/min` solo para tokens (`updateTokenRates`).
- El tooltip nativo es `tray.setToolTip(text)` en `updateTooltip()` (`main.js`), y Windows lo
  pinta encima del panel.
- `refreshSeconds` (120 s, mínimo 30) y el botón `↻` (`card:refresh`) ya existen.

## Goals / Non-Goals

**Goals:**
- Que abrir el panel enseñe cuánto ha cambiado desde la última vez y a qué ritmo (%/h).
- Que el tooltip nativo no tape los botones del panel.

**Non-Goals:**
- Bajar la caché de Claude (se queda en 2 min; ver Riesgos).
- Cambiar el ritmo de tokens ya existente ni el tooltip de la bandeja más allá de ocultarlo.
- Persistir la base entre arranques de la app (la base vive en memoria; tras reiniciar no hay
  animación ni ritmo hasta la segunda visualización).

## Decisions

1. **Umbral como constante única.** `freshness.STALE_MS` pasa a 30 s; las pruebas existentes de
   `test-local.js` que fijan 60 s se actualizan (cambia a propósito).
2. **Cierre a 6 s con migración de una vez.** `DEFAULTS.hoverCloseDelayMs = 6000`. Un indicador
   `migrations.hoverCloseDelay6s` en el fichero de configuración marca la migración: si no está
   y el valor guardado es 400, se sube a 6000; el indicador se escribe siempre. Se corrige el
   `|| 400` por una comprobación de número para respetar el `0`.
3. **Los datos viejos viven en el renderer.** El renderer ya guarda `lastState`. Se separa
   `shownState` (lo que hay en pantalla) de `lastState` (último payload recibido):
   - Al cerrar el panel el proceso principal avisa (`card:hidden`); el renderer fija
     `baseline = shownState` con su `shownAt` (la base de la animación y del %/h).
   - Al abrir (`card:shown`), el renderer pinta `baseline`. Pasado 1 s, o al llegar datos
     posteriores si es más tarde, pinta `lastState` con la animación existente.
   - Si el intervalo desde `baseline` es menor de 2 min, la base no avanza (decisión de la base).
4. **%/h en una función pura** en `src/renderer/rate.js` (sin DOM), probable con Node:
   `(pct_ahora − pct_base) * 100 / horas`, solo si sube, `horas ≥ 2/60` y ambos valores son
   numéricos; por métrica `(proveedor, etiqueta)`. Formato `+N %/h` con un decimal si N < 10.
5. **`hoverMode`.** Valores `panel` (defecto) y `tooltip`, sanitizados en `config.js` y
   `settings.js` como el resto de ajustes. `updateTooltip()` calcula el texto siempre, pero solo
   lo aplica con `tray.setToolTip(card.isVisible() ? '' : text)`; al abrir y cerrar el panel se
   reaplica. En modo `tooltip` el sondeo no abre el panel por hover, pero llama a
   `refreshIfStale()` al entrar en el icono; el clic sigue fijándolo.
6. **Sin mensajería nueva innecesaria:** `card:shown`/`card:hidden` son IPC del proceso principal
   al renderer; el preload los expone como `onShown`/`onHidden`.

## Risks / Trade-offs

- [Windows no quita un tooltip ya pintado al vaciar el texto] → comprobar con la app real
  (`npm run preview` no lo cubre); si persiste, retrasar 150 ms la aparición del panel o cerrar
  el tooltip moviendo el puntero. Se documenta en `FINDINGS.md`.
- [Windows lee el texto del tooltip al mostrarlo: el primer hover puede ir un refresco por
  detrás en modo `tooltip`] → aceptado; el refresco al entrar lo deja al día para el siguiente.
- [Caché de Claude de 2 min con umbral de 30 s] → aceptado a propósito (riesgo de 429 en un
  endpoint no público): el panel puede refrescar a los 30 s y enseñar cifras de Claude de hasta
  2 min. El botón `↻` tampoco la salta. Si el uso real lo pide, se baja en un cambio aparte.
- [Panel abierto 6 s tapa el área bajo el icono] → es el comportamiento pedido; el ajuste sigue
  siendo configurable.
- [La base solo vive en memoria] → tras reiniciar no hay %/h hasta la segunda visualización.
