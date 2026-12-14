# Ideas de features y hallazgos de calidad pendientes de viabilidad (2026-12-12)

> **Para quién:** quien tenga que decidir qué se hace después de la v1.1.0, y quien coja
> una idea o un hallazgo concreto para trabajarlo.
> **Responde a:** qué ideas hay sobre la mesa (S1–S12), qué hallazgos de calidad están
> abiertos (A-1, M-1..M-5, B-1..B-11) y en qué orden conviene atacarlos.
> **Verificado:** 2026-12-12 · ronda de lectura con Opus (solo lectura, sin tocar código) ·
> `npm test` (17 suites en verde) · `npm run lint` limpio · referencias `fichero:línea`
> comprobadas una a una.
> **No cubre:** la semántica de los endpoints ([FINDINGS.md](../FINDINGS.md)), el estado
> del proyecto ([STATUS.md](../STATUS.md)) ni el manual de la app ([README.md](../README.md)).

## 1. Qué es esto (y qué no)

- Es una **foto de ideas y hallazgos**, no un plan: nada de esto está decidido. El
  resumen de una línea está en
  [STATUS.md](../STATUS.md#lo-último-ideas-y-hallazgos-pendientes-de-viabilidad-2026-12-12);
  aquí está el detalle.
- Viene de una **ronda de lectura** (Opus, solo lectura): no se escribió código, no se
  cambió ningún fichero de la app. El punto de partida era estable: `npm test` con 17
  suites en verde y el lint limpio.
- **Marcas**: `[V]` verificado (la referencia al código está comprobada en esta ronda);
  `[S]` sospechado (plausible, sin reproducir).
- **Gravedad**: *alta* = datos que se pierden o app que se queda muerta; *media* =
  comportamiento raro o datos viejos; *baja* = molestia o deuda.

## 2. Ideas de features (S1–S12)

Todas con **viabilidad «por revisar»** en esta tabla: la revisión del 2026-12-14 (veredicto,
esfuerzo real y orden) está en [viabilidad-ideas-2026-12-14.md](viabilidad-ideas-2026-12-14.md).
Nada se ha comprobado con la app en marcha.

| id | Idea | Esfuerzo | Viabilidad | Riesgos y dependencias | En qué toca |
|---|---|---|---|---|---|
| S1 | **Avisos de umbral y de reposición**: notificación nativa al pasar a warning/critical, al agotarse y al reponerse | S–M | por revisar | Estado por `instance.id`; histéresis (no avisar dos veces del mismo estado); no avisar al arrancar con la cuota ya baja; límite de frecuencia. Hoy solo hay una `Notification`, la de actualización (`src/main/main.js:614`), y además excluye Linux (`main.js:617`) | Módulo nuevo `src/main/alerts.js` + `config.js` + ajustes |
| S2 | **Predicción de agotamiento** («al ritmo actual te quedas sin cuota antes del reinicio») | M | por revisar | Necesita muestra mínima, suavizado y detectar reinicios de ventana; **depende de S3**. Hoy el %/h lo calcula el renderer (`src/renderer/rate.js`) contra una base en memoria, que se pierde al reiniciar | `src/renderer/rate.js` + histórico |
| S3 | **Historial local de consumo en JSONL**, con poda de 30–90 días y sparkline en la tarjeta | M | por revisar | **Privacidad**: el README promete «todo se queda en tu equipo», así que hay que documentarlo y ofrecer un botón de borrar. Tamaño con refresco de 30 s y `max-height` de la tarjeta. Reutilizar la escritura atómica (M-2) | `src/main/config.js` + renderer |
| S4 | **Nuevos proveedores**: OpenRouter (`/api/v1/credits`, `/api/v1/key`), GitHub Copilot (`quota_snapshots`), OpenAI/Codex (`~/.codex/auth.json`), Z.ai/GLM y Kimi | M cada uno | por revisar | Endpoints **sin medir**: hay que medirlos con GET reales antes de escribir código. Cachear por `ctx.instance.id`, escalar con `pct100()` y documentar en `FINDINGS.md`. Google AI Studio queda **descartado** ([FINDINGS.md §4.6](../FINDINGS.md#4-puntos-abiertos-para-el-otro-agente)) | `src/main/providers/` + `FINDINGS.md` |
| S5 | **Exportar CSV/JSON y «Copiar resumen»** en el menú del icono | S | por revisar | Depende de S3 (sin histórico no hay datos que exportar); `src/main/summary.js` | `src/main/summary.js` |
| S6 | **Iniciar con el sistema** (`setLoginItemSettings`) | S | por revisar | El AppImage cambia de ruta; el portable de Windows no debe registrarse; por defecto desactivado | `src/main/config.js` + `main.js` |
| S7 | **Umbrales y política de color configurables** (hoy `THRESHOLDS = { critical: 0.2, warning: 0.5 }`, `src/main/availability.js:79`) | S | por revisar | Más superficie de pruebas; mantener la migración de `config.json` | `src/main/availability.js` |
| S8 | **Atajo global de teclado y accesibilidad**: `aria-progressbar`, foco en los botones del pie, el color no como única señal | S–M | por revisar | Choque de atajos con otras apps; el foco real y el lector de pantalla solo se ven con la app en marcha | renderer + `main.js` |
| S9 | **Sondeo adaptativo** (más lento con el equipo inactivo, `powerMonitor`) y botón de pausar | S | por revisar | No dejar datos obsoletos al abrir el panel | `src/main/main.js` |
| S10 | **Vista compacta y ocultar cuentas del panel** | S | por revisar | Mantener el orden único (panel, tooltip, menú) | renderer |
| S11 | **Botón «Copiar informe de errores»** con credenciales redactadas | S | por revisar | La redacción tiene que tener prueba (`sk-…`, `ya29…`) | `src/main/` + renderer |
| S12 | **Paridad en Linux** (notificaciones y hover) | M | por revisar | Necesita una máquina Linux real; ver también **M-5** | varios |

## 3. Hallazgos de calidad

### 3.1 Resumen

| id | Gravedad | Estado | Fichero:línea | Arreglo en una frase |
|---|---|---|---|---|
| A-1 | alta | [V] reproducido · **resuelto** `52e4d2c` | `src/main/settings.js:245-246` + `src/main/providers/claude.js:57-59` | «Probar» de Claude usa un id fijo (`id: 'test'`) y el proveedor cachea por `instance.id`: dar a la prueba un id único por llamada (o `noCache`) |
| M-1 | media | [V] · **resuelto** `c99fb0a` | `src/main/main.js:1419`, `:177`, `:147` | Guardar la configuración con un refresco en curso reutiliza ese refresco, que además lee la config vieja: marcar `refreshQueued` y relanzar el refresco en el `finally` |
| M-2 | alta | [V] · **resuelto** `c264a26` | `src/main/config.js:359` | `config.json` se escribe sin escritura atómica: escribir a `.tmp` y renombrar, y avisar si al leer el JSON resulta ilegible |
| M-3 | alta | [V] · **resuelto** `2d8dbcb` | `src/main/main.js:1548-1555`, `src/main/watchdog.js:184-185` | Si `startWatchdog`/`createCard`/`createTray`/`startTimers` lanzan, el proceso queda vivo, invisible y con el bloqueo de instancia única: `try/catch` con `crashLog.note` y `app.exit(1)` |
| M-4 | media | [V] · **resuelto** `59e4676` | `src/main/update-install.js:196-296`, `src/main/main.js:441` | La descarga del actualizador no tiene tiempo de espera: temporizador de inactividad de 60 s con `abort` y fallo |
| M-5 | media | [V] · **resuelto** `55fcbc5` | `README.md:25`, `:123` · `.github/workflows/release.yml:284` | Linux se sigue anunciando pero `build-linux` está en `if: false` desde el 2026-12-06: documentar «sin binario publicado (decisión del 2026-12-06)» |
| B-1 | baja | [S] · **resuelto** `a35f2c7` | `src/main/update-install.js:391-392` | `installAppImage` cruza sistemas de ficheros con `renameSync` (EXDEV): caer a copiar + desenlazar |
| B-2 | baja | [V] · **resuelto** `2834555` | `.github/workflows/release.yml:276`, `src/main/updates.js:264` | Un cliente puede ver la release «lista» antes de que se suban `checksums.txt` y `.sig`: la comprobación de assets no espera al manifiesto firmado |
| B-3 | baja | [V] · **resuelto** `5267c8a` | `src/main/watchdog.js:156-158` | Tras el tope de relanzamientos sigue instalado el `uncaughtException`: registrar y salir limpio |
| B-4 | baja | [V] · **resuelto** `b4c5941` | `src/main/card.js:404` | `startDrag` no valida `Number.isFinite` y cualquier excepción en un manejador IPC acaba en relanzamiento: validar y capturar |
| B-5 | baja | [V] · **resuelto** `d90de7d` (aviso en el tooltip de la bandeja y «Reiniciar Usagia») | `src/main/watchdog.js:69-71` | Con 3 renderers caídos y el tope alcanzado la ventana queda en blanco hasta 15 min sin aviso: avisar al usuario |
| B-6 | baja | [V] · **resuelto** `0d4b664` | `src/main/watchdog.js:107` vs `:153` | El guardián relanza con `--relanzada` y pierde los argumentos originales: pasarlos |
| B-7 | baja | [V] · **resuelto** `be4acda` | `src/main/update-install.js:380` | `installWindows` deja `usagia-update-<ts>.cmd` en `%TEMP%`: borrarlo al terminar |
| B-8 | baja | [V] · **resuelto** `1e983c4` | `src/main/update-install.js:124` | Un fallo transitorio del instalador (código 2) deja `failed-<versión>` y no se reintentaba nunca (ahora se reintenta pasadas 24 h) |
| B-9 | baja | [S] · **resuelto** `908c29a` | `src/main/local/claude-cli.js:46` | `execFile('claude')` no resuelve `claude.cmd` en Windows: probar también el `.cmd` |
| B-10 | baja | [V] · **resuelto** `55fcbc5` | `AGENTS.md` (tabla de suites) | La suite `scripts/test-upload-assets.js` existe y no está en la tabla de suites de `AGENTS.md` |
| B-11 | baja | [V] · **resuelto** `55fcbc5` | `src/main/providers/antigravity.js:89` | Antigravity cachea por `refresh_token`, no por `instance.id`: alinear con la regla de `AGENTS.md` |

### 3.2 Los de gravedad alta y media, en detalle

**A-1 · «Probar» de Claude devuelve el resultado anterior** `[V, reproducido]`

- `src/main/settings.js:245-246` crea la cuenta de prueba con un id **fijo**
  (`id: 'test'`), y `src/main/providers/claude.js:57-59` cachea por
  `claude:${ctx.instance?.id || 'default'}`: dos pruebas seguidas comparten clave.
- La caché se consulta en `claude.js:472-476` y se escribe en `:556`.
- Efecto: con tokens distintos, la segunda prueba **no hace ninguna petición** y
  devuelve el resultado anterior (60 s; 10 min si la anterior fue un 429).
- Arreglo: `ctx.noCache = true` en la ruta de prueba (o un id único por llamada).
- **Prueba en rojo**: `scripts/test-providers.js` (caché por cuenta) o
  `scripts/test-local.js`.

**M-1 · Guardar la configuración con un refresco en curso** `[V]`

- `src/main/main.js:177` reutiliza el refresco en curso (`if (refreshInFlight) return
  refreshInFlight;`), y `collect()` lee la configuración en `main.js:147`, o sea con
  los valores **anteriores** al guardado; `main.js:1419` es el `refresh()` que se
  dispara tras guardar.
- Arreglo: indicador `refreshQueued` y relanzar el refresco en el `finally`.
- **Prueba en rojo**: `scripts/test-main.js`.

**M-2 · `config.json` sin escritura atómica** `[V]`

- `src/main/config.js:359` escribe con `fs.writeFileSync` directo. Un corte (apagón,
  cierre forzado) deja el JSON **truncado**, y la app arranca **sin cuentas y sin
  avisar**.
- Arreglo: escribir a `.tmp` y `renameSync`; y avisar si `readFile` encuentra un JSON
  ilegible.
- **Prueba en rojo**: `scripts/test-accounts.js`.

**M-3 · Fallo de arranque: el proceso queda vivo y tonto** `[V]`

- `src/main/main.js:1548-1555` llama a `startWatchdog()`, `createCard()`, `createTray()`
  y `startTimers()` sin try/catch. Si cualquiera lanza, el proceso principal sigue
  vivo, **sin ventana** y con el bloqueo de instancia única tomado
  (`src/main/watchdog.js:184-185`): nadie ve nada y no se puede relanzar.
- Arreglo: `try/catch` con `crashLog.note` y `app.exit(1)`.
- **Prueba en rojo**: `scripts/test-main.js` (fallos de arranque en `whenReady`).

**M-4 · Descarga del actualizador sin tiempo de espera** `[V]`

- `src/main/update-install.js:196-296` descarga sin temporizador de inactividad, y
  `src/main/main.js:441` reutiliza la descarga en curso: una descarga colgada se queda
  colgada para siempre y la app parece actualizada a medias.
- Arreglo: temporizador de inactividad de 60 s con `abort` y fallo.
- **Prueba en rojo**: `scripts/test-updates.js`.

**M-5 · Linux se anuncia, pero no hay binario** `[V]`

- `README.md:25` (instalación) y `README.md:123` (actualizaciones) siguen anunciando
  Linux; `.github/workflows/release.yml:284` tiene el job `build-linux` en `if: false`
  desde el 2026-12-06 (lo dice el comentario de `release.yml:279-281`).
- Arreglo: documentar «sin binario publicado (decisión del 2026-12-06)». Es un cambio
  de documentación en `README.md`: **aquí no se toca**.

## 4. Orden recomendado

1. **Calidad antes que features**: **A-1** y **M-2** primero (cortos, y afectan a datos
   y a la caché), luego **M-1** y **M-3**, y después la documentación (**M-5**, **B-10**,
   **B-11**), que es lo más barato de todo.
2. **Features**: **S1**, **S3**, **S2**, en ese orden. **S3 es la base de S2, de S5 y de
   las gráficas**: lo que no se guarda no se reconstruye.
3. **Proveedores (S4) después**: cada uno exige medir sus endpoints primero, y no
   compiten con las anteriores.

## 5. Lo que no tiene prueba (huecos de cobertura)

| Qué | Dónde tocaría la prueba |
|---|---|
| La caché de `settings.test` (A-1) | `scripts/test-providers.js` o `scripts/test-local.js` |
| La carrera entre guardar y refrescar (M-1) | `scripts/test-main.js` |
| La escritura interrumpida de `config.json` (M-2) | `scripts/test-accounts.js` |
| Los fallos de arranque en `whenReady` (M-3) | `scripts/test-main.js` |
| La descarga atascada (M-4) | `scripts/test-updates.js` |
| El script del guardián en PowerShell real | a mano, con la app instalada |

## 6. Lo que está bien (una línea)

Aislamiento IPC, CSP sin `unsafe-eval`, protocolo `app://`, tiempos de espera de red,
cifrado con `safeStorage`, firma Ed25519 del actualizador y CI con las acciones fijadas
por SHA.

## 7. Cómo se decide la viabilidad de una idea

Antes de empezar cualquier S: **cuánto cuesta de verdad** (media jornada, un día, una
semana), **qué depende de qué** (la tabla de arriba), **cómo se mide** que ha saliendo
bien (un número, una captura o una comprobación manual) y **cómo se prueba** (la regla
del repo: un `feat:` sin su prueba no se commitea; y el cambio de `config.json` obliga
a mantener la migración de `scripts/test-migracion.js`).

Lo que decide de verdad la prioridad es la segunda columna de la tabla de §2: si la
viabilidad sale de «por revisar» con una medición, la idea entra en el backlog con su
número; si no, se descarta aquí y no vuelve a ocupar sitio.
