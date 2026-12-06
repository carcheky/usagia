# Design

## Context

Estado actual, leído del código el 2026-12-06:

- El estado de la actualización vive en el **proceso principal**: `updateState = { phase, version,
  percent, error }` en `src/main/main.js`, con fases `idle` | `available` | `downloading` | `ready`
  | `installing` | `error`.
- La ventana de configuración **no lo recibe**: `snapshot()` (`src/main/settings.js`) devuelve
  `catalog`, `accounts`, `general`, `currentVersion`, `autoUpdate` y `configPath`; nada del estado
  de la actualización.
- El renderer (`src/renderer/settings.*`) solo pinta el botón "Instalar ahora y reiniciar"
  (`id="applyUpdate"`), siempre visible, y al pulsarlo llama a `window.usagiaSettings.applyUpdate()`;
  el proceso principal responde "No hay ninguna actualización lista: pulsa Buscar ahora" cuando no
  hay nada listo.
- El preload de ajustes (`src/preload/settings-preload.js`) expone
  `get/save/test/reveal/open/checkUpdates/applyUpdate/close`.

## Goals / Non-Goals

**Goals:**

- Que el botón de instalar solo aparezca cuando hay algo instalable.
- Que el usuario sepa siempre en qué estado está la actualización.
- Que la ventana se entere sola de los cambios de estado.

**Non-Goals:**

- Cambiar la lógica de la actualización (`src/main/updates.js`, `src/main/update-install.js`): no se
  tocan (están reservados por otra sesión).
- Añadir un botón de "descargar ahora" en la ventana.
- Cambiar el aviso de la tarjeta ni el menú de la bandeja.

## Decisions

1. **El estado viaja en el `snapshot()`.** `settings.register()` acepta un hook nuevo `updateState`
   (una función que devuelve el estado actual). `snapshot()` lo mete como
   `update: { phase, version, percent, error }`, saneado: una fase que no exista vuelve a `idle` y
   el porcentaje se recorta a 0..100. Si el hook no está, el estado es `idle` (la ventana no se
   rompe).
2. **La lógica de "qué se ve" es una función pura en el renderer.** `zonaActualizacion(update)`
   devuelve `{ visible, disabled, texto, estado }`: así se prueba en Node (sin Electron) y el
   renderer solo la pinta. Vive en `src/renderer/settings.js` (el archivo que el navegador carga con
   `<script>`; no puede `require`).
3. **Fases:** `ready` → botón visible y activo; `downloading` → botón visible pero desactivado, con
   el progreso ("Descargando 42 %"); `available` → sin botón y un texto con la versión; `error` → sin
   botón y el motivo; `idle` e `installing` → sin botón ni texto.
4. **Un sondeo corto en vez de un push.** El estado puede cambiar con la ventana abierta (una
   descarga que termina sola). La vía más simple sin tocar el preload es **preguntar**: la ventana
   llama a `window.usagiaSettings.get()` cada 1,5 s y repinta la zona. Se elige el sondeo porque
   (a) no hay que tocar `src/preload/settings-preload.js` ni el flujo de la actualización (que está
   reservado), (b) el estado se pide por el canal que ya existe y (c) la ventana de configuración se
   abre poco: una IPC cada 1,5 s no se nota. El coste es un `get()` por periodo (la configuración
   está cacheada).
5. **El botón solo aparece si hay algo listo.** El `applyUpdate` del proceso principal sigue igual
   (instala si está `ready`; si no, empieza la descarga): con el botón oculto en los demás casos,
   esa segunda rama ya no se puede alcanzar desde la ventana.

## Risks / Trade-offs

- [El sondeo pide el snapshot entero (cuentas incluidas)] → el snapshot se construye con la
  configuración cacheada; a 1,5 s no se nota. Si molesta, se puede pedir solo el estado con un
  `invoke` nuevo.
- [La ventana puede enseñar un estado de hasta 1,5 s atrasado] → es suficiente para una descarga
  (que tarda segundos) y para el aviso de versión nueva.
- [El texto de "hay una actualización disponible" sin versión] → cuando el proceso principal sabe la
  versión, se enseña con ella (`v1.2.0`); si todavía no la sabe, sin versión.
