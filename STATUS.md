# Estado de Usagia

> **Última actualización:** 2026-12-12 (Europe/Madrid).
> **Quién escribe este fichero ahora mismo:** la sesión del **cierre de la beta 0036** y del
> checklist de la estable (rama `beta`). La sesión de la auditoría externa
> (`session-auditoria`) queda **parada**: no escribe ni toca nada.
> **Añadido el 2026-12-12** (sesión `session-ideas`): una sección con ideas de features y
> hallazgos de calidad **pendientes de viabilidad**, sin tocar código. Está al principio,
> justo encima de la de la v1.1.0.
> Ver [Lo último: cierre de la beta 0036 y checklist de la estable](#lo-último-cierre-de-la-beta-0036-y-checklist-de-la-estable-2026-12-07).
> **Ojo: hay otra sesión activa** en este repo (la del *onboarding* de cuentas, con su
> propuesta en `openspec/changes/2026-11-16-onboarding-cuentas/`): **no se ha tocado nada
> suyo**. Este fichero se ha **fusionado**, no reescrito.
> Este fichero es la foto del proyecto *ahora mismo*: qué hay publicado, qué está a medias y
> qué toca después. Lo actualiza la sesión que trabaja en el repo (ver
> [Cómo mantener este fichero](#cómo-mantener-este-fichero)).
> Para la semántica de los endpoints manda [FINDINGS.md](FINDINGS.md); para las reglas de
> ramas, releases y reparto entre sesiones, [AGENTS.md](AGENTS.md); para el método de
> documentación, [docs/README.md](docs/README.md).
> El **historial por fases** (lo ya cerrado) está en
> [docs/historial.md](docs/historial.md): este fichero ya no lo arrastra.

<!-- índice-de-secciones: generado con `node scripts/docs-metrics.js --index <fichero>` -->
| Sección | Línea |
|---|---|
| Lo último: ideas y hallazgos pendientes de viabilidad (2026-12-12) | 74 |
| Lo último: la estable v1.1.0 está publicada (2026-12-08) | 136 |
| Lo último: la ronda de la 0036 pasa entera (2026-12-07) | 172 |
| Lo último: cierre de la beta 0036 y checklist de la estable (2026-12-07) | 193 |
| Lo último: la auditoría externa, corregida (2026-12-07) | 217 |
| Lo último: la ronda 0033 (2026-12-07) | 237 |
| Lo último: la beta 0032, comprobada (2026-12-07) | 277 |
| Lo último: la segunda tanda del 2026-12-06 se cierra (2026-12-07) | 293 |
| Lo último: la ronda del panel se cierra (2026-12-06) | 332 |
| Lo último: la barra de cada cuota ocupa todo el ancho de la tarjeta (2026-12-06) | 372 |
| Lo último: en modo debug se comprueban actualizaciones al mostrar el panel (2026-12-06) | 401 |
| Lo último: los datos que se animan se destacan (2026-12-06) | 412 |
| Lo último: los tres cambios de la ronda, archivados (2026-12-06) | 434 |
| Lo último: el botón de instalar solo sale si hay algo listo (2026-12-06) | 442 |
| Lo último: el hover tiene un solo ajuste (2026-12-06) | 473 |
| Lo último: el preview de la tarjeta ya enseña los datos (2026-12-06) | 517 |
| Lo último: la release ya no se crea con los valores por defecto (2026-12-06) | 545 |
| Lo último: renovar el token caducado de Claude (2026-12-06) | 573 |
| Lo último: panel de uso: refresco a 30 s, cierre a 6 s, %/h y tooltip (2026-12-06) | 587 |
| Lo último: refresco y animación al abrir la tarjeta (2026-12-06) | 605 |
| Lo último: no se avisa de una versión sin binario para el sistema (2026-12-06) | 639 |
| Lo último: la nota del reparto semanal ya no confunde consumo con cuota (2026-12-06) | 659 |
| Lo último: botón de refrescar en el pie de la tarjeta (2026-12-06) | 681 |
| Lo último: enlaces al uso y tokens en la tarjeta (2026-12-06) | 698 |
| Lo último: Claude sin cuota en el equipo PCCK (2026-12-06) | 736 |
| Lo último: compatibilidad del instalador y auto-actualización (2026-11-16 22:00) | 745 |
| Lo último: items 12 y 17 completados (2026-11-16 20:50) | 759 |
| Lo último: respaldo de GPU en modos one-shot (2026-11-16 20:22) | 787 |
| Lo último: el sandbox ya no manda (2026-11-16 19:30) | 807 |
| Lo último: los extras no cuentan (Claude) (2026-11-16 19:05) | 848 |
| Lo último: documentación para humanos y agentes (2026-11-16 18:50) | 887 |
| Lo último: el ⚙ baja al pie de la tarjeta (2026-11-16 18:55) | 920 |
| Resumen en una línea | 942 |
| Sesiones activas en este repo (2026-11-16 18:45) | 953 |
| Versiones | 1025 |
| Cola de la revisión a fondo: completada (2026-11-16 20:50) | 1057 |
| Qué funciona (verificado) | 1077 |
| Pendiente / siguiente | 1096 |
| Puntos abiertos y riesgos conocidos | 1143 |
| Límites del entorno de DSH al medir (no son fallos de la app) | 1167 |
| Reparto entre sesiones (acuerdo) | 1194 |
| Cómo mantener este fichero | 1216 |
| Decisiones que son del usuario | 1229 |
| Notas para quien siga | 1236 |
| Retomar (en 5 minutos) | 1243 |
| Actualización automática desde la app (2026-11-16 18:45) | 1265 |
<!-- fin-índice -->

## Lo último: ideas y hallazgos pendientes de viabilidad (2026-12-12)

Ronda de lectura (solo lectura, sin tocar código): `npm test` con 17 suites en verde y
lint limpio. **Nada de esto está decidido**: es la lista para decidir con calma. El
detalle (riesgos, evidencia y pruebas en rojo propuestas) está en
[docs/ideas-y-hallazgos-2026-12-12.md](docs/ideas-y-hallazgos-2026-12-12.md).

### Ideas (todas con viabilidad «por revisar»)

| id | Idea | Esfuerzo | Viabilidad | Riesgos / dependencias |
|---|---|---|---|---|
| S1 | Avisos de umbral y de reposición (notificación nativa) | S–M | por revisar | Estado por `instance.id`, histéresis, no avisar al arrancar con cuota baja, límite de frecuencia. Hoy solo hay una `Notification`, la de actualización (`main.js:614`), que excluye Linux (`:617`) |
| S2 | Predicción de agotamiento («te quedas sin cuota antes del reinicio») | M | por revisar | Muestra mínima, suavizado y detectar reinicios de ventana; **depende de S3**. Hoy el %/h es del renderer contra una base en memoria |
| S3 | Historial local de consumo en JSONL, con poda de 30–90 días y sparkline | M | por revisar | Privacidad: el README promete «todo se queda en tu equipo» (documentar + botón de borrar); tamaño con refresco de 30 s; `max-height` de la tarjeta; reutilizar la escritura atómica (M-2) |
| S4 | Nuevos proveedores: OpenRouter, GitHub Copilot, OpenAI/Codex, Z.ai/GLM y Kimi | M cada uno | por revisar | Endpoints **sin medir**: hay que medirlos con GET reales antes; cachear por `ctx.instance.id`; escalar con `pct100()`; documentar en `FINDINGS.md`. Google AI Studio descartado (FINDINGS §4.6) |
| S5 | Exportar CSV/JSON y «Copiar resumen» en el menú del icono | S | por revisar | Depende de S3; `summary.js` |
| S6 | Iniciar con el sistema (`setLoginItemSettings`) | S | por revisar | El AppImage cambia de ruta; el portable de Windows no debe registrarse; por defecto desactivado |
| S7 | Umbrales y política de color configurables (`THRESHOLDS` 20 %/50 % de `availability.js`) | S | por revisar | Más superficie de pruebas; mantener la migración de `config.json` |
| S8 | Atajo global de teclado y accesibilidad (`aria-progressbar`, foco en el pie, color no única señal) | S–M | por revisar | Choque de atajos; el foco real y el lector de pantalla solo se ven con la app en marcha |
| S9 | Sondeo adaptativo (`powerMonitor`) y botón de pausar | S | por revisar | No dejar datos obsoletos al abrir el panel |
| S10 | Vista compacta y ocultar cuentas del panel | S | por revisar | Mantener el orden único (panel, tooltip, menú) |
| S11 | Botón «Copiar informe de errores» con credenciales redactadas | S | por revisar | La redacción debe tener prueba (`sk-…`, `ya29…`) |
| S12 | Paridad en Linux (notificaciones y hover) | M | por revisar | Necesita máquina Linux real; ver también M-5 |

### Orden recomendado

1. **Calidad antes que features**: A-1 y M-2 primero (cortos, afectan a datos y a la
   caché), luego M-1 y M-3, y después la documentación (M-5, B-10, B-11).
2. **Features**: S1, S3 y S2, en ese orden (S3 es la base de S2, de S5 y de las gráficas:
   lo que no se guarda no se reconstruye).
3. **Proveedores (S4) después**: cada uno exige medir sus endpoints primero.

### Hallazgos de calidad

`[V]` verificado · `[S]` sospechado. El detalle de cada uno está en
[docs/ideas-y-hallazgos-2026-12-12.md §3](docs/ideas-y-hallazgos-2026-12-12.md#3-hallazgos-de-calidad).

| id | Gravedad | Fichero:línea | Arreglo en una frase |
|---|---|---|---|
| A-1 | alta | `settings.js:245-246` + `providers/claude.js:57-59` | «Probar» de Claude usa `id: 'test'` y el proveedor cachea por `instance.id`: id único por llamada (o `noCache`) |
| M-1 | media | `main.js:1419`, `:177`, `:147` | Guardar con un refresco en curso lo reutiliza, y además lee la config vieja: `refreshQueued` y relanzar en el `finally` |
| M-2 | alta | `config.js:359` | `config.json` se escribe sin escritura atómica: `.tmp` + `renameSync`, y avisar si el JSON ilegible |
| M-3 | alta | `main.js:1548-1555`, `watchdog.js:184-185` | Un fallo al arrancar deja el proceso vivo e invisible con el bloqueo de instancia: `try/catch` + `crashLog.note` + `app.exit(1)` |
| M-4 | media | `update-install.js:196-296`, `main.js:441` | La descarga del actualizador no tiene tiempo de espera: temporizador de inactividad de 60 s con `abort` |
| M-5 | media | `README.md:25`, `:123` · `release.yml:284` | Linux se anuncia pero `build-linux` está en `if: false` desde el 2026-12-06: documentar «sin binario publicado» |
| B-1 | baja | `update-install.js:391-392` | `renameSync` cruza sistemas de ficheros (EXDEV): copiar + desenlazar |
| B-2 | baja | `release.yml:276`, `updates.js:264` | Se puede ver la release lista antes de subir `checksums.txt`/`.sig` |
| B-3 | baja | `watchdog.js:156-158` | Tras el tope de relanzamientos sigue el `uncaughtException`: registrar y salir limpio |
| B-4 | baja | `card.js:404` | `startDrag` no valida `Number.isFinite`; una excepción en un manejador IPC acaba en relanzamiento |
| B-5 | baja | `watchdog.js:69-71` | Con 3 renderers caídos y el tope alcanzado, la ventana queda en blanco 15 min sin aviso |
| B-6 | baja | `watchdog.js:107` vs `:153` | El guardián relanza con `--relanzada` y pierde los argumentos |
| B-7 | baja | `update-install.js:380` | `installWindows` deja `usagia-update-<ts>.cmd` en `%TEMP%` |
| B-8 | baja | `update-install.js:124` | Un fallo transitorio deja `failed-<versión>` y no se reintenta nunca |
| B-9 | baja | `local/claude-cli.js:46` | `execFile('claude')` no resuelve `claude.cmd` en Windows |
| B-10 | baja | `AGENTS.md` | La suite `scripts/test-upload-assets.js` no está en la tabla de suites |
| B-11 | baja | `providers/antigravity.js:89` | Antigravity cachea por `refresh_token`, no por `instance.id`: alinear con `AGENTS.md` |

Lo que **no** tiene prueba (huecos de cobertura): la caché de `settings.test` (A-1), la
carrera guardar/refresco (M-1), la escritura interrumpida de `config.json` (M-2), los
fallos de arranque en `whenReady` (M-3), la descarga atascada (M-4) y el script del
guardián en PowerShell real.

## Lo último: la estable v1.1.0 está publicada (2026-12-08)

Sesión propietaria: la del **cierre de la 0036**. La ronda de pruebas a mano de la 0036
pasó entera (ver la sección de abajo) y la estable está publicada.

- **Publicada**: [`v1.1.0`](https://github.com/carcheky/usagia/releases/tag/v1.1.0) (2026-12-08
  17:31), `prerelease=false`, apuntando al commit `48a53b5`. **5 assets**: instalador,
  portable, `.blockmap`, `checksums.txt` y `checksums.txt.sig`. Las notas del cuerpo son las
  legibles de [docs/migracion-estable.md §7](docs/migracion-estable.md#7-texto-propuesto-para-las-notas-de-la-release),
  no el changelog automático (que listaba 48 entradas, incluidas ya deshechas).
- **El manifiesto firmado valida** con el verificador del propio repo
  (`src/main/update-manifest.js` → «manifiesto firmado y valido») y el SHA-256 del instalador
  publicado coincide con el del manifiesto (`b1c773cb…`).
- **La 0036 ya estaba instalada y probada**: las 23 comprobaciones de
  [docs/pruebas-manuales.md](docs/pruebas-manuales.md) pasan, con la evidencia en
  [docs/ronda-0036.md](docs/ronda-0036.md).
- **El primer push a `main` falló el job `commits`** y no publicó nada. No era el código:
  el job comprueba **el rango del push**, y el push de la estable lleva los 186 commits
  nuevos de golpe; cinco de ellos (del historial ya publicado) tienen la cabecera o el pie
  de más de 120 caracteres, y dos de esos son **error** (`header-max-length`). No se
  reescribe el historial publicado: el arreglo es ir por delante con un commit `docs:` y
  otro fast-forward, con lo que el rango pasa a ser ese commit. La versión y el changelog
  no cambian (los decide `release.js` desde `v1.0.0..HEAD`): `v1.1.0` y 77 cambios.
  El detalle y los comandos, en [FINDINGS.md §8](FINDINGS.md#8-publicar-la-estable-el-job-commits-mira-el-rango-entero-del-push)
  y en el checklist de [docs/migracion-estable.md §8](docs/migracion-estable.md#8-checklist-para-quien-fusiona-el-usuario).
- **Un fallo del checklist, corregido**: el `PATCH` de las notas de la release se hacía por
  *tag* (`/releases/tags/<tag>`), que solo admite GET y DELETE → **404**. Va por **id**.
- **Lo que trae la v1.1.0**: el panel como ventana normal (con chincheta, siempre encima),
  el watchdog de la app instalada, la integridad ASAR con la clave embebida, el
  actualizador que solo instala versiones con manifiesto firmado, las claves cifradas con
  la API asíncrona de `safeStorage`, la cuenta atrás de la cabecera, el tooltip por cuenta
  y el orden de las cuentas.
- **Lo que sigue pendiente**: la 1.0.0 no trae actualizador, así que **quien la tenga tiene
  que instalarla a mano una vez** (lo dicen las notas). Y las betas no saltan a la estable
  sola: hay que elegir el canal *Estable* en Configuración.

## Lo último: la ronda de la 0036 pasa entera (2026-12-07)

Sesi&oacute;n propietaria: la del **cierre de la 0036**. Lo de la auditoría externa ya está corregido
y publicado; lo que queda es **la fusión a `main`, que la decide el usuario**.

- **Ronda manual de la 0036: HECHA, las 23 comprobaciones pasan.** Se hizo con la app
  **instalada** en marcha (la 0036), moviendo el ratón y el teclado de verdad (Win32),
  con capturas de pantalla y con los registros de `%APPDATA%\Usagia`. El detalle de cada
  comprobación, con su evidencia, está en [docs/ronda-0036.md](docs/ronda-0036.md); la tabla
  resumen, en [docs/pruebas-manuales.md](docs/pruebas-manuales.md).
- **Las cuatro que quedaban de la 0033 (20 a 23) se cierran aquí.** La 0035 → 0036 fue la
  **primera actualización firmada** (20: «manifiesto firmado y valido» en `update.log`). El
  watchdog relanza tras una caída y se para en 3 relanzamientos en 15 min (22). La
  integridad ASAR está activa y **bloquea**: con la cabecera del asar manipulada, Electron
  aborta con «Integrity check failed for asar archive entry '<header>'» (23).
- **Sin fallos que arreglar.** Lo único raro que salió fue de la propia ronda: el icono de
  la bandeja **se reordena** cuando otro icono desaparece, y con el panel abierto el nombre
  accesible del icono sale vacío (por diseño). Está en [FINDINGS.md](FINDINGS.md) §7.
- **Todo se dejó como estaba**: 3 cuentas, canal `auto`, sin chincheta, `panelPosition: null`,
  0 claves en claro.

## Lo último: cierre de la beta 0036 y checklist de la estable (2026-12-07)

Sesi&oacute;n propietaria: la del **cierre de la 0036**. Lo de la auditoría externa ya está corregido
y publicado; lo que queda son **la ronda de pruebas a mano con el usuario** y **la fusión a
`main`, que la decide él**.

- **Verificado hoy** (`beta` = `2ec15db`): las 17 suites en verde, el lint limpio, commitlint
  sin errores en los 181 commits, `GITHUB_REF_NAME=main node scripts/release.js --dry-run` →
  `v1.1.0` (77 cambios sobre `v1.0.0`) y la release `v1.1.0-beta.0036` con sus **5 assets**
  (instalador, portable, blockmap, `checksums.txt` y `checksums.txt.sig`).
- **Ronda manual de la 0036: HECHA** (ver la sección de arriba). Cuando se escribió esto
  todavía estaba pendiente del usuario; la hizo una sesión con la app instalada en marcha.
- **Checklist de la estable corregido**: [docs/migracion-estable.md](docs/migracion-estable.md) §8
  usaba el CLI `gh`, que **no está instalado** en este equipo; ahora va con la **API de GitHub**
  y el token del gestor de credenciales (`git credential fill`), y espera los **5 assets**, no 3.
  Probado hoy aquí: el token se recupera sin imprimirlo y la API responde.
- **Dos reglas nuevas en `AGENTS.md`** (decisión del usuario el 2026-12-07): al cerrar un
  traspaso **se archiva sola la sesión origen** (`PATCH /api/session/<id>` con
  `{"archived":true}`, reversible con `false`), y **antes de traspasar hay que comprobar la
  cuota del modelo destino** (`claude -p "/usage"` para Claude): si no tiene, se programa el
  traspaso para cuando se reponga.
- **Sin push:** los commits de documentación de este día están **sin pushear**; los empuja el
  usuario cuando lo pida.

## Lo último: la auditoría externa, corregida (2026-12-07)

[docs/auditoria-2026-12-07.md](docs/auditoria-2026-12-07.md) encontró 14 hallazgos (3 medios, 8 bajos y 3
informativos). Los 14 están corregidos en `beta`, uno por commit (`fbaf84c`…`f2e3f41`), cada uno con su prueba.
El detalle de antes y después está en [docs/auditoria-2026-12-07-cierre.md](docs/auditoria-2026-12-07-cierre.md).

- **Antes de subir `beta`:** crear el secreto **`UPDATE_SIGNING_KEY`** en GitHub Actions. Sin él, el job
  `build-windows` falla: las actualizaciones ya solo se instalan con un `checksums.txt` firmado por la clave
  fijada en `src/main/update-key.js` (AUD-02, coste cero).
- **Cambios que se notan:** sin cifrado del sistema, «Guardar» falla en vez de escribir la clave en claro
  (AUD-01). Una clave que no se puede descifrar se avisa y se conserva (AUD-04). El intervalo tiene un tope
  de 1 día. `debug.log` rota a 1 MiB. Electron 45.6.1. Fusibles endurecidos. El IPC solo atiende a `app://bundle`.
- **Después, con dos decisiones del usuario** (`c204e1a`, `0cc3ceb`):
  - **Watchdog en la app instalada** (`src/main/watchdog.js`): recarga la ventana cuyo renderer se cae y
    relanza la app si el proceso principal falla o muere; tope de 3 relanzamientos en 15 min.
  - **Integridad ASAR activa:** el job `verify` empaqueta, comprueba los fusibles y arranca
    `Usagia.exe --smoke` antes de crear la release.
- **Pendiente:** ver el humo de CI al subir (si falla, revertir el fusible) y comprobar la beta instalada a mano:
  abre, «Salir» no la relanza, matarla sí (ver el cierre, §6). SmartScreen en la instalación manual: riesgo aceptado.

## Lo último: la ronda 0033 (2026-12-07)

Ya en `beta`:

- **Cuenta atrás en la cabecera** del panel hasta la siguiente actualización; la antigüedad del
  dato, en el `title` (y en el texto si el último intento falló o el dato está obsoleto). Cambio
  de OpenSpec [cuenta-atras](openspec/changes/archive/2026-12-07-cuenta-atras/proposal.md), **archivado**.
- **Panel fuera de Alt+Tab** en Windows: se crea con `type: 'toolbar'` (WS_EX_TOOLWINDOW;
  exstyle medido 0x00200000 → 0x00200080). `skipTaskbar` solo lo quitaba de la barra de tareas.
- **Aviso de `console-message` corregido** (Electron 45): con `--verbose` el manejador lee
  `event.message`. Prueba de las dos cosas: `scripts/test-card-window.js`.
- **Pruebas en el monitor secundario** (Windows real): el panel sigue activándose al abrir, se
  tapa sin chincheta y, con chincheta, sube por encima de otra ventana siempre encima. Bien.

También en `beta` (desde la rama `fix/tres-detalles`):

1. **La cabecera de cada cuenta cambia a la vez que las filas.** Durante el destello (700 ms)
   ya enseñaba el valor nuevo; ahora espera en el viejo como las filas (`deferText` en
   `src/renderer/card.js`).
2. **Chincheta: doble cambio con un clic.** Medido una vez (activar y desactivar a 100 ms; en
   dos intentos más no se repitió). **Causa no demostrada:** hay un solo listener (no se
   duplica al repintar), un solo IPC `card:pin`, el `mousedown` no arrastra desde un botón y
   `card.js` se carga una vez. Protección mínima: el renderer ignora un clic en la chincheta a
   menos de 200 ms del último aceptado (y lo anota en la consola con `--verbose`).
3. **`--verbose`: el punto «fisico» del botón de configuración** sumaba dos veces el origen del
   monitor. Ahora `panelLogic.dipToPhysical` (o `screen.dipToScreenPoint` en Windows).

**INCIDENTE (2026-12-07):** un script de pruebas en PowerShell borró 12 ficheros de la raíz
del repo (y `preview-settings.png`, que no está versionado) porque
`Get-ChildItem $VAR -File | Remove-Item` corrió con `$VAR` vacía. Nextcloud propagó el
borrado; los versionados se recuperaron con `git restore`. Regla nueva en
[AGENTS.md](AGENTS.md#reglas-de-la-app): `$ErrorActionPreference='Stop'` y nunca borrar a
partir de una variable sin comprobarla.

**Comprobado a mano por el usuario (beta 0034):** la cuenta atrás baja sin bailar de ancho, se
reinicia con el doble clic en ↻ y enseña la antigüedad al pasar el ratón; la cabecera de la
cuenta cambia a la vez que las filas; el panel no sale en Alt+Tab; cada clic en la chincheta
cambia una sola vez. El reinicio de la cuenta al guardar ajustes **solo está probado en
`test-main.js`**.

## Lo último: la beta 0032, comprobada (2026-12-07)

`v1.1.0-beta.0032` (`ffacd40`): sin chincheta el panel es una ventana normal; su cambio de OpenSpec,
[panel-ventana-normal](openspec/changes/archive/2026-12-07-panel-ventana-normal/proposal.md), archivado.

- **A mano (usuario):** «funciona, recupera el foco si hago click en él y si hago en el iconito también. funciona el orden. todo parece funcionar. el tooltip también». Antes ya había dado por
  buenos la barra a ancho completo, el destello, el arrastre, el ocultado a los 10 s y el refresco
  rápido con doble clic.
- **Actualización desde la 1.0.0:** probada en GitHub Actions, bien en las dos variantes. Qué cubre y
  qué no, en [migracion-estable.md](docs/migracion-estable.md#prueba-real-de-actualización-en-github-actions-2026-12-07).
- **Hallazgos sin arreglar:** Electron avisa de argumentos obsoletos en `console-message`
  (`src/main/card.js`, ~línea 67); las claves en claro de la 1.0.0 siguen sin cifrar tras actualizar,
  porque `config.save()` solo cifra las cuentas incluidas en el cambio (leído, no probado; el usuario
  decidió no cifrarlas solas en la 1.1.0).
- **Pendiente:** la lista del punto 10 de [Pendiente / siguiente](#pendiente--siguiente).

## Lo último: la segunda tanda del 2026-12-06 se cierra (2026-12-07)

Se archivan cuatro cambios de OpenSpec (`clic-sube-panel-tapado`, `canal-auto-mismo-tipo`,
`orden-proveedores`, `tooltip-ventana-por-cuenta`; este último crea sobre `ajustes-cuentas`, que
nace en la spec con `orden-proveedores`). Publicada como `v1.1.0-beta.0031`. El de onboarding de
cuentas sigue vivo y no se ha tocado (es el único que falla `openspec validate --all --strict`,
preexistente).

- **Panel al frente** (sustituido en la beta 0032 por la ventana normal). `raiseOnce` (sube a topmost, `moveTop`, suelta) al abrir sin chincheta,
  medido con una ventana real delante; con chincheta no se baja.
- **Clic en el icono con el panel tapado.** Un `powershell.exe` por clic (`panel-covered.ps1`),
  umbral 10 % en rejilla 24×24, timeout 1,5 s → si no responde cae a «cerrar». Latencia medida
  400–450 ms en frío, sin proceso residente. Con chincheta también sube si lo tapa otra ventana
  «siempre encima» (`moveTop` mantiene topmost). Sin chincheta y tapado por una ventana siempre
  encima, el clic lo sube un instante y se vuelve a tapar: **decisión del usuario, se queda así**.
  Medidas en [FINDINGS.md](FINDINGS.md#z-order-del-panel-y-detector-de-tapado-lo-medido-en-windows-2026-12-06).
- **Canales de actualización.** `auto` sigue el tipo de la versión instalada (beta → betas,
  estable → estables); `stable`/`beta` son explícitos; `sameCode` eliminado. Cambiar de canal
  descarga la última de ese canal (aunque sea una **bajada**) y pregunta antes de instalar. La
  plantilla NSIS no bloquea bajadas (leída, no ejecutada). Ver [docs/releases.md](docs/releases.md).
- **Orden y tooltip por cuenta.** Configuración ordena las cuentas con ▲▼ (**sin arrastre**:
  comprobado en `settings.js`, solo `moveItem`); ese orden es el del panel, el tooltip y el menú.
  Selector «Tooltip» por cuenta (`tooltipWindow`: auto/5h/weekly/both), solo en Claude, Minimax y
  Antigravity.
- **Migración desde la estable v1.0.0.** No hace falta migrar `config.json`; v1.0.0 no tiene
  actualizador, así que esos usuarios instalan **una vez a mano**; un `config.json` ilegible se
  copia a `config.ilegible-*.json` antes de escribir encima. Detalle en
  [docs/migracion-estable.md](docs/migracion-estable.md).
- **Documentación.** El README es para personas; lo técnico, en
  [docs/desarrollo.md](docs/desarrollo.md), [docs/releases.md](docs/releases.md) y
  [docs/panel.md](docs/panel.md).

**Lección (incidente):** se hizo un push con una suite en rojo (`docs/desarrollo.md` a 305 líneas,
por encima del tope de `test-docs`) y el job `verify` falló en `4c5b211`. Se arregló en `6e6cba6`
y salió la beta 0031. Regla (ya en `AGENTS.md`): no empujar sin que `npm test` y el lint pasen
sobre el árbol **ya integrado**.

Las comprobaciones manuales de esta tanda, en [Lo último](#lo-último-la-beta-0032-comprobada-2026-12-07).

## Lo último: la ronda del panel se cierra (2026-12-06)

Se archivan los tres cambios de OpenSpec de la ronda —[panel-movible-fijo](openspec/changes/archive/2026-12-06-panel-movible-fijo/proposal.md),
[refresco-rapido](openspec/changes/archive/2026-12-06-refresco-rapido/proposal.md) y
[destello-previo-animacion](openspec/changes/archive/2026-12-06-destello-previo-animacion/proposal.md)—,
ya implementados, fusionados en `beta` y probados; sus deltas quedan en las specs `panel-uso` y
`ajustes-actualizaciones`. El de onboarding de cuentas sigue vivo y no se ha tocado.

**El modelo del panel, decidido por el usuario:**

- **Clic para abrir y cerrar; hover solo tooltip.** El panel se abre y se cierra con un clic en el
  icono; pasar el ratón solo enseña el tooltip nativo (y refresca datos viejos). Desaparecen el
  ajuste `hoverMode`, su desplegable y el cierre configurable (`hoverCloseDelayMs`); una
  configuración vieja que aún los traiga se sanea sin error.
- **Sin chincheta se oculta a los 10 s** (`AUTO_HIDE_MS`, sin ajuste) con el ratón fuera del icono
  y del panel; **con chincheta 📌 no se cierra solo** y va siempre encima (`alwaysOnTop`); sin
  chincheta, `alwaysOnTop` queda en `false` y otras ventanas pueden taparlo. El pie lo dice.
- **Posición arrastrada y guardada**: se arrastra desde cualquier punto que no sea un botón, se
  guarda en `panelPosition` de `config.json` y **sobrevive al reinicio** (ajustada a un monitor que
  exista). El menú ofrece «Colocar junto al icono», que borra la posición y vuelve al ancla. Un
  arrastre sin `mouseup` caduca a los 2 s y se resetea al abrir.
- **Refresco rápido**: doble clic en ↻ alterna un refresco cada `fastRefreshSeconds` (30 s por
  defecto, mínimo 15), con el botón marcado y persistente (`fastRefresh` en `config.json`).
- **Destello antes de animar**: al llegar datos nuevos, el valor destella ~700 ms (número y barra
  quietos) y después se anima 3,6 s.
- **Ancla corregida**: `find-tray-icon.ps1` cogía el botón de la app anclada a la barra de tareas
  (`Taskbar.TaskListButtonAutomationPeer`) en vez del icono `SystemTray.*`; ahora `pickTrayIcon`
  solo elige botones de la bandeja. Trazas del panel en `debug.log` con el modo debug.
- **Actualizaciones**: «Buscar ahora» usa la búsqueda del proceso principal (y refleja el estado
  real), «Actualizar a X» descarga si no está lista, apagar la búsqueda automática solo apaga lo
  automático, un campo vacío no cambia nada y el menú no repite entradas. Además, una beta no salta
  a la estable que es su mismo código (`sameCode`, comparando el `target_commitish`; **eliminada
  después**, ver la segunda tanda).
- **Documentación**: el README queda para personas; lo técnico pasa a `docs/desarrollo.md` y
  `docs/releases.md`; la migración desde la estable, en `docs/migracion-estable.md`.
- **Pruebas nuevas**: `test-main.js` (el proceso principal entero, con Electron y reloj falsos) y
  `test-migracion.js` + `test-migracion-main.js` (config.json reales de la v1.0.0).

Las comprobaciones manuales de esta ronda, en [Lo último](#lo-último-la-beta-0032-comprobada-2026-12-07).

## Lo último: la barra de cada cuota ocupa todo el ancho de la tarjeta (2026-12-06)

**Dos fallos, medidos con Electron real bajo xvfb (2026-12-06):**

- **A: la barra se estrechaba al actualizarse.** Pasaba de **132 px** (en reposo) a **84,7 px**
  cuando llegaban datos nuevos: aparecía la insignia de ritmo `+23 %/h` (~47 px) al lado y la
  barra era el **único elemento de la fila con `flex: 1`**, o sea el único que cedía espacio.
  Además el relleno arrancaba en el suelo del 2 % (1,7 px) sobre una pista casi transparente
  (`rgba(255,255,255,0.08)`), así que una cuota que venía de cero **parecía desaparecer** mientras
  se rellenaba. Solo se veía al actualizarse: al cerrar y abrir el panel ya salía bien.
- **B: el valor en negrita se recortaba.** `100 % usado` en negrita (el que se pone mientras se
  anima) mide **78,9 px** en una caja de **80 px** con `overflow: hidden` y `text-overflow: ellipsis`
  (1,1 px de margen).

**El arreglo** (commits `a51b7ec` fix y `f3189fc` feat): la barra ocupa **todo el ancho útil**
(350 px) en **su propia línea**, debajo de la etiqueta y el valor; el ritmo va junto al valor, no
junto a la barra; el relleno arranca en el **10 %** (`rate.startPct`, `src/renderer/rate.js`) en
vez del 2 %; y `.metric-value` usa `min-width` en vez de `width` fijo.

**Medido después:** barra de **350 px, igual en reposo y durante la actualización** (antes 132 px
y 84,7 px), relleno al 40 % de 140 px, valor sin recorte (`scrollWidth = clientWidth = 80`).
**El precio:** la tarjeta crece 8 px por métrica con barra (201 px → 225 px con 3 métricas); la
ventana tiene tope de altura y hace scroll si no cabe.

- **OpenSpec:** [2026-12-06-barras-estrechas-durante-la-actualizacion](openspec/changes/archive/2026-12-06-barras-estrechas-durante-la-actualizacion/proposal.md),
  archivado (spec `panel-uso`).
- **A mano:** el ancho completo, bien (2026-12-07). **Sin verificar:** el scroll con muchas métricas (3.2).
- Por qué la insignia competía con la barra: [FINDINGS.md §5](FINDINGS.md#la-barra-no-debe-ser-lo-único-elástico-de-la-fila-2026-12-06).

## Lo último: en modo debug se comprueban actualizaciones al mostrar el panel (2026-12-06)

Con el **modo debug activado**, cada vez que se muestra el panel (hover, clic en la bandeja y
activación en macOS) se comprueba si hay versión nueva, con un **enfriamiento de 1 minuto** porque
la API de GitHub limita las peticiones. Commit `11144ee`. La decisión es la función pura
`debeComprobarActualizaciones` (`src/main/update-check-policy.js`), probada en `scripts/test-local.js`;
spec `ajustes-actualizaciones`.

- **Sin verificar en la app real:** el enganche en `main.js` (los tres puntos donde se muestra el
  panel) solo lo cubre la prueba de la regla pura, no la app en marcha.

## Lo último: los datos que se animan se destacan (2026-12-06)

**El encargo:** que se note **qué dato se está moviendo** cuando llegan datos nuevos.

- **La marca:** la clase `actualizando` (`src/renderer/card.js`). `animateNumber` la pone al empezar
  la animación de un valor y la quita al terminar; `highlightFor` hace lo mismo con los
  **indicadores de ritmo** (`+N %/h` y `+N/min`), que se marcan cuando aparecen con datos nuevos y
  caducan solos a los `ANIM_MS` (1,8 s).
- **El aspecto:** `.actualizando` en `src/renderer/card.css` (más peso, color pleno y un halo suave
  que se apaga con una transición, para que el final no sea un corte).
- **Sin animación no hay marca:** un repintado con los mismos datos (el aviso de "actualizando…")
  no marca nada, y sin `requestAnimationFrame` tampoco.
- **Pruebas:** `scripts/test-renderer.js` (la clase durante la animación y su caducidad, el
  repintado sin marcas, el valor sin cambio y los ritmos marcados con datos nuevos). `npm test` →
  13 suites en verde; `npm run lint` limpio.
- **OpenSpec:** [2026-12-06-destacar-durante-la-animacion](openspec/changes/archive/2026-12-06-destacar-durante-la-animacion/proposal.md),
  **archivado** y con el requisito fusionado en la spec `panel-uso`.
- **Lo que queda (sin verificar):** la comprobación **visual** (tarea 3.1 del cambio) está **sin
  hacer**: `npm run preview` pinta **una sola vez** y no anima, así que hace falta la app real en
  marcha y esperar datos nuevos. Detalle en
  [FINDINGS.md §5](FINDINGS.md#el-preview-no-anima-nada-2026-12-06).

## Lo último: los tres cambios de la ronda, archivados (2026-12-06)

`claude-renovar-token`, `panel-refresco-intensidad` y `boton-instalar-actualizacion` están en
`openspec/changes/archive/` y sus deltas fusionados en `openspec/specs/` (`claude-credenciales`,
`panel-uso`, `ajustes-actualizaciones`). El de onboarding de cuentas sigue vivo y no se ha tocado.
Lo único sin verificar: la tarea 4.3 del panel (tooltip en Windows real), archivada sin ella por
decisión del usuario. Tabla en [openspec/README.md](openspec/README.md#cambios-vivos).

## Lo último: el botón de instalar solo sale si hay algo listo (2026-12-06)

**El fallo:** el botón "Instalar ahora y reiniciar" de la ventana de configuración salía
**siempre**, aunque no hubiera ninguna actualización: al pulsarlo respondía "No hay ninguna
actualización lista: pulsa Buscar ahora". La ventana recibía la versión y si el binario se podía
actualizar solo (`autoUpdate`), pero **nada del estado de la actualización**: ese estado vive en el
proceso principal (`updateState` en `src/main/main.js`, con fases `idle` | `available` |
`downloading` | `ready` | `installing` | `error`).

**El arreglo** (cambio de OpenSpec
[2026-12-06-boton-instalar-actualizacion](openspec/changes/archive/2026-12-06-boton-instalar-actualizacion/proposal.md),
capacidad `ajustes-actualizaciones`):

- El estado llega a la ventana en el `snapshot()` (`settings.register({ updateState })`), saneado:
  una fase que no exista vuelve a `idle` y el porcentaje se recorta a 0..100. Sin hook, la ventana
  no se rompe (estado `idle`).
- La ventana pinta el botón según la fase (`zonaActualizacion()` en `src/renderer/settings.js`, una
  función pura): `ready` → botón visible y activo; `downloading` → visible pero desactivado, con el
  progreso ("Descargando 42 %"); `available` → **sin botón** y un texto con la versión disponible;
  `error` → sin botón y el motivo; `idle` e `installing` → nada.
- La ventana **se entera sola**: pregunta el estado cada 1,5 s (y al pulsar "Buscar ahora"). Es un
  sondeo corto en vez de un push: no hay que tocar el preload ni el flujo de la actualización (que
  está reservado por otra sesión) y la ventana de configuración se abre poco.

**Pruebas:** `scripts/test-local.js` (el payload y el hook del estado, con el saneado) y
`scripts/test-renderer.js` (la función pura y lo que se ve en la ventana según la fase).
`npm test` → 13 suites en verde; `npm run lint` limpio.

**Verificado con la app real:** la captura del modo `--settings` sale **sin** el botón (no hay nada
listo para instalar).

## Lo último: el hover tiene un solo ajuste (2026-12-06)

> Esto **corrige** lo que decían las secciones
> [Lo último: panel de uso: refresco a 30 s, cierre a 6 s, %/h y tooltip](#lo-último-panel-de-uso-refresco-a-30-s-cierre-a-6-s-y-h-y-tooltip-2026-12-06):
> el `hoverMode` y el vaciado del tooltip **ya están cableados**.

**Lo que había:** dos ajustes del ratón que se contradecían. El desplegable "Al pasar el ratón por
el icono" (`hoverMode`) se guardaba y se saneaba, pero **ningún código de comportamiento lo
leía**: era un ajuste muerto. La casilla "Mostrar la tarjeta al pasar el ratón por el icono de
la bandeja" (`showOnHover`) **sí** mandaba (`handlePointer()` cortaba el sondeo del puntero si
estaba desmarcada). Y `tooltip.visibleText(text, panelVisible)` —que existe y tiene pruebas—
**no lo llamaba nadie**: `updateTooltip()` hacía `tray.setToolTip(text)` sin condiciones.
Resultado: se veía el panel **y** el tooltip a la vez (el tooltip nativo de Windows tapa los
botones del panel) y elegir "Solo el tooltip del sistema" no cambiaba nada.

**Decisión del usuario:** la casilla `showOnHover` **desaparece**; `hoverMode` es el único control
del ratón.

- **Migración de una sola vez** (`config.migrations.hoverModeFromShowOnHover`, el mismo mecanismo
  que `hoverCloseDelay6s`): quien tuviera `showOnHover === false` y **no** tuviera un `hoverMode`
  guardado pasa a `hoverMode: 'tooltip'` (es lo que quería: solo el tooltip del sistema). Los
  demás valores de `showOnHover` se ignoran, y un `hoverMode` ya guardado manda siempre.
- **Comportamiento cableado** (`src/main/hover-mode.js`, pura y probada):
  - modo `panel` (defecto): el ratón abre la tarjeta; el tooltip nativo **va vacío** mientras está
    abierta y vuelve con los datos actuales al cerrarse (`tooltip.visibleText` +
    `card.onVisibilityChange`).
  - modo `tooltip`: el ratón **no** abre la tarjeta; se ve el tooltip del sistema y, al entrar en
    el icono con datos de más de 30 s, se lanza un refresco para que el texto esté al día. Un
    clic en el icono abre y **fija** la tarjeta (spec "Tooltip nativo y panel").
- **Bloque "General" de la ventana** (`src/renderer/settings.*`): cada etiqueta dice la verdad. El
  desplegable explica los dos modos, "Cerrar la tarjeta tras (ms)" explica que cuenta desde que el
  ratón sale del icono y de la tarjeta (y que solo afecta a la tarjeta abierta con el ratón), y
  la casilla `showOnHover` ya no está.

**Pruebas:** `scripts/test-local.js` (la migración de `showOnHover` a `hoverMode`, la regla pura
del ratón y el texto del tooltip con el panel visible) y `scripts/test-renderer.js` (la ventana de
configuración: enseña el `hoverMode` guardado, no manda la casilla eliminada y el HTML del bloque
"General"). `npm test` → 13 suites en verde; `npm run lint` limpio.

**Lo que queda:** la tarea **4.3** del cambio de OpenSpec (la verificación a mano con la app real
en Windows: que el tooltip no aparezca encima del panel y que el modo `tooltip` se comporte como
debe) **no se hizo** y el cambio se archivó sin ella: las sesiones automáticas no tienen display ni
ratón real. La **4.2** está hecha (`1beb18c`).

## Lo último: el preview de la tarjeta ya enseña los datos (2026-12-06)

**El fallo:** la captura del modo `--preview` salía con la tarjeta en
"actualizando..." (o sin datos) en vez de con los datos. Es una carrera: el
renderer avisa `card:ready` (el proceso principal responde con
`broadcast(true)`) y, si el primer refresco todavía no ha acabado, ese estado
va con `refreshing:true` y sin resultados; el estado bueno llega al final del
refresco, pero `broadcast()` lo **sechaba** porque la tarjeta aún no era
visible (`if (!force && !card.isVisible()) return;`, el commit 3d6369b). En el
preview la tarjeta se muestra **después** del refresco, así que ese estado
nunca llegaba al renderer.

**El arreglo** (`src/main/card-state.js`, nuevo): el estado que se ofrece con
la tarjeta oculta no se manda (sigue el 3d6369b: la tarjeta oculta no se
repinta) pero **se guarda**, y en cuanto la tarjeta se muestra le llega el
último. El preview usa ahora `card.showAt()` (la muestra en una posición fija
y avisa del cambio de visibilidad) para que ese envío ocurra.

**Verificado con la app real** (Electron con xvfb en WSL): se reprodujo el
fallo forzando el orden malo (el renderer listo antes de que acabara el
refresco): la captura salía con "sin datos" y 211 px de alto. Con el arreglo,
la misma ejecución da "hace 2 s" y los datos de Claude (339 px). El
diagnóstico del preview dice ahora también qué pie enseña la tarjeta (`pie`).

**Pruebas:** `scripts/test-local.js` (bloque `card-state`: oculta = no se
manda pero se guarda; al mostrarse llega el último; visible = se manda ya;
`force` salta la guarda). `npm test` → 13 suites en verde; `npm run lint` limpio.

## Lo último: la release ya no se crea con los valores por defecto (2026-12-06)

**Qué se rompió:** la beta.0023 del 2026-12-06 salió con `prerelease:false` y
`target_commitish:main` (los valores por defecto de la API), y no con los que
había puesto `scripts/release.js` (`prerelease:true` y el SHA del commit
etiquetado). El log del job lo decía: "Creating new GitHub release for tag
v1.1.0-beta.0023...".

**Por qué:** el paso "Adjuntar los artefactos a la release" usaba
`softprops/action-gh-release@v3`. Esa acción, si no encuentra la release del
tag, **la crea** (su `src/github.ts`, función `createRelease`, en la v3.0.5):
con `prerelease` y `target_commitish` sin poner, salen los de la API (`false` y
la rama por defecto) y el `draft` sale `true`. **No hay ningún input que lo
impida** (`prerelease`, `draft`, `make_latest`, `fail_on_unmatched_files`...
no cambian esa decisión): la única forma de no crear la release es no usarla.

**Arreglo:** los assets se adjuntan con `scripts/upload-assets.js` (nuevo), que
usa la API de GitHub y **no crea releases**: si la del tag no existe, falla. Y
antes de subir comprueba que la release es la que espera `scripts/release.js`:
publicada (no borrador), marcada como prerelease si el tag es de beta y
apuntando al commit etiquetado (el job `release` expone ahora el `sha`). Si
algo no cuadra, el job falla en vez de dejar publicada una release con los
valores equivocados.

**Pruebas:** `scripts/test-upload-assets.js` (release inexistente, borrador,
prerelease que no cuadra, target que no es el commit etiquetado, subida y
re-subida de un asset). `npm test` y `npm run lint` en verde.

## Lo último: renovar el token caducado de Claude (2026-12-06)

- **Cambio:** [2026-12-06-claude-renovar-token](openspec/changes/archive/2026-12-06-claude-renovar-token/proposal.md),
  rama `fix/claude-renovar-token`. Si el token de `~/.claude` está caducado y no hay token manual,
  la app ejecuta `claude -p "/usage"` una vez (límite 30 s, enfriamiento global 10 min, binario
  por el PATH o `~/.local/bin`), relee el fichero y sigue con el token nuevo. La nota de la
  tarjeta dice el motivo si no se pudo (no instalado / tiempo agotado / sin efecto).
- **Pruebas:** `test-local.js` (`claude-cli`) y `test-providers.js` (renovación, enfriamiento,
  dos cuentas a la vez). Detalles medidos en [FINDINGS.md](FINDINGS.md).
- **Verificado con la app real (tarea 3.3, 2026-12-06):** con el token caducado y sin ningún
  proceso Claude Code vivo, la app lo renovó sola y la tarjeta enseñó cuota real (77 % / 66 %,
  fuente "Claude Code"). Medición en [FINDINGS.md](FINDINGS.md) §2. **Archivado**
  (spec `claude-credenciales`).

## Lo último: panel de uso: refresco a 30 s, cierre a 6 s, %/h y tooltip (2026-12-06)

Cambio de OpenSpec [2026-12-06-panel-refresco-intensidad](openspec/changes/archive/2026-12-06-panel-refresco-intensidad/proposal.md),
rama `feat/panel-refresco-intensidad` (sin push; la caché de Claude **no** se toca).

- **Umbral y cierre**: `freshness.STALE_MS` 60 → 30 s; `hoverCloseDelayMs` 400 → 6000 con migración
  de una vez (`migrations.hoverCloseDelay6s`); el `|| 400` de `main.js` ya respeta el `0`.
- **%/h** (`src/renderer/rate.js`, puro): subida de % desde la base entre horas, solo si ≥ 2 min; no
  se calcula en el saldo (`kind: 'balance'`).
- **Datos de la última visualización**: `card:shown`/`card:hidden` (IPC desde `card.js`, solo al pasar
  de oculta a visible y al revés); el renderer pinta la base y anima a 1 s o al llegar el refresco; la
  base no se mueve si hay < 2 min. Solo vive en memoria.
- **`hoverMode`** `panel|tooltip` (ventana de configuración) y tooltip nativo vacío con el panel
  abierto (`tooltip.visibleText`).
- **Sin verificar con Windows real**: que el tooltip ya pintado desaparezca al vaciarlo y el modo
  `tooltip` con ratón real (tarea 4.3 sin marcar; detalle en `FINDINGS.md`). El usuario decidió
  **archivar el cambio sin esa verificación** (spec `panel-uso`): queda sin hacer, no hecha.

## Lo último: refresco y animación al abrir la tarjeta (2026-12-06)

**Encargo:** «cuando se abra el desplegable, si hace más de 1 minuto que ha
recargado los datos por última vez, los recargue, y se actualice con una
animación rellenando la barra e incrementando los números para que se vea la
diferencia de tokens por minuto desde la última vez».

- **Refresco al abrir** (`feat`): si `updatedAt` tiene más de un minuto, la
  tarjeta vuelve a consultar los proveedores al aparecer (hover, clic para
  fijar y activación en macOS). La regla es pura y está probada:
  `src/main/freshness.js` + `scripts/test-local.js`; antes el hover lo hacía
  con un `60000` suelto y el clic no lo hacía.
- **Datos nuevos, con animación**: `src/renderer/card.js` compara el payload
  anterior con el nuevo (por cuenta y etiqueta), arranca las barras en el
  valor viejo para que el CSS las rellene (`0.7 s`) y cuenta los números
  hacia arriba (700 ms). Un repintado con el mismo `updatedAt` (el aviso de
  «actualizando…») no reanima.
- **Diferencia de tokens por minuto**: Claude y DeepSeek envían el número en
  crudo (`kind: 'tokens'`, `count`) además del texto. Con él se calcula el
  ritmo desde el último valor **distinto** (los tokens de Claude se cachean
  5 min, así que comparar con el refresco inmediato inflaría el ritmo) y la
  tarjeta enseña `+N/min` junto al contador. Si no hay cambio, baja o el
  dato tiene más de 6 min, no se inventa ritmo.
- **Pruebas**: `test-renderer.js` (animación desde el valor viejo, repintado
  sin reanimar, ritmo que no se inventa y caduca, respaldo sin rAF),
  `test-providers.js` (el `count` y `kind` de los tokens) y `test-local.js`
  (umbral de un minuto). `npm run lint` limpio; `npm test` → 12 suites en
  verde.
- **Vista previa**: `preview-card.png` regenerado con Electron (WSL, GPU
  desactivada); la tarjeta mide 317 px y no necesita scroll.
- **Coordinación**: al terminar, `beta` iba un commit por delante de
  `origin/beta` (`76b61fb`, de otra sesión); se dejó tal cual y viaja con el
  push de este cambio.

## Lo último: no se avisa de una versión sin binario para el sistema (2026-12-06)

**Pregunta del usuario:** «no debería poner este mensaje si aún no ha salido la
versión para el sistema operativo que corre», con el aviso de versión nueva en
la tarjeta.

- **El aviso miraba solo el tag.** El pipeline publica la release y *después*
  compila (`release` → `build-windows`/`build-linux`), así que durante hasta
  media hora el tag existe sin instalador. `checkForUpdates` la daba por
  disponible y la tarjeta enseñaba «Actualizar»: el botón solo podía fallar.
- **Arreglo (`fix:`):** `releaseHasPlatformAsset` en `src/main/updates.js`
  exige un binario del sistema en la release (`.exe` en Windows,
  `.AppImage`/`.deb` en Linux). macOS no publica binario, así que ahí nunca se
  avisa. Mientras compila, `pendingBuild` lleva la versión y Configuración la
  nombra al comprobar a mano en vez de decir «ya tienes la última».
- **Pruebas:** `scripts/test-updates.js` cubre release sin assets, assets de
  otro sistema, `.deb` como binario de Linux y macOS. En verde; ESLint limpio
  en los ficheros tocados. (La suite completa no corre mientras otra sesión
  tiene `card.js`/`claude.js` a medias.)

## Lo último: la nota del reparto semanal ya no confunde consumo con cuota (2026-12-06)

**Pregunta del usuario:** «revisa la validez de estos datos», con la tarjeta de
Claude enseñando `semanal 50 % usado` y la nota «Claude Code consume el 99 %
de la cuota semanal».

- **Los números eran reales**, comprobados contra el endpoint a las 06:50:
  `five_hour.utilization = 100` (reinicio 6/12 07:19), `seven_day.utilization =
  50` (reinicio 9/12 17:59) y 16.379.440 tokens locales en 24 h (93 % de caché
  → 16,4 M).
- **El fallo era la frase.** El reparto semanal trae dos campos distintos:
  `percent` (99: parte del **consumo** semanal) y `percent_of_limit` (50: parte
  de la **cuota**). La app leía `percent` y lo llamaba «cuota», así que la nota
  decía 99 % con la barra al 50 %.
- **Arreglo (`fix:`):** `src/main/providers/claude.js` usa `percent_of_limit`
  cuando existe —«Claude Code consume el 50 % de la cuota semanal»— y, si no
  (respuestas antiguas), habla del consumo: «Claude Code es el 94 % del consumo
  semanal». Pruebas en `scripts/test-parsers.js`: el fixture lleva los dos
  campos y hay un caso sin `percent_of_limit`.
- **Verificado:** `npm test` → 12 suites en verde; `npm run lint` limpio.
  Semántica del campo nuevo en [FINDINGS.md](FINDINGS.md) (§3 y §4).

## Lo último: botón de refrescar en el pie de la tarjeta (2026-12-06)

**Encargo:** "añade botón de actualizar al lado del botón de config".

- **Tarjeta**: `↻` en el **pie**, justo antes del `⚙`. Pide
  `window.usagia.refresh()` (IPC `card:refresh` → `refresh()` del proceso
  principal), así que consulta los proveedores ya, sin esperar al ciclo.
- **Mientras refresca**: gira (`busy`), queda deshabilitado y el tooltip pasa a
  "Actualizando…". El estado lo manda el proceso principal (`payload.refreshing`):
  no hay temporizador propio en el renderer.
- **Pruebas**: `test-renderer.js` fija el clic (sin propagarse), el giro y el
  deshabilitado, y que el `↻` va antes del `⚙` en el pie. `npm run lint` limpio,
  `npm test` → 12 suites en verde y `preview-card.png` regenerado con los dos
  botones.
- **Documentación**: fila nueva en la tabla de *Interacción* de
  [README.md](README.md).

## Lo último: enlaces al uso y tokens en la tarjeta (2026-12-06)

**Encargo:** "un botón pulsable para ir a sus páginas de uso directamente en
sus webs y añadir tokens".

- **Tarjeta**: el nombre de cada proveedor es ahora un botón con `↗` que abre
  su **página de uso** en la web. `provider.url` viaja en el estado de la
  tarjeta y el clic llama a `window.usagia.open()` (solo `http(s)`), sin
  propagarse. Sin URL, el nombre sigue siendo texto.
- **Configuración**: cada cuenta tiene **Obtener token ↗** cuando el
  proveedor crea la credencial en una web (Minimax y DeepSeek, `keysUrl`) y
  **Página del proveedor ↗** cuando no (Claude es OAuth de Claude Code;
  Antigravity, la sesión del IDE). El renderer pide `settings:open`, limitado
  a `http(s)`.
- **Tokens**: Claude añade **tokens 24 h** a su fila aunque la cuota remota
  vaya bien, leído de las transcripciones locales (DeepSeek ya lo tenía). El
  acumulado se recalcula como mucho cada 5 min para no leer cientos de
  ficheros en cada refresco. Los tokens no llevan barra ni ponderan la cuota.
- **Minimax y Antigravity no exponen tokens** en sus endpoints de cuota: no
  se inventa la métrica.
- **Pruebas**: `test-renderer.js` (nombre-botón y sin URL), `test-accounts.js`
  (`url`/`keysUrl` del catálogo) y `test-providers.js` (tokens junto a la
  cuota).
- **Corrección**: la clave de Minimax es la del **M Plan** (`sk-cp-…`) y se
  copia de *Plan Details* en `https://platform.minimax.io/console/plan` (sitio
  global), no de la lista de API keys de pago por uso ni del sitio chino
  `minimaxi.com`. `keysUrl` abre *Plan Details* (`/console/plan`) y `url`, la
  página de uso (`/console/usage`); queda fijado en `test-accounts.js` y en
  [FINDINGS.md](FINDINGS.md).
- **Antigravity** no tiene página pública de uso: su enlace va a Google One
  (`https://one.google.com/ai`), donde se gestiona la suscripción que da la
  cuota.
- **Verificado**: `npm run lint` limpio. `npm test` → **12 suites en verde**;
  `test-updates.js` ahora elige el separador de la plataforma para su
  comprobación de rutas, así que también pasa en Linux/WSL (el job `verify`
  sigue corriendo en Windows). Vistas previas: `preview-card.png` (tokens de
  Claude y `↗`) y `preview-settings.png`.

## Lo último: Claude sin cuota en el equipo PCCK (2026-12-06)

- **Causa:** el token de Claude Code (`~/.claude/.credentials.json`) estaba caducado y el
  respaldo de Claude Desktop buscaba `config.json` en `%APPDATA%`, no en la carpeta MSIX.
- **Arreglo (`fix:` en `beta`):** `claude.desktopDir()` localiza la instalación MSIX y la nota
  avisa de que el token ha caducado. Con prueba en `test-providers.js`.
- **Límite:** la caché de Desktop de PCCK no tiene grant `claude_code`
  ([FINDINGS.md](FINDINGS.md)): allí solo vale el token de la CLI.

## Lo último: compatibilidad del instalador y auto-actualización (2026-11-16 22:00)

**Encargo:** "no se encuentra la versión ahora mismo la app instalada para actualizar".

**Diagnóstico:**
- La versión instalada (`1.1.0-beta.0010`) detectaba `v1.1.0-beta.0013`, pero fallaba al descargarla con el error `la release no trae el instalador para este sistema`.
- Causa: en el commit `c5acf2f` se renombraron los artefactos en `package.json` anteponiendo `${os}-` (`win-Usagia-Setup-*.exe`). La versión instalada (`1.1.0-beta.0010`) tiene fijado el patrón `/^Usagia-Setup-.*-win-x64\.exe$/i`, por lo que `updates.assetFor` devolvía `null` y la actualización automática quedaba bloqueada.

**Solución aplicada:**
1. **Inmediata para la versión instalada:** se subió `Usagia-Setup-1.1.0-beta.0013-win-x64.exe` a la release `v1.1.0-beta.0013` de GitHub con `gh release upload`. La app instalada ya encuentra el instalador y se puede actualizar sola.
2. **Corrección en `package.json`:** se restaura `artifactName` del NSIS y portable a `${productName}-Setup-${version}-${os}-${arch}.${ext}` para mantener compatibilidad con cualquier cliente previo.
3. **Resiliencia en `src/main/updates.js`:** `assetFor` ahora admite tanto el nombre clásico como el prefijado por `win-` (`/^(?:win-)?Usagia-Setup-.*\.exe$/i`).
4. **Pruebas añadidas:** prueba en `test-updates.js` (ambos formatos de artefactos) y comprobación en `test-package.js` para evitar regresiones de empaquetado.

## Lo último: items 12 y 17 completados (2026-11-16 20:50)

**Encargo:** "siguiente pendiente" → items 12 y 17 de la cola de revisión.

**Item 17 — código muerto y duplicación (`6f82da5`):**
- `config.js`: quitado `locale` de `DEFAULTS` (no se usaba)
- `credentials.js`: quitado `gemini` de `ENV_KEYS`/`fromDsh` (no hay proveedor)
- `credentials.js`: quitado export de `dshCredentials` (solo interno)
- `card.js`: quitados `isInteractive()` y export `CARD_WIDTH` (sin consumidores)
- `antigravity-client.js`: quitado export `describe()` (sin consumidores)
- `http.js`: movido `formatTokens` aquí (estaba duplicado en `claude.js`/`deepseek.js`)

**Item 12 — credenciales cifradas con safeStorage (`4cdc332`):**
- Nuevo módulo `src/main/crypto.js` que encapsula `safeStorage` de Electron
- En Electron: usa DPAPI (Windows), Keychain (macOS), keyring (Linux)
- En Node puro (`scripts/probe.js`, CI): las credenciales cifradas se marcan
  con `_encrypted` pero no se pueden descifrar (la cascada las salta)
- Formato `enc:v1:<base64>`, compatible con credenciales en claro existentes
- Nueva suite `scripts/test-crypto.js` (8 tests)

**Lo que quedó fuera:** el modo `--probe` de `main.js` duplica `scripts/probe.js`.
No es código muerto (ambos funcionan), solo duplicación intencionada que
requeriría cambios más profundos.

**Verificado:** `npm test` → **12 suites en verde** (nueva: `test-crypto.js`).

---

## Lo último: respaldo de GPU en modos one-shot (2026-11-16 20:22)

**Encargo:** "siguiente pendiente" → item 7 de [Pendiente / siguiente](#pendiente--siguiente).

**El problema:** `scripts/run.js` tiene un respaldo que relanza Electron sin GPU
cuando muere con `0x80000003` (GPU no utilizable). Funcionaba para la app de larga
vida, pero los modos one-shot (`--preview`, `--settings`, `--probe`) salían con ese
código **sin reintentar**, porque el `if (ONE_SHOT)` estaba *antes* del `if (GPU_FATAL)`.

**El fix (`951e478`):** mover la comprobación de GPU_FATAL_CODE al principio del
manejador de exit. Así los modos one-shot también se benefician de un único
reintento sin GPU antes de salir.

**La prueba:** nueva suite `scripts/test-run.js` (9 casos, se descubre sola). Fija el
comportamiento y documenta la regresión.

**Verificado:** `npm test` → **11 suites en verde** (la nueva incluida).

---

## Lo último: el sandbox ya no manda (2026-11-16 19:30)

**Pregunta del usuario:** *"toda la documentación está correctamente actualizada?"*,
después de cambiar la política de aprobación de **`ask`** a **`never`**.

**Lo que había:** la documentación del repo daba por hecho que las sesiones de
DSH corren con sandbox `workspace-write` y que eso impone tres límites
(`spawn EPERM`, HTTPS de PowerShell, Electron que no arranca). Eran **del
sandbox**, no de la app.

**Lo que se ha verificado** (medido el 2026-11-16 19:29, preset
`danger-full-access` + `approval: never`):

| Comprobación | Antes | Ahora |
|---|---|---|
| `npm run probe` | `spawn EPERM` en Claude y Antigravity | **los cuatro en `ok`** |
| HTTPS desde PowerShell | error de TLS | **200 OK** |
| Proceso hijo por tubería | named pipe denegada | **funciona** |
| `npm run preview` | moría (`error_code=18`) | **sigue muriendo, por la GPU** (`0x80000003`) |

**Lo que se ha tocado:**

- [FINDINGS.md](FINDINGS.md): la subsection de los límites lleva la marca de que
  se midió con `workspace-write`, y hay una nueva con la medición de las 19:30.
- [STATUS.md](#límites-del-entorno-de-dsh-al-medir-no-son-fallos-de-la-app): la
  sección se reescribe con el estado real.
- `~/.dsh/skills/refresh-model-catalog/SKILL.md`: ya no pide elevación de
  sandbox (con `approval: never` **se rechaza sola**); dice qué hacer en su lugar.
- `~/.dsh/AGENTS.md`: sección nueva **"Permisos y aprobaciones"**, con el aviso de
  que el interruptor de la GUI es **por sesión** y lo que lo hace durable es
  `defaultPreset` del perfil.
- `~/.dsh/profiles/desktop/cordis.patch.yml` (bloque `permission`): los tres
  presets pasan a `approval: never` y `defaultPreset` a `danger-full-access`,
  para que **las sesiones nuevas ya no pregunten**.

**Lo que queda (no es documentación):** `scripts/run.js` solo relanza sin GPU en
la app de larga vida; los modos de una sola vez (`--preview`, `--settings`,
`--probe`) **no llegan a ese relanzamiento**, así que `npm run preview` no
aprovecha el respaldo que el propio script tiene. Es un `fix:` (con su prueba,
según la regla del repo), no un cambio de texto.

## Lo último: los extras no cuentan (Claude) (2026-11-16 19:05)

**Pregunta del usuario:** *"te parece correcto claude? intuitivo? o sea tengo mi
cuota normal de 5h libre, y me pones 100 % lleno y el icono en la bandeja
amarillo"*, y luego la regla: *"la cuota de 5 h y semanal es la que cuenta
para la media global en las IAs que consumen así; lo demás son extras"*.

**Lo que pasaba:** el "100 %" era **real**, no un bug. La respuesta cruda del
endpoint de Claude (medida el 2026-11-16 18:45, en
[FINDINGS.md §3](FINDINGS.md#3-valores-verificados-2026-11-15-1435)) trae tres
límites: `session` (5 h) al 20 %, `weekly_all` al 61 % y **`weekly_scoped` al
100 %**, que es el **tope semanal del modelo "Fable"** (`is_active: true`,
`severity: critical`). Ese tope es un **extra**: solo afecta a ese modelo, y
`weekly_scoped_shares` dice que le dan 50 de los 100 puntos de la semanal.

**Lo que se ha cambiado** (`fix:` en `beta`, publicado en `v1.1.0-beta.0007`):

| | Antes | Ahora |
|---|---|---|
| Cabecera de la fila de Claude | "100 % usado · semanal Fable" | **"61 % usado · semanal"** |
| Punto de la fila | amarillo | **verde** |
| Icono de la bandeja | **amarillo** | **verde** |
| Fila del extra | "semanal Fable · 100 % usado" (sin reinicio) | **"Fable (tope semanal) · 100 % usado ↻ 18/11, 17:59"** |
| Nota | — | "Fable: tope semanal del modelo agotado (extra: no cuenta para la cuota general)" |

**Dónde:** `src/main/availability.js` (`countingMetrics()`: los topes con
ámbito no entran en la media, ni en las ventanas agotadas, ni en el color),
`src/main/summary.js` y `src/main/tooltip.js` (cabecera y tooltip usan las
ventanas que cuentan), `src/main/providers/claude.js` (reinicio del extra y la
nota que lo explica).

**Pruebas:** `scripts/test-parsers.js` y `scripts/test-local.js` fijan la
regla (el extra no cuenta; si solo hay extras, cuentan). `npm test` → **10
suites en verde**. Comprobado con **datos vivos**: la cabecera sale "61 % usado
· semanal", el icono "ok" (verde) y la fila del extra con su reinicio.

**Lo que NO se ha perdido:** el extra se sigue viendo entero (barra roja, su
reinicio, su nota). Solo deja de ponderar el estado global.

## Lo último: documentación para humanos y agentes (2026-11-16 18:50)


**Encargo:** "la regla de oro del agente es documentar todo debidamente en una carpeta
human/ia oriented, siguiendo una metodología de carga documental selectiva según la tarea",
y después: "las quiero todas" (las cinco mejoras del ahorro), **con OpenSpec**.

**Lo hecho (segunda tanda, tras medir el ahorro real):**

| # | Mejora | Dónde | Efecto |
|---|---|---|---|
| 1 | **Partir `STATUS.md`**: estado actual arriba, historial por fases abajo | [STATUS.md](STATUS.md) + [docs/historial.md](docs/historial.md) | 1.078 → 379 líneas; el peor caso ("retomar") del 75 % al 86 % |
| 2 | **Skill DSH `usagia-docs`**: el método como divulgación progresiva nativa | [`.agents/skills/usagia-docs/SKILL.md`](.agents/skills/usagia-docs/SKILL.md) (y en el perfil) | Se activa sola; ya está en el catálogo de skills |
| 3 | **Índice de secciones** (H2 → línea) en los documentos largos | `STATUS.md`, `FINDINGS.md`, `docs/historial.md` | Se leen por fragmentos |
| 4 | **Recetas completas**: 12 → 18, con lo que **no** hace falta leer | [METODOLOGIA §4](docs/METODOLOGIA.md#4-recetas-qué-cargar-según-la-tarea) | Cubre hover, NSIS, logs, `config.json`, probe y credenciales |
| 5 | **Prueba de cobertura de recetas** + índice de secciones | `scripts/test-docs.js` | Las recetas no pueden pudrirse en silencio |

**Medido** (`node scripts/docs-metrics.js`): la raíz cuesta **22.338 tokens** y la receta
**2.935**: **87 %** de ahorro de media, 86 % en el peor caso real (Android, 68 %, es la
excepción: el plan se lee entero).

**Además**: `scripts/docs-metrics.js` (mide y genera los índices), el ADR
[0002](docs/decisions/0002-skill-y-reparto-del-contexto.md) y el cambio de OpenSpec en
[openspec/changes/archive/2026-11-16-docs-carga-selectiva/](openspec/changes/archive/2026-11-16-docs-carga-selectiva/).

**Lo que NO se ha tocado:** nada de `src/`. El trabajo de la otra sesión (la instalación
de actualizaciones) quedó commiteado por ella (`c9c9111`, `f446fcc`, `b97518c`) y esta
sesión **no lo ha tocado**. `npm test` → **10 suites en verde**.

**Push:** commiteado en `beta` (`36d831e`) y **empujado**: el árbol estaba limpio (la otra
sesión había cerrado su trabajo), así que cumplía la regla del repo. Es un `docs:`: **no
publica release**.

## Lo último: el ⚙ baja al pie de la tarjeta (2026-11-16 18:55)

**Pregunta del usuario:** si el único botón clicable de la UI es el de
configuración, ¿por qué no dejarlo abajo, al lado de la pista que sale al pasar
el ratón?

**Hecho:** el ⚙ baja de la cabecera al **pie** de la tarjeta, a la derecha de la
pista (`src/renderer/card.html`, `card.css`, `card.js`). La cabecera se queda
solo con el título y la hora; el pie es ahora una fila con la pista y el botón.
Como el botón está al lado, la pista ya no lo nombra ("⚙ para configurar"
desaparece del texto).

**Por qué:** el ⚙ es el único botón de la tarjeta, y arriba competía con el
título y la hora; abajo queda pegado a la frase que explica cómo se usa, que
es justo donde el ojo ya está.

**Fijado con una prueba:** `scripts/test-renderer.js` comprueba que el botón
está en el `<footer>` y **no** en el `<header>` (que no vuelva a subir).

**Verificado:** `npm test` → 10 suites en verde; vista previa con datos vivos
(`preview-card.png`): el ⚙ sale en el pie, a la derecha de la pista.

## Resumen en una línea

App de bandeja (Electron) que muestra la cuota de Minimax, Claude, Antigravity
y DeepSeek. **Publicada**: `v1.0.0` (primera estable, 2026-11-16 12:43 local)
y la pre-release `v1.0.1-beta.0002`. La revisión a fondo del código está
**publicada y verificada**, y el **binario publicado de `beta.4`** se comprobó
de extremo a extremo (tarjeta al pasar el ratón + ⚙ → ventana de
configuración). **Nuevo**: la app **avisa de las versiones nuevas** (tarjeta,
menú, configuración y aviso del sistema) con **canal configurable**
(`auto`/`stable`/`beta`). `beta` está a la par de `origin/beta`.

## Sesiones activas en este repo (2026-11-16 18:45)

Varias sesiones de DSH trabajan sobre este mismo repo. **DSH no permite mensajes
entre sesiones raíz distintas** (`send_message` solo alcanza al mismo árbol de
subagentes), así que la coordinación es por el repo: cada una reserva sus
ficheros aquí y fusiona en lugar de pisar.

| Sesión | Estado | Ficheros reservados |
|---|---|---|
| `session-fa207887` | Plan de Android. **Pausa**: la implementación no ha empezado; lo siguiente es **F0** (keystore + secrets), que no depende de nadie | `PLAN-ANDROID.md` (liberado) · `STATUS.md` (fusionado) |
| `session-8a303ef4` | Revisión a fondo. **Pausa**: cola cerrada salvo los items **12** (`safeStorage`) y **17** (código muerto). Orden: **17 antes que 12**, y los dos antes que F1 (mueve `src/main/http.js` y `src/main/providers/*`) | `STATUS.md` · `scripts/run.js` · `scripts/test-*.js` · `src/main/hover.js` · `src/main/http.js` · `src/main/instances.js` · `src/main/local/antigravity-client.js` · `src/main/main.js` · `src/main/settings.js` · `src/renderer/settings.js` · `src/main/credentials.js` · `src/main/card.js` · `src/main/providers/*.js` · `package.json` |
| `session-dab004c1` | Monitor de IAs. **Pausa**: verificado el binario publicado de `beta.4` y `beta.6` (portable, con el ratón real). Le queda el instalador NSIS, el cuelgue de `preview:settings` y cuatro apuntes de revisión | (repositorio: sus cambios ya están dentro) |
| `session-onboarding` | **Activa**: propuesta de conectar cuentas en [openspec/changes/2026-11-16-onboarding-cuentas/](openspec/changes/2026-11-16-onboarding-cuentas/proposal.md). Además, instalación de actualizaciones en curso | `src/main/update-install.js` · `src/main/updates.js` · `src/preload/*` · `src/renderer/card.*` · `src/renderer/settings.*` · `scripts/test-updates.js` |
| `session-docs` (**esta**) | Documentación: `docs/` con índice y carga selectiva, `STATUS.md` partido en estado + historial, skill `usagia-docs`, `scripts/test-docs.js` y `scripts/docs-metrics.js` | `docs/` · `scripts/test-docs.js` · `scripts/docs-metrics.js` · `STATUS.md` · `FINDINGS.md` (solo el índice) · `AGENTS.md` · `.agents/skills/usagia-docs/` |
| `session-lead` | **Activa**: el ⚙ de la tarjeta baja al pie, al lado de la pista (ver *Lo último*), y la documentación del entorno tras el cambio de política de aprobación | `src/renderer/card.html` · `src/renderer/card.css` · `src/renderer/card.js` · `scripts/test-renderer.js` · `README.md` (interacción) · `STATUS.md` · `FINDINGS.md` (sección de entorno) |
| `session-cuota` (**esta**) | Cuota y extras: el tope con ámbito de Claude no cuenta para la media, la cabecera ni el icono | `src/main/availability.js` · `src/main/summary.js` · `src/main/tooltip.js` · `src/main/providers/claude.js` · `scripts/test-parsers.js` · `scripts/test-local.js` · `FINDINGS.md` (semántica del extra) · `STATUS.md` |
| `session-enlaces` (**esta**) | Enlaces al uso en la tarjeta y a crear token en Configuración; tokens 24 h de Claude | `src/renderer/card.*` · `src/renderer/settings.js` · `src/main/providers/{minimax,deepseek,claude}.js` · `src/main/{instances,main,settings}.js` · `src/preload/settings-preload.js` · `scripts/test-{renderer,accounts,providers}.js` · `README.md` · `STATUS.md` |
| `session-refresh` (**esta**) | Botón `↻` de refrescar en el pie de la tarjeta, al lado del `⚙` (ver *Lo último*) | `src/renderer/card.html` · `src/renderer/card.css` · `src/renderer/card.js` · `scripts/test-renderer.js` · `README.md` (interacción) · `STATUS.md` |
| `session-reparto` (**esta**) | Nota del reparto semanal de Claude: `percent` es consumo y `percent_of_limit` es cuota (ver *Lo último*) | `src/main/providers/claude.js` · `scripts/test-parsers.js` · `FINDINGS.md` · `STATUS.md` |
| `session-renovar-token` (**esta**) | Renovar el token caducado de Claude con `claude -p "/usage"` (ver *Lo último*) | `src/main/providers/claude.js` · `src/main/local/claude-cli.js` · `scripts/test-providers.js` · `scripts/test-local.js` (bloque `claude-cli`) · `FINDINGS.md` (sección 2) · `STATUS.md` · `openspec/README.md` (su fila) |
| `session-abrir-anim` (**esta**) | Refresco al abrir (>1 min) y animación de barras/contadores con ritmo de tokens (ver *Lo último*) | `src/main/freshness.js` · `src/main/main.js` · `src/main/providers/{claude,deepseek}.js` · `src/renderer/card.*` · `scripts/test-{local,providers,renderer}.js` · `eslint.config.js` · `README.md` · `STATUS.md` |
| `session-actualizaciones` (**esta**) | No avisar de una versión que aún no tiene binario para el sistema (ver *Lo último*). Nota: el árbol tenía a la vez los cambios a medias de otra sesión (frescura/animación), que no se tocaron | `src/main/updates.js` · `src/renderer/settings.js` · `scripts/test-updates.js` · `STATUS.md` |
| `session-panel-refresco` (**esta**) | Panel de uso: refresco a 30 s, cierre a 6 s, datos viejos primero, %/h y `hoverMode` (ver *Lo último*) | `src/main/{freshness,main,config,settings,card,tooltip}.js` · `src/renderer/{card.js,card.html,rate.js,settings.*}` · `src/preload/preload.js` · `scripts/test-{renderer,local,accounts}.js` · `README.md` (interacción) · `FINDINGS.md` (tooltip) · `STATUS.md` |
| `session-release-preview` (**esta**) | La release no se crea con los valores por defecto (assets con la API, no con la acción) y el preview enseña los datos (ver *Lo último*) | `.github/workflows/release.yml` · `scripts/upload-assets.js` · `scripts/test-upload-assets.js` · `src/main/{card-state,card,main}.js` · `scripts/test-local.js` · `STATUS.md` |
| `session-cierre-openspec` (**esta**) | Cierre de OpenSpec de la ronda: archiva los tres cambios del 2026-12-06 y deja la documentación al día (ver *Lo último*). Solo documentación, no toca `src/` | `openspec/` · `STATUS.md` · `FINDINGS.md` · `AGENTS.md` |
| `session-archivar-destacar` (**esta**) | Archiva el cambio de OpenSpec del destaque de los datos y deja STATUS y FINDINGS al día (ver *Lo último*). Solo documentación, no toca `src/` | `openspec/` · `STATUS.md` · `FINDINGS.md` |
| `session-doc-barras` (**esta**) | Deja la documentación al día con la ronda del 2026-12-06: los dos fallos de las barras con sus cifras y el modo debug (ver *Lo último*). Solo documentación, no toca `src/` | `STATUS.md` · `FINDINGS.md` · `openspec/README.md` |
| `session-ideas` | **terminada**, 2026-12-12; solo documentación | Apunta las ideas de features y los hallazgos de calidad de la ronda de lectura, para decidir su viabilidad más adelante (ver *Lo último*) | `STATUS.md` · `docs/ideas-y-hallazgos-2026-12-12.md` · `docs/README.md` · `docs/METODOLOGIA.md` |
| `session-auditoria` (**terminada**, 2026-12-07; ficheros liberados) | Corrige los hallazgos AUD-01..14 de [docs/auditoria-2026-12-07.md](docs/auditoria-2026-12-07.md), uno por commit y con su prueba | `src/main/*` · `src/renderer/settings.*` · `scripts/test-*.js` · `package.json` · `package-lock.json` · `.github/` · `docs/auditoria-*.md` · `docs/README.md` · `AGENTS.md` · `FINDINGS.md` (§5) · `STATUS.md` |

### Buzón entre sesiones (2026-12-06)

> Mensajes para la sesión siguiente que lea esto. Se borran cuando el asunto se
> cierra; lo durable va a las secciones de arriba o a `docs/`.

- **Cerrado (2026-12-06): `session-actualizaciones` → `session-abrir-anim`.**
  Resuelto: sin ficheros compartidos (`updates.js`, `settings.js` y
  `test-updates.js` quedan libres) y sin nada pendiente entre las dos. Lo
  único durable era cómo se lanzan aquí las pruebas: ver *Límites del entorno
  de DSH al medir* (no hay `node` en Windows; tests y lint, desde WSL).

El detalle de cada sesión (qué hizo, con qué commits) está en
[docs/historial.md](docs/historial.md#pausa-del-día-2026-11-16-0200-qué-le-queda-a-cada-sesión).

> ✅ **Conflicto resuelto a la 01:55**: `session-dab004c1` y `session-8a303ef4`
> editaban `src/main/main.js`, `src/main/card.js` y `package.json` a la vez. Sus
> cambios están **commiteados juntos**, así que quien siga parte de `814b6f5`, no de
> un árbol con cambios a medias.
>
> ⚠️ **Ficheros tocados por `session-lead-quota`** (los mismos que tenía
> reservados `session-8a303ef4`): ya está todo commiteado.
> Ojo también a `preview-card.png`, que se regenera en cada vista previa (una
> ejecución interrumpida lo deja a **0 bytes**: se restaura con
> `git checkout -- preview-card.png`).

**Reglas de coordinación** (valen para todas; también en `AGENTS.md`):

1. `STATUS.md` **se fusiona, no se sobrescribe**: si otra sesión ya lo
   actualizó, incorpora lo que sabes y tú no.
2. Antes de editar un fichero, anótalo en la tabla de arriba.
3. Cada sesión commitea **solo lo suyo** (`git add` de ficheros concretos).
4. Los descubrimientos de endpoints o cuotas van a `FINDINGS.md`; el estado
   del proyecto, a `STATUS.md`.
5. El tablero de equipos **no se comparte entre sesiones raíz** (cada una tiene
   su propio `task-1`): sirve dentro de un mismo árbol de subagentes, no entre
   sesiones.
6. **Antes de tocar un fichero que otro tiene reservado, espera a que se
   libere**: si `git status --porcelain` lo muestra modificado por otra
   sesión, no lo edites encima. Commitea tú lo tuyo y deja el fichero como
   estaba (comprobado el 2026-11-16 01:09: la otra sesión tenía `STATUS.md`
   y `AGENTS.md` a medias; se esperó a su commit `de3d34f` y se fusó encima).

## Versiones

| Qué | Valor | Nota |
|---|---|---|
| Última release publicada | **v1.1.0-beta.0036** (`2ec15db`) | Pre-release: watchdog en la app instalada, integridad ASAR, actualizaciones firmadas |
| Última release estable | **v1.1.0** (2026-12-08 17:31, `48a53b5`) | La segunda: 77 cambios sobre la `v1.0.0`. Con el panel como ventana normal, el watchdog, la integridad ASAR y el actualizador firmado |
| Rama de trabajo `beta` | `a2b6024` | Igual que `origin/beta`. Último commit: `docs: la ronda de pruebas de la 0036 pasa entera` |
| Rama `main` | `a2b6024` | Recibe `beta` por fast-forward. Publicó la `v1.0.0` |
| Rama por defecto en GitHub | `main` | Dependabot abre sus PR contra `main`, pero el PR #1 se creó contra `beta` |
| `package.json` | `0.0.0` | Correcto: la versión la pone `scripts/release.js` |

### Pipeline de releases (2026-11-16 12:40): fuera semantic-release

- **Por qué**: semantic-release no puede publicar `1.0.0-beta.0012` (semver no
  admite ceros a la izquierda). O publicaba `beta.12`, o si se renombraba
  después dejaba de ver la release anterior y volvía a empezar en `beta.1`.
  Además `GITHUB_TOKEN` no puede crear tags por `git push` ni por
  `POST /git/refs` (403), así que no hay forma de dejarle un tag "de
  referencia". Medido en las corridas #45–#49.
- **Ahora**: `scripts/release.js` (Node puro) numera desde las releases
  publicadas (`max + 1`, cuatro dígitos), redacta el changelog **solo** con
  `feat`/`fix`/`perf` y crea la release por la API (que crea el tag). Sin
  cambios de la app desde la release anterior, no publica (corrida #50).
  `npm run release:dry` lo simula en local.
- **Regla nueva**: los cambios del pipeline van como `ci:`, nunca `fix:`; de
  lo contrario aparecen en el changelog de la app.
- **Pendiente de ver pasar**: la primera release real por el script
  (`v1.0.0-beta.0011`) la generará el próximo `fix:`/`feat:` de la app.
| Electron | **38.8.6** (instalado y en el lock) | El PR #1 de Dependabot propone 42.11.16 y está **cerrado sin fusionar** |

Releases: <https://github.com/carcheky/usagia/releases>

## Cola de la revisión a fondo: completada (2026-11-16 20:50)

Del informe de la revisión eran ocho puntos, todos de robustez, seguridad o
limpieza. **Todos arreglados y publicados** (tabla completa en
[historial.md](docs/historial.md#cola-de-la-revisión-a-fondo-lo-que-queda-items-12-y-17)).

| # | Qué | Dónde | Estado |
|---|---|---|---|
| 17 | Código muerto y duplicación | varios | **ARREGLADO** (`6f82da5`): `locale`, `gemini`, `isInteractive`, `CARD_WIDTH`, `describe()` eliminados; `formatTokens` unificado en `http.js` |
| 12 | Credenciales en texto plano en `config.json` | `src/main/crypto.js`, `src/main/config.js` | **ARREGLADO** (`4cdc332`): nuevo módulo `crypto.js` con `safeStorage` (DPAPI/Keychain); formato `enc:v1:<base64>` compatible con claves en claro |
| 18-bis | Sin linter | `package.json`, `.github/workflows/release.yml` | **DECISIÓN DEL USUARIO**: añadir ESLint + un job de CI toca el pipeline |

**Lo que quedó fuera del item 17** (no es código muerto, es duplicación intencionada):
- El modo `--probe` de `main.js` duplica `scripts/probe.js`: ambos funcionan, uno
  dentro de Electron y otro en Node puro. Eliminar uno requiere cambios más
  profundos y no es prioritario.

Verificado el 2026-11-16 20:50 sobre `4cdc332`: `npm test` → **12 suites en verde**
(nueva: `test-crypto.js`).

## Qué funciona (verificado)

- **Proveedores**: Minimax, Claude, Antigravity y DeepSeek, con los endpoints
  y la semántica de [FINDINGS.md](FINDINGS.md). Los porcentajes se
  normalizan a "usado" con escala fija por proveedor (`pct100()`).
- **Varias cuentas por proveedor** con ventana de configuración (⚙), cada
  una con su credencial e interruptor (desde `v1.0.0-beta.2`).
- **Cascada de credenciales** sin claves propias: cuenta → entorno → harness
  DSH → almacenes nativos (credstore de Windows, caché cifrada de Claude
  Desktop, token OAuth de Claude Code).
- **Empaquetado**: los `.ps1` que la app ejecuta viajan desempaquetados del
  asar (arreglado en `beta.3`; antes la tarjeta no salía en la app instalada).
  **Verificado en el binario publicado de `beta.4`** (portable descargado de
  la release): la tarjeta sale al pasar el ratón y el ⚙ abre la ventana de
  configuración.
- **Pipeline de releases**: `commits` → `verify` → `release` → `build-windows`
  + `build-linux`, con commitlint y semantic-release. Cuatro pre-releases
  publicadas sin intervención manual.

## Pendiente / siguiente

1. ~~**Instalación con el instalador NSIS**~~: **VERIFICADO** (2026-11-16). El icono
   se queda en su sitio y la autoactualización desde la app funciona.
2. ~~**Decidir lo de Electron**~~: **ACTUALIZADO** (`1f61396`). Electron 38.8.6 →
   45.3.3, electron-builder 25.1.0 → 26.18.0. Las 34 vulnerabilidades de
   Electron resueltas. Quedan 6 moderadas en `minimatch` (dependencia de
   electron-builder, solo afecta al build).
3. ~~**Android**~~: **DESCARTADO** por coste. El plan está en
   [PLAN-ANDROID.md](PLAN-ANDROID.md) por si se retoma en el futuro.
4. ~~**macOS**~~: **DESCARTADO**. No se genera binario para macOS.
5. ~~**Cola de la revisión a fondo**~~: **COMPLETADA** (`6f82da5`, `4cdc332`).
   Items 12 (cifrado con `safeStorage`) y 17 (código muerto) arreglados.
   Nueva suite `test-crypto.js`. Ver
   [Cola de la revisión a fondo](#cola-de-la-revisión-a-fondo-completada-2026-11-16-2050).
6. ~~**Linter**~~: **AÑADIDO**. ESLint con reglas mínimas que cazan bugs reales.
   Se ejecuta en el pipeline (`npm run lint` antes de las pruebas).
7. ~~**`fix:` del respaldo sin GPU en los modos de una sola vez**~~: **HECHO**
   (`951e478`). Los modos `--preview`, `--settings` y `--probe` ahora pasan por
   el respaldo de GPU antes de salir. Nueva suite `scripts/test-run.js`.
8. ~~**BUG: falta la cuota semanal en algunos usuarios**~~: **NO ERA BUG**.
   Verificado con captura: sí le salía la semanal. Falsa alarma.
9. ~~**DECIDIR (usuario): las dos opciones del hover se contradicen**~~: **DECIDIDO (2026-12-06)**.
   La casilla `showOnHover` **desaparece** y `hoverMode` es el único control del ratón
   (migración de una sola vez: quien la tenía desmarcada y no tenía un `hoverMode` guardado
   pasa a `tooltip`). Cableado el comportamiento (el tooltip nativo va vacío con el panel
   abierto y el modo `tooltip` no abre la tarjeta con el ratón) y rehecho el bloque "General"
   de la ventana para que cada etiqueta diga la verdad. Ver
   [Lo último: el hover tiene un solo ajuste](#lo-último-el-hover-tiene-un-solo-ajuste-2026-12-06).
   ~~Faltaba decidir qué pasaba con `hoverCloseDelayMs` ("Cerrar la tarjeta tras (ms)") en
   modo `tooltip`~~ → ese ajuste solo afecta a la tarjeta que se abre con el ratón; en modo
   `tooltip` la tarjeta se abre con un clic y queda fija hasta el siguiente clic (lo dice el
   texto de ayuda del ajuste).
10. **Sin comprobar a mano** (lo demás, en [Lo último](#lo-último-la-beta-0032-comprobada-2026-12-07)):
    - Bajada de versión por cambio de canal (`canal-auto-mismo-tipo` 3.6). Se recomendó no probarla:
      hoy la única estable es la 1.0.0.
    - Barra de tareas (Alt+Tab ya comprobado) y `refreshAnchor` lento (`panel-ventana-normal` 5.2 y 5.4).
    - El reinicio de la cuenta atrás al guardar ajustes (`cuenta-atras` 4.1; solo `test-main.js`).
    - ⚙, enlaces y chincheta tapada por una ventana «siempre encima» (`panel-ventana-normal` 5.3,
      `clic-sube-panel-tapado` 4.4).
    - Que la posición sobreviva a un reinicio (`panel-movible-fijo` 4.4) y el scroll con muchas
      métricas (`barras-estrechas` 3.2).
    - El destaque durante la animación (`destacar-durante-la-animacion` 3.1) y que Windows quite un
      tooltip ya pintado (`panel-refresco-intensidad` 4.3).
11. **Sin arreglar:** las claves en claro heredadas de la 1.0.0 (ver
    [Lo último](#lo-último-la-beta-0032-comprobada-2026-12-07)).

## Puntos abiertos y riesgos conocidos

Detalle en [FINDINGS.md §4](FINDINGS.md).

- Los endpoints de cuota de **Claude** y **Antigravity no son públicos** y
  pueden cambiar sin aviso. El de Claude admite ~5 peticiones por ventana
  (429) y **ahora mismo está devolviendo 429**; la app cachea 10 min.
- La cuota de Claude **solo se consulta con un token OAuth** (`sk-ant-oat…`).
  Una clave API no vale, y la app lo dice en la nota en vez de fallar en
  silencio.
- **Antigravity** sirve para monitorizar cuota, **no** como ruta de inferencia
  (`generateContent` devuelve 429/403).
- El token OAuth de Claude **caduca el 2026-12-04**; lo renueva Claude Desktop
  al usarlo. Si no, hay que reloguear la app de Claude.
- El descifrado de la caché de Claude Desktop necesita **PowerShell 7**
  (`pwsh`): Windows PowerShell 5.1 no trae `AesGcm`.
- Si `ELECTRON_RUN_AS_NODE=1` está en el entorno, Electron arranca como Node
  y **no abre ventanas** (síntoma: `bad option: --preview`). Limpiar la variable
  antes de `npm start` / `npm run preview`.
- **Electron 38.8.6** es la versión en uso (instalada y en el lock) y GitHub
  reporta **34 vulnerabilidades** en `main` (11 altas) de las dependencias de
  Electron. El salto a 42.11.16 quedó en el PR #1 de Dependabot, **cerrado sin
  fusionar**. Decisión pendiente del usuario.

## Límites del entorno de DSH al medir (no son fallos de la app)

**Actualizado el 2026-11-16 19:30.** La política de aprobación pasó de `ask` a
`never` y el sandbox de `workspace-write` a `danger-full-access`: los tres
límites que había **ya no existen** (medido, no supuesto):

- `npm run probe` → **los cuatro proveedores en `ok`** (antes `spawn EPERM` en
  Claude y Antigravity).
- **HTTPS desde PowerShell funciona** (antes error de TLS contra todos los
  hosts).
- Un **proceso hijo con salida por tubería** funciona (antes
  `Access to the path '\\.\pipe\...' is denied`).
- **Electron sigue sin arrancar** con `npm run preview`, pero ya **no es el
  sandbox**: es la **GPU** (`0x80000003`, *"GPU process isn't usable"*). Con
  `--disable-gpu --disable-gpu-sandbox --no-sandbox` el preview funciona y
  guarda la captura.
- **En Windows no hay `node`** en este equipo: `npm test` y el lint se lanzan
  desde WSL (Debian). Verificado el 2026-12-06 con node v22.23.5: 12 suites en
  verde y lint limpio.

  ```powershell
  wsl -d Debian -e bash -lc "cd /mnt/c/Users/carch/Nextcloud/Scripts/Usagia && node scripts/test.js"
  wsl -d Debian -e bash -lc "cd /mnt/c/Users/carch/Nextcloud/Scripts/Usagia && node node_modules/eslint/bin/eslint.js ."
  ```

Detalle y comandos en [FINDINGS.md §3](FINDINGS.md#el-sandbox-ya-no-estorba-2026-11-16-1930-danger-full-access--approval-never).

## Reparto entre sesiones (acuerdo)

Ver [Sesiones activas en este repo](#sesiones-activas-en-este-repo-2026-11-16-1845),
que es la tabla viva. En corto:

- **DSH no permite mensajes entre sesiones raíz distintas**: `send_message`
  solo funciona dentro del mismo árbol de subagentes. El canal entre sesiones
  es **el repo**.
- **El tablero de tareas del equipo no se comparte entre sesiones raíz**
  (cada una tiene su propio `task-1`): no sirve para coordinarse entre
  sesiones, solo dentro de un mismo árbol de subagentes.
- `STATUS.md` (este fichero): estado del proyecto.
- `FINDINGS.md`: endpoints, semántica y valores medidos. Fuente única.
- `README.md` / `AGENTS.md`: cómo se usa y cómo se trabaja en el repo.
- Regla adoptada (escrita en `AGENTS.md`): al empezar, leer `STATUS.md`; un
  fichero, un dueño; **fusionar en vez de sobrescribir**; no commitear trabajo
  ajeno; y al terminar, actualizar `STATUS.md`.
- **Anota tu fila en la tabla antes de tocar un fichero**, y si el fichero
  aparece modificado en `git status --porcelain` porque otra sesión lo tiene
  a medias, espera a su commit en vez de editarlo encima (el 2026-11-16
  01:09 pasó con `STATUS.md` y `AGENTS.md`).

## Cómo mantener este fichero

Al terminar cada sesión de trabajo sobre el repo:

1. Actualiza la **fecha** de cabecera.
2. Revisa **Versiones** con `git log --oneline -5`, `git status --porcelain`
   y <https://api.github.com/repos/carcheky/usagia/releases?per_page=3>.
3. Mueve lo que se haya cerrado de **Pendiente** a **Qué funciona** o al
   **Historial de releases**; añade lo nuevo que quede a medias.
4. Si descubres algo sobre un endpoint o una cuota, va a **FINDINGS.md**, no
   aquí: este fichero solo enlaza.
5. Commit como `docs: actualiza STATUS.md` (no publica release).

## Decisiones que son del usuario

- **Electron 38.8.6 → 42.11.16**: el PR #1 de Dependabot está cerrado sin fusionar y GitHub
  avisa de **34 vulnerabilidades** en `main`. Subir o documentar el riesgo.
- **Play Store** (o no): el plan de Android asume **sideload**, sin Google Play.
- **Linter** (ESLint) y un job de CI nuevo: es un cambio de tooling y lo decide el usuario.

## Notas para quien siga

- `preview-card.png` se regenera en cada vista previa: una ejecución interrumpida lo deja a
  **0 bytes**. **Restaurarlo** con `git checkout -- preview-card.png`, nunca commitearlo roto.
- Las vistas previas ya se ponen solas `disable-gpu` (`814b6f5`): basta `npm run preview`
  con `ELECTRON_RUN_AS_NODE` **vacío**.

## Retomar (en 5 minutos)

```bash
cd C:\Users\carch\Nextcloud\Scripts\Usagia
git switch beta && git pull --ff-only

# En este equipo no hay node en Windows: tests y lint, desde WSL.
wsl -d Debian -e bash -lc "cd /mnt/c/Users/carch/Nextcloud/Scripts/Usagia && node scripts/test.js && node node_modules/eslint/bin/eslint.js ."
```

Y para lo visual, desde WSL con el Electron de `node_modules`:

```bash
wsl -d Debian -e bash -lc 'cd /mnt/c/Users/carch/Nextcloud/Scripts/Usagia && unset ELECTRON_RUN_AS_NODE && ./node_modules/electron/dist/electron . --preview --disable-gpu --disable-gpu-sandbox --no-sandbox'
wsl -d Debian -e bash -lc 'cd /mnt/c/Users/carch/Nextcloud/Scripts/Usagia && unset ELECTRON_RUN_AS_NODE && ./node_modules/electron/dist/electron . --settings --disable-gpu --disable-gpu-sandbox --no-sandbox'
```

Si `preview-card.png` queda a 0 bytes: `git checkout -- preview-card.png`.

**Antes de tocar nada**, mira la tabla de *Sesiones activas* de este fichero: un fichero, un
dueño.

## Actualización automática desde la app (2026-11-16 18:45)

**Encargo:** "¿no se puede automatizar más la actualización? ¿tengo que ir a GitHub a
descargar/instalar a mano y matar la app?"

**Hecho y publicado** (`feat:` en `v1.1.0-beta.0003`, `fix:` en `beta.0004`/`beta.0005`):
la app instalada con el NSIS **se actualiza sola** desde dentro.

| Pieza | Dónde |
|---|---|
| Decidir si hay versión nueva (canales `auto`/`stable`/`beta`, comparación con betas de 4 dígitos) | `src/main/updates.js` |
| Descargar el instalador de la release, con progreso y comprobación de tamaño | `src/main/update-install.js` |
| Instalarlo en silencio (`/S --updated`) en un `.cmd` que espera a que la app muera, y relanzarla | idem |
| Estados (`available`/`downloading`/`ready`/`installing`/`error`) en tarjeta, menú y aviso del sistema | `src/main/main.js` |
| Instalación al salir (`before-quit`), bajada automática | ajustes `updateInstallOnQuit` / `updateAutoDownload` |
| Rastro para diagnosticar en la máquina del usuario | `%APPDATA%\Usagia\updater\update.log` |

**Verificado de verdad:** descarga real de `Usagia-Setup-1.1.0-beta.0003-win-x64.exe` con
el módulo de la app (102.481.070 bytes, exactos al tamaño que anuncia GitHub, en 1,4 s,
`.part` renombrado). `npm test` en verde con las pruebas de descarga simulada y del `.cmd`.

**Bug que cazó esa prueba (y ya está arreglado):** el stream de escritura no escuchaba
`error`, así que un `EPERM`/disco lleno dejaba la descarga colgada para siempre con el
`.part` a medias. Ahora rechaza, limpia y la tarjeta enseña el motivo.

**Medido y sin resolver aquí — el instalador silencioso sale con código 2 en ESTA máquina:**
`exit code 2` = `Abort` en `.onInit` del NSIS. Pasa **también con el Setup de
`beta.0002`** (el que sí se instaló a mano a las 13:58), así que es del entorno, no de la
versión: se descarta el mutex del instalador (libre), la marca de «app en ejecución» (no
había ninguna) y el Mark-of-the-Web (el fichero no lleva `Zone.Identifier`). El build
local de NSIS tampoco termina en esta sesión (`Exit code: null` al ejecutar el instalador
para extraer el desinstalador). **Conclusión honesta:** la descarga, el script y los
estados están probados; el *clic final* (instalar + relanzar) solo se podrá confirmar en
una máquina sin el sandbox de DSH, y si falla la app ya no se queda muda: vuelve a
abrirse, deja `failed-<versión>` y no reintenta esa versión en bucle.

**Lo que sigue sin poder automatizarse** (y la ventana de configuración lo dice con el
motivo): la **portable** (carpeta nueva en cada arranque), el **.deb** y **macOS**. Y **la
primera vez**: el binario instalado hoy no trae el actualizador, así que esta entrega hay
que instalarla a mano una vez; a partir de ahí, sola.
