# Proposal

## Why

El tooltip del icono enseña, para cada cuenta, la ventana más gastada. Quien usa una cuenta sobre
todo por su cuota de 5 h (o por la semanal) quiere ver esa, o las dos, sin abrir el panel.

## What Changes

- **Selector por cuenta** en Configuración, junto al orden: «Tooltip» con Automático (lo de hoy, por
  defecto), 5 h, Semanal y Ambos (las dos en la línea de la cuenta, p. ej. `10% 5 h · 74% sem`).
- **Solo en cuentas con esas ventanas**: el catálogo de proveedores marca `tooltipWindows` en Claude,
  Minimax y Antigravity. DeepSeek (saldo) no muestra el selector.
- **Solo el tooltip nativo**: la tarjeta sigue enseñando todo, y el menú de la bandeja (que usa
  `summary.js`, no el texto del tooltip) no cambia.
- **Clave nueva por cuenta**, `tooltipWindow` (`auto` | `5h` | `weekly` | `both`) en `config.json`.
  Ausente o inválida = `auto`, así que las configuraciones existentes (incluidas las de v1.0.0) no
  cambian. Viaja con la cuenta: reordenar o guardar no la pierde.
- **Ventana ausente**: si la respuesta no trae la elegida, se muestra «— 5 h» (o «— sem») junto a lo
  que haya, en lugar de dejar la línea vacía. Si no trae ninguna de las dos, la línea es la de
  siempre.
- **En caliente**: al guardar se rehace el tooltip sin reiniciar.
- **Límite de Windows**: «Ambos» alarga la línea de la cuenta; el recorte por líneas enteras de
  `buildTooltip` sigue valiendo, y el marcador `Usagia` sigue en cabeza.

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `ajustes-cuentas`: elegir la ventana del tooltip por cuenta (spec del cambio `2026-12-06-orden-proveedores`).
- `panel-uso`: qué ventana ensena el tooltip de cada cuenta.

## Impact

- **Código:** `src/main/{tooltip,instances,main}.js`, `src/main/providers/{claude,minimax,antigravity}.js`,
  `src/renderer/{settings.js,settings.css}`.
- **Pruebas:** `scripts/test-{parsers,accounts,local,migracion,renderer,main}.js`.
- **Docs:** `README.md` (Ajustes) y `docs/desarrollo.md`.
- **Compatibilidad:** sin migración; sin la clave, `auto`.
- **Dependencia:** las specs `ajustes-cuentas` y la requirement de `panel-uso` sobre el orden las añade
  el cambio `2026-12-06-orden-proveedores`; se archivan en ese orden.
