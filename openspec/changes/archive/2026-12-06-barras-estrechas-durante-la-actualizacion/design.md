## Context

La fila de una métrica era `label (122 px) · bar (flex:1) · metric-right` en una sola línea.
`metric-right` lleva el valor, el ritmo (solo con datos nuevos) y el reinicio. Como la barra era
lo único elástico, todo lo que aparecía a la derecha se lo quitaba.

## Decisions

- **Barra en su propia línea, a ancho completo, DEBAJO de etiqueta y valor.** `.metric` pasa a
  rejilla de dos columnas (`minmax(0,1fr) auto`): etiqueta en la columna 1 y valor/ritmo/reinicio
  en la 2 (fila 1); `.bar` ocupa `grid-column: 1 / -1` en la fila 2. Sin cambiar el orden del DOM.
  - *Por qué debajo y no encima:* se lee primero el dato (nombre y cifra, que es lo que se busca)
    y la barra lo confirma de un vistazo; así la barra queda pegada a su propia fila, separada de
    la etiqueta de la métrica siguiente por el hueco entre métricas, y no se confunde con la
    anterior. Encima, la barra quedaría entre la métrica previa y su etiqueta.
- **Descartado: hueco fijo de 52 px para el ritmo (`.metric-slot`).** Daba el mismo ancho antes y
  durante, pero dejaba la barra en 74 px siempre, más estrecha que el reposo. Con la barra en su
  línea no hace falta: se elimina.
- **Suelo de arranque del relleno al 10 %** (`MIN_START_PCT`), con tope en el destino, en la
  función pura `startPct` de `rate.js` (probable en Node). Con la barra a 350 px son 35 px, bien
  visibles. El suelo del 2 % de `width()` se mantiene para el valor final.
- **`min-width` en `.metric-value`:** el texto en negrita puede crecer; la caja ya no se recorta.
  Al estar en columna `auto`, la etiqueta (con elipsis) cede, no la barra.

## Risks / Trade-offs

- Cada métrica con barra mide 21 px en vez de 13 (+8). Con 3 proveedores × 3 métricas la tarjeta
  pasa de 344 a 416 px. La ventana tiene tope de altura y hace scroll si no cabe; las métricas
  sin porcentaje no cambian.
- El aspecto en pantalla con la app real animándose no se ha visto a mano; la medición usa el CSS
  real con un marcado reproducido a mano.
