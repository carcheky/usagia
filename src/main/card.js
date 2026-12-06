'use strict';

// Tarjeta flotante que se muestra al pasar el ratón por el icono de la bandeja.

const { BrowserWindow, screen } = require('electron');
const logic = require('./panel-logic');

const CARD_WIDTH = 380;

let win = null;
let anchor = null;
let interactive = false;
// El usuario ha arrastrado el panel: mientras siga asi, el reposicionamiento
// automatico junto al icono no pisa su sitio (ver panel-logic.debeRecolocar).
let moved = false;
let pinned = false;
let drag = null; // {origin, start, size} mientras se arrastra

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
    alwaysOnTop: true,
    hasShadow: false,
    focusable: false,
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

  // La tarjeta nunca debe robar el foco ni impedir clics en lo que hay debajo.
  win.setIgnoreMouseEvents(true, { forward: true });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.loadURL('app://bundle/card.html');
  win.webContents.on('did-finish-load', () => {
    if (process.argv.includes('--preview')) console.log('[usagia] card cargada');
  });
  if (process.argv.includes('--verbose')) {
    win.webContents.on('console-message', (_event, level, message) => {
      console.log(`[tarjeta] ${message}`);
    });
  }
  win.on('closed', () => {
    win = null;
  });
  return win;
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
  if (moved) {
    // Movida por el usuario: se conserva su esquina superior izquierda.
    const [x, y] = win.getPosition();
    win.setBounds({ x, y, width, height });
    return;
  }
  win.setSize(width, height);
  position({ width, height });
}

function setAnchor(rect) {
  anchor = rect;
}

/**
 * La tarjeta es "click-through" para no tapar la barra de tareas: los clics
 * pasan de largo. Cuando el puntero esta ENCIMA de la tarjeta se vuelve
 * interactiva, para que se puedan pulsar sus botones (el de configuracion).
 */
function setInteractive(on) {
  if (!win) return;
  // Mientras se arrastra, el puntero tiene que seguir "dentro" aunque la
  // ventana vaya un paso por detras: si se volviera click-through se perderia
  // la captura del puntero a mitad del arrastre.
  const value = Boolean(on) || isDragging();
  if (value === interactive) return;
  interactive = value;
  win.setIgnoreMouseEvents(!value, { forward: !value });
  if (process.argv.includes('--verbose')) {
    console.log(`[usagia] tarjeta interactiva=${value}`);
  }
}

function show() {
  if (!win) return;
  // Se recoloca SIEMPRE al mostrarse: el ancla puede haber cambiado desde la
  // ultima vez (o no existir aun la primera vez, con lo que la tarjeta se
  // habia quedado en la esquina de respaldo) y position() solo se llamaba
  // cuando cambiaba el tamano del contenido.
  const [width, height] = win.getSize();
  const wasVisible = win.isVisible();
  // Al abrir no hay arrastre posible: uno que quedara colgado no se arrastra.
  if (!wasVisible) drag = null;
  // Se recoloca junto al icono salvo que el usuario la haya movido y siga
  // abierta o fijada; al cerrar y reabrir sin fijar vuelve al ancla.
  if (logic.debeRecolocar({ moved, pinned, reopening: !wasVisible })) {
    moved = false;
    position({ width, height });
  }
  win.showInactive();
  // El renderer enseña primero los datos de la ultima visualizacion y anima al
  // segundo 1: necesita saber cuando se abre (solo si estaba cerrada; un clic
  // para fijarla con la tarjeta ya abierta no reinicia nada). El IPC conserva
  // el orden, asi que llega antes que el `broadcast()` que sigue a show().
  if (!wasVisible) send('card:shown');
  notifyVisibility();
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
  drag = null;
  setInteractive(false);
  win.hide();
  // Lo que se veia al cerrar es la base de la proxima apertura y del %/h.
  if (wasVisible) send('card:hidden');
  notifyVisibility();
}

/**
 * Fijar: siempre encima y sin cierre automatico (lo decide el proceso
 * principal con `panel-logic`). Al activarlo se reafirma el nivel
 * 'screen-saver'.
 */
function setPinned(value) {
  pinned = logic.normalizePinned(value);
  if (win && !win.isDestroyed()) win.setAlwaysOnTop(true, 'screen-saver');
}

function isPinned() {
  return pinned;
}

/** ¿Lo ha movido el usuario? */
function isMoved() {
  return moved;
}

/* Arrastre manual: el renderer manda la posicion del puntero en pantalla. */

function startDrag(point) {
  if (!win || !win.isVisible() || !point) return;
  const [x, y] = win.getPosition();
  const [width, height] = win.getSize();
  drag = {
    origin: { x, y },
    start: { x: Number(point.x), y: Number(point.y) },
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
  moved = true;
  win.setBounds({ x: pos.x, y: pos.y, width: drag.size.width, height: drag.size.height });
}

function endDrag() {
  drag = null;
}

/**
 * ¿Se esta arrastrando? Un arrastre sin actividad en `DRAG_IDLE_MS` se da por
 * terminado aqui mismo: si se perdio el `mouseup`, el panel no se queda
 * abierto para siempre (ver panel-logic.arrastreVigente).
 */
function isDragging() {
  if (drag && !logic.arrastreVigente({ drag, now: Date.now() })) {
    drag = null;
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
  get,
  position,
  resize,
  setAnchor,
  setInteractive,
  setPinned,
  isPinned,
  isMoved,
  startDrag,
  moveDrag,
  endDrag,
  isDragging,
  show,
  showAt,
  hide,
  isVisible,
  onVisibilityChange,
  send,
  bounds,
};
