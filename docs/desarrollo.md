# Desarrollo de Usagia

> **Para quién:** quien va a tocar el código: arrancarlo desde el repo, añadir un proveedor, cambiar la configuración guardada o el empaquetado.
> **Responde a:** comandos, de dónde saca cada proveedor su credencial, el esquema de `config.json`, el contrato de un proveedor, la estructura de carpetas y los detalles finos del panel.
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

## Detalles finos del panel

- Al pasar el ratón por el icono, si los datos tienen más de 30 s, se
  refrescan al entrar (para que el tooltip esté al día). Al abrir el panel con
  un clic, lo mismo; y el tooltip nativo se vacía mientras está abierto, para
  que no tape sus botones.
- Al abrirlo enseña primero lo que se veía al cerrarlo la última vez y, a 1 s,
  anima barras y números hasta los datos actuales; junto a cada porcentaje que
  sube aparece el ritmo en `%/h` (si pasaron al menos 2 min). Un refresco que
  llegue a mitad no reinicia la animación. Junto a los tokens aparece el ritmo
  del último intervalo (`+N/min`), que es la diferencia real de consumo desde la
  última medida.
- Sin chincheta se oculta a los 10 s con el ratón fuera del icono y del panel
  (también si no llegó a entrar); si vuelve, la cuenta se cancela, y no cuenta
  mientras se arrastra. Pulsar la chincheta con el panel abierto cancela la
  cuenta; quitarla la rearma.
- Al abrirlo sin chincheta sale **delante de todo** aunque otra app esté en
  primer plano: se sube a `alwaysOnTop` un instante y se suelta
  (`card.js` → `raiseOnce`; `moveTop()` solo no basta en Windows con una
  ventana `focusable:false`). Queda como ventana normal y no roba el foco;
  en `debug.log` deja `al-frente`.
- Si está abierto y otra ventana lo ha **tapado**, el clic en el icono lo sube
  en vez de cerrarlo, y el ocultado a los 10 s vuelve a contar desde ahí. Lo
  decide `panelLogic.accionAlClicar`; el «tapado» lo mide
  `scripts/panel-covered.ps1` (vía `covered.js`): recorre el z-order desde
  arriba hasta el HWND del panel y suma lo que tapan las ventanas visibles, no
  minimizadas, no *cloaked*, sin `WS_EX_TOOLWINDOW`/`TRANSPARENT`, que no son de
  Usagia ni del shell; tapado = ≥ 10 % del panel. Se lanza **un PowerShell por
  clic** que responde y sale (400–450 ms medidos): no queda ninguno vivo (decisión
  del usuario). Pasado 1,5 s se mata el proceso y el clic cierra como siempre;
  igual si falla. Traza: `clic-icono` `{accion, covered, por, ms}`. En
  macOS/Linux no hay detector: el clic abre y cierra.
- **Con chincheta** el panel es topmost y solo lo tapa otra ventana «siempre
  encima»; el clic también lo sube: `card.raise` reafirma topmost
  (`setAlwaysOnTop(true,'screen-saver')`), `showInactive` y `moveTop()` (el
  primero de la banda topmost) **sin soltarlo**, así que sigue siempre encima.
  Medido con una WinForms `TopMost` activa delante: `moveTop()` solo, soltar y
  volver a poner topmost, o reafirmar y `moveTop()` lo suben las tres; se usa la
  última. Sin chincheta, `raiseOnce` (topmost un instante y soltar).
- El clic simple en ↻ sale medio segundo después, por si era el primer clic de
  un doble clic; el doble clic solo alterna el refresco rápido.
- La tarjeta no intercepta el ratón mientras no tengas el puntero encima: en
  cuanto el puntero entra, pasa a ser interactiva para que se puedan pulsar sus
  botones o arrastrarla.
- Si la posición guardada cae en una pantalla que ya no está (o cambia la
  resolución), el panel se recoloca dentro de la pantalla visible.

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
