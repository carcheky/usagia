# Proposal

## Why

El ajuste `hoverMode` (abrir el panel al pasar el ratón, o solo el tooltip) no se comporta como se
describe: en la beta instalada, con cualquiera de los dos valores, el hover solo saca el tooltip
nativo y el panel solo sale con clic. Mantener un ajuste que no manda es mentir al usuario. Además,
el panel no se puede mover ni dejar a la vista, y no hay un acceso rápido a las releases.

Después, el usuario fijó el modelo definitivo: el panel abierto con clic **no se cierra solo**
(solo con otro clic en el icono); la chincheta solo decide si va siempre encima; y la posición a la
que lo arrastra se guarda y se respeta siempre. Una auditoría de coherencia encontró además fallos
en la búsqueda manual de actualizaciones, en los campos vacíos de la ventana de configuración, en
el menú del icono y en la animación de los datos.

## What Changes

- **Ratón fijo**: pasar el ratón por el icono = tooltip nativo; clic en el icono = abre el panel, y
  el siguiente clic lo cierra (tenga o no la chincheta). **No hay ningún cierre automático**: ni
  diferido, ni por tiempo, ni por foco, ni por clic fuera. Desaparecen `hoverMode`, su desplegable,
  la migración `hoverModeFromShowOnHover`, el cierre diferido (`hoverCloseDelayMs`, su control
  «Cerrar la tarjeta tras» y la migración `hoverCloseDelay6s`). Una configuración vieja que aún
  los traiga se sanea sin error (se descartan al leer y al guardar).
- **Panel movible con posición guardada**: se arrastra desde cualquier punto que no sea un botón.
  La posición se guarda en `panelPosition` y se respeta al reabrir y tras reiniciar, con chincheta
  o sin ella, ajustada al área de trabajo de un monitor que exista (y recolocada si se quita un
  monitor o cambia la resolución). Nueva entrada del menú del icono «Colocar junto al icono» que la
  borra y vuelve al ancla. Un arrastre sin actividad en 2 s se da por terminado.
- **Chincheta 📌** (pie del panel): pulsada = siempre encima (`setAlwaysOnTop(true,
  'screen-saver')`); sin pulsar = ventana normal (sale arriba al abrirla, luego otras pueden
  taparla). Se guarda en `pinned`, se aplica al crear la ventana y el botón lo refleja.
- **Botón «Releases»**: abre `https://github.com/carcheky/usagia/releases` en el navegador
  predeterminado. El renderer no manda ninguna URL: el proceso principal usa la suya y la valida.
- **Ancla del icono**: se elige entre los botones de la bandeja (`SystemTray.*`), no el botón de la
  app anclada a la barra de tareas, y no se vuelve a buscar con el panel abierto.
- **Actualizaciones**: «Buscar ahora» pasa por la búsqueda del proceso principal con el canal del
  desplegable; la búsqueda manual funciona con la automática apagada y apagarla no borra el aviso;
  «Actualizar a X» con la versión disponible empieza la descarga. El modo debug comprueba al abrir
  el panel con clic.
- **Ventana de configuración**: un campo vacío no cambia el ajuste; la etiqueta del modo debug dice
  que también comprueba actualizaciones al abrir el panel.
- **Menú**: sin la entrada duplicada «Actualizar datos».
- **Animación**: el bucle de fotogramas se cancela al repintar o cerrar, y el refresco al abrir no
  la reinicia desde los valores finales.
- **Trazas** en `debug.log` (modo debug): ancla, abrir/cerrar con clic, chincheta, arrastre,
  posición guardada o recolocada, «Colocar junto al icono».

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `panel-uso`: se retiran «Tooltip nativo y panel» y «Cierre diferido del panel»; se añaden
  «Tooltip al pasar el ratón y clic para abrir y cerrar», «Panel movible con posición guardada»,
  «Chincheta para tenerlo siempre encima» y «Acceso a las releases»; cambian «Refresco al abrir el
  panel» y «Datos de la última visualización primero».
- `ajustes-actualizaciones`: se añaden «Búsqueda manual de actualizaciones» y «Un campo vacío no
  cambia el ajuste»; cambia «Comprobar actualizaciones al mostrar el panel en modo debug».

## Impact

- **Código:** `src/main/{panel-logic,panel-trace (nuevos),card,main,config,settings,hover}.js`,
  `src/main/hover-mode.js` (se elimina), `scripts/find-tray-icon.ps1`, `src/preload/{preload,settings-preload}.js`,
  `src/renderer/{card.html,card.css,card.js,settings.html,settings.js}`.
- **Pruebas:** `scripts/test-{local,accounts,renderer}.js` y la suite nueva `scripts/test-main.js`
  (el proceso principal entero con Electron y reloj falsos, en secuencias de eventos). Las que
  fijaban `hoverMode`, el cierre diferido o el «siempre encima» fijo se sustituyen a propósito.
- **Docs:** `README.md` (introducción, configuración, actualizaciones, `config.json` e interacción).
- **Compatibilidad:** quien tuviera `hoverMode: "panel"` pasa a abrir con clic, que es lo que ya
  vivía en la práctica; quien tuviera `hoverCloseDelayMs` deja de ver el panel cerrarse solo.
