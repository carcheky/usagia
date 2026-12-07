# La ronda de pruebas de la beta 0036

> **Para quién:** quien quiera saber qué se comprobó en la 0036 y con qué prueba, antes de
> publicar la estable.
> **Responde a:** qué de las 23 comprobaciones de
> [pruebas-manuales.md](pruebas-manuales.md) está verificado y cómo; y qué queda fuera.
> **Verificado:** 2026-12-07 · app **instalada** `1.1.0-beta.0036` en este equipo
> (`%LOCALAPPDATA%\Programs\Usagia`), con el modo debug activado.
> **No cubre:** lo que no se puede ver con la app en marcha (falsificar una actualización,
> arrancar la app como intérprete, cargar otro código, ventanas que naveguen): eso lo cubren
> las pruebas automáticas y la revisión del paquete.

## 1. Cómo se hizo

La ronda la hizo una sesión con la app **instalada** en marcha, sobre el escritorio del
usuario. Se combinaron tres cosas:

| Qué | Con qué |
|---|---|
| **Comportamiento** | Los registros de `%APPDATA%\Usagia`: `debug.log` (JSON por línea, una traza por cada acción del panel), `crash.log` y `updater\update.log` |
| **Lo que se ve** | Capturas de pantalla (`.NET Graphics.CopyFromScreen`) del panel, de la Configuración, del menú y de la bandeja |
| **Lo que no sale en una captura** | **UI Automation** (el nombre accesible del botón de la bandeja *es* el texto flotante) y las propiedades de la ventana (`GetWindowLongPtr`: `WS_EX_TOOLWINDOW`, `WS_EX_TOPMOST`) |

El ratón y el teclado se movieron con Win32 (`SetCursorPos` + `mouse_event`, `keybd_event`),
que es lo que permite hacer clic en el icono de la bandeja y arrastrar el panel de verdad.
El utillaje está en `%TEMP%\opencode\usagia-0036\` (`u.ps1`, `r.ps1`, `btn.ps1`), fuera del
repo: no es código de la app.

**Con el ratón en la mesa.** El icono de la bandeja se localiza con el propio
`scripts\find-tray-icon.ps1` que usa la app, y su posición **cambia** cuando otro icono de la
bandeja desaparece (al cerrar una app): hay que releerla antes de cada clic. Con el panel
abierto, el nombre del icono sale **vacío** (por diseño, `main.js`: el tooltip nativo se
vacía para no tapar los botones del panel), así que el icono se reconoce por su posición,
no por su nombre.

## 2. Las 23 comprobaciones, una a una

| Nº | Cómo se comprobó | Evidencia |
|---|---|---|
| 1 | Procesos y marcador del watchdog | 4 procesos `Usagia.exe` arrancados a la vez; `watchdog.running` escrito con el pid |
| 2 | UI Automation sobre el botón de la bandeja | Nombre accesible: «Usagia — DeepSeek: saldo $28.73 · Minimax: 43 % 5 h · 11 % sem · Claude: 100 % 5 h · 27 % sem»; el panel no aparece en `debug.log` |
| 3 | Clic real en el icono | `{"accion":"abrir"}` + `abierto-con-clic`; segundo clic → `{"accion":"cerrar"}` + `cerrado-con-clic` |
| 4 | Clic en ↻, ⚙ y en el ↗ de una cuenta | ↻ escribe una línea de resultados en `debug.log`; ⚙ abre «Usagia · Configuración» con las 3 cuentas; el ↗ abre «Nueva sesión - Claude» en Firefox |
| 5 | Bloc de notas encima del panel | El detector de la app: `{"covered":true,"fraction":0.667,"by":"Sin título: Bloc de notas"}` → clic en el icono → `{"accion":"subir"}`; al volver a delante → `{"accion":"cerrar"}` |
| 6 | Abrir y apartar el ratón 14 s | `autocierre-armado` (10 000 ms) → `cerrado-por-inactividad`. Con el ratón sobre el panel, 18 s y sigue abierto |
| 7 | Clic en 📌 | `{"pinned":true}` y `WS_EX_TOPMOST` (0x8) en la ventana del panel; 16 s sin ocultarse; al desclavar, `TOPMOST` vuelve a 0 |
| 8 | Arrastre desde la cabecera | `arrastre-inicio` → `posicion-guardada` (1396, 477) → `arrastre-fin`; `config.json` → `"panelPosition": {"x":1396,"y":477}` |
| 9 | *Salir*, arrancar otra vez, abrir el panel | El panel abre en (1396, 477). *Colocar junto al icono* → `colocar-junto-al-icono` y `panelPosition: null` |
| 10 | Estilo de la ventana del panel | `WS_EX_TOOLWINDOW` (0x80) presente: no sale en Alt+Tab ni en la barra de tareas |
| 11 | Captura de la cabecera | «en 41 s», «en 1 min 20 s»… bajando segundo a segundo |
| 12 | Doble clic en ↻ | `{"activo":true,"segundos":30}`; el segundo doble clic → `{"activo":false}` |
| 13 | Captura tras un refresco | Los valores que cambiaron («60 % usado», «13 % usado») salen destacados en verde; los que no, quietos |
| 14 | Captura del panel | Cada barra ocupa el ancho en su propia línea; porcentajes y ritmo, enteros |
| 15 | ▲ en Minimax → *Guardar* | Orden guardado `Minimax → DeepSeek → Claude`; el panel, el tooltip y el menú muestran ese mismo orden. Restaurado después |
| 16 | Selector *Tooltip* de Minimax | «5 h» → «Minimax: 68 % 5 h»; «Semanal» → «Minimax: 14 % sem»; «Ambos» → «Minimax: 65 % 5 h · 14 % sem». El panel sigue enseñando las tres métricas |
| 17 | Cuenta DeepSeek de prueba con clave `sk-PRUEBA-123456` | `config.json`: 0 apariciones de `sk-` y de `PRUEBA`, 2 `enc:v1:`. Tras *Salir* y arrancar, la cuenta se consulta con la clave descifrada (la API responde «Your api key: \*\*\*\*3456 is invalid»). Cuenta de prueba borrada |
| 18 | «Buscar ahora» con el canal Beta | «Ya tienes la última versión» en verde; nunca una estable |
| 19 | Canal *Estable* → *Guardar* | `update.log`: «canal stable: la estable publicada (1.0.0) no lleva manifiesto firmado: no se puede instalar de forma segura; hace falta una estable firmada». Sin descarga, sin instalar |
| 20 | `updater\update.log` | «hay actualización: 1.1.0-beta.0035 → 1.1.0-beta.0036 (canal beta)» → «manifiesto de 1.1.0-beta.0036: manifiesto firmado y valido» → descarga → «instalado» a las 21:06 |
| 21 | Tamaño de los registros | `debug.log` 179 KB (< 1 MiB); `debug.log.1` es la rotación antigua. `crash.log` tiene líneas de hoy, **pero son las que provoca la comprobación 22** |
| 22 | Finalizar el árbol de procesos (`taskkill /T /F`) | Vuelve en ~3 s con «relanzada tras una caida (intento 1/3)». 3 relanzamientos y luego «tope de 3 relanzamientos en 15 min alcanzado»; la 4.ª caída **no** relanza. Con *Salir* no vuelve y `watchdog.running` desaparece |
| 23 | Fusibles del binario instalado + copia manipulada | `scripts\check-fuses.js`: `EnableEmbeddedAsarIntegrityValidation` ON y `OnlyLoadAppFromAsar` ON. Copiando la instalación y cambiando **un carácter de la cabecera** del `app.asar`, Electron aborta: `FATAL: Integrity check failed for asar archive entry '<header>'` |

## 3. Lo que la ronda destapó

Tres cosas que no se ven en el código y que costan un diagnóstico:

1. **El icono de la bandeja se mueve.** Cuando otro icono desaparece (cerrar una app), el de
   Usagia se reordena. Un clic en la posición de antes no hace nada: hay que releer
   `find-tray-icon.ps1`.
2. **Con el panel abierto, el nombre accesible del icono sale vacío.** Es por diseño (el
   tooltip nativo se vacía para no tapar los botones), pero engaña: parece que el icono no
   tiene datos.
3. **La integridad del asar cubre la CABECERA, no todo el fichero.** `app-builder-lib`
   hashea solo la cabecera (`hashHeader`): cambiar los bytes del contenido no rompe nada,
   cambiar la cabecera sí. Quien quiera probarlo de verdad tiene que tocar la cabecera.

## 4. Lo que quedó como estaba

La ronda movió cuentas y ajustes; todo se dejó **como estaba**:

- `config.json`: 3 cuentas (DeepSeek, Minimax, Claude), canal `auto`, sin chincheta,
  `panelPosition: null`, 2 claves cifradas y 0 en claro.
- La app instalada, con el modo debug activado, corriendo y con la 0036.
