'use strict';

// Extremo a extremo de la migracion v1.0.0 -> version nueva: arranca el
// proceso principal ENTERO (src/main/main.js) con un Electron falso sobre un
// config.json que escribio v1.0.0 (scripts/fixtures/v1.0.0/, generados con
// su codigo real) y comprueba que arranca, pinta las mismas cuentas y que el
// primer guardado no pierde nada.
//
// Es una version reducida del arnes de scripts/test-main.js (Electron falso,
// reloj falso, sin red ni PowerShell, plataforma 'linux'). Va aparte para no
// mezclar la migracion con las secuencias del panel.

const fs = require('fs');
const path = require('path');
const Module = require('module');
const t = require('./test-lib');

const home = t.fakeHome('usagia-migracion-main');
const { assert } = t;
const SRC = path.join(__dirname, '..', 'src');
const root = path.join(SRC, 'main');
const FIX = path.join(__dirname, 'fixtures', 'v1.0.0');
Object.defineProperty(process, 'platform', { value: 'linux' });

/* --------------------------------------------------------- reloj falso */

let now = Date.UTC(2026, 11, 6, 17, 0, 0);
const timers = new Map();
let seq = 0;
Date.now = () => now;
global.setTimeout = (fn, ms, ...args) => {
  const id = ++seq;
  timers.set(id, { fn: () => fn(...args), at: now + Math.max(0, Number(ms) || 0), every: 0 });
  return id;
};
global.setInterval = (fn, ms, ...args) => {
  const id = ++seq;
  timers.set(id, { fn: () => fn(...args), at: now + ms, every: Math.max(1, ms) });
  return id;
};
global.clearTimeout = (id) => timers.delete(id);
global.clearInterval = global.clearTimeout;

const flush = async () => {
  for (let i = 0; i < 30; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

async function advance(ms) {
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
    await flush();
  }
  now = end;
  await flush();
}

/* ------------------------------------------------------ Electron falso */

const DISPLAY = {
  id: 1,
  scaleFactor: 1,
  bounds: { x: 0, y: 0, width: 2560, height: 1080 },
  workArea: { x: 0, y: 0, width: 2560, height: 1032 },
};
const ICON = { x: 2026, y: 1032, width: 32, height: 48 };

function makeElectron(userData) {
  const fake = { ipc: {}, handles: {}, windows: [], trays: [], cursor: { x: 300, y: 300 } };
  class BrowserWindow {
    constructor(options) {
      this.box = { x: 0, y: 0, width: options.width, height: options.height };
      this.shown = false;
      this.sent = [];
      this.webContents = { on() {}, send: (channel, payload) => this.sent.push([channel, payload]), isDestroyed: () => false };
      fake.windows.push(this);
    }
    setIgnoreMouseEvents() {}
    setAlwaysOnTop(value) { this.aot = Boolean(value); }
    isAlwaysOnTop() { return Boolean(this.aot); }
    loadURL() {}
    on() {}
    once() {}
    removeMenu() {}
    isDestroyed() { return false; }
    isVisible() { return this.shown; }
    showInactive() { this.shown = true; }
    show() { this.shown = true; }
    hide() { this.shown = false; }
    focus() {}
    moveTop() {}
    close() {}
    getBounds() { return { ...this.box }; }
    setBounds(box) { this.box = { ...this.box, ...box }; }
    getSize() { return [this.box.width, this.box.height]; }
    getPosition() { return [this.box.x, this.box.y]; }
    setSize(width, height) { Object.assign(this.box, { width, height }); }
    setFocusable() {}
  }
  fake.electron = {
    app: {
      whenReady: () => Promise.resolve(),
      on() {},
      requestSingleInstanceLock: () => true,
      getVersion: () => '1.1.0',
      getPath: () => userData,
      setPath() {},
      isPackaged: false,
      quit() {},
      exit() {},
      commandLine: { appendSwitch() {} },
      dock: null,
    },
    Tray: class {
      constructor() {
        this.handlers = {};
        this.tip = '';
        fake.trays.push(this);
      }
      on(event, fn) { this.handlers[event] = fn; }
      setToolTip(text) { this.tip = text; }
      setImage() {}
      popUpContextMenu() {}
    },
    BrowserWindow,
    Menu: { buildFromTemplate: (items) => items },
    screen: {
      getCursorScreenPoint: () => ({ ...fake.cursor }),
      getPrimaryDisplay: () => DISPLAY,
      getAllDisplays: () => [DISPLAY],
      getDisplayMatching: () => DISPLAY,
      getDisplayNearestPoint: () => DISPLAY,
      on() {},
    },
    nativeImage: { createFromPath: () => ({ setTemplateImage() {} }) },
    // Las llamadas van como si vinieran de una pagina de la app (AUD-14).
    ipcMain: {
      on: (channel, fn) => { fake.ipc[channel] = (event, ...args) => fn(deLaApp(event), ...args); },
      handle: (channel, fn) => { fake.handles[channel] = (event, ...args) => fn(deLaApp(event), ...args); },
    },
    shell: { openExternal() {}, openPath() {}, showItemInFolder() {} },
    protocol: { registerSchemesAsPrivileged() {}, handle() {} },
    net: { request: () => ({ on() {}, end() {}, abort() {} }) },
    Notification: class { static isSupported() { return false; } },
    safeStorage: { isEncryptionAvailable: () => false },
  };
  return fake;
}

/** Un evento IPC que viene de una pagina de la app (app://bundle/...). */
function deLaApp(event) {
  return event && event.senderFrame ? event : { ...(event || {}), senderFrame: { url: 'app://bundle/card.html' } };
}

const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return request === 'electron' ? 'electron' : resolveFilename.call(this, request, ...rest);
};
require.cache.electron = { id: 'electron', filename: 'electron', loaded: true, exports: {} };

/** safeStorage falso y reversible (como DPAPI, pero legible en la prueba). */
const SAFE = {
  isEncryptionAvailable: () => true,
  encryptString: (text) => Buffer.from(`cifrado:${text}`, 'utf8'),
  decryptString: (buffer) => buffer.toString('utf8').replace(/^cifrado:/, ''),
};

/** Arranca main.js con el config.json `name` de v1.0.0 en su carpeta de datos. */
async function boot(name, { safeStorage } = {}) {
  timers.clear();
  for (const key of Object.keys(require.cache)) if (key.startsWith(SRC)) delete require.cache[key];
  const userData = fs.mkdtempSync(path.join(home, 'userData-'));
  const original = fs.readFileSync(path.join(FIX, `${name}.json`), 'utf8');
  fs.writeFileSync(path.join(userData, 'config.json'), original);
  const fake = makeElectron(userData);
  if (safeStorage) fake.electron.safeStorage = safeStorage;
  require.cache.electron.exports = fake.electron;
  global.fetch = async () => {
    throw new Error('sin red en las pruebas');
  };
  // Nada de procesos reales: ni PowerShell (ancla del icono) ni `claude -p`.
  require(path.join(root, 'hover')).getTrayAnchor = async () => ({ rect: ICON, hidden: false });
  require(path.join(root, 'local', 'claude-cli')).run = async () => ({ ok: false, reason: 'no-instalado' });
  require(path.join(root, 'main.js'));
  await flush();
  await advance(10);
  const file = path.join(userData, 'config.json');
  return {
    ...fake,
    userData,
    original,
    raw: () => fs.readFileSync(file, 'utf8'),
    disk: () => JSON.parse(fs.readFileSync(file, 'utf8')),
    card: require(path.join(root, 'card')),
    lastState: () => {
      const states = fake.windows[0].sent.filter(([channel]) => channel === 'state');
      return states.length ? states[states.length - 1][1] : null;
    },
    setCursor(point) {
      fake.cursor = { ...point };
    },
    async click() {
      fake.cursor = { x: ICON.x + 10, y: ICON.y + 10 };
      await advance(450);
      fake.trays[0].handlers.click();
      await flush();
      await advance(150);
    },
  };
}

const cuentas = (name) => JSON.parse(fs.readFileSync(path.join(FIX, `${name}.cuentas.json`), 'utf8'));

t.section('arranque de la version nueva sobre la configuracion de un usuario de v1.0.0:');

t.check('cuentas: arranca, crea el icono y el panel enseña las mismas cuentas activas que v1.0.0', async () => {
  const h = await boot('cuentas');
  assert.strictEqual(h.trays.length, 1, 'icono de la bandeja');
  assert.ok(h.trays[0].tip.startsWith('Usagia'), `tooltip: ${JSON.stringify(h.trays[0].tip)}`);
  await h.click();
  assert.strictEqual(h.card.isVisible(), true, 'el clic abre el panel');
  const state = h.lastState();
  assert.ok(state, 'el panel recibe estado');
  const expected = cuentas('cuentas').filter((a) => a.enabled);
  assert.deepStrictEqual(
    state.providers.map((p) => [p.id, p.label]),
    expected.map((a) => [a.id, a.label]),
  );
});

t.check('cuentas: arrancar y abrir el panel NO reescribe el config.json', async () => {
  const h = await boot('cuentas');
  await h.click();
  await advance(5 * 60 * 1000);
  assert.strictEqual(h.raw(), h.original);
});

t.check('sin-hover: pasar el raton por el icono no abre nada (como pedia showOnHover:false) y el clic si', async () => {
  const h = await boot('sin-hover');
  h.setCursor({ x: ICON.x + 10, y: ICON.y + 10 });
  await advance(5000);
  assert.strictEqual(h.card.isVisible(), false);
  await h.click();
  assert.strictEqual(h.card.isVisible(), true);
});

t.check('cuentas: la chincheta guarda y conserva cuentas, credenciales en claro e intervalo; quita showOnHover', async () => {
  const h = await boot('cuentas');
  await h.click();
  h.ipc['card:pin']();
  await flush();
  const saved = h.disk();
  assert.strictEqual(saved.pinned, true);
  assert.strictEqual(saved.refreshSeconds, 300);
  assert.deepStrictEqual(saved.accounts, JSON.parse(h.original).accounts);
  assert.ok(!('showOnHover' in saved) && !('hoverCloseDelayMs' in saved));
});

/** El texto de un "enc:v1:..." del safeStorage falso (SAFE). */
const claro = (value) =>
  typeof value === 'string' && value.startsWith('enc:v1:')
    ? Buffer.from(value.slice(7), 'base64').toString('utf8').replace(/^cifrado:/, '')
    : value;

// Desde AUD-01 (docs/auditoria-2026-12-07.md) la app no guarda claves en
// claro: sin cifrado, «Guardar» falla (lo prueba test-crypto.js). Esta prueba
// arranca con un cifrado que funciona, como en Windows (DPAPI), y comprueba
// que las claves de v1.0.0 se conservan (ya cifradas).
t.check('ventana de configuracion: abre con las cuentas de v1.0.0 y "Guardar" sin tocar nada las conserva', async () => {
  const h = await boot('cuentas', { safeStorage: SAFE });
  const snap = await h.handles['settings:get']();
  assert.deepStrictEqual(snap.accounts.map((a) => a.id), cuentas('cuentas').map((a) => a.id));
  const result = await h.handles['settings:save']({}, { accounts: snap.accounts, general: snap.general });
  assert.strictEqual(result.ok, true, JSON.stringify(result));
  const saved = h.disk();
  assert.deepStrictEqual(
    saved.accounts.map((a) => [a.id, a.label, a.enabled, claro(a.credentials.apiKey)]),
    JSON.parse(h.original).accounts.map((a) => [a.id, a.label, a.enabled, a.credentials.apiKey]),
  );
  assert.strictEqual(saved.refreshSeconds, 300);
});

t.check('con cifrado disponible: las claves en claro de v1.0.0 siguen en claro hasta que se pulsa "Guardar"', async () => {
  const h = await boot('cuentas', { safeStorage: SAFE });
  h.ipc['card:pin']();
  await flush();
  assert.strictEqual(h.disk().accounts[0].credentials.apiKey, 'mm-key-trabajo-0001', 'la chincheta no cifra');
  const snap = await h.handles['settings:get']();
  await h.handles['settings:save']({}, { accounts: snap.accounts, general: snap.general });
  const saved = h.disk().accounts;
  assert.ok(saved[0].credentials.apiKey.startsWith('enc:v1:'), 'Guardar las cifra');
  // ...y la app las sigue leyendo (descifradas) con el mismo usuario.
  const again = await h.handles['settings:get']();
  assert.strictEqual(again.accounts.find((a) => a.id === 'minimax:trabajo').credentials.apiKey, 'mm-key-trabajo-0001');
});

t.check('truncada: arranca con la autodeteccion y la chincheta deja copia del fichero roto', async () => {
  const h = await boot('truncada');
  assert.strictEqual(h.trays.length, 1);
  await h.click();
  h.ipc['card:pin']();
  await flush();
  const copies = fs.readdirSync(h.userData).filter((f) => f.startsWith('config.ilegible-'));
  assert.strictEqual(copies.length, 1);
  assert.strictEqual(fs.readFileSync(path.join(h.userData, copies[0]), 'utf8'), h.original);
});

t.finish('OK: la version nueva arranca sobre la configuracion de v1.0.0', () => t.removeDir(home));
