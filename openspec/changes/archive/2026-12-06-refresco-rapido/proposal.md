# Proposal

## Why

El usuario quiere poder vigilar el consumo de cerca durante un rato sin tocar la configuración:
«doble clic en el botón de actualizar mantiene actualizando cada 30 segundos, configurables en la
configuración, se mantiene marcado el botón y ya». Hoy el botón ↻ solo refresca una vez y el
intervalo de fondo (`refreshSeconds`, 120 s) solo se cambia en la ventana de configuración.

## What Changes

- **Clic simple en ↻**: refresca una vez, como hasta ahora. Se aplaza el umbral de doble clic de
  Windows (500 ms) y se cancela si llega un segundo clic, para que un doble clic no dispare además
  dos refrescos simples.
- **Doble clic en ↻**: alterna el **refresco rápido**. Activado, se refresca cada
  `fastRefreshSeconds` (30 s por defecto, mínimo 15 s) en lugar de cada `refreshSeconds`; otro
  doble clic vuelve al intervalo normal. Alternarlo no refresca por sí mismo.
- **Botón marcado**: mientras está activo, ↻ se ve marcado con el mismo estilo que la chincheta
  activa (`aria-pressed`) y su tooltip dice el intervalo: «Clic: actualizar · Doble clic:
  actualizar cada N s». El botón ya no se deshabilita mientras refresca (un botón deshabilitado no
  recibe el doble clic): gira y un clic en ese momento no pide otro refresco.
- **Persistencia**: el estado se guarda en la clave `fastRefresh` de `config.json`, como `pinned`,
  y el botón sale marcado al arrancar.
- **Configuración**: campo «Refresco rápido cada (segundos)» en el bloque General, con su ayuda
  («doble clic en ↻ para activarlo»). Un campo vacío no cambia nada. Cambiar el intervalo o el
  estado reprograma el temporizador sin reiniciar.
- **Mínimo de 15 s**: el endpoint de Claude no es el límite (su respuesta se cachea 2 min por
  cuenta, 10 min tras un 429) y Minimax, DeepSeek y Antigravity no tienen límites documentados en
  `FINDINGS.md`; lo que pesa es cada refresco (lanza PowerShell para credenciales y respaldos
  locales y puede tardar varios segundos).

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `panel-uso`: cambia «Otros disparadores de refresco» (el clic simple de ↻) y se añade «Refresco
  rápido con doble clic».

## Impact

- **Código:** `src/main/{config,settings,main}.js`, `src/preload/preload.js`,
  `src/renderer/{card.js,card.css,settings.html,settings.js}`.
- **Pruebas:** `scripts/test-{main,local,renderer}.js`. La prueba del botón ↻ cambia a propósito:
  ya no se deshabilita mientras refresca y el clic simple refresca tras el umbral de doble clic.
- **Docs:** `README.md` (configuración, `config.json` e interacción).
- **Compatibilidad:** sin migración: sin la clave, el refresco rápido está apagado.
