# Proposal

## Why

El panel de uso (la tarjeta que sale al pasar el ratón por el icono) se usa para saber si el
consumo es intensivo. Hoy no lo permite bien: refresca al abrir solo si pasó más de un minuto, el
panel se cierra a los 0,4 s de quitar el ratón (no da tiempo a leerlo), enseña los datos nuevos
de golpe (no se ve qué cambió desde la última vez), solo mide ritmo de tokens (no de cuota en
%/h) y el tooltip nativo de la bandeja se pinta encima del panel y tapa sus botones (`↻`, `⚙` y
el aviso de actualización).

## What Changes

- **Refresco al abrir** si los datos tienen más de **30 s** (antes 60 s), con hover, clic para
  fijar o activación en macOS. El refresco en segundo plano (`refreshSeconds`, 120 s) y el botón
  `↻` no cambian.
- **Cierre a los 6 s** de quitar el ratón del icono y del panel (antes 400 ms). El ajuste
  `hoverCloseDelayMs` pasa a 6000 por defecto y se **migra una sola vez** a quien tenga 400.
- **Datos viejos primero, animación al segundo 1.** Al abrir, el panel enseña lo que se vio al
  cerrarlo la última vez. Pasado 1 s desde que se muestra, anima barras y números hasta los
  datos actuales. Si el refresco termina después, la animación empieza al llegar.
- **Ritmo de cuota en %/h** por cada métrica en %, calculado desde la última visualización y
  mostrado solo si hay subida y han pasado al menos 2 min.
- **Tooltip nativo fuera de en medio.** Nuevo ajuste `hoverMode`: `panel` (por defecto, el
  hover abre el panel y el tooltip nativo se vacía mientras está abierto) o `tooltip` (el hover
  solo enseña el tooltip del sistema y el panel se abre con clic).

## Capabilities

### New Capabilities
- `panel-uso`: comportamiento del panel de uso: cuándo refresca, cuánto tarda en cerrarse, cómo
  enseña los cambios desde la última visualización, el ritmo en %/h y la convivencia con el
  tooltip de la bandeja.

### Modified Capabilities
<!-- Ninguna: no hay spec previa del panel en openspec/specs/. -->

## Impact

- **Código:** `src/main/freshness.js`, `src/main/main.js` (umbral, cierre, `broadcast`, tooltip,
  `hoverMode`), `src/main/config.js` y `src/main/settings.js` (ajuste nuevo y migración),
  `src/renderer/card.js` (datos viejos, animación diferida, %/h), `src/renderer/settings.*`
  (selector de `hoverMode`).
- **Pruebas:** `scripts/test-local.js` (umbral, migración), `scripts/test-renderer.js` (retardo
  de 1 s, base de la última visualización, %/h), `scripts/test-accounts.js` si toca el guardado.
- **Documentación:** `README.md` (interacción), `STATUS.md`.
- **Límite aceptado:** la caché de Claude sigue en 2 min, así que con el umbral de 30 s la cifra
  de Claude puede tener hasta 2 min aunque el panel haya refrescado. No se baja por el riesgo de
  429 en un endpoint no público.
- **Fuera de alcance:** renovar el token de Claude (cambio `2026-12-06-claude-renovar-token`), el
  tooltip de la bandeja más allá de ocultarlo con el panel abierto, y el ritmo de tokens que ya
  existe.
