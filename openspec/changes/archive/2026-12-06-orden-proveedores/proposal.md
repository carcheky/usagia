# Proposal

## Why

Las cuentas salen en el panel en el orden en que están guardadas, pero el usuario no puede
cambiarlo, y el tooltip del icono ni siquiera lo respetaba (ordenaba por urgencia). Quien tiene
varias cuentas quiere decidir cuál va primera y que ese orden sea el mismo en todas partes.

## What Changes

- **Ventana de configuración**: cada cuenta tiene botones **▲ ▼** (accesibles, con `aria-label`,
  deshabilitados en los extremos). El orden se guarda al pulsar «Guardar», como el resto de ajustes;
  «Cancelar» lo descarta. Una cuenta nueva se añade al final.
- **Una sola fuente del orden**: el orden del array `accounts` de `config.json`. La tarjeta, el
  tooltip nativo y el menú de la bandeja lo siguen. Un resultado que llega antes que otro no
  cambia el orden (se recorre `instances.list()`, nunca `state.results`).
- **Tooltip**: deja de ordenarse por urgencia; sigue el orden de las cuentas (la primera da la
  cabecera junto al marcador `Usagia`).
- **En caliente**: al guardar, el tooltip y la tarjeta se rehacen sin esperar al refresco ni
  reiniciar. La base vieja de la animación de la tarjeta se reordena por id de cuenta (no por
  posición), así que no hay destellos falsos ni datos mezclados entre cuentas.
- **Sin arrastrar y soltar**: solo botones. El arrastre con el ratón no se puede verificar de forma
  fiable en las pruebas (DOM de mentira) y los botones cubren «poder ordenar», con teclado incluido.

## Capabilities

### New Capabilities
- `ajustes-cuentas`: ordenar las cuentas en la ventana de configuración.

### Modified Capabilities
- `panel-uso`: se añade «Orden de las cuentas en el panel, el tooltip y el menú».

## Impact

- **Código:** `src/renderer/{settings.js,settings.css,settings.html,card.js}`,
  `src/main/{tooltip.js,main.js}`. Sin cambios en `instances.js` ni `config.js`: el orden del array
  ya se conservaba.
- **Pruebas:** `scripts/test-{renderer,main,local,parsers,migracion}.js`. La prueba «el tooltip
  lleva lo más urgente en la primera línea» cambia a propósito: ahora manda el orden de las cuentas.
- **Docs:** `README.md` (Cuentas y Ajustes) y `docs/desarrollo.md` (dónde vive el orden).
- **Compatibilidad:** sin migración. Una config sin orden explícito conserva el que ya tiene el
  array; los ids no cambian al reordenar (las cachés por `ctx.instance.id` siguen valiendo).
