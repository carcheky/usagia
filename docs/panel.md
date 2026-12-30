# El panel: detalles finos

> **Para quién:** quien va a tocar el comportamiento del panel (abrir, cerrar, subir, animar, recolocar).
> **Responde a:** qué hace exactamente el panel al pasar el ratón, al hacer clic, con y sin chincheta, cuando otra ventana lo tapa y cuando cambia la pantalla.
> **Verificado:** 2026-12-30 · ventana invisible (alfa 0) ignorada por el detector, con ventanas reales en `test-local.js`. 2026-12-07 · ventana normal: fallo y arreglo medidos en Windows real (ver «Por qué»); con chincheta tras quitar `moveTop()`, solo con `scripts/test-main.js`. 2026-12-06: el clic que sube el panel tapado, con `panel-covered.ps1`.
> **No cubre:** arrancar, proveedores, configuración guardada ni estructura ([desarrollo.md](desarrollo.md)).

- Al pasar el ratón por el icono, si los datos tienen más de 30 s, se
  refrescan al entrar (para que el tooltip esté al día). Al abrir el panel con
  un clic, lo mismo; y el tooltip nativo se vacía mientras está abierto, para
  que no tape sus botones.
- Al abrirlo enseña primero lo que se veía al cerrarlo la última vez y, a 1 s,
  anima barras y números hasta los datos actuales; junto a cada porcentaje que
  sube aparece el ritmo en `%/h` (si pasaron al menos 2 min). Un refresco que
  llegue a mitad no reinicia la animación. Junto a los tokens aparece el ritmo
  del último intervalo (`+N/min`), que es la diferencia real de consumo desde la
  última medida.
- **Cabecera: cuenta atrás.** Arriba a la derecha, lo que falta para el
  siguiente tic del refresco periódico (`nextRefreshAt`, que manda `main.js`;
  ↻ y el refresco al abrir no lo mueven; el doble clic y guardar ajustes, sí),
  o «actualizando…». La antigüedad va en el `title`; sale también en el texto,
  en color de aviso, si `collect()` falló o el dato tiene más de dos intervalos
  (mínimo 5 min). El fallo de un proveedor se sigue viendo en su fila. El
  temporizador solo vive entre `card:shown` y `card:hidden`. Probado en Node;
  *sin mirar en la app*.
- Sin chincheta se oculta a los 10 s con el ratón fuera del icono y del panel
  (también si no llegó a entrar); si vuelve, la cuenta se cancela, y no cuenta
  mientras se arrastra. Pulsar la chincheta con el panel abierto cancela la
  cuenta; quitarla la rearma.
- **Ventana normal.** El panel es `focusable` y sin click-through. Al abrirlo
  (o subirlo) con el icono, `card.js` → `bringToFront` hace `show()` +
  `focus()`: se activa y pasa delante. Sin chincheta es `alwaysOnTop:false`
  siempre (nunca topmost, ni un instante), así que cualquier otra ventana a la
  que hagas clic, también la que estaba activa antes, lo tapa. Al quitar la
  chincheta con el panel abierto, el clic en 📌 ya lo ha activado (es
  focusable) y queda igual. No se cierra al perder el foco. En `debug.log`
  deja `al-frente` (`activado`, `subido`, `fijado`, `fijado-subido`).
- **Por qué (medido en Windows real el 2026-12-07, beta.0031).** Antes el
  panel era `focusable:false` (WS_EX_NOACTIVATE) y se subía sin activarlo
  (topmost un instante y soltar, `showInactive`). Con una WinForms lanzada
  desde la shell y clics reales (z-order por `GetWindow` y píxel por
  `CopyFromScreen`): abrir fijado → clic en la otra ventana (queda activa
  bajo el panel) → clic en 📌 (no activa el panel: `GetForegroundWindow`
  seguía siendo la otra) → clic en la otra → **el panel seguía delante**.
  Windows no reordena una ventana ya activa al hacer clic en ella. Lo mismo al
  mostrar el panel sin chincheta con la otra ventana activa; con el clic real
  en el icono (que pasa el primer plano a la bandeja) ese caso no fallaba.
  Con el cambio, en la secuencia de la chincheta, la otra ventana pasa
  delante al primer clic. También medido: el
  clic real en el icono (aunque esté en «iconos ocultos») deja que `focus()`
  active el panel (foreground = panel). Si el panel se mostrara sin ese
  permiso (no lo hace la app), `focus()` no lo activaría y saldría detrás.
- Si está abierto y otra ventana lo ha **tapado**, el clic en el icono lo sube
  en vez de cerrarlo, y el ocultado a los 10 s vuelve a contar desde ahí. Lo
  decide `panelLogic.accionAlClicar`; el «tapado» lo mide
  `scripts/panel-covered.ps1` (vía `covered.js`): recorre el z-order desde
  arriba hasta el HWND del panel y suma lo que tapan las ventanas visibles, no
  minimizadas, no *cloaked*, sin `WS_EX_TOOLWINDOW`/`TRANSPARENT`, no *layered*
  con opacidad 0, que no son de Usagia ni del shell; tapado = ≥ 10 % del panel.
  Lo de la opacidad 0 viene de HASS.Agent (2026-12-29): deja una ventana
  invisible «siempre encima» sobre la esquina de la bandeja, y el segundo clic
  subía el panel en vez de cerrarlo (traza: `accion:"subir"`, `por:"Vista
  general - Home Assistant"`). Lo fija `test-local.js` con ventanas reales. Se lanza **un PowerShell por
  clic** que responde y sale (400–450 ms medidos): no queda ninguno vivo (decisión
  del usuario). Pasado 1,5 s se mata el proceso y el clic cierra como siempre;
  igual si falla. Traza: `clic-icono` `{accion, covered, por, ms}`. En
  macOS/Linux no hay detector: el clic abre y cierra.
- **Con chincheta** el panel es topmost (`setAlwaysOnTop(true,'screen-saver')`)
  y solo lo tapa otra ventana «siempre encima»; el clic también lo sube:
  `card.raise` reafirma topmost y lo activa (`show` + `focus`) **sin
  soltarlo**, así que sigue siempre encima. *Sin medir en Windows real* desde
  que se quitó `moveTop()`: que activarlo baste para pasar delante de otra
  ventana topmost.
- El sondeo del puntero (150 ms) ya no cambia `setIgnoreMouseEvents`: solo
  anota si está encima y caduca un arrastre colgado. Con click-through, un clic
  recién entrado podía caer en la ventana de debajo, activarla y tapar el panel.
  El panel está dentro del área de trabajo, así que no tapa la barra de tareas.
- El clic simple en ↻ sale medio segundo después, por si era el primer clic de
  un doble clic; el doble clic solo alterna el refresco rápido.
- Si la posición guardada cae en una pantalla que ya no está (o cambia la
  resolución), el panel se recoloca dentro de la pantalla visible.

## Medido y reglas de la tarjeta y del icono

> Movido desde `FINDINGS.md` (era de la app, no de cuotas); fechas propias en cada apartado.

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
  quita, el plan de `openspec/changes/archive/2026-12-06-panel-refresco-intensidad/design.md` es retrasar 150 ms la aparición del panel o cerrar el
  tooltip moviendo el puntero. Hasta que se mire, no darlo por hecho.

### El ancla del icono en Windows 11 (UI Automation) (2026-12-06)

- Con la app **anclada** a la barra de tareas, el botón de la tarea
  (`Taskbar.TaskListButtonAutomationPeer`, nombre «Usagia: …») sale **antes** que los botones de la
  bandeja en el volcado de UI Automation; por eso antes se cogía ese y el panel se colocaba, y medía
  el hover, sobre el botón anclado en vez de sobre el icono.
- El icono de la bandeja es `SystemTray.NormalButton` con **el tooltip como nombre** (y ese nombre
  queda **vacío** con el panel abierto, porque la app vacía el tooltip). La elección la hace
  `hover.pickTrayIcon`, que solo admite botones de clase `SystemTray.*`; probada en
  `scripts/test-local.js` con el volcado real.

### Z-order del panel y detector de «tapado»: lo medido en Windows (2026-12-06)

Medido con el Electron de Windows y una ventana real delante (WinForms, `notepad.exe`). Cómo se usa:
[panel.md](panel.md); estado: [STATUS.md](../STATUS.md).

- **Una ventana `focusable:false` subida sin activar no se deja tapar** (2026-12-07, beta.0031): la
  ventana del usuario sigue siendo la activa y Windows no reordena una ventana ya activa al hacer clic
  en ella. Por eso el panel es ahora una ventana normal que se activa ([panel.md](panel.md));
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
  nuevos va junto al valor. Estado y cifras: [historial.md](historial.md#lo-último-la-barra-de-cada-cuota-ocupa-todo-el-ancho-de-la-tarjeta-2026-12-06).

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

### Comportamiento general de la app: hover, clic, ventana, watchdog

> Movido desde `FINDINGS.md` §5 (viñetas de arranque de la sección).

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
  con rastro en `crash.log` (AUD-07 de [auditoria-2026-12-07.md](auditoria-2026-12-07.md)).
- El panel es una **ventana normal** (ya no hay click-through): recibe sus
  clics desde el primer momento. Las posiciones que el renderer manda al
  proceso principal van en DIP, y el ratón de Windows usa coordenadas
  lógicas: con escalado 200 % hay que dividir por 2 para colocar el puntero.
- En Windows el tooltip del sistema está limitado a ~127 caracteres: ahí cabe
  el resumen corto de las cuatro IAs; la tarjeta es la vista completa.
- **El tooltip nativo de Windows se pinta ENCIMA de la tarjeta** (lo vio el
  usuario en su captura del 2026-12-06: tapaba el botón de refrescar, el de
  configuración y el aviso de actualización). Por eso, con la tarjeta a la
  vista, el tooltip se deja **vacío** (`tooltip.visibleText(text, panelVisible)`
  en `src/main/tooltip.js`) y vuelve con los datos actuales al cerrarse: es lo
  que hace `updateTooltip()` en `src/main/main.js`, que llama a esa función y
  refresca el texto cada vez que la tarjeta se muestra o se esconde. Con el
  ajuste `hoverMode: "tooltip"` la tarjeta no se abre con el ratón (la abre un
  clic, y queda fija), así que el tooltip del sistema se ve sin que tape nada.
