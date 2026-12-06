# Design

## Context

`animateNumber` cuenta con `requestAnimationFrame` durante `ANIM_MS` (1,8 s) y la barra avanza
por una transición CSS de la misma duración. `render()` reconstruye todos los nodos en cada
pintado, y solo anima cuando `payload.updatedAt` es mayor que el anterior.

## Decisiones

- **Una sola clase, `actualizando`**, para valores y ritmos: un único estilo en el CSS
  (`.metric-value.actualizando`, `.metric-delta.actualizando`).
- **Valores:** `animateNumber` pone la clase justo al pintar el valor viejo y la quita en el
  fotograma final, así la marca dura exactamente lo que la animación. Los caminos sin animación
  salen antes de ponerla.
- **Ritmos:** no hay fotogramas que acaben, así que `highlightFor` pone la clase y un
  `setTimeout(ANIM_MS)` la quita. Solo se llama si `isNewData` (y, en tokens, si el ritmo se
  midió en este mismo dato) y existe `requestAnimationFrame`.
- **Repintados:** como los nodos se recrean, un repintado con el mismo `updatedAt` produce nodos
  sin marca; el temporizador que quede sobre un nodo ya desmontado es inofensivo.
- **Estilo:** texto blanco, `font-weight: 700` y un halo verde translúcido (`box-shadow`), con una
  transición de 0,6 s para que se apague sin corte. No cambia el tamaño de la caja.

## Alternativas descartadas

- Animación CSS (`@keyframes`) sin clase: no se podría probar con el DOM falso de las pruebas.
- Una clase distinta para los ritmos: el mismo énfasis en los dos hace que se lean como un todo.