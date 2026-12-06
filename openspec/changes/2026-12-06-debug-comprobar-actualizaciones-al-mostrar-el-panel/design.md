# Design

## Decisiones

- **Función pura en un módulo propio** (`src/main/update-check-policy.js`), como `freshness.js`:
  `debeComprobarActualizaciones({ debug, updateCheck, ultimoChequeoMs, ahoraMs, intervaloMinimoMs })`
  devuelve `true` solo si `debug` y `updateCheck` están activos y (nunca se ha comprobado o ha
  pasado el enfriamiento). Se prueba en Node puro.
- **Enfriamiento de 60 s** (`INTERVALO_MINIMO_MS`). GitHub permite 60 peticiones/hora sin
  autenticar por IP; un minuto de enfriamiento da como mucho 60/h solo con el panel, y en la
  práctica menos. Es suficiente para depurar sin pelear con el límite. Con `>=`: justo 60 s ya
  vale.
- **Enganche en el paso oculto→visible**, no en cada vuelta del sondeo (150 ms): dentro de
  `if (accion.abrir)` de `handlePointer()`, en el clic que fija la tarjeta y en `activate`.
- **Fire-and-forget**: `checkForUpdates()` no se espera; el panel no se retrasa. Se anota la hora
  del intento al lanzarlo (no al terminar) para que un fallo de red tampoco provoque ráfagas.
- **`checkForUpdates()` no cambia**: ya respeta `busy` (descargando, lista, instalando).

## Riesgos

- Con debug y el panel abriéndose mucho, se gasta como máximo 1 petición por minuto: asumido.