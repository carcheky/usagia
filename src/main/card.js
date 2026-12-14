'use strict';

// Panel flotante que se abre y se cierra con un clic en el icono de la bandeja
// (el hover solo saca el tooltip nativo). Sin chincheta, el proceso principal
// lo oculta a los 10 s sin el raton encima (panelLogic.autoOcultar); con ella
// va siempre encima y no se oculta solo. La posicion la decide el usuario al
// arrastrarlo (y se guarda), o, sin posicion guardada, va junto al icono.

const { BrowserWindow, screen } = require('electron');
const logic = require('./panel-logic');
const crashLog = require('./crash-log');
const guard = require('./ipc-guard');

const CARD_WIDTH = 380;

let win = null;
let anchor = null;
let interactive = false;
// Posicion elegida por el usuario ({x, y} en DIP) o null = junto al icono. La
// pone el proceso principal desde la configuracion y la cambia el arrastre.
let savedPos = null;
let pinned = false;
let drag = null; // {origin, start, size, lastAt, moved} mientras se arrastra
// Aviso al proceso principal cuando un arrastre deja el panel en otro sitio.
let movedListener = null;

function create(preloadPath) {
  win = new BrowserWindow({
    width: CARD_WIDTH,
    height: 240,
    show: false,
    frame: false,
    transparent: true,
    resizable: true,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    // En Windows, ventana de herramientas (WS_EX_TOOLWINDOW): ni Alt+Tab ni
    // barra de tareas. `skipTaskbar` solo la quita de la barra: sin esto, el
    // panel (activable, sin dueño) salia en Alt+Tab (medido en Windows real).
    // Sigue activandose y pudiendo taparse como una ventana normal. En Linux
    // no se toca: el tipo cambia como la trata el gestor de ventanas.
    ...(process.platform === 'win32' ? { type: 'toolbar' } : {}),
    // Siempre encima SOLO con la chincheta (setPinned, justo despues de crearla).
    alwaysOnTop: false,
    hasShadow: false,
    // Ventana NORMAL: se activa al abrirla (coge el foco) y, sin chincheta,
    // cualquier otra ventana que se active la tapa. Con `focusable:false`
    // (WS_EX_NOACTIVATE) la ventana del usuario seguia siendo la activa y un
    // clic en ella no la reordenaba por encima del panel (medido en Windows
    // real: docs/panel.md, «Ventana normal»).
    focusable: true,
    roundedCorners: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      // El preload solo usa contextBridge e ipcRenderer: no necesita el
      // sandbox desactivado, y con sandbox:true el renderer queda aislado
      // del sistema de ficheros.
      sandbox: true,
    },
  });

  // Sin click-through: el panel recibe sus clics desde el primer momento (con
  // un sondeo de 150 ms, un clic recien entrado caia en la ventana de debajo,
  // que se activaba y lo tapaba).
  applyAlwaysOnTop();
  win.loadURL('app://bundle/card.html');
  // Renderer caido: se anota en crash.log, sin recargar ni relanzar (AUD-07).
  crashLog.watch(win, 'panel');
  // Ni navegacion ni ventanas nuevas: los enlaces van por IPC (AUD-14).
  guard.lockDown(win);
  win.webContents.on('did-finish-load', () => {
    if (loadedHandler) loadedHandler();
    if (process.argv.includes('--preview')) console.log('[usagia] card cargada');
  });
  if (process.argv.includes('--verbose')) {
    // Electron 45: el manejador recibe SOLO el evento (con `message`, `level`...).
    // Con los argumentos posicionales de antes Electron avisa de que estan
    // obsoletos en cuanto se engancha el manejador.
    win.webContents.on('console-message', (event) => {
      console.log(`[tarjeta] ${event?.message}`);
    });
  }
  win.on('closed', () => {
    win = null;
  });
  return win;
}

/** Quien se entera de que el panel termino de cargar (main.js limpia el aviso de B-5). */
let loadedHandler = null;
function onLoaded(fn) {
  loadedHandler = typeof fn === 'function' ? fn : null;
}

function get() {
  return win;
}

/** Recoloca la tarjeta respecto al icono de bandeja. */
function position(size) {
  if (!win) return;
  const width = size?.width || CARD_WIDTH;
  const height = size?.height || 240;

  // Sin icono localizado (p. ej. en "iconos ocultos"): esquina inferior
  // derecha del area de trabajo.
  if (!anchor) {
    const display = screen.getPrimaryDisplay();
    const area = display.workArea;
    win.setBounds({
      x: Math.round(area.x + area.width - width - 12),
      y: Math.round(area.y + area.height - height - 12),
      width,
      height,
    });
    return;
  }

  const display = screen.getDisplayMatching({
    x: anchor.x,
    y: anchor.y,
    width: anchor.width,
    height: anchor.height,
  });
  const area = display.workArea;

  let x;
  let y;
  if (process.platform === 'darwin') {
    // Barra de menús superior: la tarjeta cuelga hacia abajo, alineada a la izquierda.
    x = anchor.x - 6;
    y = anchor.y + anchor.height + 6;
  } else {
    // Barra de tareas inferior: la tarjeta sube, alineada a la derecha del icono.
    x = anchor.x + anchor.width - width + 6;
    y = anchor.y - height - 8;
  }

  // Ajuste a la pantalla (por ejemplo, iconos muy a la izquierda).
  x = Math.max(area.x + 8, Math.min(x, area.x + area.width - width - 8));

  // La tarjeta cabe entre el borde superior y el inferior del area de
  // trabajo (la pantalla menos la barra de tareas). Si es mas alta que eso
  // (no cabe de ninguna manera), se apoya en el borde superior; si lo es
  // justo, se apoya en el inferior, tocando la barra de tareas.
  y = Math.min(y, area.y + area.height - height);
  y = Math.max(area.y, y);

  win.setBounds({ x: Math.round(x), y: Math.round(y), width, height });
}

/**
 * Ajusta la ventana al tamaño real del contenido y la recoloca.
 *
 * `limit` es el tope que pone el proceso principal (el 90 % de la pantalla).
 * El renderer ya aplica ese tope como max-height de la tarjeta, asi que la
 * medida llega acotada; este es el cinturon de seguridad por si llegara
 * una medida suelta.
 */
function resize(size, limit) {
  if (!win || !size) return;
  const width = Math.ceil(size.width);
  let height = Math.ceil(size.height);
  if (!width || !height) return;

  const max = Number(limit);
  if (Number.isFinite(max) && max > 0 && height > max) height = max;

  const current = win.getSize();
  if (current[0] === width && current[1] === height) return;
  if (savedPos) {
    // Colocada por el usuario: se conserva su esquina superior izquierda (y
    // se mantiene entera en la pantalla si al crecer se saliera).
    const [x, y] = win.getPosition();
    const pos = logic.posicionEnPantalla({ pos: { x, y }, size: { width, height }, displays: displays() }) || { x, y };
    win.setBounds({ x: pos.x, y: pos.y, width, height });
    return;
  }
  win.setSize(width, height);
  position({ width, height });
}

function setAnchor(rect) {
  anchor = rect;
}

/** Pantallas de ahora, la principal primero (la de respaldo). */
function displays() {
  const primary = screen.getPrimaryDisplay();
  const all = typeof screen.getAllDisplays === 'function' ? screen.getAllDisplays() : [primary];
  return [primary, ...all.filter((d) => d && d.id !== primary.id)];
}

/** Coloca la tarjeta en la posicion guardada, ajustada a una pantalla que exista. */
function placeSaved() {
  const [width, height] = win.getSize();
  const pos = logic.posicionEnPantalla({ pos: savedPos, size: { width, height }, displays: displays() });
  if (pos) win.setBounds({ x: pos.x, y: pos.y, width, height });
}

/** Donde va la tarjeta: la posicion guardada o, sin ella, junto al icono. */
function place() {
  if (savedPos) {
    placeSaved();
    return;
  }
  const [width, height] = win.getSize();
  position({ width, height });
}

/** Posicion guardada ({x, y}) o null = junto al icono. No mueve nada. */
function setSavedPosition(pos) {
  savedPos = pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) ? { x: pos.x, y: pos.y } : null;
}

/**
 * Cambio de pantallas (monitor quitado, resolucion): una tarjeta abierta se
 * recoloca dentro de la pantalla visible (su posicion guardada ajustada, o
 * junto al icono).
 */
function relocate() {
  if (!win || !win.isVisible()) return;
  place();
}

/** «Colocar junto al icono»: olvida la posicion guardada y vuelve al ancla. */
function resetPosition() {
  savedPos = null;
  if (win && win.isVisible()) place();
}

/** Aviso cuando un arrastre deja la tarjeta en otro sitio: `fn({x, y})`. */
function onMoved(fn) {
  movedListener = typeof fn === 'function' ? fn : null;
}

/**
 * ¿Esta el puntero encima? Solo lleva la cuenta (y caduca un arrastre
 * colgado): el panel ya NO es click-through. Era "click-through salvo con el
 * raton encima" (setIgnoreMouseEvents, sondeado cada 150 ms), pero el panel
 * es una ventana normal que no tapa la barra de tareas (va dentro del area de
 * trabajo), y el retraso del sondeo dejaba pasar el primer clic a la ventana
 * de debajo, que se activaba y tapaba el panel.
 */
function setInteractive(on) {
  if (!win) return;
  interactive = Boolean(on) || isDragging();
}

/** Lo que dijo el ultimo sondeo del puntero (para las pruebas y la traza). */
function isInteractive() {
  return interactive;
}

function show() {
  if (!win) return;
  const wasVisible = win.isVisible();
  if (!wasVisible) {
    // Al abrir no hay arrastre posible: uno que quedara colgado no se arrastra.
    drag = null;
    // Se coloca al abrir: en la posicion guardada (ajustada a una pantalla
    // que exista) o junto al icono, cuyo ancla puede haber cambiado.
    place();
  }
  bringToFront(pinned ? 'fijado' : 'activado');
  // El renderer enseña primero los datos de la ultima visualizacion y anima al
  // segundo 1: necesita saber cuando se abre (solo si estaba cerrada; un clic
  // para fijarla con la tarjeta ya abierta no reinicia nada). El IPC conserva
  // el orden, asi que llega antes que el `broadcast()` que sigue a show().
  if (!wasVisible) send('card:shown');
  notifyVisibility();
}

/**
 * La trae al frente ACTIVANDOLA, como una ventana normal: `show()` +
 * `focus()` (SetForegroundWindow, que el clic en el icono de la bandeja
 * permite). Activa, el panel pasa por delante de la ventana que lo estuviera
 * y esa deja de ser la activa: al hacer clic en ella (o en cualquier otra)
 * se activa y lo tapa.
 *
 * Antes (beta.0031) se subia SIN activarlo (topmost un instante y soltar, con
 * `showInactive`): la ventana del usuario seguia siendo la activa, y Windows
 * no reordena una ventana que ya esta activa al hacer clic en ella, asi que
 * el panel quedaba encima aunque no fuera «siempre encima». Medido en Windows
 * real (docs/panel.md, «Ventana normal»).
 *
 *   - Sin chincheta: alwaysOnTop false (nunca topmost, ni un instante).
 *   - Con chincheta: alwaysOnTop 'screen-saver'; activarla la pone delante
 *     de las demas «siempre encima». No se baja.
 */
function bringToFront(modo) {
  applyAlwaysOnTop();
  win.show();
  win.focus();
  trace('al-frente', { modo });
}

/**
 * Clic en el icono con el panel abierto pero tapado por otra ventana: lo sube
 * al frente (activandolo) sin cerrarlo. Sin chincheta sigue sin ser «siempre
 * encima»; con ella sigue siendolo.
 */
function raise() {
  if (!win || !win.isVisible()) return;
  bringToFront(pinned ? 'fijado-subido' : 'subido');
}

/** HWND del panel (Buffer) para el detector de «tapado», o null. */
function nativeHandle() {
  if (!win || win.isDestroyed() || typeof win.getNativeWindowHandle !== 'function') return null;
  return win.getNativeWindowHandle();
}

let traceListener = null;

/** Traza del panel (panel-trace.js en el proceso principal): `fn(evento, detalles)`. */
function onTrace(fn) {
  traceListener = typeof fn === 'function' ? fn : null;
}

function trace(event, details) {
  if (!traceListener) return;
  try {
    traceListener(event, details);
  } catch {
    // Una traza nunca rompe la apertura del panel.
  }
}

/**
 * Muestra la tarjeta en una posicion concreta (modo vista previa).
 *
 * A diferencia de `show()`, NO la recoloca respecto al icono de la bandeja: en
 * una vista previa no hay icono (el ancla no existe) y la tarjeta se quiere en
 * un sitio fijo, para poder hacer la captura. Avisa igual del cambio de
 * visibilidad, que es lo que hace que el proceso principal le mande el estado
 * (ver src/main/card-state.js).
 */
function showAt(bounds) {
  if (!win) return;
  win.setBounds(bounds);
  win.showInactive();
  notifyVisibility();
}

function hide() {
  if (!win) return;
  const wasVisible = win.isVisible();
  finishDrag();
  setInteractive(false);
  win.hide();
  // Lo que se veia al cerrar es la base de la proxima apertura y del %/h.
  if (wasVisible) send('card:hidden');
  notifyVisibility();
}

/** Aplica la chincheta a la ventana: encima de todo ('screen-saver') o normal. */
function applyAlwaysOnTop() {
  if (!win || win.isDestroyed()) return;
  if (pinned) win.setAlwaysOnTop(true, 'screen-saver');
  else win.setAlwaysOnTop(false);
}

/**
 * Chincheta: pulsada = siempre encima (y el proceso principal no lo oculta
 * solo); sin pulsar = ventana normal, que otras pueden tapar y que se oculta a
 * los 10 s sin el raton encima.
 */
function setPinned(value) {
  pinned = logic.normalizePinned(value);
  applyAlwaysOnTop();
}

function isPinned() {
  return pinned;
}

/** ¿Tiene una posicion elegida por el usuario? */
function isMoved() {
  return savedPos !== null;
}

/** Termina el arrastre en curso y, si movio la tarjeta, avisa de donde quedo. */
function finishDrag() {
  const ended = drag;
  drag = null;
  if (!ended || !ended.moved || !win) return;
  const [x, y] = win.getPosition();
  savedPos = { x, y };
  if (movedListener) {
    try {
      movedListener({ x, y });
    } catch (err) {
      console.log(`[usagia] fallo al guardar la posicion del panel: ${err.message}`);
    }
  }
}

/* Arrastre manual: el renderer manda la posicion del puntero en pantalla. */

function startDrag(point) {
  if (!win || !win.isVisible() || !point) return;
  const start = { x: Number(point.x), y: Number(point.y) };
  if (!Number.isFinite(start.x) || !Number.isFinite(start.y)) return;
  const [x, y] = win.getPosition();
  const [width, height] = win.getSize();
  drag = {
    origin: { x, y },
    start,
    size: { width, height },
    lastAt: Date.now(),
  };
  setInteractive(true);
}

function moveDrag(point) {
  if (!win || !drag || !point) return;
  const current = { x: Number(point.x), y: Number(point.y) };
  if (!Number.isFinite(current.x) || !Number.isFinite(current.y)) return;
  drag.lastAt = Date.now();
  let pos = logic.dragPosition({ origin: drag.origin, start: drag.start, current });
  const area = screen.getDisplayNearestPoint(current).workArea;
  pos = logic.clampToArea(pos, drag.size, area);
  drag.moved = true;
  win.setBounds({ x: pos.x, y: pos.y, width: drag.size.width, height: drag.size.height });
}

function endDrag() {
  finishDrag();
}

/**
 * ¿Se esta arrastrando? Un arrastre sin actividad en `DRAG_IDLE_MS` se da por
 * terminado aqui mismo: si se perdio el `mouseup`, la ventana no sigue
 * tapando los clics para siempre (ver panel-logic.arrastreVigente).
 */
function isDragging() {
  if (drag && !logic.arrastreVigente({ drag, now: Date.now() })) {
    finishDrag();
    if (process.argv.includes('--verbose')) console.log('[usagia] arrastre caducado (sin drag-end)');
  }
  return drag !== null;
}

let visibilityListener = null;

/** Avisa al proceso principal de que el panel se ha abierto o cerrado (p. ej. para el tooltip). */
function onVisibilityChange(fn) {
  visibilityListener = typeof fn === 'function' ? fn : null;
}

function notifyVisibility() {
  if (!visibilityListener) return;
  try {
    visibilityListener();
  } catch (err) {
    console.log(`[usagia] fallo al avisar del cambio de visibilidad: ${err.message}`);
  }
}

function isVisible() {
  return Boolean(win && win.isVisible());
}

function send(channel, payload) {
  if (!win || win.isDestroyed()) return;
  try {
    win.webContents.send(channel, payload);
  } catch (err) {
    // Si la ventana se esta cerrando, el render ya no existe: no es un fallo
    // de la app y no debe tumbar el proceso principal.
    if (process.argv.includes('--verbose')) {
      console.log(`[usagia] no se pudo enviar '${channel}': ${err.message}`);
    }
  }
}

function bounds() {
  if (!win) return null;
  return win.getBounds();
}

module.exports = {
  create,
  onLoaded,
  get,
  position,
  resize,
  setAnchor,
  setSavedPosition,
  relocate,
  resetPosition,
  onMoved,
  setInteractive,
  isInteractive,
  setPinned,
  isPinned,
  isMoved,
  startDrag,
  moveDrag,
  endDrag,
  isDragging,
  show,
  raise,
  nativeHandle,
  showAt,
  hide,
  isVisible,
  onVisibilityChange,
  onTrace,
  send,
  bounds,
};
