# Desarrollo de Usagia

> **Para quién:** quien va a tocar el código: arrancarlo desde el repo, añadir un proveedor, cambiar la configuración guardada o el empaquetado.
> **Responde a:** comandos, de dónde saca cada proveedor su credencial, el esquema de `config.json`, el contrato de un proveedor, la estructura de carpetas (los detalles finos del panel están en [panel.md](panel.md)).
> **Verificado:** 2026-12-06 · contenido movido del README principal sin cambios de fondo; el clic que sube el panel tapado (con y sin chincheta, un PowerShell por clic), probado en Windows real con `panel-covered.ps1`.
> **No cubre:** releases y actualizaciones ([releases.md](releases.md)), reglas de trabajo ([AGENTS.md](../AGENTS.md)) ni la semántica de cada endpoint ([FINDINGS.md](../FINDINGS.md)).

## Arrancar desde el código

```bash
npm install          # instala Electron
npm start            # arranca la app (icono en la bandeja)
```

Otros comandos:

```bash
npm run probe            # consulta los proveedores y vuelca el resultado por consola
npm run preview          # abre la tarjeta sola, con datos reales, y guarda una captura
npm run preview:settings # abre la ventana de configuración y guarda una captura
npm run lint             # linter (detecta errores y código muerto)
npm test                 # pruebas (Node puro, sin GUI)
npm run test:package     # pruebas del paquete (lo que se publica)
npm run dist             # empaqueta instaladores (Windows / Linux)
```

> Si `npm install` no descarga el binario de Electron (política de scripts de
> npm), ejecuta `node node_modules/electron/install.js`.

Las suites de `npm test` y qué fija cada una están en [AGENTS.md](../AGENTS.md).

## Proveedores y de dónde sale cada dato

| Proveedor | Qué muestra | De dónde sale |
|---|---|---|
| **Minimax** | % restante de la ventana de 5 h y de la semanal | `api.minimax.io/v1/token_plan/remains` |
| **Claude** | % libre de la ventana de 5 h y de la semanal | `api.anthropic.com/api/oauth/usage` |
| **Antigravity** | % restante por grupo de modelos (Gemini, Claude/GPT) y por ventana | `cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary` |
| **DeepSeek** | saldo, bonus, gasto del mes y tokens consumidos | `platform.deepseek.com/api/v0/...` |

Los endpoints, el formato real de cada respuesta y la convención de
porcentajes (importante: Minimax y Antigravity devuelven lo que **queda**, y
la app lo invierte a **usado**, como hacen todos los paneles) están en
[FINDINGS.md](../FINDINGS.md), la fuente compartida con el resto de agentes.

## Cómo se autentican los proveedores

Por defecto la app **no necesita claves propias**: lee las credenciales que ya
hay en el sistema, en este orden:

1. La credencial pegada para **esa cuenta** en la ventana de configuración (si
   está vacía, se sigue bajando por la lista).
2. Variables de entorno: `MINIMAX_API_KEY`, `DEEPSEEK_API_KEY`,
   `GOOGLE_API_KEY`, `ANTIGRAVITY_TOKEN`. (`ANTHROPIC_API_KEY` también se lee,
   pero **no sirve para la cuota de Claude**: el endpoint solo acepta tokens
   OAuth `sk-ant-oat…`; la app descarta la clave API y lo avisa en la nota.)
3. El harness DSH (`~/.dsh/.credentials.yaml`): la clave de Minimax y el grant
   OAuth de la cuenta de DeepSeek.
4. Los almacenes nativos de cada herramienta:
   - **Antigravity**: Administrador de credenciales de Windows, destino
     `gemini:antigravity` (el `refresh_token` se canjea por un `access_token`).
   - **Claude**: el token OAuth de Claude Code
     (`~/.claude/.credentials.json` → `claudeAiOauth.accessToken`) y, en Windows,
     la caché cifrada de Claude Desktop
     (`%APPDATA%\Claude\config.json` → `oauth:tokenCacheV2`, DPAPI + AES-256-GCM;
      en la instalación MSIX, bajo `%LOCALAPPDATA%\Packages\Claude_*\LocalCache\Roaming`).
     La caché necesita **PowerShell 7** (`pwsh`), porque Windows PowerShell 5.1 no
     trae `AesGcm`.

Si un proveedor no está configurado, aparece en la tarjeta como *"sin
credencial"* en lugar de desaparecer. Las **credenciales se cifran** con el
almacén seguro del sistema (DPAPI en Windows, Keychain en macOS, keyring en
Linux): en `config.json` aparecen como `enc:v1:<base64>`, no en texto plano.

## La configuración guardada

Todo se guarda en `%APPDATA%\Usagia\config.json` (ruta exacta en
`app.getPath('userData')`):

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
  "history": { "enabled": true, "days": 60 },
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
  credenciales que ya haya en el sistema.
- `credentials` dentro de una cuenta es **opcional**: si está vacío, esa cuenta
  usa la cascada habitual (variable de entorno → harness DSH → almacén
  nativo).
- Los dos campos antiguos (`providers` y `credentials` globales) siguen
  funcionando: son la última fuente antes de las variables de entorno.
- `pinned` es la chincheta; `panelPosition` es donde se dejó el panel al
  arrastrarlo (`null` = junto al icono); `fastRefresh` y `fastRefreshSeconds`
  son el refresco rápido (30 s por defecto, mínimo 15). Un campo vacío en la
  ventana de configuración no cambia el valor guardado.
- `alerts` (`enabled` y `warning`, booleanos; si no lo son, vale el valor por
  defecto): avisos de umbral y reposición (`src/main/alerts.js`); `warning` añade el amarillo.
- `history` (`enabled` booleano y `days` entero, saneado a 7-365 con
  `config.normalizeHistory`): el historial local (`src/main/history.js`).
- *Iniciar con Windows* no está en `config.json`: se lee del registro (`autostart.js`).
- El modo debug (`debug`) escribe `debug.log` en la misma carpeta, y el
  actualizador su registro en `updater\update.log`.

## Añadir un proveedor nuevo

1. Crea `src/main/providers/<id>.js`:

```js
module.exports = {
  id: 'miia',
  label: 'Mi IA',
  color: '#ff00ff',
  url: 'https://panel.miia.com/',
  // Metadatos para la ventana de configuración (opcional, pero recomendado).
  credential: {
    label: 'Clave API',
    placeholder: 'sk-...',
    hint: 'Déjalo vacío para que se busque sola en el sistema.',
  },
  async resolve(ctx) {           // devuelve { value, source } o null
    return { value: process.env.MIIA_KEY, source: 'entorno' };
  },
  async fetchUsage(ctx) {        // devuelve { status, metrics, note }
    return {
      status: 'ok',
      summary: '80% usado',
      metrics: [{ label: 'semanal', value: '80% usado', short: '80%', remaining: 'queda 20%', pct: 0.8, tone: 'warning' }],
      note: 'reinicia el lunes',
    };
  },
};
```

2. Regístralo en `src/main/providers/index.js`.

El `ctx` que recibe el proveedor lleva la cuenta actual, así que cada cuenta
puede usar su propia credencial:

```js
ctx.config                  // la configuración completa
ctx.instance.id             // id de la cuenta (clave de los resultados y de las cachés)
ctx.instance.provider       // 'miia'
ctx.instance.label          // nombre que ve el usuario
ctx.instance.credentials    // { apiKey: '...' } de ESTA cuenta
```

Para leer la credencial de la cuenta usa la cascada de siempre:

```js
const creds = require('../credentials');
const credential = creds.firstValid([
  creds.fromUserConfig(ctx.config, 'miia', 'apiKey', ctx.instance),
  creds.fromEnv('miia'),
]);
```

Si el proveedor necesita cachear algo por cuenta (Claude y Antigravity lo
hacen), la clave de caché debe incluir el id de la cuenta: si no, la respuesta
de una cuenta se le sirve a otra.

El contrato de una métrica:

| Campo | Significado |
|---|---|
| `label` | Nombre de la ventana ("ventana 5 h", "semanal"…) |
| `value` | Texto que se ve a la derecha ("80% usado") |
| `short` | Versión corta para el tooltip y la cabecera |
| `remaining` | Texto opcional que se añade a la etiqueta ("queda 20%") |
| `pct` | **Porcentaje CONSUMIDO** (0-1): es lo que llena la barra. `null` = barra neutra (importes absolutos) |
| `tone` | Color: `ok` / `warning` (queda <30 %) / `critical` (queda <10 %) |

Recordatorio: si tu API devuelve lo que **queda**, invierte tú el valor
(`pct = 1 - restante`) para que la barra se llene como en los paneles del
proveedor. Está explicado en detalle en [FINDINGS.md](../FINDINGS.md).

## Módulos de las features recientes

`alerts.js` e `history.js` enganchan en el refresco de `main.js`, tras cada lectura
(`recordHistory()` y `quotaAlerts.observe(...)`), y trabajan sobre `orderedResults()`.

| Módulo | Qué hace | Dónde engancha |
|---|---|---|
| `alerts.js` | Avisos de umbral (rojo, con histéresis 20 → 25 %) y de reposición. Puro: estado por `instance.id`, 2 lecturas seguidas iguales, enfriamiento de 30 min, la primera lectura no avisa y solo cuenta `status: 'ok'`. La notificación nativa solo sale en Windows empaquetado | `quotaAlerts` en `main.js` |
| `history.js` | `history.jsonl` en la carpeta de datos: solo muestras `ok`, una por cambio o cada 10 min; poda por días y tope de 5 MB | `usageHistory`; poda al arrancar y cada 24 h (`scheduleHistoryPrune`); `historySize` / `historyClear` en los IPC de ajustes |
| `autostart.js` | `app.setLoginItemSettings` / `getLoginItemSettings` con la ruta correcta (el portable usa `PORTABLE_EXECUTABLE_FILE`) | IPC de ajustes (casilla de «Sistema») |
| `report.js` | `buildReport`: versión + últimas ~40 líneas de `crash.log`, `debug.log` y `update.log`, con `redact` de credenciales y `maskLabel` de correos | `copyErrorReport()`, menú de la bandeja |
| `refreshAfterPower` (`main.js`) | Refresco a los 5 s de `resume` y `unlock-screen` (un solo temporizador) | `powerMonitor` |
La migración de claves heredadas de la 1.0.0 (`config.js`) borra la copia
`config.pre-cifrado-<fecha>.json` si se descifra igual; si no, la conserva y lo anota.

## Estructura

```
src/main/
  main.js            arranque, bandeja, temporizadores, menú
  card.js            ventana de la tarjeta (sin foco, no roba clics)
  settings.js        ventana de configuración (cuentas y ajustes)
  instances.js       cuentas: normalización, catálogo y lista efectiva
  hover.js           localiza el icono de la bandeja (ancla del panel) según plataforma
  covered.js         ¿tapan otras ventanas el panel? (panel-covered.ps1 en Windows)
  config.js          configuración persistente
  credentials.js     resolución de credenciales en cascada
  http.js            fetch con timeout y helpers de formato
  providers/         un módulo por proveedor
  local/             credstore (Windows), PowerShell, agregador de transcripciones
src/preload/
  preload.js         puente de la tarjeta
  settings-preload.js puente de la ventana de configuración
src/renderer/        tarjeta y ventana de configuración (HTML/CSS/JS)
scripts/             scripts de PowerShell/Node auxiliares
```

## Notas y límites

- Los endpoints de cuota de Claude y Antigravity **no son públicos** y pueden
  cambiar sin aviso. El de Claude está limitado a unas 5 peticiones por
  ventana (devuelve 429), por eso la app cachea su respuesta (los tiempos
  exactos, en [FINDINGS.md](../FINDINGS.md)).
- El tooltip de Windows admite unos 127 caracteres: la tarjeta es la vista
  completa.
- Los scripts de `scripts/` (`get-claude-usage.ps1`, `get-deepseek-balance.ps1`,
  `Get-AntigravityQuota.ps1`, `antigravity-quota.mjs`) también funcionan sueltos
  por consola.
- **Al tocar el empaquetado**, recuerda: los scripts de PowerShell que la app
  ejecuta en tiempo de ejecución (`find-tray-icon.ps1`, `cred-read.ps1`,
  `get-claude-usage.ps1`) tienen que ir **desempaquetados** del `asar`
  (`build.files` + `build.asarUnpack`) y su ruta se resuelve con
  `src/main/local/script-path.js`. Sin eso, la app instalada arranca pero no
  localiza el icono (el panel no se coloca junto a él). Lo comprueba
  `npm run test:package`, que corre en el job `verify` del pipeline.
- **Watchdogs** (que la app no muera en silencio): en desarrollo, `scripts/run.js`
  (el lanzador de `npm start`, que no se empaqueta); en la app instalada,
  `src/main/watchdog.js`. Si se cae el renderer de una ventana, la recargan; si el
  proceso principal falla o muere, relanzan la app (un guardián de PowerShell oculto
  cubre la muerte de golpe). Como mucho **3 relanzamientos en 15 min**, contados en
  `watchdog.json`. Cerrar a propósito no relanza nada. Todo queda en `crash.log`
  con el motivo y el intento. Semántica fina: [FINDINGS.md](../FINDINGS.md); origen: AUD-07
  de [auditoria-2026-12-07.md](auditoria-2026-12-07.md).

## Hallazgos de la configuración guardada

> Movido desde `FINDINGS.md` §5.

### `config.json` ilegible se respalda antes de escribir (2026-12-06)

- Si el `config.json` de disco no se puede leer (JSON cortado a media escritura, o algo que no es un
  objeto), la app arranca con los valores por defecto y, **antes de escribir encima**, lo copia a
  `config.ilegible-<fecha>.json` (con sufijo `-2`, `-3`… si ya existe). Un fichero vacío o
  inexistente no se copia. Antes de esto, la chincheta y el arrastre (que ahora guardan) podían
  pisar un fichero roto con las cuentas y sus credenciales sin aviso.
