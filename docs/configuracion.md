# La configuración guardada (`config.json`)

> **Para quién:** quien toca el código y necesita saber qué claves guarda `config.json`, sus valores por defecto y cómo se sanean.
> **Responde a:** el esquema de `config.json` (cuentas, refrescos, avisos, historial y gráfica, umbrales de color, vista compacta, atajo) y las reglas de cada clave.
> **Verificado:** 2026-12-14 · claves y valores por defecto contrastados con `DEFAULTS` y `normalize*` de `src/main/config.js` y con los bloques de `src/renderer/settings.html`; nada de esto se ha visto con la app real (solo pruebas).
> **No cubre:** cómo se arranca o se añade un proveedor ([desarrollo.md](desarrollo.md)); los hallazgos sobre el fichero ilegible están en [desarrollo.md](desarrollo.md#hallazgos-de-la-configuración-guardada).

Todo se guarda en `%APPDATA%\Usagia\config.json` (ruta exacta en
`app.getPath('userData')`). Se escribe de forma atómica (`.tmp` + renombrar) y, si el
fichero de disco es ilegible, se respalda antes de escribir encima.

```json
{
  "refreshSeconds": 120,
  "fastRefresh": false,
  "fastRefreshSeconds": 30,
  "pinned": false,
  "panelPosition": null,
  "updateCheck": true,
  "updateChannel": "auto",
  "updateAutoDownload": true,
  "updateInstallOnQuit": true,
  "alerts": { "enabled": true, "warning": false },
  "history": { "enabled": true, "days": 60, "spark": true },
  "thresholds": { "warning": 0.5, "critical": 0.2 },
  "compact": false,
  "shortcut": { "enabled": false, "accelerator": "CommandOrControl+Alt+U" },
  "accounts": [
    {
      "id": "a1b2c3",
      "provider": "minimax",
      "label": "Trabajo",
      "enabled": true,
      "credentials": { "apiKey": "sk-cp-..." }
    },
    {
      "id": "a4d5e6",
      "provider": "minimax",
      "label": "Personal",
      "enabled": true,
      "credentials": {}
    }
  ]
}
```

## Cuentas

- **El orden del array `accounts` es el orden de las cuentas**, y es la ÚNICA
  fuente: la ventana de configuración lo cambia con ▲ ▼ (`moveItem` en
  `renderer/settings.js`; el orden de las filas es el que viaja en `settings:save`),
  y `instances.list()` lo devuelve tal cual. Todo lo que muestra cuentas recorre
  `orderedResults()` (`main.js`: filtra las activas sin reordenar) y NUNCA
  `state.results`, cuyo orden de claves es el de llegada de las respuestas. La
  tarjeta pinta `providers` en el orden recibido (la base vieja de la animación
  se reordena por `id`, `inOrderOf` en `renderer/card.js`), y `buildTooltip`
  conserva el orden recibido (antes ordenaba por urgencia). Los ids no cambian al
  reordenar. Al guardar, `onSaved` rehace el tooltip y la tarjeta al momento.
  Sin campo de orden aparte: una config sin él sigue valiendo.
- `tooltipWindow` (por cuenta, `auto` | `5h` | `weekly` | `both`): qué ventana
  enseña el tooltip nativo de esa cuenta. Sus valores reutilizan los del campo
  `window` de las métricas (`5h`, `weekly`) y es una clave de la cuenta (no
  global) porque la elige cada cuenta. `instances.normalizeAccount` la sanea
  (ausente o inválida = `auto`, que es el comportamiento de siempre) y viaja con
  la cuenta, así que reordenar o guardar no la pierde. Solo la lee
  `tooltip.tooltipLine(result, mode)` (la selección es pura; si falta la ventana
  elegida sale «— 5 h» y lo que haya). El catálogo marca `tooltipWindows: true`
  en los proveedores con ventanas de 5 h y semanal (Claude, Minimax,
  Antigravity): solo ellos muestran el selector. Ni la tarjeta ni el menú
  (`summary.js`) la usan.
- `accounts` vacío = **autodetección**: una cuenta por proveedor, con las
  credenciales que ya haya en el sistema. Los proveedores `optIn` (OpenRouter y
  Moonshot) **no** entran en la autodetección: solo existen si el usuario añade la
  cuenta (con su clave pegada o con `OPENROUTER_API_KEY` / `MOONSHOT_API_KEY`).
- `credentials` dentro de una cuenta es **opcional**: si está vacío, esa cuenta
  usa la cascada habitual (variable de entorno → harness DSH → almacén
  nativo).
- Los dos campos antiguos (`providers` y `credentials` globales) siguen
  funcionando: son la última fuente antes de las variables de entorno.

## Refresco, panel y actualizaciones

- `pinned` es la chincheta; `panelPosition` es donde se dejó el panel al
  arrastrarlo (`null` = junto al icono); `fastRefresh` y `fastRefreshSeconds`
  son el refresco rápido (30 s por defecto, mínimo 15). Un campo vacío en la
  ventana de configuración no cambia el valor guardado.
- `updateCheck`, `updateChannel`, `updateAutoDownload` y `updateInstallOnQuit`: ver
  [releases.md](releases.md).

## Claves de las features recientes

| Clave | Por defecto | Qué hace y cómo se sanea | Módulo |
|---|---|---|---|
| `alerts` (`enabled`, `warning`) | `true`, `false` | Avisos de umbral y reposición; `warning` añade el amarillo. Si no son booleanos, vale el valor por defecto | `alerts.js` |
| `history.enabled` / `history.days` | `true` / `60` | Historial local; `days` entero saneado a 7-365 (`config.normalizeHistory`) | `history.js` |
| `history.spark` | `true` | Gráfica de las últimas 24 h en la tarjeta. Solo se pinta con `history.enabled`; si no es booleano, vale `true` | `spark.js` |
| `thresholds` (`warning`, `critical`) | `0.5`, `0.2` | Cuánto **queda** para que el icono y el punto de cada cuenta pasen a amarillo y a rojo. Números entre 0,05 y 0,95 con `critical` al menos 0,05 por debajo de `warning`; si no, vuelven los dos por defecto (`normalizeThresholds`). La ventana los pide en % (5-95). **No** cambian la escala `http.tone()` de las métricas por fila | `availability.js` |
| `compact` | `false` | Vista compacta: una fila por cuenta con la ventana más gastada. Solo vale si es `true`; cualquier otra cosa es `false`. No hay «ocultar cuentas» | `renderer/card.js` |
| `shortcut` (`enabled`, `accelerator`) | `false`, `CommandOrControl+Alt+U` | Atajo global que abre y cierra el panel como un clic en el icono. `enabled` solo booleano; un acelerador no válido vuelve al de serie (`normalizeShortcut`). Si el atajo está ocupado o no se puede registrar, el bloque «Atajo» lo avisa. En Linux (Wayland/GNOME) puede no funcionar | `shortcut.js` |

## Lo que no está en `config.json`

- *Iniciar con Windows* no está en `config.json`: se lee del registro (`autostart.js`).
- El modo debug (`debug`) escribe `debug.log` en la misma carpeta, y el
  actualizador su registro en `updater\update.log`.
- El historial vive en `history.jsonl`, aparte de la configuración
  ([desarrollo.md](desarrollo.md#módulos-de-las-features-recientes)).
