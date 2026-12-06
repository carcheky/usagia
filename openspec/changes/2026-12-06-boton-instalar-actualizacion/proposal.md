# Proposal

## Why

El botón "Instalar ahora y reiniciar" de la ventana de configuración sale **siempre**, aunque no
haya ninguna actualización: al pulsarlo responde "No hay ninguna actualización lista: pulsa Buscar
ahora". Un botón que no hace nada (y un mensaje de error al pulsarlo) hace que la ventana parezca
rota.

## What Changes

- La ventana de configuración recibe el **estado de la actualización** (fase, versión, progreso y
  error) del proceso principal, que es donde vive.
- El botón **"Instalar ahora y reiniciar" solo aparece si hay una actualización lista para
  instalar** (fase `ready`). Si la descarga está en marcha (fase `downloading`), sale visible pero
  desactivado, con el progreso ("Descargando 42 %").
- En los demás casos (no hay nada, hay una versión disponible pero sin bajar, o la preparación
  falló) el botón **no sale**, y en su lugar hay un texto de estado: "Hay una actualización
  disponible (v1.2.0)" o el motivo del fallo.
- La ventana **se entera sola** de los cambios de estado mientras está abierta (una descarga que
  termina sola, un fallo): pregunta el estado cada poco.

## Capabilities

### New Capabilities
- `ajustes-actualizaciones`: la zona de actualizaciones de la ventana de configuración: qué se
  enseña según el estado de la actualización (qué botón, qué texto y cuándo).

### Modified Capabilities
<!-- Ninguna: no hay spec previa de los ajustes en openspec/specs/. -->

## Impact

- **Código:** `src/main/settings.js` (el estado en el `snapshot()` y un hook nuevo), `src/main/main.js`
  (pasa el estado), `src/renderer/settings.html` (el botón y el texto de estado) y
  `src/renderer/settings.js` (pinta el botón según el estado y lo refresca).
- **Pruebas:** `scripts/test-local.js` (el payload y el hook del estado) y `scripts/test-renderer.js`
  (qué se ve en la ventana según la fase).
- **Fuera de alcance:** `src/main/updates.js`, `src/main/update-install.js` y
  `scripts/test-updates.js` (reservados por otra sesión): no se tocan. Tampoco cambia la lógica de
  la actualización, solo lo que la ventana enseña.
