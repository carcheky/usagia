# Proposal

## Why

La comprobación de actualizaciones solo ocurre 5 s después de arrancar y cada 6 horas. Para
depurar el flujo de actualización (canales, descarga, errores) hay que esperar o pulsar a mano
"Buscar ahora". Con el modo debug activo conviene que cada vez que se muestra el panel se mire si
hay una versión nueva.

## What Changes

- Con `debug` activo, al pasar el panel de oculto a visible (hover sobre el icono, clic o
  reactivación de la app) se lanza una comprobación de actualizaciones **sin esperarla**: el panel
  sale al instante.
- Un **enfriamiento de 1 minuto** entre comprobaciones disparadas así, para no agotar el límite de
  peticiones de la API de GitHub cuando el ratón entra y sale del icono.
- La decisión vive en una función pura, `debeComprobarActualizaciones()`, probada sin Electron.
- Sin debug, nada cambia: arranque + cada 6 h.

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `ajustes-actualizaciones`: nuevo requisito de comprobación al mostrar el panel en modo debug.

## Impact

- **Código:** `src/main/update-check-policy.js` (nuevo, puro) y `src/main/main.js` (enganche al
  mostrar el panel).
- **Pruebas:** `scripts/test-local.js`.
- **Fuera de alcance:** `updates.js`, `update-install.js`; `checkForUpdates()` sigue respetando
  una descarga o instalación en marcha.