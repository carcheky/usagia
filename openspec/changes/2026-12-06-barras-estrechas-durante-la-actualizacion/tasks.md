# Tasks

## 1. Pruebas en rojo

- [x] 1.1 En `scripts/test-renderer.js`: `startPct` (desde 0 arranca en tramo visible, nunca por
  encima del destino, casos de borde), la barra que venía a 0 arranca visible y llega al valor
  nuevo, el ritmo va dentro de un `.metric-slot` que existe también sin ritmo, y el CSS usa
  `min-width` en el valor. Verificar: las 5 pruebas nuevas fallan y el resto pasa.

## 2. Implementación

- [x] 2.1 `startPct` y `MIN_START_PCT` en `src/renderer/rate.js`; `animateBar` los usa.
- [x] 2.2 `card.js` crea `.metric-slot` en las métricas con barra y mete ahí el ritmo de cuota.
- [x] 2.3 `card.css`: `.metric-slot` de 52 px y `.metric-value` con `min-width`.
  Verificar: `npm test` y `npm run lint` en verde.

## 3. Medición

- [x] 3.1 Electron real bajo xvfb, antes y después: barra con el mismo ancho en base y durante,
  relleno visible durante la animación, valor sin recorte.
- [ ] 3.2 Pasada a mano con la app real animándose. **SIN VERIFICAR:** `npm run preview` no anima.
