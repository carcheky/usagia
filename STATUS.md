# Estado de Usagia

> **Última actualización:** 2026-12-14 (Europe/Madrid), tras entrar S1, S3, S6, S8a, S9 y S11 en `beta`.
> Foto del proyecto *ahora mismo*: qué hay publicado, qué está a medias y qué toca después. La actualiza la sesión que trabaja en el repo (ver [Cómo mantener este fichero](#cómo-mantener-este-fichero)).
> Semántica de los endpoints: [FINDINGS.md](FINDINGS.md). Ramas, releases y reparto entre sesiones: [AGENTS.md](AGENTS.md). Método de documentación: [docs/README.md](docs/README.md).
> El **historial cerrado** (las secciones «Lo último» anteriores a la v1.1.0, las sesiones caducadas y la cola de la revisión a fondo) está en [docs/historial.md](docs/historial.md#status-archivado-2026-12-12).


<!-- índice-de-secciones: generado con `node scripts/docs-metrics.js --index <fichero>` -->
| Sección | Línea |
|---|---|
| Lo último: ideas y hallazgos pendientes de viabilidad (2026-12-12) | 24 |
| Lo último: la estable v1.1.0 está publicada (2026-12-08) | 94 |
| Sesiones activas | 130 |
| Versiones | 137 |
| Pendiente / siguiente | 151 |
| Puntos abiertos y riesgos conocidos | 175 |
| Cómo mantener este fichero | 204 |
| Decisiones que son del usuario | 217 |
| Notas para quien siga | 222 |
| Retomar (en 5 minutos) | 229 |
<!-- fin-índice -->

## Lo último: ideas y hallazgos pendientes de viabilidad (2026-12-12)

Ronda de lectura (solo lectura, sin tocar código): `npm test` con 17 suites en verde y
lint limpio. **Nada de esto está decidido**: es la lista para decidir con calma. El
detalle (riesgos, evidencia y pruebas en rojo propuestas) está en
[docs/ideas-y-hallazgos-2026-12-12.md](docs/ideas-y-hallazgos-2026-12-12.md).

### Ideas (viabilidad revisada el 2026-12-14)

Veredicto y esfuerzo real, endpoints de S4 por proveedor y MVP de S1 en
[docs/viabilidad-ideas-2026-12-14.md](docs/viabilidad-ideas-2026-12-14.md) (revisión de
solo lectura: no se llamó a ningún endpoint).

| id | Idea | Esfuerzo | Viabilidad | Riesgos / dependencias |
|---|---|---|---|---|
| S1 | **Hecho** (`e0ea551`; casillas comprobadas a mano, notificación real sin probar): avisos de umbral y de reposición (notificación nativa) | S–M | Viable con cambios · M | Estado por `instance.id`, histéresis, no avisar al arrancar con cuota baja, límite de frecuencia. Hoy solo hay una `Notification`, la de actualización (`main.js:614`), que excluye Linux (`:617`) |
| S2 | Predicción de agotamiento («te quedas sin cuota antes del reinicio») | M | Dudosa · L (depende de S3) | Muestra mínima, suavizado y detectar reinicios de ventana; **depende de S3**. Hoy el %/h es del renderer contra una base en memoria |
| S3 | **Hecho, sin gráfica** (`72eabf7`; comprobado a mano: crea el fichero sin claves y borra con confirmación): historial local de consumo en JSONL, con poda de 30–90 días y sparkline | M | Viable con cambios · M | Privacidad: el README promete «todo se queda en tu equipo» (documentar + botón de borrar); tamaño con refresco de 30 s; `max-height` de la tarjeta; reutilizar la escritura atómica (M-2) |
| S4 | Nuevos proveedores: OpenRouter, GitHub Copilot, OpenAI/Codex, Z.ai/GLM y Kimi | M cada uno | Viable con cambios · M cada uno | Endpoints **sin medir**: hay que medirlos con GET reales antes; cachear por `ctx.instance.id`; escalar con `pct100()`; documentar en `FINDINGS.md`. Google AI Studio descartado (FINDINGS §4.6) |
| S5 | Exportar CSV/JSON y «Copiar resumen» en el menú del icono | S | Copiar resumen viable · S; exportar depende de S3 · M | Depende de S3; `summary.js` |
| S6 | **Hecho** (`fdb5830`; activar y desactivar comprobados a mano, portable sin probar): iniciar con el sistema (`setLoginItemSettings`) | S | Viable con cambios · S (Windows) | El AppImage cambia de ruta; el portable de Windows no debe registrarse; por defecto desactivado |
| S7 | Umbrales y política de color configurables (`THRESHOLDS` 20 %/50 % de `availability.js`) | S | Viable con cambios · S–M, valor bajo | Más superficie de pruebas; mantener la migración de `config.json` |
| S8 | **Hecho solo el aria** (`6796ba9`; atajo global pendiente): atajo global de teclado y accesibilidad (`aria-progressbar`, foco en el pie, color no única señal) | S–M | aria viable · S; atajo dudoso · M | Choque de atajos; el foco real y el lector de pantalla solo se ven con la app en marcha |
| S9 | **Hecho** (`51faa83`, al reanudar/desbloquear; sin botón de pausar): sondeo adaptativo (`powerMonitor`) y botón de pausar | S | Viable con cambios · S, valor bajo | No dejar datos obsoletos al abrir el panel |
| S10 | Vista compacta y ocultar cuentas del panel | S | Compacta viable · S–M; ocultar no | Mantener el orden único (panel, tooltip, menú) |
| S11 | **Hecho** (`cbfee88`; informe sin secretos comprobado a mano): botón «Copiar informe de errores» con credenciales redactadas | S | Viable · S–M | La redacción debe tener prueba (`sk-…`, `ya29…`) |
| S12 | Paridad en Linux (notificaciones y hover) | M | Descartar de momento · L | Necesita máquina Linux real; ver también M-5 |

### Orden recomendado

1. **Calidad antes que features**: A-1 y M-2 primero (cortos, afectan a datos y a la
   caché), luego M-1 y M-3, y después la documentación (M-5, B-10, B-11).
2. **Features** (revisión del 2026-12-14): S11, S1, S6 (Windows), S8a (aria) y S9
   (`resume`), S3 y luego la exportación de S5, S4 (OpenRouter, Moonshot, luego Z.ai),
   S7 / S10 compacta / «Copiar resumen», y S2 solo si S3 da datos.
3. **Las tres que no se recomiendan**: S12, S2 y S4-Codex. Cada proveedor de S4 exige medir
   sus endpoints primero.

### Hallazgos de calidad

`[V]` verificado · `[S]` sospechado. El detalle de cada uno está en
[docs/ideas-y-hallazgos-2026-12-12.md §3](docs/ideas-y-hallazgos-2026-12-12.md#3-hallazgos-de-calidad).

| id | Gravedad | Fichero:línea | Arreglo en una frase |
|---|---|---|---|
| A-1 | alta | `settings.js:245-246` + `providers/claude.js:57-59` | **Resuelto** (`52e4d2c`): «Probar» de Claude usa `id: 'test'` y el proveedor cachea por `instance.id`: id único por llamada (o `noCache`) |
| M-1 | media | `main.js:1419`, `:177`, `:147` | **Resuelto** (`c99fb0a`): Guardar con un refresco en curso lo reutiliza, y además lee la config vieja: `refreshQueued` y relanzar en el `finally` |
| M-2 | alta | `config.js:359` | **Resuelto** (`c264a26`): `config.json` se escribe sin escritura atómica: `.tmp` + `renameSync`, y avisar si el JSON ilegible |
| M-3 | alta | `main.js:1548-1555`, `watchdog.js:184-185` | **Resuelto** (`2d8dbcb`): Un fallo al arrancar deja el proceso vivo e invisible con el bloqueo de instancia: `try/catch` + `crashLog.note` + `app.exit(1)` |
| M-4 | media | `update-install.js:196-296`, `main.js:441` | **Resuelto** (`59e4676`): La descarga del actualizador no tiene tiempo de espera: temporizador de inactividad de 60 s con `abort` |
| M-5 | media | `README.md:25`, `:123` · `release.yml:284` | **Resuelto** (`55fcbc5`): README y AGENTS dicen «sin binario publicado (decisión del 2026-12-06)» |
| B-1 | baja | `update-install.js:391-392` | **Resuelto** (`a35f2c7`): `renameSync` cruza sistemas de ficheros (EXDEV): copiar + desenlazar |
| B-2 | baja | `release.yml:276`, `updates.js:264` | **Resuelto** (`2834555`): Se puede ver la release lista antes de subir `checksums.txt`/`.sig` |
| B-3 | baja | `watchdog.js:156-158` | **Resuelto** (`5267c8a`): Tras el tope de relanzamientos sigue el `uncaughtException`: registrar y salir limpio |
| B-4 | baja | `card.js:404` | **Resuelto** (`b4c5941`): `startDrag` no valida `Number.isFinite`; una excepción en un manejador IPC acaba en relanzamiento |
| B-5 | baja | `watchdog.js:69-71` | **Resuelto** (`d90de7d`): con los renderers caídos y el watchdog rendido, el tooltip de la bandeja avisa y ofrece «Reiniciar Usagia» |
| B-6 | baja | `watchdog.js:107` vs `:153` | **Resuelto** (`0d4b664`): El guardián relanza con `--relanzada` y pierde los argumentos |
| B-7 | baja | `update-install.js:380` | **Resuelto** (`be4acda`): `installWindows` deja `usagia-update-<ts>.cmd` en `%TEMP%` |
| B-8 | baja | `update-install.js:124` | **Resuelto** (`1e983c4`): Un fallo transitorio deja `failed-<versión>`; ahora caduca a las 24 h y se reintenta |
| B-9 | baja | `local/claude-cli.js:46` | **Resuelto** (`908c29a`): `execFile('claude')` no resuelve `claude.cmd` en Windows |
| B-10 | baja | `AGENTS.md` | **Resuelto** (`55fcbc5`): la suite `test-upload-assets.js` ya está en la tabla |
| B-11 | baja | `providers/antigravity.js:89` | **Resuelto** (`55fcbc5`): `AGENTS.md` admite la caché por `refresh_token` de Antigravity |

También corregido (`ee41b34`): `node scripts/docs-metrics.js` fallaba por secciones que ya no viven en el README; ahora apunta a `docs/` y lo cubre `test-docs.js`.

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
  El detalle y los comandos, en [releases.md § Publicar la estable](docs/releases.md#publicar-la-estable-el-job-commits-mira-el-rango-entero-del-push)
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

## Sesiones activas

Ninguna registrada; **añade tu fila al empezar** (un fichero, un dueño: ver [AGENTS.md](AGENTS.md)). Las filas de las sesiones del 2026-11-16 caducaron: están en [docs/historial.md](docs/historial.md#sesiones-activas-en-este-repo-2026-11-16-1845).

| Sesión | Estado | Ficheros reservados |
|---|---|---|

## Versiones

| Qué | Valor | Nota |
|---|---|---|
| Última release publicada | **v1.2.0-beta.0001** (en `71f8630`) | Pre-release de `beta` con S1, S3, S6, S8a, S9 y S11; pipeline en verde (run 136) |
| Última release estable | **v1.1.0** (2026-12-08 17:31, `48a53b5`) | La segunda: 77 cambios sobre la `v1.0.0`. Con el panel como ventana normal, el watchdog, la integridad ASAR y el actualizador firmado |
| Rama de trabajo `beta` | `71f8630` + el `docs:` de la ronda de pruebas | Con S1, S3, S6, S8a, S9, S11, la migración de claves que borra la copia en claro y B-5 (`d90de7d`) |
| Rama `main` | `a2b6024` | Recibe `beta` por fast-forward. Publicó la `v1.0.0` |
| Rama por defecto en GitHub | `main` | Dependabot abre sus PR contra `main`, pero el PR #1 se creó contra `beta` |
| `package.json` | `0.0.0` | Correcto: la versión la pone `scripts/release.js` |
| Electron | **45.6.1** en `beta` (`package.json` `^45.6.1`, commit `abc35f9`) | `main` sigue en la 38.8.6 |

Releases: <https://github.com/carcheky/usagia/releases>

## Pendiente / siguiente

Los items 1-9 (todos cerrados) están archivados en [docs/historial.md](docs/historial.md#pendiente--siguiente-items-1-9-cerrados).

10. **Sin comprobar a mano** (lo demás, en [Lo último](docs/historial.md#lo-último-la-beta-0032-comprobada-2026-12-07)):
    - Bajada de versión por cambio de canal (`canal-auto-mismo-tipo` 3.6). Se recomendó no probarla:
      hoy la única estable es la 1.0.0.
    - ⚙, enlaces y chincheta tapada por una ventana «siempre encima» (M-20).
    - El scroll con muchas métricas (M-22).
    - Que Windows quite un tooltip ya pintado (M-24).
    - Avisos de cuota con cuota real baja y la reposición (M-04, M-05, M-06) y el portable (AUMID, M-06).
    - Iniciar con Windows desde el portable (M-09).
    - Desactivar el historial y que deje de crecer (M-13).
    - Narrador (M-15) y refresco tras suspender o desbloquear (M-16).
    - Tooltip B-5 y «Reiniciar Usagia» (M-17; solo si el panel cae).

    **Comprobado a mano el 2026-12-14** con la v1.2.0-beta.0001 (ninguno falló): barra de tareas y
    `refreshAnchor` (M-18), reinicio de la cuenta atrás al guardar (M-19), posición tras reiniciar
    (M-21), destaque durante la animación (M-23), y de las features nuevas M-01, M-02, M-03, M-07,
    M-08, M-10, M-11, M-12 y M-14. Resultado completo en
    [docs/pruebas-manuales-2026-12-14.md](docs/pruebas-manuales-2026-12-14.md#resultado).
11. ~~Claves en claro heredadas de la 1.0.0~~ **Resuelto** (`256b70c`): se cifran al arrancar; la copia
    `config.pre-cifrado-<fecha>.json` se borra sola si descifra igual (`cfb81d4`), si no se conserva y consta en `crash.log`.

## Puntos abiertos y riesgos conocidos

Detalle en [FINDINGS.md §4](FINDINGS.md).

- Los endpoints de cuota de **Claude** y **Antigravity no son públicos** y
  pueden cambiar sin aviso. El de Claude admite ~5 peticiones por ventana
  (429) y llegó a devolver 429 (2026-12-06); la app cachea 10 min.
- La cuota de Claude **solo se consulta con un token OAuth** (`sk-ant-oat…`).
  Una clave API no vale, y la app lo dice en la nota en vez de fallar en
  silencio.
- **Antigravity** sirve para monitorizar cuota, **no** como ruta de inferencia
  (`generateContent` devuelve 429/403).
- El token OAuth de Claude caduca y lo renueva Claude Desktop al usarlo; si no,
  hay que reloguear la app de Claude.
- El descifrado de la caché de Claude Desktop necesita **PowerShell 7**
  (`pwsh`): Windows PowerShell 5.1 no trae `AesGcm`.
- Si `ELECTRON_RUN_AS_NODE=1` está en el entorno, Electron arranca como Node
  y **no abre ventanas** (síntoma: `bad option: --preview`). Limpiar la variable
  antes de `npm start` / `npm run preview`.
- **Electron 45.6.1** es la versión de `beta` (`abc35f9`). Las **34 vulnerabilidades** (11
  altas) que avisa GitHub son de `main`, que sigue en la 38.8.6.
- **Sin verificar** (hallazgos de calidad resueltos el 2026-12-14, solo con pruebas
  unitarias): el guardián real con Start-Process/wscript (B-6); el borrado del .cmd
  de actualización en un Windows real (B-7); la ruta EXDEV con un montaje real (B-1); el
  flujo de claude.cmd con la CLI real (B-9). Y una suite de 
pm test falló **una** vez
  de unas 40 ejecuciones justo tras integrar; no se ha reproducido en 25 pasadas
  (sospecha, sin confirmar: dos sesiones corriendo la suite a la vez).
- **Sin verificar** (features del 2026-12-14): la notificación real de Windows (S1) y el portable/AUMID; la casilla *Iniciar con Windows* y el arranque, sin ver en la app real.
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

- **Play Store**: decisión del usuario 2026-12-14: **sideload, sin Google Play** (coincide
  con [PLAN-ANDROID.md](PLAN-ANDROID.md)).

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

