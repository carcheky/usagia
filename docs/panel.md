# El panel: detalles finos

> **Para quién:** quien va a tocar el comportamiento del panel (abrir, cerrar, subir, animar, recolocar).
> **Responde a:** qué hace exactamente el panel al pasar el ratón, al hacer clic, con y sin chincheta, cuando otra ventana lo tapa y cuando cambia la pantalla.
> **Verificado:** 2026-12-07 · ventana normal: fallo y arreglo medidos en Windows real (ver «Por qué»); con chincheta tras quitar `moveTop()`, solo con `scripts/test-main.js`. 2026-12-06: el clic que sube el panel tapado, con `panel-covered.ps1`.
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
  minimizadas, no *cloaked*, sin `WS_EX_TOOLWINDOW`/`TRANSPARENT`, que no son de
  Usagia ni del shell; tapado = ≥ 10 % del panel. Se lanza **un PowerShell por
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
