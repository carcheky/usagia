# Proposal

## Why

Al llegar datos nuevos la tarjeta anima los valores (los números se cuentan y las barras se
rellenan durante 1,8 s), pero nada distingue **qué se está moviendo** de lo que no: hay que
adivinarlo mirando toda la tarjeta. Lo que el usuario quiere ver de un vistazo son justo esos
números y su ritmo ("+N %/h", "+N/min").

## What Changes

- Mientras un valor se anima (el "NN % usado" de una cuota o el contador de tokens), su nodo lleva
  la clase `actualizando`, con un estilo que se nota (texto blanco, más peso y un halo verde
  suave). La clase se quita cuando termina la animación.
- Los indicadores de ritmo (`+N %/h`, `+N/min`) llevan la misma clase cuando aparecen con datos
  nuevos, y la pierden a los 1,8 s.
- Sin animación (sin `requestAnimationFrame`, valor que no cambia) o en un repintado con el mismo
  `updatedAt` (el aviso de "actualizando…") no se marca nada.

## Capabilities

### New Capabilities
- `panel-uso`: lo que enseña el panel de uso (la tarjeta). Este cambio añade el requisito de
  destacar los datos en movimiento.

### Modified Capabilities
<!-- Ninguna en esta rama: la spec `panel-uso` se está archivando en paralelo en el repo principal. -->

## Impact

- **Código:** `src/renderer/card.js` (la clase y su ciclo de vida) y `src/renderer/card.css` (el
  estilo).
- **Pruebas:** `scripts/test-renderer.js`.
- **Fuera de alcance:** la duración (`ANIM_MS`), el cálculo del ritmo y los saldos, que no se
  animan.