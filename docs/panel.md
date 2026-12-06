# El panel: detalles finos

> **Para quién:** quien va a tocar el comportamiento del panel (abrir, cerrar, subir, animar, recolocar).
> **Responde a:** qué hace exactamente el panel al pasar el ratón, al hacer clic, con y sin chincheta, cuando otra ventana lo tapa y cuando cambia la pantalla.
> **Verificado:** 2026-12-06 · contenido movido de [desarrollo.md](desarrollo.md) sin cambios; el clic que sube el panel tapado, probado en Windows real con `panel-covered.ps1`.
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
- Sin chincheta se oculta a los 10 s con el ratón fuera del icono y del panel
  (también si no llegó a entrar); si vuelve, la cuenta se cancela, y no cuenta
  mientras se arrastra. Pulsar la chincheta con el panel abierto cancela la
  cuenta; quitarla la rearma.
- Al abrirlo sin chincheta sale **delante de todo** aunque otra app esté en
  primer plano: se sube a `alwaysOnTop` un instante y se suelta
  (`card.js` → `raiseOnce`; `moveTop()` solo no basta en Windows con una
  ventana `focusable:false`). Queda como ventana normal y no roba el foco;
  en `debug.log` deja `al-frente`.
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
- **Con chincheta** el panel es topmost y solo lo tapa otra ventana «siempre
  encima»; el clic también lo sube: `card.raise` reafirma topmost
  (`setAlwaysOnTop(true,'screen-saver')`), `showInactive` y `moveTop()` (el
  primero de la banda topmost) **sin soltarlo**, así que sigue siempre encima.
  Medido con una WinForms `TopMost` activa delante: `moveTop()` solo, soltar y
  volver a poner topmost, o reafirmar y `moveTop()` lo suben las tres; se usa la
  última. Sin chincheta, `raiseOnce` (topmost un instante y soltar).
- El clic simple en ↻ sale medio segundo después, por si era el primer clic de
  un doble clic; el doble clic solo alterna el refresco rápido.
- La tarjeta no intercepta el ratón mientras no tengas el puntero encima: en
  cuanto el puntero entra, pasa a ser interactiva para que se puedan pulsar sus
  botones o arrastrarla.
- Si la posición guardada cae en una pantalla que ya no está (o cambia la
  resolución), el panel se recoloca dentro de la pantalla visible.
