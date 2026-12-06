# Proposal

## Why

Hoy una beta instalada con canal `auto` salta a la estable (una estable es mayor que cualquier
beta de su base), salvo la regla `sameCode`. La regla que quiere el usuario es más simple:
**betas solo avisan de betas, estables solo de estables**.

## What Changes

- Canal `auto`: el tipo lo decide la versión instalada (beta → solo betas; estable → solo estables).
- Canal `stable`: solo estables. Canal `beta`: **solo betas** (antes incluía estables).
- Se elimina `sameCode`/`reliableSha` (y el registro en `main.js`): con el canal por tipo no se alcanza.
- **Cambiar de canal instala la última de ese canal**: al guardar un canal distinto (`stable` o
  `beta`) se busca la última release publicada del canal con binario del sistema, se descarga y
  se deja lista; se pregunta antes de instalar (no instala sola). Si es más antigua que la
  instalada es una **bajada** deliberada: la ventana dice «Bajar a X (la última del canal Estable)»
  y avisa de que lo nuevo de los ajustes se ignora. Volver a `auto` no instala nada.
- Para salir de las betas se elige el canal `stable` en Configuración. El texto de ayuda del
  desplegable y las notas de la release lo dicen.

## Capabilities

### Modified Capabilities
- `ajustes-actualizaciones`: nuevo requisito sobre qué tipo de versión ofrece cada canal.

## Impact

- **Código:** `src/main/updates.js` (`checkChannelSwitch`), `src/main/settings.js` (guardar),
  `src/main/main.js` (`switchUpdateChannel` y quitar el log de `sameCode`),
  `src/renderer/settings.js` y `settings.html`.
- **Pruebas:** `scripts/test-updates.js`, `test-main.js`, `test-renderer.js`, `test-local.js`.
- **Docs:** `README.md`, `docs/releases.md`, `docs/migracion-estable.md`.