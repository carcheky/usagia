# Tabla de suites de pruebas

> **Para quién:** quien añade o modifica una prueba, o busca qué suite fija qué.
> **Responde a:** qué cubre cada `scripts/test-*.js`, cuándo tocarla y cómo añadir una suite.
> **Verificado:** 2026-12-12 (movido tal cual desde `AGENTS.md`; provisional: pasará a `scripts/AGENTS.md`).
> **No cubre:** la regla de «sin prueba no hay `fix:`/`feat:`», que está en [AGENTS.md](../AGENTS.md).

`npm test` (= `node scripts/test.js`) lanza **todas** las suites `scripts/test-*.js`, cada una en su propio proceso de Node, **sin Electron, sin red y sin credenciales de la máquina** (HOME falso + `fetch` simulado, ver `scripts/test-lib.js`). Tarda un segundo. Es lo que ejecuta el job `verify` del pipeline.

| Suite | Qué fija | Cuándo tocarla |
|---|---|---|
| `test-parsers.js` | Funciones puras: `pct100` (la regresión 1 % vs 100 %), `sortMetrics`, `parseUsage` de Claude, `parseSummary` de Antigravity, helpers de DeepSeek, `availability` (color del icono), `tooltip` (incluido el marcador del hover) | Al cambiar cómo se convierte una respuesta en métricas o el criterio del icono |
| `test-providers.js` | `fetchUsage` de los **cuatro** proveedores con `fetch` simulado: cascada de candidatos de Claude (401 → siguiente, 429 → parar, caché por cuenta, clave API ignorada, respaldo local en `warning`), Bearer de Antigravity (JSON pegado → `access_token`, refresco y caché), bucket `general` de Minimax, saldo + autonomía + cabecera de DeepSeek, errores de red/API | Al tocar `src/main/providers/*` o `http.js` |
| `test-credentials.js` | La cascada con **ficheros reales** en un HOME falso: variables de entorno, `~/.dsh/.credentials.yaml`, `~/.claude/.credentials.json` (con `expiresAt`), `~/.antigravity/auth.json` | Al añadir una fuente de credenciales o cambiar un formato |
| `test-accounts.js` | Varias cuentas por proveedor, ids estables y únicos, credencial por cuenta, guardar/leer, fallo de disco | Al tocar `instances.js` o `config.js` |
| `test-crypto.js` | Cifrado de credenciales con `safeStorage`: disponibilidad en Node puro, formato `enc:v1:`, descifrado de claves cifradas, compatibilidad con claves en claro | Al tocar `crypto.js` o `config.js` (cifrado) |
| `test-local.js` | `summary.js` (cabecera de la fila y menú), `jsonl-tokens` (respaldo de Claude), `script-path` (el `app.asar.unpacked` de `beta.3`), `hover.inside`, `hover.pickTrayIcon`, normalización de `config`, `settings.sanitizeAccounts/snapshot/test` | Al tocar cualquiera de esos módulos |
| `test-main.js` | El proceso principal **entero**: carga `main.js` con Electron y relojes falsos y reproduce secuencias de eventos — clic para abrir/cerrar, chincheta, arrastre, ocultado a los 10 s, «Colocar junto al icono», reinicio simulado y varios monitores, detector de panel tapado (clic que sube o cierra), orden de las cuentas, tooltip por cuenta y cambio de canal | Al tocar `src/main/main.js`, `panel-logic.js` o el ciclo de vida del panel |
| `test-card-window.js` | La ventana del panel (`src/main/card.js`, `create`) con un Electron falso: en Windows nace como `type: 'toolbar'` (WS_EX_TOOLWINDOW: fuera de Alt+Tab y de la barra de tareas) y en Linux sin tipo; con `--verbose` el manejador de `console-message` lee `event.message` (sin el aviso de argumentos obsoletos de Electron 45); el aislamiento (`sandbox`, `contextIsolation`, sin `nodeIntegration`) del panel y de la configuración; un renderer caído se anota en `crash.log` (lo que se hace después lo decide el watchdog: `test-local`/`test-main`) | Al tocar las opciones de las ventanas o sus manejadores |
| `test-run.js` | La decisión del watchdog de `scripts/run.js` (`decideExit`, importada de verdad): respaldo de GPU, modos de una sola vez, rachas y señales | Al tocar `scripts/run.js` |
| `test-migracion.js` + `test-migracion-main.js` | La migración desde la estable v1.0.0: leen y convierten `config.json` **reales** de la v1.0.0 (`scripts/fixtures/v1.0.0/`), incluido un `config.json` ilegible que se respalda en `config.ilegible-*.json` antes de escribir | Al tocar `config.js` (migración), el esquema de `config.json` o al publicar una estable |
| `test-renderer.js` | `src/renderer/card.js` con un DOM mínimo: sin barra sin porcentaje, barra llena con lo consumido (saldo al revés), reinicio junto a su barra, punto con el tono de la cuota, `+N más`, `max-height`, pie | Al tocar la tarjeta |
| `test-release.js` | `scripts/release.js`: clasificación de commits, qué publica, versión base, numeración `beta.NNNN`, changelog | Al tocar el pipeline de releases |
| `test-upload-assets.js` | `scripts/upload-assets.js` (adjuntar artefactos a la release que **ya existe**, con `fetch` simulado): la release debe conservar `prerelease` y apuntar al commit etiquetado (no a `main`, lo que rompió la beta.0023), no se comprueba el target si el commit no se sabe, sube los assets que casan con los patrones (`*` y `?`), falla sin artefactos o sin token/tag, y si el asset ya estaba lo borra y lo vuelve a subir. No crea releases: si la del tag no existe, falla | Al tocar `scripts/upload-assets.js` o el paso de subida del pipeline |
| `test-updates.js` | `src/main/updates.js`: parseo y comparación de versiones (semver y betas), canales `auto`/`stable`/`beta`, qué es "más nueva", el canal por tipo (`auto` sigue a la instalada) y el cambio de canal con bajada (`checkChannelSwitch`), búsqueda con `fetch` simulado y errores de red | Al tocar la búsqueda de actualizaciones o los canales |
| `test-package.js` | `build.files`/`asarUnpack`: los `.ps1` viajan desempaquetados, el renderer va en el paquete | Al tocar `package.json` → `build` |
| `test-docs.js` | Documentación: enlaces relativos vivos, todo documento de `docs/` enlazado desde `docs/README.md`, cabecera (`Para quién`/`Responde a`/`Verificado`), tope de 300 líneas (el historial exento), índice de secciones al día en `STATUS.md`/`FINDINGS.md` y **cobertura de recetas** (toda tarea del README tiene fila) | Al añadir o mover documentos, al cambiar un título enlazado desde otro sitio, o al añadir una sección al README |
| `test-probe-clean-env.js` | **No entra en `npm test`** (`scripts/test.js` la salta: hace red de verdad). Se lanza con `npm run test:ci-env`: ejecuta `scripts/probe.js` en Node puro con un HOME falso, sin credenciales ni variables de entorno y con `USAGIA_SIMULATE_CLEAN_ENV=1`, como el runner de CI. Exige código de salida 0, que los cuatro proveedores (`minimax`, `claude`, `antigravity`, `deepseek`) aparezcan en la salida y que ninguno acabe en `"status": "error"` | Al tocar `scripts/probe.js`, el paso de humo del job `verify` o la resolución de credenciales sin cuentas |

Fuera de `npm test`, porque hace red de verdad: `npm run test:ci-env`
(simula el runner de CI sin credenciales y sondea los proveedores).

**Cómo añadir una suite:** crea `scripts/test-<nombre>.js` con
`scripts/test-lib.js` (`t.fakeHome()` antes de cargar `src/`, `t.check()`,
`t.mockFetch()`, `t.finish()`). Se descubre sola: no hay que tocar
`package.json` ni el pipeline.

**Lo que NO cubren las pruebas** (hay que mirarlo con la app en marcha):
la colocación de la ventana (`card.position`), el sondeo del icono por UI
Automation en Windows real (la **elección** del icono sí está probada:
`hover.pickTrayIcon`), los `.ps1` y el lanzamiento real de Electron desde
`scripts/run.js` (su decisión sí está probada: `decideExit`). Si tocas eso, `npm run preview` y una pasada a mano.
