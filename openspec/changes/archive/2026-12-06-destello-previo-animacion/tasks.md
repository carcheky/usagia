## 1. Planificación pura

- [x] 1.1 `animationPlan`, `FLASH_MS` (700) y `ANIM_MS` (3600) en `src/renderer/rate.js`, con pruebas en Node puro
- [x] 1.2 Sin cambio o con movimiento reducido: sin destello ni animación

## 2. Tarjeta

- [x] 2.1 El valor y el ritmo destellan antes de moverse (clase `destello`); número en su valor viejo y barra quieta durante el destello
- [x] 2.2 La animación arranca tras el destello y dura 3,6 s (JS y transición CSS de la barra)
- [x] 2.3 Cancelar los temporizadores al repintar y al cerrar el panel

## 3. Pruebas y comprobación

- [x] 3.1 Pruebas de la tarjeta: destello, espera quieta, duración y cierre sin temporizadores colgados
- [x] 3.2 Comprobar a ojo en la app en marcha (el preview no anima)
  - Comprobado a mano (usuario, 2026-12-07): el destello se ve.
