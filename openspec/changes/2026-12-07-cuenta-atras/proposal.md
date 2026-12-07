# Proposal

## Why

La cabecera del panel decía «hace 2 min»: la antigüedad del dato. El usuario quiere ver en su
lugar cuánto falta para la siguiente actualización.

## What Changes

- La cabecera muestra la cuenta atrás hasta el siguiente tic del refresco periódico («en 1 min
  45 s», «en 25 s»), cada segundo mientras el panel está a la vista, y «actualizando…» durante un
  refresco. Nunca baja de «en 0 s».
- El proceso principal manda la hora prevista (`nextRefreshAt`). Un refresco a mano o al abrir no
  mueve el temporizador, así que la cuenta tampoco.
- La antigüedad pasa al `title` («Actualizado hace 2 min»). Si el último intento falló, los datos
  están obsoletos o no hay, se ve además en el texto («hace 7 min · en 25 s») y en color de aviso.
- Con el panel oculto la tarjeta no deja ningún temporizador (desaparece el de 5 s).

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `panel-uso`: requisito nuevo «Cuenta atrás hasta la siguiente actualización».

## Impact

- `src/main/main.js` (`scheduleRefresh`, `broadcast`), `src/renderer/card.js`,
  `src/renderer/rate.js` (`formatCountdown`) y `src/renderer/card.css`.
- `scripts/test-main.js`, `scripts/test-renderer.js` y `docs/panel.md`.
