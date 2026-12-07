'use strict';

// La ventana del panel (src/main/card.js, `create`) con un Electron falso:
// las opciones con las que se crea y los manejadores que engancha. Lo que se
// comprueba aqui se midio en Windows real (monitor secundario, 2026-12-07):
//
//   - Sin WS_EX_TOOLWINDOW y sin dueño, el panel salia en Alt+Tab (exstyle
//     0x00200000, owner 0). En Windows se crea como `type: 'toolbar'`, que
//     Electron traduce a WS_EX_TOOLWINDOW: ni Alt+Tab ni barra de tareas. En
//     Linux no se toca (un tipo de ventana cambia como la trata el gestor).
//   - `console-message` con argumentos posicionales hace que Electron avise
//     de que estan obsoletos ("'console-message' arguments are deprecated"):
//     el manejador recibe solo el evento y lee `event.message`.
//
// Node PURO: lo lanza scripts/test.js (npm test).

const path = require('path');
const Module = require('module');
const t = require('./test-lib');

t.fakeHome('usagia-card-window');
const { assert } = t;
const CARD = path.join(__dirname, '..', 'src', 'main', 'card.js');

const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return request === 'electron' ? 'electron' : resolveFilename.call(this, request, ...rest);
};
require.cache.electron = { id: 'electron', filename: 'electron', loaded: true, exports: {} };

/** Carga card.js de cero con la plataforma y los argumentos dados y crea la ventana. */
function createCard({ platform, argv = [] }) {
  const realPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
  const realArgv = process.argv;
  const created = [];
  const logs = [];
  const realLog = console.log;
  class BrowserWindow {
    constructor(options) {
      this.options = options;
      this.handlers = {};
      this.webContents = {
        on: (event, fn) => {
          (this.handlers[event] = this.handlers[event] || []).push(fn);
        },
        setWindowOpenHandler: (fn) => {
          this.openHandler = fn;
        },
        send() {},
      };
      created.push(this);
    }
    isDestroyed() { return false; }
    setAlwaysOnTop() {}
    loadURL() {}
    on() {}
  }
  require.cache.electron.exports = { BrowserWindow, screen: {} };
  delete require.cache[CARD];
  Object.defineProperty(process, 'platform', { value: platform });
  process.argv = [...realArgv.slice(0, 2), ...argv];
  try {
    const card = require(CARD);
    card.create('preload.js');
  } finally {
    Object.defineProperty(process, 'platform', realPlatform);
    process.argv = realArgv;
  }
  const win = created[0];
  return {
    win,
    /** Lanza un `console-message` como Electron 45: un solo argumento, el evento. */
    consoleMessage(event) {
      process.argv = [...realArgv.slice(0, 2), ...argv];
      console.log = (...a) => logs.push(a.join(' '));
      try {
        for (const fn of win.handlers['console-message'] || []) fn(event);
      } finally {
        console.log = realLog;
        process.argv = realArgv;
      }
      return logs;
    },
  };
}

t.section('card.create: ventana del panel');

t.check('en Windows es una ventana de herramientas (toolbar): ni Alt+Tab ni barra de tareas', () => {
  const { win } = createCard({ platform: 'win32' });
  assert.strictEqual(win.options.type, 'toolbar');
  assert.strictEqual(win.options.skipTaskbar, true);
  // Sigue siendo una ventana normal que se activa al abrirla (decidido).
  assert.strictEqual(win.options.focusable, true);
  assert.strictEqual(win.options.alwaysOnTop, false);
});

t.check('en Linux no se le pone tipo de ventana', () => {
  const { win } = createCard({ platform: 'linux' });
  assert.strictEqual(win.options.type, undefined);
  assert.strictEqual(win.options.skipTaskbar, true);
});

t.section('card.create: console-message (--verbose)');

t.check('el manejador recibe solo el evento (sin argumentos obsoletos)', () => {
  const { win } = createCard({ platform: 'win32', argv: ['--verbose'] });
  const handlers = win.handlers['console-message'] || [];
  assert.strictEqual(handlers.length, 1, 'con --verbose se engancha un manejador');
  // Electron avisa de los argumentos obsoletos si el manejador declara mas de uno.
  assert.ok(handlers[0].length <= 1, `el manejador declara ${handlers[0].length} parametros`);
});

t.check('vuelca event.message con el prefijo [tarjeta]', () => {
  const card = createCard({ platform: 'win32', argv: ['--verbose'] });
  const logs = card.consoleMessage({ message: 'clic en el boton de configuracion', level: 'info' });
  assert.deepStrictEqual(logs, ['[tarjeta] clic en el boton de configuracion']);
});

t.check('sin --verbose no engancha nada', () => {
  const { win } = createCard({ platform: 'win32' });
  assert.strictEqual((win.handlers['console-message'] || []).length, 0);
});

t.section('aislamiento de las ventanas (AUD-03 de docs/auditoria-2026-12-07.md)');

const AISLADA = { contextIsolation: true, nodeIntegration: false, sandbox: true };
const aislamiento = (wp) => ({ contextIsolation: wp.contextIsolation, nodeIntegration: wp.nodeIntegration, sandbox: wp.sandbox });

t.check('el panel: contextIsolation, sandbox y sin nodeIntegration, con su preload', () => {
  for (const platform of ['win32', 'linux']) {
    const { win } = createCard({ platform });
    assert.deepStrictEqual(aislamiento(win.options.webPreferences), AISLADA, platform);
    assert.strictEqual(win.options.webPreferences.preload, 'preload.js');
    for (const peligrosa of ['webSecurity', 'allowRunningInsecureContent', 'experimentalFeatures', 'enableBlinkFeatures', 'nodeIntegrationInWorker', 'nodeIntegrationInSubFrames', 'webviewTag']) {
      const value = win.options.webPreferences[peligrosa];
      assert.ok(value === undefined || (peligrosa === 'webSecurity' ? value === true : value === false), `${peligrosa}=${value}`);
    }
  }
});

t.check('la ventana de configuracion: contextIsolation, sandbox y sin nodeIntegration', () => {
  const SETTINGS = path.join(__dirname, '..', 'src', 'main', 'settings.js');
  const created = [];
  class BrowserWindow {
    constructor(options) {
      this.options = options;
      this.webContents = { on() {}, setWindowOpenHandler() {} };
      created.push(this);
    }
    isDestroyed() { return false; }
    removeMenu() {}
    loadURL(url) { this.url = url; }
    once() {}
    on() {}
  }
  require.cache.electron.exports = { BrowserWindow, ipcMain: { handle() {}, on() {} }, shell: {} };
  delete require.cache[SETTINGS];
  require(SETTINGS).open();
  const win = created[0];
  assert.deepStrictEqual(aislamiento(win.options.webPreferences), AISLADA);
  assert.match(win.options.webPreferences.preload, /settings-preload\.js$/);
  assert.strictEqual(win.url, 'app://bundle/settings.html', 'se sirve por app://, no por file://');
});

t.section('navegacion y ventanas nuevas bloqueadas (AUD-14)');

/** Comprueba que una ventana no navega a ningun sitio ni abre ventanas. */
function assertLockedDown(navHandlers, openHandler, name) {
  assert.ok(navHandlers.length >= 1, `${name}: sin will-navigate`);
  for (const url of ['https://evil.example/', 'file:///C:/x.html', 'app://bundle/settings.html']) {
    let prevented = false;
    for (const fn of navHandlers) fn({ preventDefault: () => { prevented = true; } }, url);
    assert.ok(prevented, `${name}: navega a ${url}`);
  }
  assert.strictEqual(typeof openHandler, 'function', `${name}: sin setWindowOpenHandler`);
  assert.deepStrictEqual(openHandler({ url: 'https://evil.example/' }), { action: 'deny' });
}

t.check('el panel no navega ni abre ventanas (los enlaces van por IPC a openExternal)', () => {
  const { win } = createCard({ platform: 'win32' });
  assertLockedDown(win.handlers['will-navigate'] || [], win.openHandler, 'panel');
});

t.check('la ventana de configuracion tampoco', () => {
  const SETTINGS = path.join(__dirname, '..', 'src', 'main', 'settings.js');
  const nav = [];
  let openHandler = null;
  class BrowserWindow {
    constructor(options) {
      this.options = options;
      this.webContents = {
        on: (event, fn) => { if (event === 'will-navigate') nav.push(fn); },
        setWindowOpenHandler: (fn) => { openHandler = fn; },
      };
    }
    isDestroyed() { return false; }
    removeMenu() {}
    loadURL() {}
    once() {}
    on() {}
  }
  require.cache.electron.exports = { BrowserWindow, ipcMain: { handle() {}, on() {} }, shell: {} };
  delete require.cache[SETTINGS];
  require(SETTINGS).open();
  assertLockedDown(nav, openHandler, 'configuracion');
});

t.section('renderer caido: deja rastro y NO relanza nada (AUD-07)');

const fs = require('fs');
const crashLog = path.join(process.env.APPDATA, 'Usagia', 'crash.log');

t.check('el panel: si su renderer se cae, se anota en crash.log y no se recarga ni se relanza', () => {
  const { win } = createCard({ platform: 'win32' });
  let reloads = 0;
  win.webContents.reload = () => { reloads += 1; };
  const handlers = win.handlers['render-process-gone'] || [];
  assert.strictEqual(handlers.length, 1, 'se engancha render-process-gone');
  const realError = console.error;
  console.error = () => {};
  try {
    handlers[0]({}, { reason: 'crashed', exitCode: 5 });
  } finally {
    console.error = realError;
  }
  const text = fs.readFileSync(crashLog, 'utf8');
  assert.match(text, /panel/);
  assert.match(text, /crashed/);
  assert.strictEqual(reloads, 0, 'sin recarga automatica: es una decision de producto');
});

t.check('la ventana de configuracion: lo mismo', () => {
  const SETTINGS = path.join(__dirname, '..', 'src', 'main', 'settings.js');
  const handlers = {};
  class BrowserWindow {
    constructor(options) {
      this.options = options;
      this.webContents = { on: (event, fn) => { handlers[event] = fn; }, setWindowOpenHandler() {} };
    }
    isDestroyed() { return false; }
    removeMenu() {}
    loadURL() {}
    once() {}
    on() {}
  }
  require.cache.electron.exports = { BrowserWindow, ipcMain: { handle() {}, on() {} }, shell: {} };
  delete require.cache[SETTINGS];
  require(SETTINGS).open();
  assert.strictEqual(typeof handlers['render-process-gone'], 'function');
  const realError = console.error;
  console.error = () => {};
  try {
    handlers['render-process-gone']({}, { reason: 'oom', exitCode: 9 });
  } finally {
    console.error = realError;
  }
  assert.match(fs.readFileSync(crashLog, 'utf8'), /configuracion.*oom/);
});

t.finish('OK: ventana del panel');
