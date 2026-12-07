# Tasks

## 1. Pruebas en rojo

- [x] 1.1 En `scripts/test-renderer.js`: `startPct` (desde 0 arranca en tramo visible, nunca por
  encima del destino, casos de borde), la barra que venía a 0 arranca visible y llega al valor
  nuevo, el ritmo va junto al valor y no hay hueco reservado, la barra es hija directa de
  `.metric`, y el CSS: `.metric` es rejilla, `.bar` ocupa `grid-column: 1 / -1` y ya no es
  elástica, `.metric-value` usa `min-width`. Verificar: las pruebas de marcado/CSS fallan.

## 2. Implementación

- [x] 2.1 `startPct` y `MIN_START_PCT` en `src/renderer/rate.js`; `animateBar` los usa.
- [x] 2.2 `card.css`: `.metric` en rejilla, `.bar` en su propia línea a ancho completo,
  `.metric-value` con `min-width`. `card.js`: sin `.metric-slot`; el ritmo va junto al valor.
  Verificar: `npm test` y `npm run lint` en verde.

## 3. Medición

- [x] 3.1 Electron real bajo xvfb, antes y después: barra con el mismo ancho en reposo y durante
  (350 px = ancho útil), relleno visible, valor sin recorte, altura de la tarjeta.
- [ ] 3.2 Pasada a mano con la app real animándose y con el scroll de la ventana con muchas
  métricas. **SIN VERIFICAR:** `npm run preview` no anima.
  - En parte (usuario, 2026-12-07): la barra a ancho completo, bien. **Sin comprobar:** el scroll con muchas métricas.
