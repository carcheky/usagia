## Why

Al llegar datos nuevos la barra de cada cuota se estrecha y a veces parece desaparecer, y el valor
en negrita puede recortarse. Al reabrir el panel (sin animación) se ve bien, así que el usuario
solo lo percibe durante la actualización. Medido con Electron real bajo xvfb:

- Base (sin ritmo, valor normal): barra 132 px, relleno 52,8 px (40 %).
- Durante la actualización (insignia "+23 %/h", valor en negrita, relleno en el 2 %): barra
  84,7 px, relleno 1,7 px.
- "100 % usado" en negrita mide 78,9 px en una caja de 80 px con `overflow: hidden`: 1,1 px de margen.

Causas: (1) la barra es lo único con `flex: 1` de la fila, así que cede ancho a la insignia de
ritmo cuando aparece; (2) `animateBar` arranca el relleno en el valor viejo con suelo del 2 %, y si
el viejo era 0 el relleno son 1-2 px sobre una pista casi transparente; (3) `.metric-value` tiene
`width` fijo de 80 px.

## What Changes

- Las métricas con barra reservan siempre el hueco del ritmo (`.metric-slot`, 52 px), haya ritmo
  o no: la barra mide lo mismo antes y durante la actualización.
- El relleno de una barra que venía casi vacía arranca en un tramo visible (10 %, nunca por encima
  del destino). La lógica es una función pura, `startPct(fromPct, toPct)` en `rate.js`.
- `.metric-value` usa `min-width: 80px` en vez de `width`: si el texto en negrita lo pide, la
  caja crece y no se recorta.

## Capabilities

### New Capabilities
(ninguna)

### Modified Capabilities
- `panel-uso`: la barra no cambia de ancho al aparecer el ritmo, no arranca vacía al animarse y
  el valor no se recorta.

## Impact

`src/renderer/card.js`, `card.css`, `rate.js`; `scripts/test-renderer.js`. Sin cambios en
proveedores ni en el proceso principal. Efecto colateral aceptado: la barra pasa de 132 a 74 px
incluso sin ritmo (el hueco está siempre reservado).
