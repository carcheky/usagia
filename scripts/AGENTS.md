Arriba: ../AGENTS.md

# scripts/

Pruebas, pipeline de releases y utilidades. Las reglas generales están en el AGENTS.md raíz.

## Pruebas

- `npm test` = `node scripts/test.js`: lanza cada `scripts/test-*.js` en su propio proceso de Node (sin Electron, sin red, sin credenciales de la máquina). Filtro opcional: `node scripts/test.js providers`.
- Una suite nueva se descubre sola: crea `scripts/test-<nombre>.js`; no se toca `package.json` ni el pipeline. Excluidas: `test-lib.js` (utilidades) y `test-probe-clean-env.js` (hace red).
- `test-lib.js` ofrece: `t.fakeHome(prefijo)` (HOME falso; **antes** de cargar nada de `src/`), `t.check(nombre, fn)` (sync o async), `t.section(titulo)`, `t.mockFetch(handler)` (devuelve la lista de llamadas), `t.forbidFetch()`, `t.restoreFetch()`, `t.writeFile`, `t.removeDir` y `t.finish(mensaje, cleanup)`, que ejecuta la cola y sale con 0/1.
- Un `fix:` o un `feat:` sin su prueba no se commitea: primero la prueba en rojo, luego el arreglo.
- `npm run test:ci-env` (`test-probe-clean-env.js`) **hace red de verdad**; `npm run test:package` (`test-package.js`) también corre en el job `verify`.
- `test-release-branches.sh` simula el versionado en WSL contra un remoto local; es manual y no lo descubre `npm test`.

## Tabla de suites

| Suite | Qué fija | Cuándo tocarla |
|---|---|---|
| `test-parsers.js` | Funciones puras: `pct100` (la regresión 1 % vs 100 %), `sortMetrics`, `parseUsage` de Claude, `parseSummary` de Antigravity, helpers de DeepSeek, `availability` (color del icono), `tooltip` (incluido el marcador del hover) | Al cambiar cómo se convierte una respuesta en métricas o el criterio del icono |
| `test-providers.js` | `fetchUsage` de los **cuatro** proveedores con `fetch` simulado: cascada de candidatos de Claude (401 → siguiente, 429 → parar, caché por cuenta, clave API ignorada, respaldo local en `warning`), Bearer de Antigravity (JSON pegado → `access_token`, refresco y caché), bucket `general` de Minimax, saldo + autonomía + cabecera de DeepSeek, errores de red/API | Al tocar `src/main/providers/*` o `http.js` |
| `test-credentials.js` | La cascada con **ficheros reales** en un HOME falso: variables de entorno, `~/.dsh/.credentials.yaml`, `~/.claude/.credentials.json` (con `expiresAt`), `~/.antigravity/auth.json` | Al añadir una fuente de credenciales o cambiar un formato |
| `test-accounts.js` | Varias cuentas por proveedor, ids estables y únicos, credencial por cuenta, guardar/leer, fallo de disco | Al tocar `instances.js` o `config.js` |
| `test-crypto.js` | Cifrado de credenciales con `safeStorage`: disponibilidad en Node puro, formato `enc:v1:`, descifrado de claves cifradas, compatibilidad con claves en claro | Al tocar `crypto.js` o `config.js` (cifrado) |
| `test-local.js` | `summary.js` (cabecera de la fila y menú), `jsonl-tokens` (respaldo de Claude), `script-path` (el `app.asar.unpacked` de `beta.3`), `hover.inside`, `hover.pickTrayIcon`, normalización de `config`, `settings.sanitizeAccounts/snapshot/test` | Al tocar cualquiera de esos módulos |
| `test-alerts.js` | Avisos de cuota (`src/main/alerts.js`, puro): la primera lectura no avisa, cambio tras 2 lecturas iguales, histéresis 20 %/25 %, enfriamiento de 30 min por cuenta y tipo, solo `status === 'ok'`, cuentas independientes y olvidadas al desaparecer (incluido el cambio de id al guardar), ventana de 5 h vs larga y saldo bajo, `warning` y `enabled` | Al tocar `alerts.js` o lo que `availability.js` considera crítico |
| `test-history.js` | Historial de consumo (`src/main/history.js`, sin Electron): solo `status === 'ok'`, una muestra por cuenta+ventana al cambiar el valor o cada 10 min, ids de cuentas del mismo proveedor separados, sin etiquetas ni texto de reset, línea corrupta ignorada, poda por fecha y por tamaño con escritura atómica (`.tmp` + rename), `clear()`, `enabled=false`, fallo de disco sin lanzar (una nota en `crash.log`); `config.history` (7–365 días) y `generalPatch`/`snapshot` | Al tocar `history.js`, `atomic-write.js` o `config.history` |
| `test-export.js` | `src/main/export.js` (puro): `toCsv`/`toJson` del historial, cabecera `t_iso,id,window,pct,value,unit`, fecha ISO UTC, orden por fecha, escapado de comas/comillas/saltos de línea, vacío, ningún campo extra (nunca etiquetas) | Al tocar `export.js` o los campos que guarda `history.js` |
| `test-spark.js` | Serie de la gráfica de 24 h (`src/main/spark.js` y `windowIds` de `history.js`, puros): agrupa por cajón de 30 min con el último valor, ≤ `maxPoints`, < 3 puntos → `null`, ordenada y 0-100, cuentas y ventanas separadas; en `test-main.js`/`test-renderer.js` el estado lleva `spark` y el SVG es `aria-hidden` | Al tocar `spark.js`, la gráfica de `card.js` o `history.spark` |
| `test-shortcut.js` | Atajo global (`src/main/shortcut.js`, puro, `globalShortcut` falso): `validate` (modificador + tecla), `apply` registra/cambia soltando el anterior/desactiva, ocupado → `ok:false` sin excepción ni reintentos, excepción capturada, `release`; `config.shortcut` (apagado de serie, acelerador inválido → el de serie) y `generalPatch`; en `test-main.js` el atajo hace lo que el clic del icono y `will-quit` lo libera | Al tocar `shortcut.js`, `config.shortcut` o el bloque «Atajo» de los ajustes |
| `test-main.js` | El proceso principal **entero**: carga `main.js` con Electron y relojes falsos y reproduce secuencias de eventos — clic para abrir/cerrar, chincheta, arrastre, ocultado a los 10 s, «Colocar junto al icono», reinicio simulado y varios monitores, detector de panel tapado (clic que sube o cierra), orden de las cuentas, tooltip por cuenta y cambio de canal | Al tocar `src/main/main.js`, `panel-logic.js` o el ciclo de vida del panel |
| `test-card-window.js` | La ventana del panel (`src/main/card.js`, `create`) con un Electron falso: en Windows nace como `type: 'toolbar'` (WS_EX_TOOLWINDOW: fuera de Alt+Tab y de la barra de tareas) y en Linux sin tipo; con `--verbose` el manejador de `console-message` lee `event.message` (sin el aviso de argumentos obsoletos de Electron 45); el aislamiento (`sandbox`, `contextIsolation`, sin `nodeIntegration`) del panel y de la configuración; un renderer caído se anota en `crash.log` (lo que se hace después lo decide el watchdog: `test-local`/`test-main`) | Al tocar las opciones de las ventanas o sus manejadores |
| `test-run.js` | La decisión del watchdog de `scripts/run.js` (`decideExit`, importada de verdad): respaldo de GPU, modos de una sola vez, rachas y señales | Al tocar `scripts/run.js` |
| `test-migracion.js` + `test-migracion-main.js` | La migración desde la estable v1.0.0: leen y convierten `config.json` **reales** de la v1.0.0 (`scripts/fixtures/v1.0.0/`), incluido un `config.json` ilegible que se respalda en `config.ilegible-*.json` antes de escribir | Al tocar `config.js` (migración), el esquema de `config.json` o al publicar una estable |
| `test-renderer.js` | `src/renderer/card.js` con un DOM mínimo: sin barra sin porcentaje, barra llena con lo consumido (saldo al revés), reinicio junto a su barra, punto con el tono de la cuota, `+N más`, `max-height`, pie | Al tocar la tarjeta |
| `test-release.js` | `scripts/release.js`: clasificación de commits, qué publica, versión base, numeración `beta.NNNN`, changelog | Al tocar el pipeline de releases |
| `test-upload-assets.js` | `scripts/upload-assets.js` (adjuntar artefactos a la release que **ya existe**, con `fetch` simulado): la release debe conservar `prerelease` y apuntar al commit etiquetado (no a `main`, lo que rompió la beta.0023), no se comprueba el target si el commit no se sabe, sube los assets que casan con los patrones (`*` y `?`), falla sin artefactos o sin token/tag, y si el asset ya estaba lo borra y lo vuelve a subir. No crea releases: si la del tag no existe, falla | Al tocar `scripts/upload-assets.js` o el paso de subida del pipeline |
| `test-updates.js` | `src/main/updates.js`: parseo y comparación de versiones (semver y betas), canales `auto`/`stable`/`beta`, qué es "más nueva", el canal por tipo (`auto` sigue a la instalada) y el cambio de canal con bajada (`checkChannelSwitch`), búsqueda con `fetch` simulado y errores de red | Al tocar la búsqueda de actualizaciones o los canales |
| `test-package.js` | `build.files`/`asarUnpack`: los `.ps1` viajan desempaquetados, el renderer va en el paquete | Al tocar `package.json` → `build` |
| `test-report.js` | `src/main/report.js`: `redact` por cada patron (sk-ant-oat/api, sk-cp-, sk-, ya29., gho_, Bearer, JWT, cabeceras, `enc:v1:`, rutas con usuario), correos enmascarados, un informe con una apiKey conocida que no la contiene, solo las ultimas ~40 lineas de cada log | Al tocar `report.js` o lo que entra en el informe |
| `test-docs.js` | Documentación: enlaces y **anclas** vivos (todo `.md`, salvo `openspec/`), rutas `src/…`/`scripts/…`/`docs/…` entre backticks que existen (`RUTAS_PERMITIDAS` para lo futuro), documentos de `docs/` enlazados desde `docs/README.md`, cabecera (`Para quién`/`Responde a`/`Verificado`), **topes de líneas** (`AGENTS.md` 150, locales 80, `STATUS.md` 250, skill 100, README 300, `docs/` 300 con el historial exento), **frescura** (`Verificado` a ≤ 30 días del último commit; se salta con aviso sin git o en un clon superficial), índice de secciones al día (`STATUS.md`, `FINDINGS.md`, `historial.md`, `PLAN-ANDROID.md`), **cobertura de recetas** y que toda `test-*.js` salga en esta tabla | Al añadir o mover documentos, al cambiar un título enlazado desde otro sitio, o al añadir una sección al README |
| `test-probe-clean-env.js` | Simula el runner de CI (sin `~/.dsh`, sin `~/.claude`, sin credenciales de Windows) y ejecuta `scripts/probe.js` en Node puro: debe salir con código 0 y los cuatro proveedores en `unconfigured`. **Hace red** y no entra en `npm test` (está en `SKIP` de `scripts/test.js`) | Al tocar `scripts/probe.js` o la resolución de credenciales sin entorno |

## PowerShell y borrado

- Todo script de PowerShell, también los de pruebas: `$ErrorActionPreference='Stop'`.
- Nunca se borra a partir de una variable sin comprobar antes que no está vacía y que apunta dentro de la carpeta temporal propia (un `Get-ChildItem $VAR -File | Remove-Item` con `$VAR` vacía borró ficheros de la raíz del repo).
- Los `.ps1` que la app ejecuta en tiempo de ejecución viajan desempaquetados del asar (`test-package.js` lo vigila).

## Releases

- `release.js` numera, redacta el changelog y crea la release; lo lanza `.github/workflows/release.yml`. `upload-assets.js` adjunta los binarios a la release existente.
- Nunca se crean tags a mano ni se edita la versión: `package.json` queda en `0.0.0` y el pipeline la pasa a electron-builder.
- La versión la decide el commit: `fix:` patch, `feat:` minor, `BREAKING CHANGE:` major; `docs:`/`chore:`/`ci:`/`refactor:`/`test:` no publican.

## Sin cobertura automática

Los `.ps1`, el lanzamiento real de Electron desde `run.js`, `card.position` y el sondeo del icono por UI Automation en Windows real (su **elección** sí está probada: `hover.pickTrayIcon`) se comprueban con la app en marcha (`npm run preview`).
