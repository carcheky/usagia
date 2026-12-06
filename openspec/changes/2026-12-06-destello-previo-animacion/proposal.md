## Por qué

El destaque de los datos que se animan era demasiado rápido: el valor se marcaba y empezaba a moverse
a la vez, así que cuando el ojo llegaba al dato la animación ya había avanzado (o acabado). Hay que
llevar la vista al punto **antes** de que el dato se mueva, y dejar que el movimiento dure más.

## Qué cambia

- Cuando llegan datos nuevos, cada valor y cada indicador de ritmo que cambia **destella** (dos
  pulsos con halo, ~700 ms) mientras el número sigue en su valor antiguo y la barra, quieta.
- Pasado el destello empieza la animación (contador y barra), que dura **3,6 s** (el doble que los
  1,8 s anteriores). La marca `actualizando` se mantiene durante todo el movimiento.
- La planificación (cuándo destella, cuándo arranca, cuánto dura) es una función pura,
  `animationPlan` en `src/renderer/rate.js`, con constantes `FLASH_MS` y `ANIM_MS`.
- Con `prefers-reduced-motion` o sin cambio de valor, no hay destello ni animación.
- Al repintar o cerrar el panel se cancelan los temporizadores pendientes: no queda nada colgado.

## Suposiciones (decididas sin consulta; ajustables)

- Destello de 700 ms con 2 pulsos; animación = 2 × la anterior.
- Con movimiento reducido se pinta el valor final directo (sin destello).

## Capacidades

### Modificadas
- `panel-uso`: requisito «Los datos en movimiento se destacan».

## Impacto

`src/renderer/card.js` (destello y temporizadores), `card.css` (`@keyframes destello`, transición de
la barra a 3,6 s), `rate.js` (`animationPlan`), `scripts/test-renderer.js`.
