# Tasks

## 1. Pruebas en rojo

- [x] 1.1 Escribir en `scripts/test-renderer.js` las pruebas: la clase `actualizando` está mientras
  dura la animación y se quita al terminar; un repintado con el mismo `updatedAt` no deja marcas;
  sin `requestAnimationFrame` o sin cambio no queda nada marcado; los ritmos se marcan con datos
  nuevos y la marca caduca. Verificar: fallan solo las pruebas de la clase.

## 2. Implementación

- [x] 2.1 `animateNumber` pone y quita la clase; `highlightFor` marca los ritmos y la quita a los
  `ANIM_MS`. Verificar: las pruebas de 1.1 en verde y `npm test` en verde.
- [x] 2.2 Estilo `.actualizando` en `src/renderer/card.css`. Verificar: `npm run lint` limpio.

## 3. Comprobación visual

- [ ] 3.1 Ver la tarjeta con datos nuevos con la app en marcha. El preview es estático (no anima),
  así que hace falta una pasada a mano con la app real.
  - **SIN VERIFICAR (2026-12-06):** `npm run preview` pinta **una sola vez** y no anima, así que no
    sirve para ver el destaque (ni la animación). Hace falta la app real en marcha y esperar datos
    nuevos. El cambio se archiva con esta tarea **abierta**: el requisito está implementado y
    probado en `scripts/test-renderer.js`, pero el aspecto en pantalla no se ha visto a mano.