## Why

Al llegar datos nuevos la barra de cada cuota se estrecha y a veces parece desaparecer, y el valor
en negrita puede recortarse. Al reabrir el panel (sin animación) se ve bien, así que el usuario
solo lo percibe durante la actualización. Medido con Electron real bajo xvfb (fila con el
reinicio "↻ 2h 10m", ancho útil de la fila 350 px):

- Reposo (sin ritmo, valor normal): barra 78,6 px, relleno 31,4 px (40 %).
- Durante la actualización (insignia "+23 %/h", valor en negrita, relleno en el 2 %): barra
  28,3 px, relleno 0,6 px.

Causas: (1) la barra es lo único con `flex: 1` de la fila y comparte línea con la etiqueta, el
valor, el reinicio y el ritmo: todo lo que aparece a su derecha se lo quita; (2) `animateBar`
arranca el relleno con suelo del 2 % y, si el valor viejo era 0, son 1-2 px sobre una pista casi
transparente; (3) `.metric-value` tiene `width` fijo de 80 px y "100 % usado" en negrita mide
78,9 px.

El usuario pide: "que la barra ocupe el ancho total del diseño, encima o abajo, donde más
legible sea". Un hueco reservado para el ritmo (probado y descartado) dejaba la barra en 74 px
siempre, más estrecha que el reposo.

## What Changes

- **BREAKING (diseño):** cada métrica con barra pasa a dos líneas: etiqueta y valor (con ritmo y
  reinicio) arriba, y la barra **debajo, de lado a lado** del ancho útil de la tarjeta. El ritmo
  vuelve a ir junto al valor y ya no compite con la barra.
- El relleno de una barra que venía casi vacía arranca en un tramo visible (10 %, nunca por
  encima del destino): función pura `startPct(fromPct, toPct)` en `rate.js`.
- `.metric-value` usa `min-width: 80px` en vez de `width`: la caja crece si el texto en negrita
  lo pide.

## Capabilities

### New Capabilities
(ninguna)

### Modified Capabilities
- `panel-uso`: la barra ocupa el ancho útil de la tarjeta en su propia línea, su ancho no cambia al
  actualizarse los datos, no arranca vacía al animarse y el valor no se recorta.

## Impact

`src/renderer/card.css`, `card.js`, `rate.js`; `scripts/test-renderer.js`. La tarjeta crece unos
8 px por métrica con barra (344 → 416 px con 3 proveedores × 3 métricas). Sin cambios en
proveedores ni en el proceso principal. Las métricas sin porcentaje (saldo, tokens) no llevan
barra y siguen en una línea.
