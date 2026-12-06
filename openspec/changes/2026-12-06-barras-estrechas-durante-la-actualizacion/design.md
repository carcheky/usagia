## Context

La fila de una métrica es `label (122 px) · bar (flex:1) · metric-right`. `metric-right` contiene
el valor (80 px), la insignia de ritmo (solo con datos nuevos) y el reinicio. Como la barra es lo
único elástico, todo lo que aparece a la derecha se lo quita a ella.

## Decisions

- **Hueco fijo para el ritmo (`.metric-slot`, 52 px) en lugar de `min-width` en la barra.** Un
  `min-width` en la barra no garantiza el mismo ancho antes y durante: solo pone un suelo. Con el
  hueco reservado el ancho es idéntico (medido: 74 px en ambos casos). Alternativa descartada:
  sacar la insignia del flujo (posición absoluta) tapa el valor o el reinicio.
- **Coste aceptado:** sin ritmo la barra mide 74 px en vez de 132. A cambio la tarjeta no "respira".
  Solo las métricas con barra reservan hueco; las de tokens, saldo o sin porcentaje no cambian.
- **Suelo de arranque del relleno al 10 %** (`MIN_START_PCT`), con tope en el destino. El suelo
  de 2 % de `width()` se mantiene para el valor final. Alternativa descartada: no animar desde 0
  (el salto seco se ve peor que el relleno).
- **`startPct` en `rate.js`**, que ya es el módulo de funciones puras del renderer, para probarla
  en Node sin Electron ni un fichero nuevo.
- **`min-width` en `.metric-value`:** el texto en negrita puede crecer; el sobrante lo absorbe la
  barra, que ya es la elástica.

## Risks / Trade-offs

- Un ritmo de tres cifras ("+100 %/h", ~54 px) puede rebasar 2 px el hueco; la barra cedería ese
  poco. No ocurre con los valores habituales.
- El aspecto en pantalla con la app real animándose no se ha visto a mano: la medición usa el CSS
  real pero un marcado reproducido a mano.
