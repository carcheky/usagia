# Proposal

## Why

El ajuste `hoverMode` (abrir el panel al pasar el ratón, o solo el tooltip) no se comporta como se
describe: en la beta instalada, con cualquiera de los dos valores, el hover solo saca el tooltip
nativo y el panel solo sale con clic. Mantener un ajuste que no manda es mentir al usuario. Además,
el panel no se puede mover ni dejar a la vista, y no hay un acceso rápido a las releases.

## What Changes

- **Comportamiento fijo del ratón**: pasar el ratón por el icono = tooltip nativo; clic en el icono
  = abre o cierra el panel (también si está fijado). El ajuste `hoverMode`, su desplegable en la
  ventana de configuración y la migración `hoverModeFromShowOnHover` **desaparecen**. Una
  configuración vieja que aún los traiga se sanea sin error (se descartan al leer y al guardar).
- **Panel movible**: se arrastra desde cualquier punto que no sea un botón. La posición se recuerda
  mientras el panel siga abierto o fijado; el reposicionamiento automático junto al icono no la pisa.
  Al cerrarlo y reabrirlo sin fijar vuelve al ancla.
- **Botón «Fijar»** (pie del panel, junto a actualizar y configuración): siempre encima
  (`setAlwaysOnTop(true, 'screen-saver')`) y sin cierre automático (ni el cierre diferido ni perder
  el foco). Se guarda en la clave `pinned` de la configuración y el botón refleja el estado.
- **Botón «Releases»**: abre `https://github.com/carcheky/usagia/releases` en el navegador
  predeterminado. El renderer no manda ninguna URL: el proceso principal usa la suya y la valida.

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `panel-uso`: el requisito «Tooltip nativo y panel» se retira (llevaba `hoverMode`) y lo
  vigente pasa a «Tooltip al pasar el ratón y clic para abrir»; se añaden el panel movible, el
  fijado y el acceso a releases.

## Impact

- **Código:** `src/main/{panel-logic (nuevo),card,main,config,settings}.js`, `src/main/hover-mode.js`
  (se elimina), `src/preload/preload.js`, `src/renderer/{card.html,card.css,card.js,settings.html,settings.js}`.
- **Pruebas:** `scripts/test-{local,accounts,renderer}.js` (las que fijaban `hoverMode`
  se sustituyen por las del comportamiento fijo, `pinned` y el arrastre).
- **Docs:** `README.md` (tabla de interacción y ejemplo de `config.json`).
- **Compatibilidad:** quien tuviera `hoverMode: "panel"` pasa a abrir con clic, que es lo que ya
  vivía en la práctica.
