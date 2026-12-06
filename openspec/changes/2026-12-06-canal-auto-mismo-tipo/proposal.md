# Proposal

## Why

Hoy una beta instalada con canal `auto` salta a la estable (una estable es mayor que cualquier
beta de su base), salvo la regla `sameCode`. La regla que quiere el usuario es más simple:
**betas solo avisan de betas, estables solo de estables**.

## What Changes

- Canal `auto`: el tipo lo decide la versión instalada (beta → solo betas; estable → solo estables).
- Canal `stable`: solo estables. Canal `beta`: **solo betas** (antes incluía estables).
- Se elimina `sameCode`/`reliableSha` (y el registro en `main.js`): con el canal por tipo no se alcanza.
- Para salir de las betas se elige el canal `stable` en Configuración. El texto de ayuda del
  desplegable y las notas de la release lo dicen.

## Capabilities

### Modified Capabilities
- `ajustes-actualizaciones`: nuevo requisito sobre qué tipo de versión ofrece cada canal.

## Impact

- **Código:** `src/main/updates.js`, `src/main/main.js` (solo quitar el log de `sameCode`), `src/renderer/settings.html` (ayuda).
- **Pruebas:** `scripts/test-updates.js`.
- **Docs:** `README.md`, `docs/releases.md`, `docs/migracion-estable.md`.