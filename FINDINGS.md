# Hallazgos verificados (fuente única de verdad)

Este documento es la referencia compartida entre la app **Usagia** y cualquier
otro agente que trabaje sobre las mismas cuotas. Todo lo de aquí está
**verificado con llamadas reales** el 2026-11-15 (solo GET de metadatos: no
consume tokens de IA).

> **Se lee por secciones**: la tabla de abajo dice en qué línea empieza cada una, para
> poder leer solo el trozo que hace falta (`read` con `offset`/`limit`). El índice se
> regenera con `node scripts/docs-metrics.js --fix FINDINGS.md`.

<!-- índice-de-secciones: generado con `node scripts/docs-metrics.js --index <fichero>` -->
| Sección | Línea |
|---|---|
| 1. Convención de semántica (lo que más confunde) | 26 |
| 2. Endpoints y credenciales | 63 |
| 3. Valores verificados (2026-11-15 ~14:35) | 133 |
| 4. Puntos abiertos (para el otro agente) | 361 |
| 5. Comportamiento de la app | 412 |
| 6. El paquete (asar): el fallo que no se veía en desarrollo | 774 |
| 7. Conducir la app instalada desde un guion (2026-12-07) | 831 |
| 8. Publicar la estable: el job `commits` mira el rango ENTERO del push | 869 |
| 9. Guiones sueltos que ya funcionan | 902 |
<!-- fin-índice -->

## 1. Convención de semántica (lo que más confunde)

**Todas las APIs consultedadas devuelven datos heterogéneos.** La app los
normaliza TODOS a **"consumido"**, que es lo que muestran todos los paneles de
cada proveedor (barra llena = mucho gastado).

| Proveedor | Campo crudo | Qué significa | Cómo lo pinta la app |
|---|---|---|---|
| Minimax | `current_interval_remaining_percent` | **lo que QUEDA** (0-100) | `1 - valor/100` → "% usado" |
| Minimax | `current_weekly_remaining_percent` | **lo que QUEDA** (0-100) | `1 - valor/100` → "% usado" |
| Claude | `five_hour.utilization` / `seven_day.utilization` | **lo CONSUMIDO** (0-100) | `valor/100` → "% usado" |
| Claude | `limits[].percent` (kind `weekly_scoped`) | **lo CONSUMIDO** (0-100) del límite con ámbito | `valor/100` → "% usado" |
| Antigravity | `buckets[].remainingFraction` | **lo que QUEDA** (0-1) | `1 - valor` → "% usado" |
| DeepSeek | `normal_wallets[].balance` | saldo absoluto (USD/CNY) | sin barra |

**Las escalas son fijas por proveedor: no se deducen del valor.** Una versión
anterior de `pct()` intentaba adivinar ("si > 1, divide entre 100") y fallaba
justo en el valor **1**, que es donde se confunde "1 %" con "100 %":
`five_hour.utilization = 1.0` (1 % usado) se pintaba como **100 % usado**, con
la barra en rojo y la etiqueta "queda 0 %", mientras el panel de Claude decía
"Sesión actual 1 % usado". La función correcta es `pct100()`, que divide entre
100 sin adivinar. `remainingFraction` de Antigravity ya viene en 0-1 y por eso
no pasa por ahí.

Esto no es una invención: las librerías que hacen lo mismo lo invierten en la
entrada para mantener la convención de "% consumido" —
[ai_usagebar](https://docs.rs/ai_usagebar/latest/ai_usagebar/minimax/types/):
*"The percentages are what REMAINS, not what was consumed. They are inverted
here so the rest of the app keeps its consumed-% convention"*, y
[MinimaxSnapshot](https://docs.rs/ai_usagebar/1.10.0/src/ai_usagebar/usage/struct.MinimaxSnapshot.html):
*"the API reports the percentage remaining, which is inverted on the way in so
these windows carry consumed-% like every other vendor's"*.

Ojo con un detalle de Minimax: los campos `*_usage_count` **NO** son lo usado,
son lo que queda (comportamiento del API "remains"). La app usa solo los
`*_percent`.

## 2. Endpoints y credenciales

| Proveedor | Endpoint | Autenticación | Credencial en esta máquina |
|---|---|---|---|
| Minimax | `GET https://api.minimax.io/v1/token_plan/remains` | `Bearer sk-cp-…` | `MINIMAX_API_KEY` del harness DSH (`~/.dsh/.credentials.yaml`) |
| Claude | `GET https://api.anthropic.com/api/oauth/usage` | `Bearer sk-ant-oat…` + `anthropic-beta: oauth-2025-04-20` (**solo OAuth**) | cache cifrada de Claude Desktop (`%APPDATA%\Claude\config.json` → `oauth:tokenCacheV2`, DPAPI + AES-256-GCM) |
| Antigravity | `POST https://cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary` | `Bearer ya29…` (Google OAuth) | Administrador de credenciales de Windows, destino `gemini:antigravity` → `refresh_token` → `oauth2.googleapis.com/token` |
| DeepSeek | `GET https://platform.deepseek.com/api/v0/users/get_user_summary` | cabecera `x-dsh-auth-token: <token>` (NO es `Bearer`) | grant OAuth `deepseek-account-platform/default` del harness |

La clave **sk-cp-** de Minimax es la del **M Plan** y se copia de *Plan Details*
en `https://platform.minimax.io/console/plan` (sitio global); el consumo se ve
en `https://platform.minimax.io/console/usage`. No es la de la lista de API keys
de pago por uso (`sk-api-…`) ni la del sitio chino (`platform.minimaxi.com`).
Lo confirma la guía oficial de MiniMax: *"After subscribing, find your M Plan
API key in Plan Details"*.

**La credencial de Claude tiene que ser un token OAuth (`sk-ant-oat…`).** Una
clave API (`sk-ant-api…`, la de `ANTHROPIC_API_KEY`) **no vale** para la cuota:
el endpoint la rechaza, y como la app la habría tomado como credencial "manual",
además de fallar impediría consultar la sesión local. Por eso `resolve()` la
descarta y avisa en la nota de la tarjeta. Fuentes de token OAuth, en orden:

1. Token pegado a mano en la configuración de la cuenta (otra cuenta de Claude).
2. `~/.claude/.credentials.json` → `claudeAiOauth.accessToken` (Claude Code).
3. La caché cifrada de Claude Desktop, que solo se puede leer en Windows y con
   el script de PowerShell (`scripts/get-claude-usage.ps1`).

Medido el 2026-12-06 (equipo PCCK):

- Con Claude Desktop instalado como **MSIX**, su `config.json` y `Local State` no
  están en `%APPDATA%\Claude` sino en
  `%LOCALAPPDATA%\Packages\Claude_<id>\LocalCache\Roaming\Claude`. La carpeta
  clásica puede existir igualmente, solo con `vm_bundles`.
- La caché de Desktop **puede no tener ningún grant `claude_code`**: ahí la
  única fuente local es el token de Claude Code, que dura unas 8 h y no se
  renueva hasta que se vuelve a usar `claude`.

**Renovar el token caducado: `claude -p "/usage"`** (medido el 2026-12-06, Claude Code
2.1.332). Con `expiresAt` forzado una hora al pasado (solo ese campo), el comando termina bien
en ~5 s, renueva el token (nuevo `expiresAt` +8 h), **rota y guarda** el refresh token y no
gasta tokens de IA (es un comando local, 0 turnos). Con el token vigente no toca el fichero.
La app lo lanza una vez cuando el de `~/.claude` está caducado (enfriamiento global de 10 min,
límite de 30 s, binario por el PATH o `~/.local/bin`) y relee el fichero; **nunca** escribe en
`~/.claude/.credentials.json` ni llama al endpoint OAuth de renovación
(`src/main/providers/claude.js`, `src/main/local/claude-cli.js`).

- **Riesgo conocido:** los comandos cortos de Claude Code pueden salir antes de guardar un
  refresh token rotado (anthropics/claude-code#95822; corregido para `auth status` en 2.1.318).
  Por eso solo se lanza con el token ya caducado y con enfriamiento. Si ocurriera, Claude Code
  queda deslogueado: `claude auth login`.
- **`claude auth status` también renueva** el token caducado (observado el 2026-12-06: tras
  forzar `expiresAt`, el siguiente `auth status` lo dejó +8 h con el par rotado).
- **Con sesiones de Claude Code abiertas el token se renueva solo**, en ~1-2 s tras caducar
  (observado con ~19 procesos `claude` en marcha, sin lanzar nada): la caducidad de verdad
  solo ocurre cuando **ningún** Claude Code está en marcha (la noche), que es el caso que cubre
  la app. Por eso la verificación con la app real hay que hacerla sin ninguno abierto.
- **Verificado con la app real (2026-12-06), sin ningún proceso Claude Code vivo:** con el
  token caducado la app lo renovó sola (`accessToken` y `refreshToken` rotados y guardados,
  `expiresAt` +8 h); el control **sin** la app no lo renovó; `claude auth status` siguió en
  `loggedIn: true`; la tarjeta enseñó cuota real (77 % / 66 %) con la fuente "Claude Code".
- Los tokens de `claude setup-token` **no sirven**: les falta el scope `user:profile` y el
  endpoint de uso responde 403.
- Repetir tras actualizar Claude Code: forzar `expiresAt` al pasado con ningún `claude` abierto
  y comprobar que `claude -p "/usage"` cambia `accessToken`/`refreshToken` y `auth status`
  sigue en `loggedIn: true`.

Además, DeepSeek expone `/api/v0/usage/amount?month&year` (tokens por modelo) y
`/api/v0/usage/cost?month&year` (coste). Si algún día hay una API key `sk-` de
DeepSeek, el endpoint público es `GET https://api.deepseek.com/user/balance`.

## 3. Valores verificados (2026-11-15 ~14:35)

| Proveedor | Ventana | Lo que queda | Lo usado |
|---|---|---|---|
| Minimax | 5 h | 63 % | **37 %** |
| Minimax | semanal | 34 % | **66 %** |
| Claude | 5 h | **99 %** | **1 %** (reinicia 18:30) |
| Claude | semanal | 72 % | 28 % |
| Claude | semanal con ámbito (`weekly_scoped`, "Fable") | 54 % | 46 % |
| Antigravity | Gemini Models semanal | **84,6 %** | 15,4 % |
| Antigravity | Gemini Models 5 h | 100 % | 0 % |
| Antigravity | Claude and GPT models (5 h y semanal) | 100 % | 0 % |
| DeepSeek | saldo | $33,64 USD + ¥4,69 bonus | 22,4 M tokens y 475 peticiones este mes |

**Corrección (2026-11-15 14:35):** la fila de Claude en la 5 h decía antes
"0 % que queda / 100 % usado". Eso era **el bug de `pct()`** descrito en la
sección 1, no la realidad: el endpoint devuelve `five_hour.utilization = 1.0`
(= 1 % usado) y `resets_at = 18:30`, que casa exactamente con el "Sesión
actual 1 % usado · Se restablece a las 6:30 p. m." del panel de Claude.
Verificado contra el propio panel en pantalla: 1 % / 28 % / 46 %, los tres
valores que ahora pinta la app.

**Coincidencia con el otro agente:** la sesión paralela de DSH (la que trabaja
en el enrutado del harness) verificó Antigravity con
`scripts/antigravity-quota.mjs` y obtuvo *gemini-weekly 84,6 %*, *gemini-5h
100 %*, *3p-weekly 100 %*, *3p-5h 100 %* — **idéntico** a lo que muestra la app
(que lo expresa como "15,4 % usado" / "queda 84,6 %"). Los dos agentes
trabajan sobre los mismos hechos.

Esa sesión además documentó en `~/.dsh/AGENTS.md` una sección **"Varias cuotas
de golpe"** que apunta a `npm run probe` de esta app como forma rápida de ver
las cuatro cuotas juntas, y una tabla de estado que coincide con las cifras
anteriores. La coordinación vive en los dos lados: `AGENTS.md` (enrutado) y este
fichero (app de bandeja).

### Medición del 2026-11-16 02:30 (desde una sesión de DSH, fuera del sandbox)

| Recurso | Lo que queda | Lo usado | Cómo se midió |
|---|---|---|---|
| Minimax | 26 % (5 h) · 92 % (semanal) | **74 %** · **8 %** | `npm run probe` (HTTP directo) |
| Claude | 0 % (5 h) · 58 % (semanal) | **100 %** · **42 %** | `npm run probe` (HTTP directo, token del harness) |
| Antigravity | 84,6 % (semanal) | 15,4 % | `npm run probe` (HTTP directo) |
| DeepSeek | $33,64 + ¥4,38 de bonus | 24,7 M tokens, 511 peticiones | `npm run probe` (HTTP directo) |

**La ventana de 5 h de Claude estaba AL 100 %** (reinicia a las 4:30), y la app
no lo enseñaba: se quedaba en el respaldo local. Ver *Por qué Claude no salía*.

### Medición del 2026-11-16 18:45: el tope con ámbito de Claude, a pelo

Respuesta cruda de `GET https://api.anthropic.com/api/oauth/usage` (token OAuth
del harness; los tres `limits[]` tal cual):

```json
"five_hour": { "utilization": 20, "resets_at": "2026-11-16T22:10:00Z" },
"seven_day": { "utilization": 61, "resets_at": "2026-11-18T17:00:00Z" },
"limits": [
  { "kind": "session",       "percent": 20,  "is_active": false },
  { "kind": "weekly_all",    "percent": 61,  "is_active": false },
  { "kind": "weekly_scoped", "percent": 100, "severity": "critical", "is_active": true,
    "resets_at": "2026-11-18T16:59:59Z",
    "scope": { "model": { "id": null, "display_name": "Fable" }, "surface": null } }
],
"weekly_scoped_shares": [
  { "limit_index": 2, "used_percent_of_weekly": 50, "allowance_percent_of_weekly": 50 }
],
"seven_day_breakdown": { "rows": [
  { "key": "claude_code", "percent": 96 },
  { "key": "cowork", "percent": 4 } ] }
```

Lo que dice ese JSON:

| Dato | Lectura |
|---|---|
| `five_hour.utilization = 20` | ventana de 5 h al **20 % usada** (queda 80 %) |
| `seven_day.utilization = 61` | semanal general al **61 % usada** (queda 39 %) |
| `limits[2].percent = 100`, `is_active: true`, `severity: critical` | el **tope del modelo "Fable" está AGOTADO** y es el límite activo |
| `weekly_scoped_shares[0]` | ese tope cubre **50 de los 100 puntos** de la cuota semanal (`allowance_percent_of_weekly: 50`) y ya gastó los 50 (`used_percent_of_weekly: 50`) |
| `seven_day_breakdown` | el **96 %** del consumo semanal es **Claude Code** |

O sea: el "100 %" de la tarjeta **no es un bug** (el `pct100()` lo trata bien) y
**tampoco es la cuota general**: es un tope que solo afecta a un modelo. La
cuota que se consume al hacer tareas (5 h y semanal) iba bien. Ver *Los
EXTRAS* en §5.

### Medición del 2026-12-06 06:50: `percent` es consumo, `percent_of_limit` es cuota

Misma llamada, ahora con el token de la CLI (cuenta Pro). El reparto semanal
trae **dos** porcentajes por fila y no son lo mismo:

```json
"five_hour": { "utilization": 100.0, "resets_at": "2026-12-06T07:19:59+01:00" },
"seven_day": { "utilization": 50.0, "utilization_precise": 49.7,
               "resets_at": "2026-12-09T17:59:59+01:00" },
"seven_day_breakdown": { "rows": [
  { "key": "claude_code", "percent": 99, "percent_of_limit": 50 },
  { "key": "chat",        "percent": 0,  "percent_of_limit": 0 },
  { "key": "cowork",      "percent": 1,  "percent_of_limit": 0 },
  { "key": "other",       "percent": 0,  "percent_of_limit": 0 } ] }
```

| Dato | Lectura |
|---|---|
| `percent` | el **99 % del consumo** semanal viene de Claude Code (reparto entre superficies: 99 + 0 + 1 + 0 = 100) |
| `percent_of_limit` | Claude Code ha gastado el **50 % de la cuota** semanal (suma 50 = `seven_day.utilization`) |

**Ojo, `percent_of_limit` es nuevo:** no venía en la medición del 2026-11-16
(arriba). La app leía `percent` y lo llamaba «cuota», así que la nota decía
«consume el 99 % de la cuota semanal» mientras la barra marcaba 50 %. Corregido
el 2026-12-06 (`src/main/providers/claude.js`, con prueba en
`scripts/test-parsers.js`). Si la respuesta no trae `percent_of_limit`
(endpoint antiguo), la nota habla del **consumo**, que es lo que mide `percent`.

### Por qué Claude no salía (y cómo se arregla)

Tres cosas a la vez, todas verificadas el 2026-11-16 02:00-02:30:

1. **El token de `~/.claude/.credentials.json` estaba CADUCADO** (`expiresAt`
   = 2026-11-15T20:38Z, ya en el pasado). Con ese token el endpoint responde
   **401** *"OAuth access token has been revoked"*, no 429 ni 200. El
   `.ps1` lo elegía sin mirar la fecha, así que gastaba la única petición
   de la ventana en un token muerto.
2. **El token del harness sí valía** (`~/.dsh/.credentials.yaml` →
   `records['llm-pi-ai/anthropic'].payload.access`, `expires` 2026-11-16T06:26Z):
   **HTTP 200** con `five_hour.utilization = 100`. Es la misma sesión OAuth de
   Claude Code, pero la copia que el harness renueva.
3. **La caché cifrada de Claude Desktop también valía** (`oauth:tokenCacheV2`,
   grants con scope `user:sessions:claude_code`, `expiresAt` 2026-12-04):
   **HTTP 200**. Es la fuente **más duradera**: sus tokens duran meses cuando
   los de la CLI caducan en horas.

**El arreglo:** la app deja de elegir *un* token y prueba una **lista de
candidatos en orden** (manual → CLI si no caducado → harness si no caducado →
caché de Claude Desktop). Solo se pasa al siguiente si el anterior falló de
**autenticación** (401/403): un 429 no se reintenta, porque el endpoint da
~5 peticiones por ventana y repetirlas las gasta. Además, un token con
`expiresAt` en el pasado no se usa: se descarta antes de gastarlo un 401.

**El `.ps1` también**: ahora descarta los grants caducados de la caché
(`expiresAt` en el pasado) y salta el token de la CLI si venció, en vez de
usarlo a ciegas.

> **Ojo con `~/.claude/.credentials.json`:** Claude Code lo reescribe por su
> cuenta (el 2026-11-16 01:56 lo dejó sin `accessToken` en claro). Por eso la
> app no debe depender de ese fichero: la caché de Claude Desktop y el
> registro del harness cubren ese hueco.

### Lo que se midió y lo que no, y por qué (no es un fallo de la app):

> **Ojo, esto se midió con el sandbox de DSH en modo `workspace-write`** (2026-11-16
> 02:30). Con el preset `danger-full-access` y la política de aprobación `never`
> **esos tres límites ya no existen**: ver *El sandbox ya no estorba* más abajo.

- `npm run probe` da **`spawn EPERM`** en Claude y Antigravity: el sandbox de
  DSH no permite que Node lance un proceso hijo capturando su salida por tubería
  (`stdio: 'pipe'`). Los proveedores que van por HTTP directo (Minimax,
  DeepSeek) funcionan. Se esquivó lanzando el script suelto con redirección a
  fichero.
- **PowerShell no puede hacer HTTPS en el sandbox**: `Invoke-RestMethod` falla
  con *"The SSL connection could not be established"* contra **todos** los hosts
  (minimax, anthropic, deepseek). El `fetch` de Node sí funciona. O sea: el
  `.ps1` de Claude **descifra bien** la caché (llega hasta la petición) y lo que
  falla es el TLS de PowerShell, no el descifrado.
- **Electron no arranca en el sandbox** (`GPU process launch failed:
  error_code=18`), así que `npm run preview` y `preview:settings` no se pueden
  ejecutar desde una sesión de DSH: hay que lanzarlos fuera.
- **Cómo se lanzan fuera del sandbox** (probado el 2026-11-16 00:42, ajustado
  el 01:55 con `814b6f5`): la app **se pone sola** `disable-gpu` cuando ve
  `--preview` o `--settings`, así que basta `npm run preview` /
  `npm run preview:settings`. Lo único que hay que cuidar es que
  `ELECTRON_RUN_AS_NODE` esté **vacío**: si está activo, Electron corre como
  Node y responde *"bad option: --disable-gpu"*, que es el síntoma engañoso.
  Antes de `814b6f5` había que pasar las banderas a mano.
- **Las vistas previas ya no mueren en silencio** con la app en marcha: antes
  el bloqueo de instancia única las echaba (código 0, sin decir nada) y no se
  llegaba a sacar la captura. Ahora `--preview` y `--settings` están exentos
  (como `--probe`) y el segundo arranque de la app explica por qué se cierra.
- **La captura sale a 0 bytes si la app instalada está en marcha**: el
  `userData` compartido y el caché de disco en uso hacen que Chromium no
  cree su caché y el *render frame* muera antes de tiempo. Con un
  `--user-data-dir` propio y `--disable-gpu --disable-gpu-sandbox --no-sandbox`
  la captura sale bien (verificado el 2026-11-16 02:20).
- El endpoint de cuota de Claude estaba devolviendo **HTTP 429** durante la
  revisión del 2026-11-16 00:00 (límite de ~5 peticiones por ventana). Con el
  `trap` nuevo del `.ps1` el motivo sale entero: *"HTTP 429: límite de
  peticiones del endpoint de uso"*.

### El sandbox ya no estorba (2026-11-16 19:30, `danger-full-access` + `approval: never`)

La política de aprobación pasó de **`ask`** a **`never`** y el sandbox de DSH de
`workspace-write` a `danger-full-access`. Los tres límites de arriba eran **del
sandbox**, no de la app. Medido otra vez el 2026-11-16 19:29:

| Comprobación | Con `workspace-write` (02:30) | Con `danger-full-access` (19:29) |
|---|---|---|
| `npm run probe` | `spawn EPERM` en Claude y Antigravity | **los cuatro proveedores en `ok`**, salida 0 |
| HTTPS desde PowerShell | error de TLS contra todos los hosts | **200 OK** (`https://example.com`) |
| Proceso hijo con salida por tubería | `Access to the path '\\.\pipe\...' is denied` | **funciona** |
| `npm run preview` | moría con `error_code=18` | **sigue muriendo, pero con `0x80000003`** |

**Lo que queda no es el sandbox: es la GPU.** En esta máquina Chromium no tiene
GPU utilizable, así que Electron muere con `0x80000003` (*"GPU process isn't
usable. Goodbye."*). Con `--disable-gpu --disable-gpu-sandbox --no-sandbox` el
preview **arranca y guarda la captura** (verificado):

```powershell
$env:ELECTRON_RUN_AS_NODE=$null
node_modules\.bin\electron.cmd . --preview --disable-gpu --disable-gpu-sandbox --no-sandbox
```

**Y hay un hueco de código, no de entorno:** `scripts/run.js` solo relanza sin GPU
en la app de larga vida. Los modos de **una sola vez** (`--preview`, `--settings`,
`--probe`) salen antes de llegar a ese relanzamiento (`ONE_SHOT` comprueba el
código de salida y termina), así que `npm run preview` **no aprovecha el respaldo
que el propio script tiene**. Por eso el comando de arriba, y no `npm run
preview`. Queda como *fix:* pendiente (y con su prueba, según la regla del repo).

### Medición del 2026-11-16 19:30 (ya sin sandbox)

Salida de `npm run probe`, los cuatro proveedores en `ok`:

| Recurso | Lo usado | Lo que queda |
|---|---|---|
| Minimax | 35 % (5 h) · 22 % (semanal) | 65 % · 78 % |
| Claude | 20 % (5 h) · 61 % (semanal) · **100 %** (tope "Fable") | 80 % · 39 % |
| Antigravity | 15,4 % (semanal, Gemini) · 0 % (Claude/GPT) | 84,6 % · 100 % |
| DeepSeek | $33,64 + ¥0,90 de bonus | 104,3 M tokens y 984 peticiones este mes |

## 4. Puntos abiertos (para el otro agente)

1. **Antigravity: cuota al 100 % pero `generateContent` devuelve 429.**
   Verificado de forma independiente en esta máquina con `scripts/check-antigravity-inference.js`
   (token renovado en el momento, 2026-11-15 14:20):

   | Petición | Respuesta |
   |---|---|
   | `POST cloudcode-pa.googleapis.com/v1internal:generateContent` (`gemini-3.1-pro-preview`) | **429** `RESOURCE_EXHAUSTED` |
   | `POST cloudcode-pa.googleapis.com/v1internal:generateContent` (`gemini-2.5-pro`) | **429** `RESOURCE_EXHAUSTED` |
   | `POST generativelanguage.googleapis.com/v1beta/models/…:generateContent` | **403** `PERMISSION_DENIED` — *"insufficient authentication scopes"* |

   Conclusión (coincide con la del otro agente): la cuota que expone
   `retrieveUserQuotaSummary` es **por grupo y ventana**, mientras que el 429
   viene de otro límite (capacidad global o derecho de producto). **Antigravity
   sirve para MONITORIZAR cuota, no como ruta de inferencia desde DSH.** La app
   lo monitoriza y no lo usa como ruta.

2. **Claude: el límite con ámbito puede ir más cargado que el agregado.**
   El panel de Claude muestra además `limits[].kind === "weekly_scoped"` (por
   modelo, p. ej. "Fable"): es un **extra**, un tope que solo aplica a ese
   modelo, y puede ir al 100 % mientras la cuota general (5 h y semanal) va
   bien. `weekly_scoped_shares` dice qué parte de la semanal se le concede
   (`allowance_percent_of_weekly`) y cuánto lleva gastado
   (`used_percent_of_weekly`). Ojo también con `seven_day_breakdown.rows[]`:
   `percent` es la parte del **consumo** semanal (frente a chat o cowork) y
   `percent_of_limit` la parte de la **cuota**. No se confunden (medido el
   2026-12-06, ver §3).
3. **El endpoint de cuota de Claude no es público** y la comunidad reporta ~5
   peticiones por ventana (429). La app cachea la respuesta **según lo que haya
   pasado** (2026-11-16 14:00): un **acierto, 2 minutos** (el ritmo del refresco;
   antes eran 10 para todo y las cifras se quedaban congeladas cinco refrescos
   seguidos); un **fallo que no es 429, 1 minuto**; y un **429, 10 minutos**, que
   es el caso en el que insistir gasta el margen. El 429 se detecta por
   `status === 429` en HTTP y por `/429/` en la salida de
   `get-claude-usage.ps1` ("HTTP 429: límite de peticiones del endpoint de uso").
4. El token de Claude caduca el **2026-12-04**; lo renueva Claude Desktop al
   usarlo. Si caduca sin renovar, hay que reloguear la app de Claude. Los
   tokens de `~/.claude/.credentials.json` caducan mucho antes (horas): por eso
   la app prueba **varios** candidatos en vez de fiarse del primero.
5. La ventana de 5 h de Minimax es de **hora fija** (no rodante desde la
   primera petición): los reinicios que muestra la app salen del propio API.
6. **Google AI Studio**: la clave propia está en **Free Tier** (429 con
   `limit: 0` en 6 de 22 modelos). No es una reserva fiable.
7. **El `limits[]` de Claude trae una fila `kind: "session"`** con
   `percent: 100` y `severity: "critical"` cuando la ventana de 5 h está
   agotada (es el mismo dato que `five_hour.utilization`, no una cuota
   aparte). El `weekly_scoped` (`percent: 74`, "Fable") sale con
   `is_active: false` cuando la cuota con ámbito no es la que aplica: la app
   la ignora, que es lo correcto.

## 5. Comportamiento de la app

- **Hover** sobre el icono → solo el tooltip nativo del sistema (con los datos
  al día): el hover **no** abre el panel (`src/main/main.js`, `handlePointer`).
- **Clic** en el icono → abre o cierra el panel; si está abierto pero otra
  ventana lo tapa, lo sube al frente (`panelLogic.accionAlClicar`). Hay
  antirrebote de 400 ms porque un doble clic genera dos eventos. Fijarlo es la
  chincheta 📌 del panel; sin ella, se oculta solo a los 10 s sin el ratón encima.
- La tarjeta se dimensiona sola al contenido y se sirve por un protocolo
  propio `app://` (con `file://` la CSP no admite `'self'` y el CSS no carga).
- **Watchdog**: en `npm start`, `scripts/run.js`; en la app instalada,
  `src/main/watchdog.js`. Recarga la ventana cuyo renderer se cae y relanza la app si
  el proceso principal falla o muere, con un tope de 3 relanzamientos en 15 min y
  con rastro en `crash.log` (AUD-07 de [docs/auditoria-2026-12-07.md](docs/auditoria-2026-12-07.md)).
- El panel es una **ventana normal** (ya no hay click-through): recibe sus
  clics desde el primer momento. Las posiciones que el renderer manda al
  proceso principal van en DIP, y el ratón de Windows usa coordenadas
  lógicas: con escalado 200 % hay que dividir por 2 para colocar el puntero.
- En Windows el tooltip del sistema está limitado a ~127 caracteres: ahí cabe
  el resumen corto de las cuatro IAs; la tarjeta es la vista completa.
- **El botón de instalar de la ventana de configuración solo sale si hay algo
  listo.** El estado de la actualización vive en el proceso principal
  (`updateState` en `src/main/main.js`: `idle` | `available` | `downloading` |
  `ready` | `installing` | `error`) y la ventana lo recibe en su `snapshot()`
  (`settings.register({ updateState })`). Con `ready` el botón sale activo; con
  `downloading` sale desactivado y con el progreso; en los demás casos no sale y
  se dice qué pasa (la versión disponible o el motivo del fallo). Ojo: si el
  binario **no se puede actualizar solo** (portable, `.deb` o desarrollo) el
  botón sale pero deshabilitado; en ese caso la fase `ready` no llega a darse,
  porque la descarga solo arranca si `autoUpdateSupport().ok`.
- **El tooltip nativo de Windows se pinta ENCIMA de la tarjeta** (lo vio el
  usuario en su captura del 2026-12-06: tapaba el botón de refrescar, el de
  configuración y el aviso de actualización). Por eso, con la tarjeta a la
  vista, el tooltip se deja **vacío** (`tooltip.visibleText(text, panelVisible)`
  en `src/main/tooltip.js`) y vuelve con los datos actuales al cerrarse: es lo
  que hace `updateTooltip()` en `src/main/main.js`, que llama a esa función y
  refresca el texto cada vez que la tarjeta se muestra o se esconde. Con el
  ajuste `hoverMode: "tooltip"` la tarjeta no se abre con el ratón (la abre un
  clic, y queda fija), así que el tooltip del sistema se ve sin que tape nada.
- **Una actualización solo se instala si su manifiesto viene firmado** (AUD-02).
  Medido el 2026-12-07 en el `updater\update.log` de este equipo: con la **0035**
  (que aún no tenía el arreglo `9e9c7b1`), cambiar el canal a «Estable» **bajó el
  instalador de la v1.0.0** sin comprobar nada («canal stable: bajada
  1.1.0-beta.0032 -> 1.0.0» y luego «bajando Usagia-Setup-1.0.0-win-x64.exe»), y la
  v1.0.0 no lleva `checksums.txt`. Desde la **0036**, el cambio de canal **no ofrece**
  una versión sin manifiesto firmado: se validan `checksums.txt` y su `.sig` con la
  clave fijada antes de ofrecer, y si no valen no se descarga nada.

### DeepSeek NO es una cuota por ventanas (es saldo prepaid)

**El API de DeepSeek no tiene ventanas de tiempo.** Lo devuelve su propia
respuesta (`platform.deepseek.com/api/v0/users/get_user_summary`):

```json
{ "normal_wallets": [{"currency": "USD", "balance": "33.6439201546"}],
  "bonus_wallets":  [{"currency": "CNY", "balance": "4.3821165200"}],
  "total_costs":    [{"currency": "USD", "amount": "178.3196717234"}] }
```

Ni "5 h", ni "semanal", ni "mensual": **saldo, bonus y gasto**. Por eso no
tiene sentido pintarle un "% de cuota": no hay denominador contra el que
medirlo (el 100 % de una cuota es el tope; el 100 % de un saldo es el dinero
que hay).

**El modelo propio de DeepSeek** (en `src/main/providers/deepseek.js`):

| Métrica | Qué es | Cómo se pinta |
|---|---|---|
| **saldo** | el dinero que queda | Barra que se llena con lo que **queda** (al revés que las cuotas, que se llenan con lo usado). El color va por el saldo absoluto: < $5 crítico, < $15 aviso, resto bien (el saldo **no se repone solo**: hay que recargar) |
| **aguanta** | **autonomía**: días que aguanta el saldo al ritmo actual | Es la equivalente a una "ventana" de los otros proveedores, y se compara con ellas |

**El ritmo de gasto** sale del desglose por días del endpoint de coste
(`/api/v0/usage/cost` → `days[]`): gasto del mes ÷ días transcurridos (el
día de hoy cuenta a medias, 0,5). Medido el 2026-11-16: **0,091 USD/día**
→ el saldo de $33,64 da **12 meses** de autonomía.

> **El gasto acumulado (`total_costs`) es histórico** y no dice nada del
> estado actual: va al final de la lista y se marca como tal.

En la cuenta global de disponibilidad, el saldo **no es una ventana** y no
entra en la media: lo que entra es la **autonomía**, con la ventana que le
corresponde por los días que quedan (≤ 1 día → `5h`, ≤ 2 → `daily`, ≤ 7 →
`weekly`, más → `monthly`). Un **saldo bajo** avisa igual (crítico), porque
recargar es cosa del usuario y no hay ventana que lo reponga.

### El color del icono de la bandeja (la cuenta global)

El icono tiene **una** señal para muchos proveedores. Antes tomaba "la peor
de todas" (la primera ventana que encontraba justa), así que con **una sola
ventana de un solo proveedor al 100 %** salía en **rojo**, que se lee como
"no queda uso de nada" cuando en realidad había de sobra en las demás. Es lo
que se quejó el 2026-11-16.

**La cuenta** (en `src/main/availability.js`, thresholds incluidos):

1. Cada ventana aporta lo que **queda** (`1 - pct`). La media se pondera por
   tipo de ventana: la de 5 h se repone en horas, la mensual en semanas.

   | `window` | Peso |
   |---|---|
   | `5h` | 1 |
   | `daily` | 1,5 |
   | `weekly` | 2 |
   | `monthly` | 2,5 |

   Los topes **con ámbito** (`weekly_scoped`) no entran en la media: son
   extras (ver *Los EXTRAS*, más abajo).

2. Se distingue la ventana **agotada** de la que **se repone pronto**: la de
   5 h (o la diaria) vuelve en un rato, así que enrojecerse por ella sería
   alarmista. La semanal o la mensual no.

3. El color sale de ahí:

   | Situación | Icono |
   |---|---|
   | Todo con ≥ 50 % de sobra, nada agotado | **verde** |
   | Algo agotado (que se repone pronto), o media < 50 %, o algo sin consultar | **amarillo** |
   | Media < 20 %, o una ventana larga agotada, o **todos** los proveedores bloqueados | **rojo** |

Comprobado con los datos reales del 2026-11-16:

| Situación | Media | Icono |
|---|---|---|
| Todo reseteado (Claude 5 h al 0 %) | 79 % | verde |
| **Claude 5 h al 100 %** (el caso que se quejó), el resto con de sobra | 72 % | **amarillo** |
| Claude **semanal** al 100 % (problema de verdad) | 71 % | **rojo** |

> **Ojo con el "bloqueado":** un proveedor está bloqueado cuando **todas**
> sus ventanas de cuota están agotadas (no se puede usar ese proveedor).
> Uno bloqueado entre varios → amarillo; todos bloqueados → rojo.

### Los EXTRAS: el tope con ámbito de un modelo (Claude)

Un proveedor puede exponer, aparte de su cuota, un **tope que solo aplica a
una cosa**: en Claude, `limits[].kind === "weekly_scoped"` es el tope semanal
de un modelo ("Fable"). El caso real del 2026-11-16: ese tope al **100 %**
mientras la ventana de 5 h iba al 20 % y la semanal al 61 %.

**Regla de la casa:** a la cuota que se consume al hacer tareas (5 h y
semanal) es la que cuenta. Los topes con ámbito son **extras**.

| | Con los extras (antes) | Solo la cuota general (ahora) |
|---|---|---|
| Media del icono de la bandeja | Claude: 31 % | Claude: 53 % |
| Color del icono de la bandeja | **amarillo** | **verde** |
| Cabecera de la fila | "100 % usado · semanal Fable" | "61 % usado · semanal" |
| Punto de la fila | amarillo | verde |
| Fila propia del extra | se ve | se ve, con su barra y su reinicio |

Lo que **no** se pierde: la fila del extra sigue ahí, con su barra (roja si
está agotada), **su reinicio** (el endpoint lo trae en `resets_at`, y antes no
se pintaba) y una nota que lo explica: *"Fable: tope semanal del modelo
agotado (extra: no cuenta para la cuota general)"*.

La etiqueta de esa fila es **"Fable (tope semanal)"**, no "semanal Fable": la
anterior se leía como una ventana más de la cuota, y no lo es.

Implementado en `src/main/availability.js` (`countingMetrics()`), que usan
también la cabecera (`summary.js`) y el tooltip (`tooltip.js`): si un
proveedor solo devolviera topes con ámbito, entonces cuentan (es lo único que
se sabe).

### El reinicio de cada ventana, junto a su barra

El reinicio va **en la métrica que le corresponde**, no en una nota global
sola: así se ve junto a la barra y no hay que repetir el nombre de la
ventana cuatro veces. Se abrevia en la etiqueta (`Gemini Models` →
`Gemini`, `Claude and GPT models` → `Claude/GPT`; el nombre completo se
queda en el tooltip) y el reinicio va en la misma línea que el valor, con
un `↻`.

La nota final **envuelve** en varias líneas: antes era una línea con
`text-overflow: ellipsis` y con las notas largas (los reinicios de cuatro
ventanas) se perdía el final con un `...`, que era justo el dato que
explicaba.

### El orden de las ventanas (una regla para todos)

Cada API devuelve sus ventanas en **su propio orden** y no coinciden: la 5 h
iba primera en Minimax y en Claude, pero **segunda** en Antigravity (que la
devuelve tras la semanal). Con la tarjeta era imposible comparar de un vistazo.

**Regla única:** la ventana **más corta primero** (la que se acaba antes), y
de más larga a más larga:

| `window` | Ventana | Posición |
|---|---|---|
| `5h` | 5 horas | 1.ª |
| `daily` | diaria | 2.ª |
| `weekly` | semanal | 3.ª |
| `weekly_scoped` | tope con ámbito (otro modelo) | 4.ª |
| `monthly` | mensual | 5.ª |

Implementado en `http.sortMetrics()` (`src/main/http.js`), con el orden
**estable** y respetuoso con los **grupos**: Antigravity separa sus cuotas
por familia de modelos y sus bloques no se separan al ordenar (Gemini
Models 5 h, Gemini Models semanal, Claude and GPT models 5 h, …). Lo que no
sea una ventana de cuota (el saldo de DeepSeek, los tokens) queda al final:
no compite por el sitio.

### Cómo se leen las barras (regla de la casa)

La barra de cada métrica **mide lo CONSUMIDO**, igual que los paneles de cada
proveedor: **barra llena = cuota agotada**, y el color avisa antes de que
llegue:

| Lo que queda | Color | Lectura |
|---|---|---|
| > 30 % | verde | de sobra |
| 10-30 % | amarillo | ojo, se acaba |
| ≤ 10 % | **rojo** | casi agotada |

Con el **punto** de la fila pasa lo mismo: refleja la **cuota**, no el estado
de la consulta. Una cuota al 100 % se pinta en rojo aunque la consulta haya
ido bien.

Reglas que se aplican:

- **Una métrica SIN PORCENTAJE no lleva barra.** Antes se pintaba una barra
  apagada al 100 % de ancho, que parecía "cuota agotada" cuando en realidad no
  había porcentaje (saldo, tokens, peticiones). Ahora solo sale el valor.
- **La etiqueta va solo con el nombre** de la ventana. Antes llevaba también
  "queda 43 %", que no cabía en los 122 px de la columna y se cortaba a
  medias. Lo que queda se ve en el **tooltip** (ratón encima de la barra o del
  valor).
- **El porcentaje va DELANTE en la cabecera** de la fila ("100 % usado ·
  ventana 5 h"): la columna se recorta por el final, así que lo que no puede
  perderse es cuanto se ha gastado.
- **Sin cuota remota NO es "todo correcto"**: el estado es `warning` (punto
  amarillo, texto en amarillo) y la nota explica por qué. Antes la fila
  salía en verde con datos que NO eran la cuota (transcripciones locales), que
  es justo la confusión de "no sé si he gastado la cuota".

### Cuentas (varias del mismo proveedor)

Desde la v1.1 la app tiene una **ventana de configuración** (botón ⚙ del pie de
la tarjeta o *Configuración…* en el menú del icono) donde se gestionan las
**cuentas**:

- Una cuenta = un proveedor + un nombre + su credencial + su interruptor.
- Se admiten **varias cuentas del mismo proveedor** (una por cuenta de IA):
  la tarjeta muestra una fila por cuenta.
- `config.json` -> `accounts: [{ id, provider, label, enabled, credentials }]`.
  Si `accounts` está vacío, se usa la autodetección (una cuenta por proveedor).
- La credencial de una cuenta tiene prioridad sobre la global del proveedor
  (`credentials.<provider>`), y esa sobre las variables de entorno.
- **El id de la cuenta es la clave de los resultados y de las cachés**: Claude
  y Antigravity cachean por cuenta, porque si no la respuesta de una cuenta se
  le sirve a otra. Lo mismo con `ctx.instance` en el `ctx` de cada proveedor.
- Las pruebas de este modelo están en `scripts/test-accounts.js` (Node puro) y
  las ejecuta el job `verify` del pipeline.

### El tooltip nativo de la bandeja y el panel (2026-12-06)

- **Problema:** `tray.setToolTip(text)` lo pinta Windows encima del panel y tapa sus
  botones (`↻`, `⚙` y el aviso de actualización).
- **Qué hace la app ahora:** `updateTooltip()` calcula el texto siempre, pero
  `applyTooltip()` solo se lo da al tray si el panel está oculto
  (`tooltip.visibleText(text, panelVisible)`); `card.onVisibilityChange` lo reaplica al
  abrir y al cerrar. Ajuste `hoverMode`: `panel` (defecto) o `tooltip` (el hover solo
  enseña el tooltip y el panel se abre con clic).
- **Verificado (WSL + Xvfb, Electron en Linux, arnés temporal):** con el panel abierto
  `setToolTip` recibe `""` (también si llega un refresco con el panel abierto) y al
  cerrarlo recibe de nuevo el texto con las líneas por proveedor.
- **SIN verificar:** que **Windows quite de pantalla un tooltip ya pintado** al
  vaciar el texto, y el modo `tooltip` con ratón real. Hace falta Windows con sesión
  gráfica y puntero real; las pruebas de Node y Xvfb no lo cubren. Si Windows no lo
  quita, el plan de `design.md` es retrasar 150 ms la aparición del panel o cerrar el
  tooltip moviendo el puntero. Hasta que se mire, no darlo por hecho.

### `softprops/action-gh-release` CREA la release si no la encuentra (2026-12-06)

- Si la release del tag no existe cuando la acción adjunta los binarios, **la crea con sus
  valores por defecto** (`prerelease: false`, `target_commitish` sin poner), pisando lo que había
  puesto `scripts/release.js`. Por eso la `v1.0.0-beta.0023` salió como estable.
- Por eso los assets se suben con la API (`scripts/upload-assets.js`), que falla si la release
  no existe, es borrador, o su `prerelease`/`target` no cuadran. Detalle en
  [docs/historial.md](docs/historial.md#lo-último-la-release-ya-no-se-crea-con-los-valores-por-defecto-2026-12-06).

### El preview no anima nada (2026-12-06)

- **`npm run preview` pinta una sola vez y no anima nunca.** El modo `--preview`
  (`src/main/main.js`) hace **un** refresco, muestra la tarjeta, espera 2,5 s, guarda
  `preview-card.png` y sale. Como el renderer no tiene datos previos con los que comparar, **no hay
  animación** de números ni de barras, y por tanto tampoco se ve el **destaque** (`actualizando`) de
  lo que se está moviendo.
- **Para ver la animación hay que lanzar la app real** (`npm start` o el binario publicado) y
  esperar a que lleguen datos nuevos: la tarjeta se abre con los datos de la última visualización y
  un segundo después (o en cuanto llega el refresco) se anima hasta los datos actuales. Ahí es
  cuando se ve la clase `actualizando` en los valores que se mueven y en los ritmos `+N %/h` y
  `+N/min`.
- **Consecuencia:** lo visual de la tarjeta **no se puede dar por comprobado con el preview**. El
  preview sirve para el *contenido* (qué datos salen, si hay scroll, cuánto mide), no para el
  *movimiento*: lo que se mueve hay que verlo con la app en marcha.

### La barra no debe ser lo único elástico de la fila (2026-12-06)

- **Medido (Electron real bajo xvfb):** con la barra como único elemento `flex: 1` de la fila, al
  aparecer la insignia de ritmo (`+23 %/h`, ~47 px) la barra pasó de **132 px a 84,7 px**: todo lo
  que aparece en una fila flex se lo quita al único elemento elástico. Por eso solo se veía **al
  actualizarse** y no al reabrir el panel.
- **El suelo del 2 % engaña:** un relleno de 1,7 px sobre una pista `rgba(255,255,255,0.08)` no se
  ve; una cuota que viene de cero parece desaparecer. Ahora arranca en el 10 % (`rate.startPct`).
- **Un texto en negrita mide más** que en normal: `100 % usado` en negrita son 78,9 px; con
  `width: 80px` y `overflow: hidden` queda a 1,1 px del recorte. Se usa `min-width`.
- **Regla:** la barra va en su propia línea a ancho completo (350 px); lo que aparece con datos
  nuevos va junto al valor. Estado y cifras: [docs/historial.md](docs/historial.md#lo-último-la-barra-de-cada-cuota-ocupa-todo-el-ancho-de-la-tarjeta-2026-12-06).

### El `target_commitish` de las releases publicadas (2026-12-06)

- Medido en la API de GitHub: las releases que crea `scripts/release.js` llevan
  `target_commitish` = el **SHA de 40 hex** del commit etiquetado (la regla `sameCode`, que lo
  usaba para comparar el código de la estable con el de las betas, se eliminó: el canal `auto` ya
  sigue el tipo de la versión instalada). Las betas históricas `v1.0.0-beta.0001..0010` **no** lo
  traen: se publicaron con el nombre de la rama. Contexto: [docs/releases.md](docs/releases.md#canales).

### El ancla del icono en Windows 11 (UI Automation) (2026-12-06)

- Con la app **anclada** a la barra de tareas, el botón de la tarea
  (`Taskbar.TaskListButtonAutomationPeer`, nombre «Usagia: …») sale **antes** que los botones de la
  bandeja en el volcado de UI Automation; por eso antes se cogía ese y el panel se colocaba, y medía
  el hover, sobre el botón anclado en vez de sobre el icono.
- El icono de la bandeja es `SystemTray.NormalButton` con **el tooltip como nombre** (y ese nombre
  queda **vacío** con el panel abierto, porque la app vacía el tooltip). La elección la hace
  `hover.pickTrayIcon`, que solo admite botones de clase `SystemTray.*`; probada en
  `scripts/test-local.js` con el volcado real.

### `config.json` ilegible se respalda antes de escribir (2026-12-06)

- Si el `config.json` de disco no se puede leer (JSON cortado a media escritura, o algo que no es un
  objeto), la app arranca con los valores por defecto y, **antes de escribir encima**, lo copia a
  `config.ilegible-<fecha>.json` (con sufijo `-2`, `-3`… si ya existe). Un fichero vacío o
  inexistente no se copia. Antes de esto, la chincheta y el arrastre (que ahora guardan) podían
  pisar un fichero roto con las cuentas y sus credenciales sin aviso.

### Z-order del panel y detector de «tapado»: lo medido en Windows (2026-12-06)

Medido con el Electron de Windows y una ventana real delante (WinForms, `notepad.exe`). Cómo se usa:
[docs/panel.md](docs/panel.md); estado: [STATUS.md](STATUS.md).

- **Una ventana `focusable:false` subida sin activar no se deja tapar** (2026-12-07, beta.0031): la
  ventana del usuario sigue siendo la activa y Windows no reordena una ventana ya activa al hacer clic
  en ella. Por eso el panel es ahora una ventana normal que se activa ([docs/panel.md](docs/panel.md));
  las dos medidas siguientes son del modelo anterior, sin activar.
- **`moveTop()` y `showInactive()` no pasan por delante de la ventana en primer plano de otra app.**
  Lo que sí funciona sin chincheta es subir a topmost un instante, `moveTop` y soltar (`raiseOnce`).
- **Con chincheta (topmost), `moveTop()` basta** para subir sobre otra ventana topmost.
- **Una ventana lanzada como hijo de Electron no obtiene el primer plano**: las pruebas de z-order
  deben lanzar la «otra app» desde la shell, no desde el proceso de Electron.
- **PowerShell con `Add-Type` tarda ~430 ms en frío** (detector de tapado: 400-450 ms por clic).
- **Contar procesos con un `-Command` que contiene el patrón se cuenta a sí mismo**: hay que excluir
  `$PID`.
- **`Get-Process notepad | Stop-Process` cierra TODOS los Bloc de notas** del usuario: no usarlo en
  pruebas.

### Actualizador: la plantilla NSIS no bloquea bajadas (2026-12-06)

- La plantilla NSIS de **electron-builder 26.18.1** (leída, **no ejecutada**) no impide instalar una
  versión inferior sobre una superior, así que «cambiar de canal y bajar» no necesita parche. Una
  bajada real con el instalador está **sin verificar** (ver STATUS).

## 6. El paquete (asar): el fallo que no se veía en desarrollo

**Medido el 2026-11-15 en la v1.0.0-beta.2 publicada.** La app instalada
**no mostraba la tarjeta** al pasar el ratón, y el exe seemed funcionar
(arrancaba, tenía icono, la ventana de configuración abría). En desarrollo
todo iba bien, porque `npm start` no empaqueta nada.

Causa: `build.files` solo incluía `src/**` y `assets/**`. **La carpeta
`scripts/` no viajaba en el paquete**, así que en la app instalada faltaban
los tres scripts de PowerShell que la app ejecuta en tiempo de ejecución:

| Script | Para qué | Sin él |
|---|---|---|
| `find-tray-icon.ps1` | localizar el icono de la bandeja | **la tarjeta nunca sale** (no hay ancla) |
| `cred-read.ps1` | leer el Administrador de credenciales | Antigravity ponía *"sin credencial"* |
| `get-claude-usage.ps1` | cuota real de Claude | Claude solo enseñaba las transcripciones locales |

Arreglo (tres cosas, las tres hacen falta):

1. `build.files` incluye `scripts/**/*`.
2. `build.asarUnpack` incluye `scripts/**/*`: dentro de `app.asar` (que es un
   *archivo* con sistema de ficheros virtual) PowerShell no puede ejecutar un
   `.ps1`.
3. `src/main/local/script-path.js` traduce la ruta `app.asar\...` a
   `app.asar.unpacked\...` antes de pasársela a PowerShell. **Cuidado al
   trocear la cadena**: el separador va después de `app.asar`, si no sale
   `app.asar.unpackedscripts\...` y la comprobación de existencia falla en
   silencio.

Lo blinda `scripts/test-package.js`, que ejecuta el job `verify` del pipeline.

**Trucos de pruebas que casi costan un diagnóstico falso:**

- `ELECTRON_RUN_AS_NODE=1` estaba en el entorno del shell: Electron se
  ejecutaba como Node y **no abría ninguna ventana**. El síntoma (proceso
  vivo, sin ventanas) es el de "la app no pinta nada". Se ve enseguida en la
  salida: `bad option: --preview` (lo dice Node, no Electron).
- Las coordenadas del ratón de Windows son **lógicas**, y UI Automation
  devuelve **físicas**. Con escalado 200 % hay que dividir entre 2, o el
  puntero se va a la esquina de la pantalla.
- Los scripts de PowerShell necesitan **PowerShell 7** (`pwsh`), no el 5.1.

**La integridad del asar (medido el 2026-12-07 con la 0036 instalada).** El fusible
`EnableEmbeddedAsarIntegrityValidation` está activo en el binario publicado
(`scripts/check-fuses.js` lo comprueba) y el `app.asar` lleva su manifiesto de
integridad en la cabecera (el JSON con los `sha256` de cada fichero). Dos detalles
que no se ven y que hay que saber:

- **La firma cubre la CABECERA del asar, no todo el fichero.** `app-builder-lib`
  hashea solo la cabecera (`asar/integrity.js` → `hashHeader`). Cambiar un byte del
  *contenido* (los assets) **no** rompe nada; cambiar la cabecera **sí**:
  Electron aborta con `FATAL: Integrity check failed for asar archive entry '<header>'`.
  Para probarlo de verdad hay que tocar la cabecera, no un asset.
- El hash va incrustado en el `.exe`, **no** en el `app.asar`: es el SHA-256 de la
  cabecera, así que no aparece al hashear el asar entero (el `sha256` del fichero
  completo no está en ninguna parte del ejecutable).

## 7. Conducir la app instalada desde un guion (2026-12-07)

Para comprobar la app **instalada** en marcha hace falta mover el ratón y el teclado de
verdad. Lo que funcionó, con la app en `%LOCALAPPDATA%\Programs\Usagia`:

- **Ratón y teclado:** `SetCursorPos` + `mouse_event` (y `keybd_event` para escribir).
  La sesión tiene que ser la interactiva (aquí la 1): en la 0 no hay escritorio.
- **Capturas:** `.NET Graphics.CopyFromScreen` de la pantalla virtual. Lo que se ve en
  la banda de iconos o en el panel se lee de la captura; el **texto flotante** no (lo
  dibuja el shell por encima), pero **UI Automation** lo devuelve como nombre
  accesible del botón de la bandeja.
- **Ventanas de la app:** `EnumWindows` filtrando por PID; hay que distinguir la
  ventana del panel (`titulo == 'Usagia'`) de la de Configuración y de las de Chromium
  (`Chrome_WidgetWin_0`), que también cuelgan del mismo proceso.

**Tres trampas que hacen perder tiempo:**

- **El icono de la bandeja se mueve** cuando otro icono desaparece (cerrar una app):
  hay que releer `scripts\find-tray-icon.ps1` antes de cada clic.
- **Con el panel abierto, el nombre del icono de la bandeja sale VACÍO.** Es por
  diseño (`main.js`: el tooltip nativo se vacía para no tapar los botones del panel),
  así que entonces el icono se reconoce por su posición, no por su nombre.
- **El detector de «panel tapado» (`scripts\panel-covered.ps1`) necesita la ventana por
  delante en el z-order**, no solo encima: una ventana *siempre encima* tapa al panel
  aunque la app lo suba.

**El watchdog deja rastro en `crash.log`** y `watchdog.running` **se queda a propósito**
tras una muerte brusca (es lo que le dice al guardián que no hubo cierre ordenado).
Al arrancar a mano, la cuenta se reinicia y queda la línea «la sesion anterior termino
sin cerrarse (y no se relanzo)».

**`scripts/release.js` llama a la API de GitHub y solo se autentica si tiene
`GITHUB_TOKEN`** (`release.js`: `const TOKEN = process.env.GITHUB_TOKEN || ...`). Sin la
variable, la llamada sale **sin autenticar** y desde una IP compartida se come el cupo:
falla con `403 API rate limit exceeded` y el `--dry-run` no enseña el changelog. Con el
token del gestor de credenciales en `$env:GITHUB_TOKEN` va bien. El pipeline no lo
sufriría (ya trae `GITHUB_TOKEN`), pero el checklist de la fusión, sí.

## 8. Publicar la estable: el job `commits` mira el rango ENTERO del push

**Medido el 2026-12-08 al publicar la v1.1.0.** Al fusionar `beta` en `main` y empujar,
el job `commits` **falló** y no se publicó nada. La causa no fue el código: el job
comprueba **el rango del push**, y el push de la estable lleva **todos** los commits
nuevos de golpe (los 186 que separan `main` del `v1.0.0`), no solo los últimos.

De esos 186, **cinco** tienen mensajes que commitlint no acepta:

| Regla | Nivel | Cuántos | Qué es |
|---|---|---|---|
| `header-max-length` (120) | **2 = error** | 2 | Cabeceras de 122 y 135 caracteres |
| `footer-max-line-length` (120) | 1 = aviso | 3 | Pies de línea larga |

Con un error, `@commitlint/cli@21.3.0` sale con **rc=1** y el job para la cadena: sin
`commits` no hay `verify`, ni `release`, ni `build-windows`.

**Por qué no se rompen esos commits:** son del historial ya publicado (los beta los
validaron con rangos pequeños, y el propio `commitlint.yml` dice que pasar el historial
entero «haría fallar por commits de antes de que la regla existiera»). **No se
reescribe el historial publicado**, así que el arreglo va por delante:

1. Un commit `docs:` en `beta` (no publica release) que documente el hallazgo.
2. `git switch main && git merge --ff-only beta && git push origin main`: el `before` de
   ese push es el `main` anterior, así que **el rango pasa a ser solo ese commit** y el
   job pasa.
3. La versión y el changelog **no cambian**: los decide `scripts/release.js` desde
   `v1.0.0..HEAD` (la release anterior), no desde el rango del push. `base` = 1.1.0 por
   los `feat:`, tag = `v1.1.0`, 77 cambios.

Ojo con `footer-max-line-length`: es nivel 1 (aviso) y **también** hace salir al CLI con
rc=1, así que un pie largo basta para tumbar el job.

## 9. Guiones sueltos que ya funcionan

```bash
node scripts/antigravity-quota.mjs                       # cuota de Antigravity (JSON + resumen)
pwsh -File scripts/Get-AntigravityQuota.ps1               # lo mismo en PowerShell
pwsh -File scripts/get-claude-usage.ps1 -Json             # cuota de Claude
pwsh -File scripts/get-deepseek-balance.ps1 -Json         # saldo y gasto de DeepSeek
node scripts/check-antigravity-inference.js               # comprueba que Antigravity NO genera (429/403)
npm run probe                                             # los cuatro proveedores desde la app
node scripts/test-accounts.js                             # pruebas del modelo de cuentas
node scripts/test-package.js                              # pruebas del paquete (scripts desempaquetados)
npm run preview:settings                                  # captura de la ventana de configuración
```

