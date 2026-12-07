# Auditoría externa — Usagia — 2026-12-07

> **Para quién:** quien decida qué corregir antes de la próxima estable, y quien vaya a corregirlo.
> **Responde a:** qué debilidades tiene la app en la rama `beta` (commit `acfe076`), con qué gravedad y con qué pruebas.
> **Verificado:** 2026-12-07 · `npm test` y el lint en una copia temporal; reproducciones en Node con un HOME falso y valores ficticios.
> **No cubre:** la app en marcha (no se abrió), Linux/macOS, ni los ajustes del repositorio en GitHub (no se consultaron).
> **Cierre:** las correcciones, con su evidencia de antes y después y lo que queda pendiente, están en
> [auditoria-2026-12-07-cierre.md](auditoria-2026-12-07-cierre.md). Este documento es el informe tal como se entregó.
>
> Aviso: el repo es público y está sincronizado (Nextcloud). Lo que queda pendiente está en el documento de cierre.

| Sección | Qué hay |
|---|---|
| [1](#1-resumen-ejecutivo) | Resumen ejecutivo |
| [2](#2-alcance-y-método) · [3](#3-limitaciones) · [4](#4-criterio-de-severidad) | Alcance, límites y criterio |
| [5](#5-hallazgos-confirmados) · [6](#6-detalle-de-los-hallazgos) | Hallazgos confirmados |
| [7](#7-sospechas-no-confirmadas) · [8](#8-riesgos-aceptados-decisiones-de-producto) | Sospechas y riesgos aceptados |
| [9](#9-observaciones-positivas) · [10](#10-calidad-de-las-pruebas) | Lo que funciona y la calidad de las pruebas |
| [11](#11-artefacto-compilado) · [12](#12-ajustes-y-comportamiento) · [13](#13-cobertura) | Artefacto, ajustes y cobertura |
| [14](#14-fuentes) · [15](#15-reverificación) | Fuentes y reverificación |

## 1. Resumen ejecutivo

- **Veredicto:** apta con reservas para su uso actual (app de bandeja personal en Windows). La base de seguridad
  es buena; las reservas son el cifrado de credenciales, que se romperá al actualizar Electron, y una
  auto-actualización que ejecuta instaladores sin firma.
- **Hallazgos confirmados:** Crítica 0 · Alta 0 · Media 3 · Baja 8 · Informativa 3
- **Sospechas:** 4
- **Riesgos principales:**
  1. Si `safeStorage` falla, o en cuanto se pase a Electron 46, las claves nuevas se guardan **en claro** y las
     cifradas dejan de leerse. El README promete «nunca en texto plano».
  2. La app baja e instala en silencio un `.exe` sin firmar, y solo comprueba su tamaño: quien controle las
     releases del repo controla todos los equipos.
  3. Las protecciones de Electron (sandbox, aislamiento, la guarda del protocolo `app://` y la validación de URL)
     pueden desaparecer en un refactor sin que ninguna prueba se ponga roja.
- **Estado (2026-12-07, tarde):** los 14 corregidos en `beta`, incluidos el watchdog de la app instalada y la integridad
  ASAR (decisiones del usuario). Queda comprobarlo en ejecución: el humo de CI y la beta instalada a mano (ver el cierre).

## 2. Alcance y método

- **App:** Electron 45.3.3 (Node 24), Windows (NSIS y portable); el build de Linux está apagado en CI. Unas
  10 000 líneas propias en `src/` y 17 suites de pruebas. **Sin dependencias en tiempo de ejecución**: las tres
  del `package.json` son de desarrollo.
- **Auditado:** commit `acfe076` (`beta`), 2026-12-07, por Claude Opus 5.5 (OpenCode), que no escribió código
  de este repo. Las búsquedas web las hizo un subagente MiniMax-M3.1-Flash y las comprobé yo (§14).
- **Dentro:** `src/` entero (lo crítico, leído completo; el renderer, por muestreo), los preloads, el IPC, el
  actualizador, el cifrado y las credenciales, el pipeline (`.github/workflows`), las pruebas y el artefacto local.
- **Fuera:** Android (`PLAN-ANDROID.md`), los `.ps1` por dentro (solo cómo se invocan) y los ajustes de GitHub.
- **Límites de confianza:** renderer ↔ main (IPC de 2 preloads, 20 canales), main ↔ red (4 APIs de proveedores +
  la API de GitHub, todo por HTTPS), main ↔ otras apps (cachés de Claude Desktop y Claude Code, el Administrador
  de credenciales, `~/.dsh`), main ↔ procesos (`pwsh`, `powershell`, `claude`, `wscript`, instalador NSIS).
- **Activos:** tokens OAuth y claves API de 4 proveedores; integridad del binario instalado.
- **Ejecutado:** `node scripts/test.js` y `eslint .` en una copia de `%TEMP%` (Node 26.14.0, ESLint 10.15.0),
  17 mutaciones a mano, 4 reproducciones (`repro-*.js`) y la lectura estática del binario de `dist/`.

## 3. Limitaciones

- Sin abrir la app (sin permiso): lo de Electron en ejecución se deduce del código y de arneses en Node.
- El artefacto inspeccionado es el `dist/` local (**1.1.0-beta.0002**, antiguo); los de CI no se bajaron.
- Sin `npm audit`: manda el nombre del proyecto al registro. Como no hay dependencias de ejecución, se revisaron
  a mano los avisos de Electron, electron-builder y ESLint.

## 4. Criterio de severidad

Impacto × probabilidad (matriz de OWASP Risk Rating, extendida aquí a los hallazgos que no son de seguridad).

| Impacto \ Probabilidad | Baja | Media | Alta |
|---|---|---|---|
| **Alto** | Media | Alta | Crítica |
| **Medio** | Baja | Media | Alta |
| **Bajo** | Informativa | Baja | Media |

Impacto **alto**: ejecución de código o exposición o pérdida de credenciales. **Medio**: fallo parcial o
recuperable, o un hueco de endurecimiento con peso. **Bajo**: cosmético o de mantenimiento. Probabilidad
**alta**: pasa con el uso normal. **Media**: hacen falta condiciones concretas. **Baja**: hacen falta
condiciones raras o un compromiso previo.

## 5. Hallazgos confirmados

| ID | Título | Área | Severidad | Esfuerzo | Estado |
|---|---|---|---|---|---|
| AUD-01 | El cifrado cae a texto plano en silencio y depende de la API síncrona que Electron 46 elimina | Seguridad | Media | M | Cerrado |
| AUD-02 | La auto-actualización ejecuta un instalador sin firma que solo se comprueba por tamaño | Seguridad / release | Media | L | Cerrado (riesgo aceptado: SmartScreen) |
| AUD-03 | Las protecciones de Electron no tienen prueba: 7 de 17 mutaciones sobreviven | Pruebas | Media | S | Cerrado |
| AUD-04 | Una credencial que no se puede descifrar se borra al pulsar «Guardar», sin aviso | Fiabilidad | Baja | S | Cerrado |
| AUD-05 | Un intervalo de refresco enorme desborda `setInterval` y refresca sin parar | Fiabilidad | Baja | S | Cerrado |
| AUD-06 | `debug.log` crece sin límite | Fiabilidad | Baja | S | Cerrado |
| AUD-07 | La app instalada no tiene watchdog (`run.js` no se empaqueta) | Fiabilidad / docs | Baja | S | Cerrado (watchdog en la instalada, decisión del usuario) |
| AUD-08 | `FINDINGS.md §5` y `commitlint.yml` describen un comportamiento que ya no existe | Docs | Baja | S | Cerrado |
| AUD-09 | Electron 45.3.3 se queda fuera de la línea parcheada (45.6.1) | Dependencias | Baja | S | Cerrado |
| AUD-10 | Fusibles de Electron por defecto (RunAsNode, NODE_OPTIONS, inspect; sin integridad ASAR) | Endurecimiento | Baja | S | Cerrado (integridad ASAR activa; la confirma el humo de CI) |
| AUD-11 | CI: acciones por etiqueta y `@commitlint/cli@latest` sin fijar | Cadena de suministro | Baja | S | Cerrado |
| AUD-12 | Se empaquetan 4 `.ps1` que nadie usa (uno lee credenciales) | Artefacto | Informativa | S | Cerrado |
| AUD-13 | `ps.js` nunca recurre a `powershell.exe` (el patrón no casa con `ENOENT`) | Código | Informativa | S | Cerrado |
| AUD-14 | Sin `will-navigate`, sin `setWindowOpenHandler` y sin validar el emisor del IPC | Endurecimiento | Informativa | S | Cerrado (falta verlo en ejecución) |

## 6. Detalle de los hallazgos

### AUD-01 · El cifrado cae a texto plano en silencio y depende de la API síncrona que Electron 46 elimina
- **Severidad:** Media (impacto alto: credenciales en claro en disco y las cifradas ilegibles; probabilidad baja
  hoy, pero será segura al subir a Electron 46, y la rama 45 deja de tener soporte el 2027-04-27).
- **Ubicación:** `src/main/crypto.js:22-33`, `:48-59`, `:72-77`; la promesa está en `README.md:98-99`.
- **Qué pasa:** `safeStorage()` exige `isEncryptionAvailable` (síncrona, obsoleta). Si no está, o si falla,
  `encrypt()` devuelve el texto tal cual y `decrypt()` devuelve `null`. Nadie avisa al usuario.
- **Reproducción y evidencia:** `repro-e46.js` (un `safeStorage` con solo la API asíncrona) →
  `isAvailable(): false` · `canario en claro: true` · `una ya cifrada se descifra: null`.
- **Consecuencia:** al actualizar Electron, las claves nuevas quedan en claro en `config.json` y las viejas se
  pierden al primer «Guardar» (encadenado con AUD-04).
- **Corrección:** pasar a `encryptStringAsync`/`decryptStringAsync`. Si no hay cifrado, **no guardar** y
  devolver un error a la ventana. Respetar `shouldReEncrypt`.
- **Verificación:** prueba con ese `safeStorage` falso (hoy falla). Ref.: docs de `safeStorage` (§14).

### AUD-02 · La auto-actualización ejecuta un instalador sin firma que solo se comprueba por tamaño
- **Severidad:** Media (impacto alto: ejecución de código en cada equipo; probabilidad baja: hace falta
  comprometer la cuenta, el token o el pipeline de GitHub).
- **Ubicación:** `src/main/update-install.js:248-252` (única comprobación: el tamaño), `:101-121`;
  `src/main/main.js:319` y `:1460-1465` (`updateAutoDownload` y `updateInstallOnQuit` vienen en `true`).
- **Qué pasa:** se baja el `.exe` de la release y se lanza con `/S` al salir. No se comprueba ni la firma
  Authenticode ni un hash independiente. `Get-AuthenticodeSignature` da `NotSigned` en el instalador.
- **Corrección:** firmar (la documentación de Electron cita, entre otras vías, Azure Artifact Signing) y
  comprobar el editor antes de ejecutar. Sin firma: un manifiesto firmado con una clave que no esté en CI.
- **Nota:** no firmar es una decisión de coste documentada (`docs/migracion-estable.md:125`). Lo que se informa
  es la falta de una salvaguarda alrededor de esa decisión. Si se acepta, que conste como riesgo aceptado.

### AUD-03 · Las protecciones de Electron no tienen prueba: 7 de 17 mutaciones sobreviven
- **Severidad:** Media (impacto medio: si una regresión reabre la superficie, nadie se entera; probabilidad
  media: `main.js` cambió en 29 commits desde el 2026-11-30, y lo editan varias sesiones de agentes).
- **Mutaciones que sobreviven (la suite sigue en verde):**
  - M01 · sin la guarda de ruta de `app://` (`main.js:1189`).
  - M02 · `settings:open` acepta cualquier esquema (`settings.js:291`).
  - M03 · `card:open` acepta cualquier esquema (`main.js:1252`).
  - M12 · la lógica de `run.js` cambia (`test-run.js` prueba **una copia** de la lógica, no `run.js`).
  - M15 y M16 · la ventana de configuración sin `sandbox` / sin `contextIsolation` (`settings.js:80-84`).
  - M17 · el panel sin `sandbox` ni `contextIsolation` (`card.js:55-60`).
- **Corrección:** probar las `webPreferences` de las dos ventanas, el manejador de `app://` con `..`/`%2e%2e`
  y los dos `openExternal` con `file:`/`javascript:`. Que `run.js` exporte su lógica y la prueba la importe.

### AUD-04 · Una credencial que no se puede descifrar se borra al pulsar «Guardar», sin aviso
- **Severidad:** Baja (impacto medio: se pierde la clave; probabilidad baja: DPAPI falla tras restaurar el
  perfil, cambiar de equipo o restablecer la contraseña). Sube a Media en cuanto se dé AUD-01.
- **Ubicación:** `src/main/config.js:122-143` marca `_encrypted`; `src/main/instances.js:130-141` lo descarta;
  `src/renderer/settings.js:243` y `:295` envían el campo vacío.
- **Reproducción:** `repro-cred.js`. **Evidencia:** `la ventana recibe credencial: {}`; `en disco tras
  "Guardar" sin cambios: {}`; resultado: «la credencial cifrada SE HA PERDIDO». El comentario de `config.js:119`
  promete que «la UI sepa que hay algo guardado», y no es así.
- **Corrección:** pasar `_encrypted` a la ventana, avisar y conservar el valor cifrado si el campo llega vacío
  y sin tocar.

### AUD-05 · Un intervalo de refresco enorme desborda `setInterval` y refresca sin parar
- **Severidad:** Baja (impacto medio: peticiones y PowerShell sin parar, con riesgo de bloqueo de los
  proveedores; probabilidad baja: hay que escribir más de 2 147 483 s).
- **Ubicación:** `src/main/settings.js:175-176` (sin tope), `src/main/main.js:1063-1071`,
  `src/renderer/settings.html:43` (`min` sin `max`).
- **Evidencia:** `repro-intervalo.js` → `TimeoutOverflowWarning … Timeout duration was set to 1`; 16 disparos en
  200 ms. **Corrección:** acotar `refreshSeconds`/`fastRefreshSeconds` en `generalPatch` y en `normalize`.

### AUD-06 · `debug.log` crece sin límite
- **Severidad:** Baja (impacto bajo-medio: disco; probabilidad media: el modo debug se activa y se olvida).
- **Ubicación:** `src/main/main.js:123-136` (una línea JSON con todas las cuentas por refresco) y
  `src/main/panel-trace.js:32`. `update.log` sí tiene tope (`update-install.js:55-63`); este no. Corrección:
  el mismo recorte.

### AUD-07 · La app instalada no tiene watchdog
- **Severidad:** Baja (impacto medio: si Electron cae, desaparece el icono hasta reabrir a mano; probabilidad baja).
- **Ubicación:** `package.json` `build.files` no incluye `scripts/run.js`, y `main` es `src/main/main.js`.
  En `src/` no hay `render-process-gone`. `AGENTS.md` y `FINDINGS.md:417` dan el watchdog por hecho.
- **Corrección:** decidir si la app instalada lo necesita (`app.relaunch()`); si no, corregir `AGENTS.md`.

### AUD-08 · La documentación «fuente de verdad» describe un comportamiento que ya no existe
- **Severidad:** Baja (impacto bajo; probabilidad media: las otras sesiones la leen como verdad).
- **Ubicación:** `FINDINGS.md:412-425` (el hover abre la tarjeta, el click-through, el watchdog) frente a
  `src/main/main.js:803` («El hover NO abre el panel») y `:780-781` («ya no hay click-through»).
  `.github/workflows/commitlint.yml:3` dice que «los agentes comitean directamente a `main`», que contradice `AGENTS.md`.

### AUD-09 · Electron 45.3.3 se queda fuera de la línea parcheada
- **Severidad:** Baja (impacto medio; probabilidad baja: los renderers solo cargan contenido local con una CSP
  estricta). Electron solo parchea el último *minor*. La 45.6.1 (2026-12-03) trae «Backported fixes from upstream
  ANGLE, Chromium, Dawn, dxc, leveldb, Skia and V8». No hay ningún GHSA de Electron abierto contra 45.3.3.
  Tampoco hay Dependabot. **Corrección:** subir a 45.6.x y automatizar las subidas de parche.

### AUD-10 · Fusibles de Electron por defecto
- **Severidad:** Baja (impacto medio; probabilidad baja: requiere código ya en marcha con el mismo usuario).
- **Evidencia:** lectura del centinela en `dist/win-unpacked/Usagia.exe`: `RunAsNode ON`,
  `EnableNodeOptionsEnvironmentVariable ON`, `EnableNodeCliInspectArguments ON`,
  `EnableEmbeddedAsarIntegrityValidation OFF` y `OnlyLoadAppFromAsar OFF`. `package.json` no tiene
  `electronFuses`. La app no usa `fork` ni `utilityProcess`, así que apagar `RunAsNode` no la rompe.

### AUD-11 · CI: acciones por etiqueta y herramienta sin fijar
- **Severidad:** Baja (impacto medio; probabilidad baja). `uses: actions/checkout@v7` y `actions/setup-node@v7`
  (`release.yml:30,34,98,100,156,160,182,186`). `npx --yes @commitlint/cli@latest` (`release.yml:87`,
  `commitlint.yml:34`). La guía de GitHub recomienda fijar por SHA completo. Endurecimiento extra: poner
  `persist-credentials: false` en los jobs con `contents: write` que ejecutan `npm ci`.

### AUD-12, AUD-13 y AUD-14 · Informativas
- **AUD-12:** `scripts/*.ps1` entra entero en el paquete. `Get-AntigravityQuota.ps1`, `get-deepseek-balance.ps1`,
  `list-tray-buttons.ps1` y `read-antigravity-cred.ps1` no los usa ningún `.js`.
- **AUD-13:** `src/main/local/ps.js:39`. El `ENOENT` de Node dice `spawn pwsh.exe ENOENT` (comprobado), que no
  casa con `/no se encuentra|not recognized|not found/`. Sin PowerShell 7, la nota de Claude muestra ese texto
  crudo en vez de «hace falta PowerShell 7» (`README.md:167`).
- **AUD-14:** ninguna ventana limita la navegación ni las ventanas nuevas, y los 20 canales IPC no miran
  `event.senderFrame`. Lo mitigan el contenido local, la CSP `default-src 'none'`, `sandbox` y que no se use
  `innerHTML`.

## 7. Sospechas (no confirmadas)

| ID | Sospecha | Severidad provisional | Ubicación | Qué la confirmaría |
|---|---|---|---|---|
| SOS-01 | Si el renderer del panel se cae, el panel se queda en blanco hasta reiniciar | Baja | `src/main/card.js` (sin `render-process-gone`) | Matar el proceso del renderer con la app en marcha |
| SOS-02 | Un corte a mitad de `config.json` arranca con los valores por defecto (sin cuentas) hasta restaurar la copia a mano | Baja | `src/main/config.js:298` (escritura no atómica) | Fallo inyectado entre `open` y `write` |
| SOS-03 | La tarjeta y la configuración no cumplen WCAG 2.2 AA (foco, contraste) | Sin calificar | `src/renderer/*` | Pasada con teclado y lector de pantalla |
| SOS-04 | `actions/checkout@v7` deja el token accesible a los scripts de `npm ci` | Baja | `release.yml:182` | La documentación de v7 o una ejecución de prueba |

## 8. Riesgos aceptados (decisiones de producto)

No se informan como defectos; se mencionan una vez. Leer las cachés de otras apps: la de Claude Desktop
(DPAPI + AES-GCM), `~/.dsh` y el Administrador de credenciales. Sacar el cliente OAuth del binario de
Antigravity y presentarse como `antigravity/2.32.1`: riesgo de condiciones de uso del proveedor. Binarios sin
firma (ver AUD-02). Bajar de versión al cambiar de canal. Mostrar la clave descifrada en la ventana de
configuración.

## 9. Observaciones positivas

- Las dos ventanas: `contextIsolation`, `sandbox`, sin `nodeIntegration`, CSP estricta y nada de `innerHTML`.
  La guarda de `app://` exige `root + path.sep`. Los preloads no exponen `ipcRenderer` en crudo.
- Procesos siempre con `execFile`, sin shell; endpoints siempre por HTTPS; cachés por cuenta (M11 detectada).
- La batería caza las roturas del tamaño de descarga, los borradores, el portable, el fallo del instalador, la
  copia de `config.json` ilegible, los ids duplicados y la clave API de Claude (M04-M11, M13, M14).
- El pipeline encadena `commits → verify → release → build`. Además, `upload-assets.js` se niega a crear una release.
- No hay secretos en las 249 revisiones del historial. La única coincidencia, `GOCSPX-…` en `test-parsers.js`,
  es ficticia (8 caracteres distintos).
- Las pruebas no tocan el HOME real (`fakeHome`) y el lint sale limpio.

## 10. Calidad de las pruebas

- 17 suites, 545 comprobaciones, 0 fallos y 0 omitidas, en ~4 s. `test-probe-clean-env.js` queda fuera a propósito.
- 17 mutaciones: 10 detectadas y 7 supervivientes (AUD-03).
- **Nunca se prueba de verdad:** `safeStorage` real (solo en Node puro: así se escapó AUD-01), `net.request` de
  Electron, los `.ps1`, el instalador NSIS y `run.js`.
- **Aviso del entorno:** con `node_modules/electron/dist` ausente, `require('electron')` **descarga** Electron
  (`node_modules/electron/index.js`). En CI no pasa (`npm ci`), pero una suite podría tirar de red en una copia
  sin el binario.

## 11. Artefacto compilado

`dist/win-unpacked` (1.1.0-beta.0002, compilación local antigua, **no** la de `acfe076`): 55 ficheros en
`app.asar`, sin mapas de código, pruebas ni secretos. 7 `.ps1` desempaquetados. `app-update.yml` es un resto de
electron-builder que la app no usa. El instalador y el `.exe` dan `NotSigned`. Los fusibles están en AUD-10.

## 12. Ajustes y comportamiento

| Ajuste | Se guarda | Se lee | Efecto | Probado | Nota |
|---|---|---|---|---|---|
| `refreshSeconds` / `fastRefreshSeconds` | Sí | Sí | Sí | Sí | Sin tope superior (AUD-05) |
| `debug` | Sí | Sí | Sí | Parcial | El log no tiene tope (AUD-06) |
| `updateCheck` / `updateChannel` | Sí | Sí | Sí | Sí | — |
| `updateAutoDownload` | Sí | Sí | Sí | Sí | El cambio de canal descarga igual (documentado) |
| `updateInstallOnQuit` | Sí | Sí | Sí | Sí | — |
| `pinned` / `panelPosition` | Sí | Sí | Sí | Sí | — |
| Credencial de una cuenta | Sí, cifrada | Sí | Sí | Sí | Se pierde si no se descifra (AUD-04); en claro si falla el cifrado (AUD-01) |
| Promesa «nunca en texto plano» | — | — | No | No | AUD-01 |
| Migración desde v1.0.0 | Sí | Sí | Sí | Sí | Fixtures reales |

## 13. Cobertura

| Área | Resultado | Nota |
|---|---|---|
| Lista de seguridad de Electron (20 puntos) | Pasa con excepciones | Fallan el 13, el 14 y el 17 (AUD-14) y el 16 (AUD-09); el 19 en AUD-10 |
| Inyección de comandos / rutas | Pasa | `execFile` sin shell; las rutas del `.cmd` salen de la app; el nombre del asset pasa por `basename` |
| Secretos en fuente e historial | Pasa | — |
| Secretos en reposo | Falla | AUD-01 y AUD-04 |
| TLS | Pasa | Todo por `https:` |
| Actualización | Falla | AUD-02 |
| Pruebas | Falla | AUD-03 |
| Cadena de suministro / CI | Falla (leve) | AUD-11 y SOS-04 |
| Fiabilidad y recursos | Falla (leve) | AUD-05, AUD-06, AUD-07 |
| Accesibilidad | No verificado | Hace falta la app en marcha |
| Rendimiento real | No verificado | Hace falta la app en marcha |
| Licencia / SECURITY.md | Pasa / Falla | Hay `LICENSE` (MIT); falta un canal de avisos de seguridad |

## 14. Fuentes

Consultadas el 2026-12-07. Las marcadas con ✔ las abrí yo; el resto las trajo el subagente y las doy por buenas
solo en lo que se cita.

- ✔ https://www.electronjs.org/docs/latest/api/safe-storage — la API síncrona es obsoleta y se elimina en 46.
- ✔ https://registry.npmjs.org/electron/45-x-y — la última de la rama es 45.6.1.
- ✔ https://api.github.com/repos/electron/electron/releases/tags/v45.6.1 — backports de Chromium y V8.
- https://releases.electronjs.org/schedule — fin de soporte de la 45: 2027-04-27.
- https://github.com/electron/electron/blob/main/docs/tutorial/electron-timelines.md — solo se parchea el último minor.
- https://github.com/electron/electron/security/advisories — ninguno abierto contra 45.3.3.
- https://github.com/electron-userland/electron-builder/security/advisories — ninguno afecta a 26.18.1.
- https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions
- https://www.electronjs.org/docs/latest/tutorial/security y https://www.electronjs.org/docs/latest/tutorial/fuses
- Sin confirmar: el comportamiento de `persist-credentials` en `actions/checkout@v7` (SOS-04).

## 15. Reverificación

Por ID, con el commit, la prueba que falló antes y la evidencia de después: [cierre](auditoria-2026-12-07-cierre.md).
