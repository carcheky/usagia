'use strict';

// El proceso principal ENTERO (src/main/main.js) con un Electron falso y un
// reloj falso: clic en el icono, raton fuera, arrastre, fijar... y si el panel
// se cierra solo. Es lo que las suites de funciones puras no ven: como se
// enganchan el sondeo del puntero (150 ms), el cierre diferido y el ancla.
//
// Node PURO: lo lanza scripts/test.js (npm test). Sin red (fetch simulado),
// sin PowerShell (getTrayAnchor sustituido) y con HOME falso.

const fs = require('fs');
const path = require('path');
const Module = require('module');
const t = require('./test-lib');

const home = t.fakeHome('usagia-main');
t.mockFetch(() => ({ status: 500, body: 'sin red en las pruebas' }));
const { assert } = t;
const root = path.join(__dirname, '..', 'src', 'main');

/* --------------------------------------------------------- reloj falso */

let now = Date.UTC(2026, 11, 6, 17, 28, 17);
const timers = new Map();
let seq = 0;
Date.now = () => now;
global.setTimeout = (fn, ms) => {
  const id = ++seq;
  timers.set(id, { fn, at: now + (Number(ms) || 0), every: 0 });
  return id;
};
global.setInterval = (fn, ms) => {
  const id = ++seq;
  timers.set(id, { fn, at: now + ms, every: ms });
  return id;
};
global.clearTimeout = (id) => timers.delete(id);
global.clearInterval = global.clearTimeout;

/** Avanza el reloj `ms` ejecutando, en orden, los temporizadores que venzan. */
function advance(ms) {
  if (!Number.isFinite(ms) || ms < 0) throw new Error(`advance(${ms}): tiempo invalido`);
  const end = now + ms;
  for (;;) {
    let next = null;
    for (const entry of timers) if (entry[1].at <= end && (!next || entry[1].at < next[1].at)) next = entry;
    if (!next) break;
    const [id, timer] = next;
    now = timer.at;
    if (timer.every) timer.at += timer.every;
    else timers.delete(id);
    timer.fn();
  }
  now = end;
}

const settle = async () => {
  for (let i = 0; i < 30; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

/* ------------------------------------------------------ Electron falso */

let cursor = { x: 300, y: 300 };
const display = {
  id: 1,
  scaleFactor: 1,
  bounds: { x: 0, y: 0, width: 2560, height: 1080 },
  workArea: { x: 0, y: 0, width: 2560, height: 1032 },
};
const trays = [];
const ipc = {};

class BrowserWindow {
  constructor(options) {
    this.box = { x: 0, y: 0, width: options.width, height: options.height };
    this.shown = false;
    this.webContents = { on() {}, send() {}, isDestroyed: () => false };
  }
  setIgnoreMouseEvents(value) { this.ignoring = value; }
  setAlwaysOnTop() {}
  loadURL() {}
  on() {}
  once() {}
  isDestroyed() { return false; }
  isVisible() { return this.shown; }
  showInactive() { this.shown = true; }
  show() { this.shown = true; }
  hide() { this.shown = false; }
  getBounds() { return { ...this.box }; }
  setBounds(box) { this.box = { ...box }; }
  getSize() { return [this.box.width, this.box.height]; }
  getPosition() { return [this.box.x, this.box.y]; }
  setSize(width, height) { Object.assign(this.box, { width, height }); }
  setFocusable() {}
  focus() {}
  moveTop() {}
}

const electron = {
  app: {
    whenReady: () => Promise.resolve(),
    on() {},
    requestSingleInstanceLock: () => true,
    getVersion: () => '0.0.0',
    getPath: () => process.env.APPDATA,
    isPackaged: false,
    quit() {},
    exit() {},
    setAppUserModelId() {},
    commandLine: { appendSwitch() {} },
  },
  Tray: class {
    constructor() {
      this.handlers = {};
      trays.push(this);
    }
    on(event, fn) { this.handlers[event] = fn; }
    setToolTip() {}
    setImage() {}
    popUpContextMenu() {}
  },
  Menu: { buildFromTemplate: (items) => items },
  screen: {
    getCursorScreenPoint: () => ({ ...cursor }),
    getPrimaryDisplay: () => display,
    getDisplayMatching: () => display,
    getDisplayNearestPoint: () => display,
    getAllDisplays: () => [display],
    on() {},
  },
  nativeImage: {
    createFromPath: () => ({ resize() { return this; }, isEmpty: () => false }),
    createFromBuffer: () => ({ resize() { return this; } }),
  },
  ipcMain: { on: (channel, fn) => { ipc[channel] = fn; }, handle: (channel, fn) => { ipc[channel] = fn; } },
  shell: { openExternal() {} },
  protocol: { handle() {}, registerSchemesAsPrivileged() {} },
  net: { fetch: () => Promise.resolve({}) },
  BrowserWindow,
  Notification: class { static isSupported() { return false; } },
  safeStorage: { isEncryptionAvailable: () => false },
};
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return request === 'electron' ? 'electron' : resolve.call(this, request, ...rest);
};
require.cache.electron = { id: 'electron', filename: 'electron', loaded: true, exports: electron };

/* --------------------------------------------- ancla del icono (sin UIA) */

const ICON = { x: 2026, y: 1032, width: 32, height: 48 };
const hover = require(path.join(root, 'hover'));
let anchorCalls = 0;
hover.getTrayAnchor = async () => {
  anchorCalls += 1;
  return { rect: ICON, hidden: false };
};

const config = require(path.join(root, 'config'));
const panelLogic = require(path.join(root, 'panel-logic'));
config.save({ hoverCloseDelayMs: 1000, debug: true });
const card = require(path.join(root, 'card'));
require(path.join(root, 'main.js'));

const OVER_ICON = { x: ICON.x + 10, y: ICON.y + 10 };
const AWAY = { x: 300, y: 300 };

/** Estado de partida: panel cerrado, sin fijar, raton lejos. */
async function reset() {
  await settle();
  if (card.isVisible()) card.hide();
  config.save({ pinned: false });
  card.setPinned(false);
  cursor = { ...AWAY };
  advance(2000);
}

/** Clic en el icono: el raton esta encima, se abre y se espera al show. */
async function clickIcon() {
  cursor = { ...OVER_ICON };
  advance(500); // el doble clic se filtra con 400 ms
  trays[0].handlers.click();
  await settle();
  advance(150);
}

t.section('panel abierto con clic (main.js con Electron falso):');

t.check('clic en el icono abre el panel y, con el raton fuera, se cierra solo tras hoverCloseDelayMs', async () => {
  await reset();
  await clickIcon();
  assert.strictEqual(card.isVisible(), true, 'el clic lo abre');
  cursor = { ...AWAY };
  advance(900);
  assert.strictEqual(card.isVisible(), true, 'aun no ha pasado el retraso');
  advance(600);
  assert.strictEqual(card.isVisible(), false, 'se cierra solo');
});

t.check('con el raton sobre el panel no se cierra; al salir, si', async () => {
  await reset();
  await clickIcon();
  const box = card.bounds();
  cursor = { x: box.x + 40, y: box.y + 40 };
  advance(5000);
  assert.strictEqual(card.isVisible(), true);
  cursor = { ...AWAY };
  advance(1500);
  assert.strictEqual(card.isVisible(), false);
});

t.check('un clic en el panel (drag-start + drag-end) no impide el cierre', async () => {
  await reset();
  await clickIcon();
  const box = card.bounds();
  cursor = { x: box.x + 40, y: box.y + 40 };
  advance(300);
  ipc['card:drag-start']({}, cursor);
  ipc['card:drag-end']({});
  cursor = { ...AWAY };
  advance(1500);
  assert.strictEqual(card.isVisible(), false);
});

t.check('drag-start SIN drag-end (mouseup perdido) no deja el panel abierto para siempre', async () => {
  await reset();
  await clickIcon();
  const box = card.bounds();
  cursor = { x: box.x + 40, y: box.y + 40 };
  advance(300);
  ipc['card:drag-start']({}, cursor);
  cursor = { ...AWAY };
  advance(panelLogic.DRAG_IDLE_MS + 1500);
  assert.strictEqual(card.isVisible(), false, 'el arrastre caduca y el cierre diferido actua');
});

t.check('un arrastre de verdad (con movimiento) no se corta: el panel sigue abierto mientras se mueve', async () => {
  await reset();
  await clickIcon();
  const box = card.bounds();
  cursor = { x: box.x + 40, y: box.y + 40 };
  advance(300);
  ipc['card:drag-start']({}, cursor);
  for (let i = 0; i < 40; i += 1) {
    // El raton se adelanta a la ventana: fuera de ella durante el arrastre.
    cursor = { x: cursor.x - 5, y: cursor.y - 400 };
    ipc['card:drag-move']({}, { x: cursor.x, y: cursor.y + 400 });
    advance(150);
  }
  assert.strictEqual(card.isVisible(), true, 'arrastrando no se cierra');
  ipc['card:drag-end']({});
});

t.check('fijado no se cierra solo, y el clic lo cierra igual', async () => {
  await reset();
  config.save({ pinned: true });
  await clickIcon();
  cursor = { ...AWAY };
  advance(10000);
  assert.strictEqual(card.isVisible(), true);
  await clickIcon();
  assert.strictEqual(card.isVisible(), false);
});

t.check('el ancla se pide al abrir, pero NO mientras el panel esta a la vista (tooltip vacio = icono "oculto")', async () => {
  await reset();
  const before = anchorCalls;
  await clickIcon();
  assert.ok(anchorCalls > before, 'al abrir con clic se busca el icono');
  const opened = anchorCalls;
  const box = card.bounds();
  cursor = { x: box.x + 40, y: box.y + 40 };
  advance(35000);
  await settle();
  assert.strictEqual(card.isVisible(), true);
  assert.strictEqual(anchorCalls, opened, 'con el panel abierto no se vuelve a buscar');
});

t.check('trazas en debug.log: abrir, cierre armado y cierre por inactividad', async () => {
  await reset();
  const log = path.join(config.userDataDir(), 'debug.log');
  fs.rmSync(log, { force: true });
  await clickIcon();
  cursor = { ...AWAY };
  advance(1500);
  const events = fs
    .readFileSync(log, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line).panel)
    .filter(Boolean);
  for (const name of ['abierto-con-clic', 'estado', 'cierre-armado', 'cerrado-por-inactividad']) {
    assert.ok(events.includes(name), `falta ${name} en ${JSON.stringify(events)}`);
  }
});

t.finish('OK: el proceso principal cierra el panel como debe', () => t.removeDir(home));
