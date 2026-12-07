# Cierre de la auditoría del 2026-12-07

> **Para quién:** quien publique la siguiente versión, quien retome un pendiente de la auditoría o quien custodie la clave de firma.
> **Responde a:** qué se corrigió de [la auditoría](auditoria-2026-12-07.md), con qué commit y con qué evidencia de antes y después, y qué queda pendiente y por qué.
> **Verificado:** 2026-12-07 · las 17 suites en verde, ESLint sin errores, mutaciones repetidas y un binario de Windows compilado en una copia temporal (sin ejecutarlo).
> **No cubre:** la app en marcha. No se abrió ninguna ventana; lo que solo se ve ejecutando la app está en [§3](#3-pendiente).

| Sección | Qué hay |
|---|---|
| [1](#1-qué-hay-que-hacer-antes-de-subir-beta) | Lo que tiene que hacer el usuario antes del `push` |
| [2](#2-estado-por-hallazgo) | Estado y evidencia por ID |
| [3](#3-pendiente) | Lo que queda pendiente y por qué |
| [4](#4-la-clave-de-firma-de-las-actualizaciones) | La clave de firma: custodia y rotación |
| [5](#5-cómo-se-trabajó) | Método y comprobaciones finales |
| [6](#6-decisiones-del-usuario-watchdog-e-integridad-asar) | Watchdog de la app instalada e integridad ASAR: diseño, límites y qué comprobar a mano |
| [7](#7-cambio-de-canal-a-una-versión-sin-firmar-fallo-real-commit-9e9c7b1) | Cambio de canal a una versión sin firmar: el fallo, la corrección y el aviso para el guion de pruebas |

## 1. Qué hay que hacer antes de subir `beta`

1. **Crear el secreto `UPDATE_SIGNING_KEY`** en GitHub (*Settings → Secrets and variables → Actions*), con
   el contenido del PEM privado que se generó en esta sesión (ruta en §4). **Sin él, el job
   `build-windows` falla** en el paso «Firmar el manifiesto de la release»: la release se crea, pero sin
   binarios, y ninguna app la ofrece.
2. Guardar ese PEM en un sitio seguro y **borrar la copia temporal** (§4).
3. Después del `push`, instalar la beta a mano una vez y hacer las comprobaciones en ejecución de §3.

## 2. Estado por hallazgo

Todas las correcciones van en `beta`, un commit por hallazgo. En cada una, la prueba se escribió antes y se vio
fallar por la razón correcta.

| ID | Commit(s) | Antes (prueba o reproducción en rojo) | Después | Estado |
|---|---|---|---|---|
| AUD-01 | `fbaf84c` | `repro-e46.js` (Electron 46 simulado, ruta real de «Guardar»): `cifrada en disco: false · canario en claro: true`. `test-crypto`: 3 en rojo (se guardaba en claro; no había API asíncrona) | Mismo script: `cifrada en disco: true · canario en claro: false · se lee de vuelta: true`. Sin cifrado, «Guardar» falla con el motivo (`test-crypto`) | **Cerrado** |
| AUD-02 | `b5f67a9`, `329a721` | La nueva prueba de `test-main` contra el código de `acfe076`: «fase downloading» (se bajaba sin comprobar nada). 4 + 4 pruebas en rojo en `test-updates` y `test-main` | Sin manifiesto, sin firma, con firma de otra clave, de otra versión o con un hash que no cuadra: **no se instala** y se dice por qué. Ida y vuelta con la clave real: la firma casa con la pública fijada | **Cerrado** (ver §3: SmartScreen) |
| AUD-03 | `5311721` | 7 de 17 mutaciones sobrevivían (M01-M03, M12, M15-M17) | Las 7 las detectan `test-main`, `test-card-window` y `test-run`. `test-run` importa `run.js` de verdad | **Cerrado** |
| AUD-04 | `b8e55bc` | `repro-cred.js`: `en disco tras "Guardar" sin cambios: {}` (se perdía). `test-crypto`: 2 en rojo | La ventana avisa (`credentialUnreadable` y la nota de la cuenta); el campo vacío conserva la clave cifrada; una clave nueva la sustituye | **Cerrado** |
| AUD-05 | `9461baf` | `repro-intervalo.js`: `TimeoutOverflowWarning`, 16 refrescos en 200 ms. 3 pruebas en rojo | Mismo script: `refreshSeconds = 86400`, 0 refrescos en 200 ms. Tope de 1 día en la ventana, en `config.json` y en el temporizador | **Cerrado** |
| AUD-06 | `1c631d7` | `test-main`: «debug.log mide 1048640» y sigue creciendo | Rota a `debug.log.1` al pasar de 1 MiB; como mucho, dos ficheros | **Cerrado** |
| AUD-07 | `2870ff9`, `c204e1a` | `test-card-window`: «sin render-process-gone». Con la decisión del usuario, `test-local` (16 pruebas) y `test-main` (3) en rojo: `watchdog.js` no existía | **Watchdog en la app instalada** (§6): la ventana cuyo renderer se cae se recarga; si el proceso principal falla o muere, la app se relanza; tope de 3 relanzamientos en 15 min; cerrar a propósito no relanza; todo va a `crash.log` con el motivo y el intento | **Cerrado** (falta verlo en la beta, §3) |
| AUD-08 | `e798a90` | Comprobación repetible (`Select-String` con las cuatro frases falsas): 4 coincidencias | 0 coincidencias; `FINDINGS.md §5` describe el hover, el clic, la chincheta y el watchdog de hoy | **Cerrado** |
| AUD-09 | `abc35f9` | `test-package`: «package-lock.json fija Electron 45.3.3»; falta `dependabot.yml` | Electron 45.6.1 (en el lockfile solo cambia Electron); las 17 suites en verde con él; Dependabot semanal contra `beta` | **Cerrado** |
| AUD-10 | `7c41924`, `0cc3ceb` | `scripts/check-fuses.js` sobre el binario `beta.0002`: 6 fusibles mal (`RunAsNode ON`… `EnableEmbeddedAsarIntegrityValidation OFF`), salida 1. 4 pruebas en rojo (configuración, comprobador, `--smoke` y job `verify`) | Binario compilado en la copia: los 6 como pide `package.json`, **integridad ASAR ON**, `check-fuses` sale con 0, y el `.exe` lleva incrustado el SHA-256 exacto de la cabecera de su `app.asar` (`add77669…`). `verify` empaqueta, comprueba los fusibles y **arranca** `Usagia.exe --smoke` antes de crear la release | **Cerrado** (el humo de CI lo confirma al subir; §3) |
| AUD-11 | `f2e3f41` | `test-release`: «actions/checkout@v7 no va fijada por SHA» | `checkout@3d3c42e…` (v7.0.1) y `setup-node@8fccf15…` (v7.2.0), con los SHA sacados de la API de GitHub; `@commitlint/cli@21.3.0`; `persist-credentials: false` en todos los checkouts; los YAML se siguen analizando bien | **Cerrado** |
| AUD-12 | `334f728` | `test-package`: el paquete llevaba 8 `.ps1` (4 sin uso, uno de ellos lee credenciales) | Lista explícita. En el binario compilado solo van `cred-read`, `find-tray-icon`, `get-claude-usage` y `panel-covered` | **Cerrado** |
| AUD-13 | `45af261` | `test-local`: 2 en rojo (`ENOENT` cortaba la búsqueda; el mensaje era `spawn pwsh.exe ENOENT`) | `ENOENT` prueba el siguiente shell. El script de Claude Desktop solo usa `pwsh` y, si falta, dice «no se encontró PowerShell 7 (pwsh)» | **Cerrado** |
| AUD-14 | `7260b51` | `test-card-window` y `test-main`: 4 en rojo (sin `will-navigate`; `settings:get` respondía a cualquier emisor) | Las dos ventanas: `will-navigate` bloqueado y `setWindowOpenHandler` → `deny`. Los 20 canales IPC solo atienden a `app://bundle` (con `new URL()`); `settings:get` ya no da las claves a otro emisor | **Cerrado en pruebas**; falta verlo en ejecución (§3) |

Además, `210e8b1` enlazó el informe en el índice.

**De paso (AUD-02):** al ejecutar `readSignature` de verdad se vio que Windows PowerShell 5.1, lanzado desde
PowerShell 7, hereda su `PSModulePath` y no carga `Get-AuthenticodeSignature`. Se arregló quitando esa
variable al proceso hijo, con su prueba. Con el arreglo, el instalador local da `NotSigned` y `explorer.exe`
da `Valid` (Microsoft).

**Verificado de forma independiente:** las releases reales `v1.1.0-beta.0030`…`0034` publican un `digest`
SHA-256 por asset, así que la capa de GitHub funciona con lo ya publicado.

## 3. Pendiente

| Qué | Por qué no está cerrado | Qué haría falta |
|---|---|---|
| **AUD-02 · SmartScreen en la instalación manual** | **Riesgo aceptado** por decisión del usuario: coste cero. Sin una firma Authenticode de una CA (Azure Artifact Signing, certificado OV/EV o Microsoft Store, todos de pago), Windows avisa al instalar a mano. La **auto-actualización sí queda protegida** por la clave fijada | Si algún día hay certificado: poner el editor en `EXPECTED_PUBLISHER` (`src/main/update-install.js`); a partir de ahí, un instalador sin firmar o de otro editor no se instala |
| **AUD-02 · Transición** | Las apps ya instaladas (hasta `beta.0034`) no comprueban manifiestos: la **primera** actualización a una versión con esta corrección llega por el camino viejo. Desde esa, todas exigen el manifiesto firmado | Nada: es inevitable. Conviene que esa primera versión salga pronto |
| **AUD-10 · Humo de CI** | Que el binario con la integridad ASAR **arranca** solo se ve ejecutándolo, y aquí no se ejecuta nada. Lo comprueba el job `verify` en el runner de Windows | Al subir `beta`, mirar el paso «Humo del binario empaquetado». **Si falla, revertir el fusible** (`enableEmbeddedAsarIntegrityValidation: false` y su prueba de `test-package`) y anotar el motivo aquí |
| **AUD-07 · Watchdog en la beta** | La lógica está probada con Electron simulado; el guardián de PowerShell solo se ha analizado (0 errores de sintaxis en 5.1 y 7), no se ha ejecutado | Ver la lista de comprobaciones a mano en §6 |
| **Comprobación en ejecución** (AUD-01, AUD-02, AUD-07, AUD-10, AUD-14) | Las correcciones están probadas con Electron simulado. Lo que solo se ve con la app de verdad: que `senderFrame.url` vale `app://bundle/…` (si no, el panel y la configuración dejarían de responder), que las claves guardadas se siguen leyendo tras `config.unlock()` y que la primera actualización firmada se instala | Instalar la beta a mano: abrir el panel (↻, 📌, ⚙), abrir la configuración y pulsar «Probar» y «Guardar» con una clave; ver que no hay `IPC … rechazado` en la consola |
| Sospechas SOS-01..04 | No estaban confirmadas: no se tocaron, como se pidió. SOS-04 (token de `actions/checkout`) queda mitigada de todos modos por el `persist-credentials: false` de AUD-11 | Las del informe |

## 4. La clave de firma de las actualizaciones

- **Pública** (en el repo, fijada en el binario): `src/main/update-key.js`, Ed25519; huella SHA-256 (DER)
  `7761566bd3cd386153b2395655d03f8397b7ea3171586a64ed45ca02aa80a10b`. La prueba de `test-updates` comprueba
  que es esa, que la lista está congelada y que una variable de entorno o un cambio en caliente no la sustituyen.
- **Privada**: **no está en el repo ni se ha impreso nunca**. Se generó con `crypto.generateKeyPairSync('ed25519')`
  de Node, sin coste ni cuentas, y está en un fichero **temporal** de la sesión que la generó (la ruta exacta se
  dio en el chat, fuera del repo). Esa carpeta se puede vaciar al reiniciar: hay que moverla cuanto antes.
- **Custodia:** es el secreto que decide qué se instala en todos los equipos. Va en el secreto
  `UPDATE_SIGNING_KEY` de GitHub y en una copia offline (gestor de contraseñas o similar). **Si se pierde**, las
  apps instaladas no aceptarán ninguna actualización firmada con otra clave y habrá que reinstalar a mano.
- **Rotación** (ya prevista: `PUBLIC_KEYS` es una lista):
  1. Generar la nueva y añadir su pública a `PUBLIC_KEYS`.
  2. Publicar una versión firmada todavía con la vieja (lleva las dos públicas).
  3. Cambiar el secreto por la nueva.
  4. Cuando esa versión esté instalada, quitar la vieja de la lista.
- **Si se filtra:** rotar de inmediato, siguiendo los mismos pasos. Mientras tanto, quien la tenga y además
  controle las releases puede publicar una actualización aceptada.

## 5. Cómo se trabajó

- Cada hallazgo: primero la prueba (en rojo por la razón correcta), luego el cambio mínimo y después las 17
  suites, el lint y la reproducción original. Donde una prueba existente cambió a propósito, lo dice el commit:
  los arneses de `test-main` y `test-migracion-main` simulan ahora un `safeStorage` que funciona (como DPAPI),
  sus releases llevan `digest` y manifiesto firmado con una clave de prueba, y sus llamadas IPC vienen de
  `app://bundle`.
- Lo que no cabe en una prueba de la suite (AUD-08) se comprobó con una búsqueda repetible, con su salida antes
  y después.
- El binario de AUD-10 y AUD-12 se compiló en la copia temporal con `--config.electronDist` (Electron 45.6.1
  local) y se inspeccionó leyendo el fichero; no se ejecutó.
- Comprobaciones finales: ver el commit de cierre y la sección *Lo último* de `STATUS.md`.

## 6. Decisiones del usuario: watchdog e integridad ASAR

**Watchdog de la app instalada** (`src/main/watchdog.js`, commit `c204e1a`). La decisión es una función
pura, `decide()`, probada en `test-local`; el resto va inyectado (`createRuntime`) y se prueba en `test-main`.

| Qué pasa | Qué hace | Por qué |
|---|---|---|
| Se cae el renderer del panel o de la configuración | **Recarga esa ventana** (`webContents.reload()`); a la 4.ª caída en 15 min, relanza la app | Recargar arranca un renderer nuevo en la **misma** ventana, que conserva su posición, la chincheta y los manejadores. Relanzar todo tiraría un proceso principal sano. El panel vuelve a pedir su estado (`card:ready`) |
| Excepción sin capturar en el proceso principal | Relanza (`app.relaunch` con `--relanzada` y salida con 1) | Tras una excepción así, el estado del proceso no es de fiar |
| El proceso principal muere de golpe (fallo nativo, lo matan) | Un **guardián** relanza la app | Desde dentro no se puede. El guardián es PowerShell oculto (wscript + VBS, ventana 0) que espera a que muera el `pid`; si el marcador `watchdog.running` sigue ahí y es de ese `pid`, no hubo cierre ordenado y relanza. No usa `ELECTRON_RUN_AS_NODE`, que está apagado por los fusibles |
| Promesa rechazada sin capturar | Solo lo anota | El proceso sigue sano, y relanzar por eso podría entrar en bucle |
| «Salir», instalar una actualización, fin de sesión de Windows | Nada: quita su marcador | `before-quit` y `session-end` son cierres a propósito |
| Una segunda instancia que se cierra | Nada | El watchdog arranca después de la instancia única, y solo quita el marcador quien lo creó |
| `npm start` (sin empaquetar) | Nada | Ahí manda `scripts/run.js` |

- **Tope: 3 relanzamientos en 15 minutos**, contados en `watchdog.json` (en la carpeta de datos), porque el
  relanzamiento reinicia el proceso y la cuenta tiene que sobrevivirle. Un fallo esporádico, uno cada varias
  horas, nunca llega al tope, porque los intentos de hace más de 15 min no cuentan. Un fallo que se repite
  al arrancar se para tras 3 intentos (unos segundos): con el tope alcanzado no se arma el guardián y un
  fallo no relanza. Es más prudente que `run.js` (10), porque aquí cada intento es una app de bandeja más un
  PowerShell, y nadie mira la consola. Arrancarla a mano (sin `--relanzada`) es empezar de cero.
- **Las recargas** tienen su propio tope, 3 por ventana en 15 min, en memoria: el proceso principal sigue vivo.
- **Rastro:** cada decisión va a `crash.log` con el motivo y «intento n/3».
- **Límite conocido:** matar la app desde el Administrador de tareas cuenta como una muerte y se relanza (como
  en `run.js`). Para cerrarla, «Salir».

**Integridad ASAR** (commit `0cc3ceb`): `enableEmbeddedAsarIntegrityValidation: true`. El job `verify`
empaqueta (`electron-builder --win dir`), comprueba los fusibles con `scripts/check-fuses.js` y arranca
`Usagia.exe --smoke --disable-gpu`. El modo humo lee `card.html` del `asar`, escribe su informe y sale con 0, sin
bandeja ni ventanas. Si no responde en 120 s o sale con otro código, **la release no se crea**.

**Qué comprobar a mano al instalar la beta** (este equipo no se tocó):

1. La app **abre** (el fusible de integridad está activo; si no abriera, revertirlo, §3).
2. En `%APPDATA%\Usagia` aparece `watchdog.running` con la app abierta, y desaparece al cerrarla con «Salir».
   Después de «Salir», la app **no** vuelve sola.
3. Matar `Usagia.exe` en el Administrador de tareas: a los ~2 s vuelve sola, y `crash.log` dice «relanzada tras
   una caida (intento 1/3)». Repetirlo 3 veces seguidas: a la 4.ª ya no vuelve y `crash.log` dice «tope».
4. No sale ninguna ventana de consola al arrancar (el guardián va oculto).

## 7. Cambio de canal a una versión sin firmar (fallo real, commit `9e9c7b1`)

**Lo encontró otra sesión** al escribir el guion de pruebas: al pasar al canal «Estable», la app ofrecía la
v1.0.0 y después la rechazaba («no está firmada con la clave de Usagia»).

- **Causa (confirmada):** `checkChannelSwitch` solo miraba que hubiera binario. El manifiesto no se comprobaba
  hasta `startDownload`, después de ofrecer la versión. La v1.0.0 publicada no trae `checksums.txt`, porque es
  anterior a la firma. Con este código no llegaba a bajarse nada (el manifiesto se valida antes de pedir el
  instalador), pero se ofrecía una versión imposible de instalar y el aviso acababa en un error poco claro. Con la
  beta 0034, que no comprueba manifiestos, se habría bajado e instalado sin verificar.
- **Corrección:** antes de ofrecer, `verifyOffer` baja solo `checksums.txt` y su `.sig` y los valida con la clave
  fijada. Si no validan, **no se ofrece ni se baja nada** (ni `.part`) y la ventana dice, por ejemplo: «No se
  cambia de versión: la estable publicada (1.0.0) no lleva manifiesto firmado: no se puede instalar de forma
  segura; hace falta una estable firmada». Una firma de otra clave o un manifiesto sin firma dicen «no se puede
  verificar (…)».
- **Antes / después:** 3 pruebas en rojo (`test-main`: «no se ofrece»; `test-renderer`: la ventana no tenía
  mensaje) → en verde. Con datos reales y la clave fijada: `v1.0.0` → «NO verificable (sin manifiesto)»;
  `v1.1.0-beta.0035` → «VERIFICABLE». Eso confirma, de paso, que el secreto `UPDATE_SIGNING_KEY` firma bien en CI.
- **Cuando haya una estable firmada** (la 1.1.0, publicada con este pipeline), el cambio de canal funciona como
  siempre: se ofrece, se baja y queda lista (prueba «con una estable FIRMADA se ofrece y se baja»).
- **Aviso para el guion de pruebas manuales** (lo lleva otra sesión; no lo he tocado). Comportamiento esperado
  nuevo: con una beta instalada, cambiar a «Estable» mientras la última estable sea la 1.0.0 **no ofrece nada**,
  la ventana muestra el motivo en rojo, no aparece «Bajar a v1.0.0» y no se descarga ningún fichero. La bajada
  de la beta 0035 a la 1.0.0 queda rechazada así, limpia.
