# Migración de la estable v1.0.0 a la siguiente estable

> **Para quién:** quien vaya a publicar la siguiente estable (fusionar `beta` en `main`) y quien
> redacte sus notas; también un agente que toque `config.json`, el instalador o el actualizador.
> **Responde a:** qué cambia para quien usa v1.0.0, qué se migra solo, qué no, qué decir en la
> release y qué pasos dar (y cómo volver atrás).
> **Verificado:** 2026-12-08 · `beta` = `48a53b5` (187 commits sobre `v1.0.0` = `c57d3df`);
> las 17 suites en verde, el lint limpio, `node scripts/test-migracion.js`,
> `node scripts/test-migracion-main.js` y
> `GITHUB_REF_NAME=main node scripts/release.js --dry-run` (sale `v1.1.0`, 77 cambios).
> El checklist de §8 usa la **API de GitHub** (aquí no está el CLI `gh`) y espera los
> **5 assets** de la release (instalador, portable, blockmap, `checksums.txt` y su `.sig`).
> **No cubre:** el formato de `config.json` campo a campo (eso es el
> [README](../README.md) y `src/main/config.js`), ni la semántica de los proveedores
> ([FINDINGS.md](../FINDINGS.md)).

## 1. Resumen

| Área | Veredicto | Evidencia |
|---|---|---|
| `config.json` legible | **No hace falta migrar.** Mismas cuentas, ids, credenciales e intervalo | `scripts/test-migracion.js` con ficheros escritos por el código de v1.0.0 |
| `config.json` ilegible | **Arreglado** (`fix:`): antes de pisarlo se copia a `config.ilegible-<fecha>.json` | ídem, sección «ilegible» |
| Cambio de interacción (hover → tooltip) | **Avisar en las notas.** No hay ajuste que migrar | §3 |
| Llegada de la actualización a v1.0.0 | **Manual, una vez.** v1.0.0 no tiene actualizador | §4 |
| Instalador (NSIS / portable) | **No hace falta migrar; avisar de tres riesgos** (anclaje, portable abierta, «para todos los usuarios»). Mismo `appId`, `productName` y nombre de artefacto | §5 |
| Credenciales y cachés | **No hace falta.** Misma cascada, mismo campo `apiKey`, cachés en memoria por id | §2 |
| Pipeline | **Funciona**: `v1.1.0`, commitlint sin errores en el rango del push | §6 |
| Arranque con Windows | **No hace falta.** Ninguna de las dos versiones lo registra | §5 |

## 2. Qué hay en disco y cómo lo lee la versión nueva

v1.0.0 solo escribe **`%APPDATA%\Usagia\config.json`** (y capturas de `--preview` en el
temporal). La versión nueva añade, en la misma carpeta, `debug.log` (solo con el modo debug) y
`updater\` (descargas y `update.log`). No hay cachés en disco: las de Claude y Antigravity
viven en memoria, por id de cuenta, y el id se calcula igual que en v1.0.0
(`instances.js` no cambia salvo `keysUrl`).

Ficheros de partida **reales**: `scripts/fixtures/v1.0.0/*.json`, escritos por el código de
`c57d3df` pulsando «Guardar» en su ventana (`node scripts/fixtures/v1.0.0/generar.js`), con
las cuentas que v1.0.0 leía de cada uno en `*.cuentas.json`.

| Config de v1.0.0 | Qué hace la versión nueva |
|---|---|
| No existe | Autodetección (una cuenta por proveedor), como v1.0.0. No crea el fichero al leer |
| Autodetección guardada (ids `minimax`, `claude`…) | Mismas cuentas, mismos ids |
| Varias cuentas, dos del mismo proveedor, claves **en claro** | Mismas cuentas; las claves siguen en claro hasta pulsar «Guardar» en Configuración, que las cifra (`enc:v1:`, DPAPI) |
| `showOnHover:false`, `hoverCloseDelayMs` | Se ignoran y desaparecen del fichero en el siguiente guardado (`OBSOLETE_KEYS`) |
| `providers` / `credentials` globales (heredados) | Se siguen leyendo igual |
| Claves desconocidas, cuenta de un proveedor que no existe, ids repetidos | Se conservan en el fichero; las cuentas efectivas son las mismas que en v1.0.0 (`dup`, `dup-2`) |
| Truncado (JSON roto) | Arranca con la autodetección (como v1.0.0). **Nuevo:** el primer guardado copia antes el fichero roto |

**Por qué el arreglo del fichero ilegible es de esta migración:** en v1.0.0 el fichero solo se
escribía al pulsar «Guardar». Ahora lo escriben también la chincheta y el arrastre del panel,
así que un `config.json` cortado (`writeFileSync` no es atómico) se perdía con sus cuentas al
primer gesto, sin aviso. Ahora queda `config.ilegible-AAAAMMDD-HHMMSS.json` al lado.

**Claves nuevas** (todas con valor por defecto, ninguna obligatoria): `pinned` (`false`),
`panelPosition` (`null` = junto al icono), `migrations` (`{}`; no hay ninguna pendiente),
`debug` (`false`), `updateCheck` (`true`), `updateChannel` (`auto`), `updateAutoDownload`
(`true`), `updateInstallOnQuit` (`true`), `fastRefresh` (`false`; doble clic en ↻) y
`fastRefreshSeconds` (`30`). Y **por cuenta**: `tooltipWindow` (`auto`; qué ventana de la
cuota enseña el tooltip).

**Volver a v1.0.0** (comprobado cargando el código de `c57d3df` sobre un fichero de la versión
nueva): arranca, conserva las cuentas y las claves nuevas, y `showOnHover` vuelve a su
valor por defecto (`true`). **Lo único que se pierde son las credenciales cifradas**: v1.0.0
no sabe descifrar y usaría el texto `enc:v1:…` como clave (la cuota daría error). Hay que
volver a pegarlas.

## 3. Qué cambia para quien usa v1.0.0

| v1.0.0 | Versión nueva |
|---|---|
| Pasar el ratón por el icono **abre la tarjeta** (`showOnHover`, por defecto activo) | Pasar el ratón saca **el tooltip** con el resumen |
| Clic fija la tarjeta; otro clic la suelta | Clic **abre** el panel; otro clic lo cierra. Sin chincheta se oculta solo a los 10 s sin el ratón encima; con chincheta no |
| — | Chincheta = siempre encima. Sin ella, el panel es una ventana normal que otras tapan. Se puede arrastrar y recuerda dónde se dejó |
| Sin búsqueda de actualizaciones | Pregunta a la API de GitHub al arrancar y cada 6 h, **baja e instala sola** al cerrar (desactivable en Configuración) |
| Claves en claro en `config.json` | Cifradas con DPAPI al guardar en Configuración |
| Token de Claude caducado → error | Pide a Claude Code que lo renueve (`claude -p "/usage"`) si está instalado |

Lo único que alguien notará sin buscarlo es el **hover**: quien abría la tarjeta pasando el
ratón ahora tiene que hacer clic. Va en las notas (§7); no hay ajuste que lo devuelva.

## 4. Cómo llega la actualización

- **v1.0.0 no tiene actualizador**: ni `updates.js` ni ninguna petición a GitHub
  (`git grep -i github c57d3df -- src` solo da un comentario). **Un usuario de v1.0.0 no se
  enterará solo de la nueva estable**: tiene que bajar e instalar `Usagia-Setup-1.1.0-win-x64.exe`
  a mano **una vez**. Es imposible hacerlo desatendido sin tocar su instalación.
- Desde la nueva estable, sí es desatendido: canal `auto` sigue a la versión instalada
  (estable → solo estables), descarga el `Usagia-Setup-*.exe` de la release y lo ejecuta con
  `/S --updated` al cerrar la app. No usa `latest.yml` ni electron-updater: lee la API de
  releases y elige el asset por nombre (`updates.assetFor`).
- Quien lleve una **beta** con canal `auto` **seguirá en betas**: betas solo avisan de betas y
  estables solo de estables, así que **no verá la 1.1.0**. Para pasar a la estable, elegir el canal **Estable** en Configuración: al guardar, la app descarga la última estable y pregunta antes de instalarla (si fuera más antigua que su beta sería una **bajada** y la ventana lo dice); o instalarla a mano (ver [releases.md](releases.md)). Hay que decirlo en las notas de la release.
- **Portable**: no se autoactualiza (avisa con enlace a la release). El nombre lleva la
  versión, así que un acceso directo al portable viejo seguirá abriendo el viejo.

## 5. Instalador y Windows

`package.json → build` solo cambia en quitar `mac` y subir Electron 38 → 45 y
electron-builder (la v1.0.0 se compiló con la 26.18.0). Iguales: `appId` `com.usagia.tray`, `productName` `Usagia`,
`nsis.artifactName` `Usagia-Setup-${version}-${os}-${arch}.exe`, `oneClick:false`,
`allowToChangeInstallationDirectory`, accesos directos. Por tanto el instalador nuevo:
reemplaza la instalación anterior en su misma carpeta (misma clave de desinstalación) y
**no toca `%APPDATA%\Usagia`** (`deleteAppDataOnUninstall` sigue en su valor por defecto,
`false`).

**Riesgos demostrados** (decirlos en las notas, §7):

- **Puede perderse el anclaje** a la barra de tareas o a Inicio: hay que volver a anclarla.
- **La portable 1.0.0 abierta no la cierra el instalador**: hay que salir de ella antes
  (clic derecho en el icono → Salir).
- **«Para todos los usuarios» se vuelve a preguntar**: el asistente (`oneClick:false` sin
  `perMachine`) ofrece de nuevo la elección; si se elige, pide administrador, y también lo
  pedirán las actualizaciones silenciosas siguientes.

- **Cuándo se instala sola:** al **cerrar** la app (`before-quit`). Una app de bandeja casi
  nunca se cierra; si el apagado de Windows no llega a disparar `before-quit`, la descarga
  espera al siguiente cierre o al botón «Instalar» de la tarjeta.

- **Arranque con Windows:** ninguna versión llama a `setLoginItemSettings` ni el NSIS crea
  entrada de inicio. Si alguien puso un acceso directo en `shell:startup` apuntando al
  instalado, sigue valiendo (misma ruta).
- **SmartScreen:** ningún binario está firmado. La instalación manual de §4 mostrará «Windows protegió su PC» igual que con v1.0.0 (*Más información → Ejecutar de todas formas*).
- **Iconos ocultos:** *sin verificar.* Windows guarda la preferencia «mostrar en la barra»
  por ruta del ejecutable; con la misma carpeta debería conservarse, pero si el icono vuelve
  a «iconos ocultos» la app ya lo detecta y avisa (`hover.getTrayAnchor` → `hidden`).
- **La release lleva 5 ficheros**: instalador, portable, `.blockmap`, `checksums.txt` y
  `checksums.txt.sig`. Los dos últimos son el **manifiesto firmado** (Ed25519) que la app
  exige para instalar una actualización (AUD-02): sin ellos, la app instalada no ofrece esa
  versión ni la baja. La clave pública está fijada en `src/main/update-key.js`; la privada,
  en el secreto `UPDATE_SIGNING_KEY` de GitHub.

### Prueba real de actualización en GitHub Actions (2026-12-07)

[Ejecución](https://github.com/carcheky/usagia/actions/runs/47807364095), bien en dos variantes
(carpeta por defecto y personalizada): `v1.1.0-beta.0032` instalada con `/S` sobre la `v1.0.0`
abierta. Cierra la vieja, usa la misma carpeta, deja una sola entrada en HKCU, `config.json` idéntico
byte a byte, `--probe` da las mismas cuentas y estados y la app sigue viva a los 60 s. La rama de
prueba se borró.

**No cubre:** el actualizador desde la propia app, el asistente interactivo, la portable, la
instalación para todo el equipo, la interfaz ni consultas reales a los proveedores.

**Claves en claro:** actualizar no las cifra, y `config.save()` solo cifra las cuentas incluidas en el
cambio (leído en el código, no probado): siguen en claro hasta «Guardar» en Configuración. Decisión
del usuario: la 1.1.0 no las cifra sola.

## 6. Pipeline al fusionar

- `release.js` en `main`: base desde `v1.0.0` → hay `feat:` y ningún `BREAKING CHANGE`/`!` →
  **`v1.1.0`**, `prerelease:false`, anterior `v1.0.0`, 77 entradas.
- `commits`: `before` = `c57d3df` (ancestro de `beta`) → commitlint sobre los 181 commits:
  **0 errores** (solo avisos `footer-max-line-length`, nivel 1). Los merges los ignora commitlint.
- `build-linux` está en `if: false`: la estable sale **solo con binarios de Windows**
  (instalador, portable y `.blockmap`). El actualizador de Linux no encontrará asset y no
  avisará (`releaseHasPlatformAsset`).
- Secretos: `GITHUB_TOKEN` y **`UPDATE_SIGNING_KEY`** (la clave Ed25519 que firma
  `checksums.txt`; sin ella el job `build-windows` falla y la release sale **sin binarios**).
- La release lleva **5 assets**: `Usagia-Setup-1.1.0-win-x64.exe`, su `.blockmap`,
  `Usagia-portable-1.1.0-win-x64.exe`, `checksums.txt` y `checksums.txt.sig`.
- **El changelog automático no es legible para un usuario de v1.0.0**: lista 48 entradas,
  incluidas algunas que la versión final ya deshizo («ajuste hoverMode», «cierra el panel a
  los 6 s»). Recomendado: sustituir el cuerpo por el de §7 tras publicar (`gh release edit`).
  Editar el cuerpo no afecta al actualizador ni a `upload-assets.js`.

## 7. Texto propuesto para las notas de la release

```markdown
## Si vienes de la 1.0.0: instala esta a mano una vez
La 1.0.0 no busca actualizaciones. Descarga `Usagia-Setup-1.1.0-win-x64.exe` y ejecútalo:
se instala encima de la que tienes y conserva tus cuentas, credenciales y ajustes
(`%APPDATA%\Usagia\config.json`). Desde esta versión, las siguientes se instalan solas.

## Si usas una beta
Seguirás en betas: las betas solo avisan de betas y las estables solo de estables. Para pasar
a esta versión, elige el canal **Estable** en Configuración: al guardar, Usagia descarga la última
estable y te pregunta antes de instalarla (o instálala a mano).

## Antes de instalar
- Si usas la **portable** 1.0.0, ciérrala antes (clic derecho en el icono → Salir): el
  instalador no la cierra.
- Puede que tengas que **volver a anclarla** a la barra de tareas o a Inicio.
- El asistente vuelve a preguntar si instalar **para todos los usuarios**; si lo eliges,
  pedirá permisos de administrador (también en las actualizaciones siguientes).

## Lo que cambia
- **Pasar el ratón por el icono muestra el resumen; el panel se abre con un clic** y se
  cierra con otro. Sin la chincheta se oculta solo a los 10 s sin el ratón encima.
- El panel se puede arrastrar y recuerda su sitio; la chincheta lo deja siempre encima y
  sin ocultarse. Sin ella es una ventana normal: cualquier otra lo puede tapar.
- Busca, descarga e instala las actualizaciones sola (se puede desactivar en Configuración).
  Cada actualización se **verifica antes de instalarse**: la app comprueba el SHA-256 y la
  firma del manifiesto (`checksums.txt`), y no instala nada que no venga firmado por la
  clave de Usagia.
- Las credenciales se guardan cifradas al pulsar «Guardar» en Configuración.
- Renueva sola el token caducado de Claude Code; enlaces a la página de uso de cada proveedor.

## Si necesitas volver a la 1.0.0
Funciona, pero las credenciales que se hayan guardado cifradas tendrás que volver a pegarlas.
```

## 8. Checklist para quien fusiona (el usuario)

> **Probado el 2026-12-07** (sin fusionar): el token se recupera del gestor de credenciales
> sin imprimirlo, la API responde, el `--dry-run` da `v1.1.0` con 77 cambios y la release
> `v1.1.0-beta.0036` tiene los **5 assets**. La ronda de pruebas a mano de la 0036 pasó
> entera: [ronda-0036.md](ronda-0036.md).

El CLI `gh` **no está instalado** en este equipo: todo se hace con la **API de GitHub** y el
token que ya hay en el gestor de credenciales (`git credential fill` para `github.com`). El
token **no se imprime ni se copia en ficheros**: vive solo en la variable `$token` de la sesión
de PowerShell.

```powershell
# 0. beta limpia, al día y en verde
git switch beta; git pull --ff-only; git status --porcelain   # vacío
npm ci; npm run lint; npm test

# 0-bis. Token del gestor de credenciales, solo para la API (no se imprime)
$ErrorActionPreference = 'Stop'
$cred = "protocol=https`nhost=github.com`n`n" | git credential fill
$token = (($cred | Select-String '^password=') -replace '^password=', '').Trim()
if (-not $token) { throw 'el gestor de credenciales no da token para github.com' }
$h = @{ Authorization = "Bearer $token"; Accept = 'application/vnd.github+json';
        'X-GitHub-Api-Version' = '2022-11-28' }
$api = 'https://api.github.com/repos/carcheky/usagia'

# 1. Qué publicará (solo lectura)
#    OJO: sin GITHUB_TOKEN la llamada a la API sale SIN autenticar y falla con 403 (cuo agotado, IP compartida).
$env:GITHUB_TOKEN = $token
$env:GITHUB_REF_NAME='main'; node scripts\release.js --dry-run; Remove-Item Env:GITHUB_REF_NAME
Remove-Item Env:GITHUB_TOKEN
#    Esperado: "base: 1.1.0  anterior: v1.0.0  siguiente: v1.1.0" (77 cambios)

# 2. Publicar
git switch main; git pull --ff-only; git merge --ff-only beta; git push origin main; git switch beta

# 3. ¿Disparó la pipeline? (a veces un push que toca .github/workflows no la dispara)
$run = (Invoke-RestMethod -Headers $h "$api/actions/runs?branch=main&per_page=1").workflow_runs | Select-Object -First 1
"$($run.id) $($run.head_sha) $($run.status) $($run.conclusion)"
#    Si no hay run, o su head_sha no es el de main, relánzala a mano:
#    Invoke-RestMethod -Method Post -Headers $h -Body (@{ref='main'} | ConvertTo-Json) `
#      -Uri "$api/actions/workflows/release.yml/dispatches"
#    (otra forma: un commit vacío en beta y otro fast-forward a main)

# 4. Seguirla hasta el final (commits -> verify -> release -> build-windows; ~10 min)
do {
  Start-Sleep -Seconds 20
  $r = Invoke-RestMethod -Headers $h "$api/actions/runs/$($run.id)"
  "$($r.status) / $($r.conclusion)"
} while ($r.status -eq 'queued' -or $r.status -eq 'in_progress')
#    Los jobs, para ver cuál falló:
(Invoke-RestMethod -Headers $h "$api/actions/runs/$($run.id)/jobs").jobs |
  Select-Object name, conclusion | Format-Table -AutoSize

# 5. Comprobar la release
$rel = Invoke-RestMethod -Headers $h "$api/releases/tags/v1.1.0"
"$($rel.prerelease) | $($rel.draft) | $($rel.target_commitish)"
$rel.assets | ForEach-Object name
#    Esperado: False | False | <sha etiquetado en main>, y los 5 assets:
#      Usagia-Setup-1.1.0-win-x64.exe (+ su .blockmap)
#      Usagia-portable-1.1.0-win-x64.exe
#      checksums.txt
#      checksums.txt.sig
#    (los dos últimos son el manifiesto firmado: sin ellos la app no ofrece la versión)

# 6. Notas legibles (opcional, recomendado): pegar §7 en notas.md
#    OJO: el PATCH va por ID, no por tag (/releases/tags/<tag> solo admite GET y DELETE).
$rel = Invoke-RestMethod -Headers $h "$api/releases/tags/v1.1.0"
Invoke-RestMethod -Method Patch -Headers $h -Uri "$api/releases/$($rel.id)" -ContentType 'application/json' `
  -Body (@{ body = (Get-Content notas.md -Raw) } | ConvertTo-Json)
```

**Prueba a mano** (lo que las pruebas no cubren): con la v1.0.0 instalada y cuentas
configuradas, ejecutar el Setup 1.1.0 → la app arranca con las mismas filas y `config.json`
sigue con sus cuentas. Y en una beta con canal `auto`: no ofrece la 1.1.0; al elegir el
canal `stable`, la tarjeta la ofrece y al cerrar se instala.

**Si falla:**

- *`commits`/`verify` en rojo*: no se ha publicado nada. Arreglar en `beta` y repetir el paso 2
  (otro fast-forward). **Ojo**: al publicar la estable el rango del push es *todo* el
  historial nuevo y el job ve commits antiguos con la cabecera o el pie largos: se resuelve
  con un commit `docs:` en `beta` y otro fast-forward. Ver [releases.md § Publicar la estable](releases.md#publicar-la-estable-el-job-commits-mira-el-rango-entero-del-push).
- *`release` creada pero `build-windows` en rojo*: la release existe sin binarios (los
  actualizadores no avisan sin asset). Relanzar solo el job que falló:
  `Invoke-RestMethod -Method Post -Headers $h -Uri "$api/actions/runs/<id>/rerun-failed-jobs"`.
  Lo más probable es que falte el secreto `UPDATE_SIGNING_KEY`: sin él, el paso «Firmar el
  manifiesto de la release» falla y no se sube nada.
- *La 1.1.0 está mal*: `main` no admite force-push. Se corrige hacia delante: `git revert` (o
  el arreglo) como `fix:` en `beta`, fast-forward a `main` → `v1.1.1`, que les llega sola a
  quien ya tenga la 1.1.0. Mientras tanto, para que no la baje nadie más, quitar el
  instalador: `Invoke-RestMethod -Method Delete -Headers $h -Uri "$api/releases/assets/<id>"`
  (el `<id>` es el de `($rel.assets | Where-Object name -like '*Setup*').id`; sin asset de su
  sistema, `releaseHasPlatformAsset` la descarta). **No** sirve marcarla como
  prerelease (`filterByChannel` decide por el tag, no por esa marca) ni pasarla a borrador o
  borrar el tag (`release.js` dejaría de verla como base y volvería a numerar `v1.1.0`).
