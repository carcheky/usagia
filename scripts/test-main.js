'use strict';

// El proceso principal ENTERO (src/main/main.js) con un Electron falso y un
// reloj falso, en SECUENCIAS DE EVENTOS: clic en el icono, raton fuera,
// arrastre, chincheta, reinicio, monitores, menu, ventana de ajustes y
// actualizaciones. Es lo que las suites de funciones puras no ven: como se
// enganchan entre si.
//
// Modelo del panel (definitivo):
//   - hover sobre el icono: solo el tooltip nativo;
//   - clic en el icono: abre el panel; el siguiente clic lo cierra. NO hay
//     ningun cierre automatico;
//   - chincheta: siempre encima (alwaysOnTop) o no; nada que ver con cerrar;
//   - la posicion arrastrada se guarda y se respeta al reabrir y al reiniciar.
//
// Node PURO: lo lanza scripts/test.js (npm test). Sin red (fetch simulado),
// sin PowerShell (getTrayAnchor sustituido) y con HOME falso. La plataforma
// se fija en 'linux' para que el resultado no dependa de la maquina.

const fs = require('fs');
const path = require('path');
const Module = require('module');
const t = require('./test-lib');

const home = t.fakeHome('usagia-main');
const { assert } = t;
const SRC = path.join(__dirname, '..', 'src');
const root = path.join(SRC, 'main');
Object.defineProperty(process, 'platform', { value: 'linux' });

/* --------------------------------------------------------- reloj falso */

let now = Date.UTC(2026, 11, 6, 17, 28, 17);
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

/** Avanza el reloj `ms` ejecutando, en orden, los temporizadores que venzan. */
async function advance(ms) {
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
    await flush();
  }
  now = end;
  await flush();
}

/* ------------------------------------------------------ Electron falso */

const PRIMARY = {
  id: 1,
  scaleFactor: 1,
  bounds: { x: 0, y: 0, width: 2560, height: 1080 },
  workArea: { x: 0, y: 0, width: 2560, height: 1032 },
};
const SECOND = {
  id: 2,
  scaleFactor: 1,
  bounds: { x: 2560, y: 0, width: 1920, height: 1080 },
  workArea: { x: 2560, y: 0, width: 1920, height: 1040 },
};

const inArea = (box, area) =>
  box.x >= area.x &&
  box.y >= area.y &&
  box.x + box.width <= area.x + area.width &&
  box.y + box.height <= area.y + area.height;

function makeElectron(userData, displays, { failTray = false } = {}) {
  const fake = { ipc: {}, handles: {}, rawIpc: {}, rawHandles: {}, protocols: {}, appHandlers: {}, exits: [], relaunches: [], downloads: [], opened: [], clipboard: [], dialog: { calls: [], result: { canceled: true } }, windows: [], trays: [], notifications: [], notificationsSupported: false, login: { open: false, gets: [], sets: [] }, powerHandlers: {}, shortcuts: { registered: new Map(), busy: [], calls: [] }, screenHandlers: {}, displays, cursor: { x: 300, y: 300 } };
  const nearest = (point) =>
    fake.displays.find((d) => point.x >= d.bounds.x && point.x < d.bounds.x + d.bounds.width &&
      point.y >= d.bounds.y && point.y < d.bounds.y + d.bounds.height) || fake.displays[0];

  class BrowserWindow {
    constructor(options) {
      this.options = options;
      this.box = { x: 0, y: 0, width: options.width, height: options.height };
      this.shown = false;
      this.aot = Boolean(options.alwaysOnTop);
      this.aotLevel = null;
      this.ignoring = null;
      this.sent = [];
      this.raised = 0;
      // Orden de las llamadas que tocan el z-order/visibilidad (traer al frente).
      this.calls = [];
      // Los manejadores del renderer se guardan (render-process-gone) y las recargas se cuentan.
      this.wcHandlers = {};
      this.reloads = 0;
      this.webContents = {
        on: (event, fn) => { (this.wcHandlers[event] = this.wcHandlers[event] || []).push(fn); },
        reload: () => { this.reloads += 1; },
        send: (channel, payload) => this.sent.push([channel, payload]),
        isDestroyed: () => false,
      };
      fake.windows.push(this);
    }
    setIgnoreMouseEvents(value) {
      this.ignoring = value;
      if (value) this.calls.push('ignore-mouse');
    }
    setAlwaysOnTop(value, level) {
      this.aot = Boolean(value);
      this.aotLevel = value ? level || null : null;
      this.calls.push(value ? `aot:true:${level || ''}` : 'aot:false');
    }
    isAlwaysOnTop() { return this.aot; }
    loadURL() {}
    on(event) { (this.events = this.events || []).push(event); }
    once() {}
    removeMenu() {}
    isDestroyed() { return false; }
    isVisible() { return this.shown; }
    showInactive() { this.shown = true; this.calls.push('showInactive'); }
    show() { this.shown = true; this.calls.push('show'); }
    hide() { this.shown = false; this.calls.push('hide'); }
    focus() { this.calls.push('focus'); }
    moveTop() { this.raised += 1; this.calls.push('moveTop'); }
    close() {}
    getNativeWindowHandle() { return Buffer.alloc(8); }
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
      // Los eventos de la app se guardan (before-quit, session-end...) y
      // relaunch/exit se anotan: el watchdog los usa.
      on: (event, fn) => { (fake.appHandlers[event] = fake.appHandlers[event] || []).push(fn); },
      requestSingleInstanceLock: () => true,
      getVersion: () => '1.0.0-beta.0100',
      getPath: () => userData,
      setPath() {},
      isPackaged: false,
      quit() {},
      exit: (code) => fake.exits.push(code),
      relaunch: (opts) => fake.relaunches.push(opts),
      commandLine: { appendSwitch() {} },
      dock: null,
      // Registro de arranque (S6): ake.login.open es lo que dice el sistema.
      getLoginItemSettings: (opts) => { fake.login.gets.push(opts); return { openAtLogin: fake.login.open }; },
      setLoginItemSettings: (opts) => { fake.login.sets.push(opts); fake.login.open = opts.openAtLogin; },
    },
    // Atajo global (S8b): captura lo registrado; `fake.shortcuts.busy` = aceleradores ocupados por otra app.
    globalShortcut: {
      register: (acc, fn) => {
        fake.shortcuts.calls.push(acc);
        if (fake.shortcuts.busy.includes(acc)) return false;
        fake.shortcuts.registered.set(acc, fn);
        return true;
      },
      unregister: (acc) => { fake.shortcuts.registered.delete(acc); },
      unregisterAll: () => { fake.shortcuts.registered.clear(); },
    },
    // Suspender/desbloquear (S9): h.power('resume') dispara los manejadores.
    powerMonitor: { on: (event, fn) => { (fake.powerHandlers[event] = fake.powerHandlers[event] || []).push(fn); } },
    Tray: class {
      constructor() {
        if (failTray) throw new Error('bandeja rota');
        this.handlers = {};
        this.tip = '';
        fake.trays.push(this);
      }
      on(event, fn) { this.handlers[event] = fn; }
      setToolTip(text) { this.tip = text; }
      setImage(image) { this.images = (this.images || []).concat([image && image.file]); }
      popUpContextMenu(menu) { this.lastMenu = menu; }
    },
    BrowserWindow,
    Menu: { buildFromTemplate: (items) => items },
    screen: {
      getCursorScreenPoint: () => ({ ...fake.cursor }),
      getPrimaryDisplay: () => fake.displays[0],
      getAllDisplays: () => fake.displays.slice(),
      getDisplayMatching: (rect) => nearest({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }),
      getDisplayNearestPoint: (point) => nearest(point),
      on: (event, fn) => { fake.screenHandlers[event] = fn; },
    },
    nativeImage: { createFromPath: (file) => ({ file: path.basename(String(file)), setTemplateImage() {} }) },
    // Desde AUD-14 cada canal mira quien lo llama (`event.senderFrame.url`).
    // Las llamadas de las pruebas van como si vinieran de la propia app; el
    // manejador crudo queda en raw* para probar la guarda con emisores ajenos.
    ipcMain: {
      on: (channel, fn) => {
        fake.rawIpc[channel] = fn;
        fake.ipc[channel] = (event, ...args) => fn(deLaApp(event), ...args);
      },
      handle: (channel, fn) => {
        fake.rawHandles[channel] = fn;
        fake.handles[channel] = (event, ...args) => fn(deLaApp(event), ...args);
      },
    },
    shell: { openExternal: (url) => fake.opened.push(url), openPath() {}, showItemInFolder() {} },
    clipboard: { writeText: (text) => fake.clipboard.push(text) },
    dialog: { showSaveDialog: async (...args) => { fake.dialog.calls.push(args); return fake.dialog.result; } },
    // El manejador de `app://` se guarda para probar su guarda de rutas.
    protocol: { registerSchemesAsPrivileged() {}, handle: (scheme, fn) => { fake.protocols[scheme] = fn; } },
    // La descarga de la actualizacion: una peticion que no termina nunca (se
    // queda en "downloading", que es lo que se comprueba).
    net: {
      request: (opts) => {
        // Se anota cada descarga pedida (una version no verificable no debe pedir ninguna).
        fake.downloads.push(opts && opts.url);
        return { on() {}, end() {}, abort() {} };
      },
    },
    // Por defecto, sin soporte (como hasta ahora). Con `fake.notificationsSupported = true`
    // captura cada aviso mostrado en `fake.notifications` (S1).
    Notification: class {
      static isSupported() { return fake.notificationsSupported; }
      constructor(options) { this.options = options; this.handlers = {}; }
      on(event, fn) { this.handlers[event] = fn; }
      show() { fake.notifications.push(this.options); }
    },
    // Cifrado que funciona y es reversible, como DPAPI en Windows. Desde AUD-01
    // (docs/auditoria-2026-12-07.md) la app no guarda claves en claro: sin
    // cifrado, «Guardar» falla (eso lo prueba test-crypto.js).
    safeStorage: {
      isEncryptionAvailable: () => true,
      encryptString: (text) => Buffer.from(`cifrado:${text}`, 'utf8'),
      decryptString: (buffer) => buffer.toString('utf8').replace(/^cifrado:/, ''),
      isAsyncEncryptionAvailable: async () => true,
      encryptStringAsync: async (text) => Buffer.from(`cifrado:${text}`, 'utf8'),
      decryptStringAsync: async (buffer) => ({ result: buffer.toString('utf8').replace(/^cifrado:/, ''), shouldReEncrypt: false }),
    },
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

/* ------------------------------------------------------------ arranque */

const ICON = { x: 2026, y: 1032, width: 32, height: 48 };
const OVER_ICON = { x: ICON.x + 10, y: ICON.y + 10 };
const AWAY = { x: 300, y: 300 };
// SHA-256 de los binarios de prueba (10 bytes a cero): desde AUD-02
// (docs/auditoria-2026-12-07.md) sin el `digest` de GitHub no se baja nada.
const SHA_10_CEROS = 'sha256:01d448afd928065458cf670b60f5a594d735af0172c8d67f22a81680132681ca';

// Manifiesto firmado de cada release de prueba (AUD-02, capa 2). La clave de
// PRUEBA se genera aqui; boot() hace que main.js la acepte (la clave fijada
// de verdad se prueba en test-updates.js). `MANIFESTS` sirve los ficheros
// por su URL, como GitHub.
const nodeCrypto = require('crypto');
const TEST_KEYS = nodeCrypto.generateKeyPairSync('ed25519');
const OTHER_KEYS = nodeCrypto.generateKeyPairSync('ed25519');
const MANIFESTS = new Map();
function manifestAssets(tag, name, { key = TEST_KEYS, sha256 = SHA_10_CEROS.slice(7), sign = true } = {}) {
  const um = require(path.join(root, 'update-manifest'));
  const text = um.buildManifest(tag.replace(/^v/, ''), [{ name, sha256 }]);
  const url = `https://x/${tag}/checksums.txt`;
  MANIFESTS.set(url, text);
  MANIFESTS.set(`${url}.sig`, sign ? um.signManifest(text, key.privateKey.export({ type: 'pkcs8', format: 'pem' })) : '');
  return [
    { name: 'checksums.txt', size: text.length, browser_download_url: url },
    { name: 'checksums.txt.sig', size: 88, browser_download_url: `${url}.sig` },
  ];
}
const BASE = { accounts: [{ id: 'mm', provider: 'minimax', label: 'MM', enabled: false }], updateCheck: false };
const RELEASE = {
  tag_name: 'v1.0.0-beta.0200',
  prerelease: true,
  html_url: 'https://github.com/carcheky/usagia/releases/tag/v1.0.0-beta.0200',
  assets: [
    { name: 'Usagia-1.0.0-beta.0200-linux-x86_64.AppImage', size: 10, browser_download_url: 'https://x/a', digest: SHA_10_CEROS },
    ...manifestAssets('v1.0.0-beta.0200', 'Usagia-1.0.0-beta.0200-linux-x86_64.AppImage'),
  ],
};

let userData = null;

/**
 * Arranca main.js de cero. `config` escribe el config.json (arranque
 * limpio); `restart: true` conserva la carpeta de datos (reinicio simulado).
 */
async function boot({ config: initial = BASE, restart = false, displays = [PRIMARY], packaged = false, fetch, failTray = false, notify = false, beforeMain } = {}) {
  timers.clear();
  for (const key of Object.keys(require.cache)) if (key.startsWith(SRC)) delete require.cache[key];
  if (!restart) {
    userData = fs.mkdtempSync(path.join(home, 'userData-'));
    fs.writeFileSync(path.join(userData, 'config.json'), JSON.stringify(initial, null, 2));
  }
  const fake = makeElectron(userData, displays.slice(), { failTray });
  fake.electron.app.isPackaged = packaged;
  fake.notificationsSupported = notify;
  if (beforeMain) beforeMain(fake);
  require.cache.electron.exports = fake.electron;
  fake.fetchCalls = [];
  global.fetch = async (url, options) => {
    fake.fetchCalls.push(String(url));
    if (MANIFESTS.has(String(url))) {
      const body = MANIFESTS.get(String(url));
      return { ok: true, status: 200, text: async () => body };
    }
    if (fetch) return fetch(url, options);
    throw new Error('sin red en las pruebas');
  };
  fake.anchorCalls = 0;
  const hover = require(path.join(root, 'hover'));
  hover.getTrayAnchor = async () => {
    fake.anchorCalls += 1;
    return { rect: ICON, hidden: false };
  };
  // Detector de «panel tapado» falso (el de verdad es PowerShell): responde
  // `cover.covered` a los `cover.delayMs` (reloj falso), falla con `fail` y
  // no responde nunca con `hang`.
  fake.cover = { covered: false, by: 'Bloc de notas [Notepad]', delayMs: 20, fail: false, hang: false, calls: 0 };
  const covered = require(path.join(root, 'covered'));
  covered.check = () => {
    fake.cover.calls += 1;
    return new Promise((resolve, reject) => {
      if (fake.cover.hang) return;
      setTimeout(() => {
        if (fake.cover.fail) reject(new Error('detector roto'));
        else resolve({ covered: fake.cover.covered, by: fake.cover.by });
      }, fake.cover.delayMs);
    });
  };
  // main.js acepta la clave de PRUEBA (la fijada de verdad se prueba en test-updates.js).
  const um = require(path.join(root, 'update-manifest'));
  const verifyReal = um.verifyManifest;
  um.verifyManifest = (input, opts) => verifyReal(input, { publicKeys: [TEST_KEYS.publicKey], ...(opts || {}) });
  require(path.join(root, 'main.js'));
  await flush();
  await advance(10);
  const card = require(path.join(root, 'card'));
  const config = require(path.join(root, 'config'));
  const panelLogic = require(path.join(root, 'panel-logic'));
  const h = {
    ...fake,
    userData,
    card,
    config,
    panelLogic,
    get anchorCalls() {
      return fake.anchorCalls;
    },
    win: () => fake.windows[0],
    tray: () => fake.trays[0],
    visible: () => card.isVisible(),
    setCursor: (point) => { fake.cursor = { ...point }; },
    power: (event) => (fake.powerHandlers[event] || []).forEach((fn) => fn()),
    disk: () => JSON.parse(fs.readFileSync(path.join(userData, 'config.json'), 'utf8')),
    lastState: () => {
      const states = fake.windows[0].sent.filter(([channel]) => channel === 'state');
      return states.length ? states[states.length - 1][1] : null;
    },
    menu: () => {
      fake.trays[0].handlers['right-click']();
      return fake.trays[0].lastMenu;
    },
    menuItem: (re) => h.menu().find((item) => re.test(item.label || '')),
  };
  return h;
}

/** Clic en el icono: el raton esta encima (y fuera del filtro del doble clic). */
async function click(h) {
  h.setCursor(OVER_ICON);
  await advance(450);
  h.tray().handlers.click();
  await flush();
  await advance(150);
}

const cardPoint = (h) => {
  const box = h.card.bounds();
  return { x: box.x + 60, y: box.y + 40 };
};

/** Arrastra el panel `dx`,`dy` (mousedown, movimientos, mouseup). */
async function drag(h, dx, dy) {
  const start = cardPoint(h);
  h.setCursor(start);
  await advance(150);
  h.ipc['card:drag-start']({}, start);
  for (let i = 1; i <= 4; i += 1) {
    const point = { x: start.x + (dx * i) / 4, y: start.y + (dy * i) / 4 };
    h.setCursor(point);
    h.ipc['card:drag-move']({}, point);
    await advance(50);
  }
  h.ipc['card:drag-end']({});
  await flush();
}

const okReleases = async () => ({ ok: true, status: 200, text: async () => JSON.stringify([RELEASE]) });

/* -------------------------------------------- clic abre, clic cierra */

t.section('panel: clic abre, clic cierra, y nada lo cierra solo:');

t.check('sin chincheta: clic -> apartar el raton (sin entrar nunca en el panel) -> 10 s -> cerrado', async () => {
  const h = await boot();
  await click(h);
  assert.strictEqual(h.visible(), true, 'el clic lo abre');
  h.setCursor(AWAY);
  await advance(9700);
  assert.strictEqual(h.visible(), true, 'antes de 10 s sigue abierto');
  await advance(600);
  assert.strictEqual(h.visible(), false, 'a los 10 s se oculta solo');
});

t.check('sin chincheta: apartar 9 s -> volver al panel -> no se cierra; al irse otra vez cuenta 10 s de nuevo', async () => {
  const h = await boot();
  await click(h);
  h.setCursor(AWAY);
  await advance(9000);
  h.setCursor(cardPoint(h));
  await advance(30000);
  assert.strictEqual(h.visible(), true, 'con el raton encima no se cierra');
  h.setCursor(AWAY);
  await advance(9700);
  assert.strictEqual(h.visible(), true, 'la cuenta empieza de cero');
  await advance(600);
  assert.strictEqual(h.visible(), false);
});

t.check('sin chincheta: el raton sobre el icono tampoco deja que se cierre', async () => {
  const h = await boot();
  await click(h);
  await advance(60000);
  assert.strictEqual(h.visible(), true);
});

t.check('fijar con el cierre pendiente lo cancela; desfijar con el panel abierto lo rearma (10 s desde ahi)', async () => {
  const h = await boot();
  await click(h);
  h.setCursor(AWAY);
  await advance(8000);
  h.ipc['card:pin']({});
  await advance(10 * 60 * 1000);
  assert.strictEqual(h.visible(), true, 'fijado: 10 min y sigue abierto');
  h.ipc['card:pin']({});
  await advance(9700);
  assert.strictEqual(h.visible(), true, 'recien desfijado: cuenta desde cero');
  await advance(600);
  assert.strictEqual(h.visible(), false, 'a los 10 s de desfijarlo se oculta');
});

t.check('arrastrando no se cierra aunque el raton vaya por delante del panel; al soltar y apartarse, si', async () => {
  const h = await boot();
  await click(h);
  const start = cardPoint(h);
  h.setCursor(start);
  await advance(150);
  h.ipc['card:drag-start']({}, start);
  for (let i = 1; i <= 15; i += 1) {
    // El puntero fuera del panel (la ventana va un paso por detras).
    h.setCursor({ x: 10, y: 10 + i });
    h.ipc['card:drag-move']({}, { x: start.x - i, y: start.y - i });
    await advance(1000);
  }
  assert.strictEqual(h.visible(), true, '15 s arrastrando y sigue abierto');
  h.ipc['card:drag-end']({});
  h.setCursor(AWAY);
  await advance(10300);
  assert.strictEqual(h.visible(), false, 'soltado y lejos: 10 s y se oculta');
});

t.check('clic -> clic -> cerrado', async () => {
  const h = await boot();
  await click(h);
  assert.strictEqual(h.visible(), true);
  await click(h);
  assert.strictEqual(h.visible(), false, 'el segundo clic lo cierra');
});

t.check('el hover sobre el icono no abre el panel (solo el tooltip nativo)', async () => {
  const h = await boot();
  h.setCursor(OVER_ICON);
  await advance(5000);
  assert.strictEqual(h.visible(), false);
  assert.ok(h.tray().tip.startsWith('Usagia'), `tooltip: ${JSON.stringify(h.tray().tip)}`);
});

t.check('un clic dentro del panel (mousedown + mouseup) y apartar: sigue abierto y nunca es click-through', async () => {
  const h = await boot();
  await click(h);
  h.setCursor(cardPoint(h));
  await advance(300);
  h.ipc['card:drag-start']({}, cardPoint(h));
  h.ipc['card:drag-end']({});
  h.setCursor(AWAY);
  await advance(6300);
  assert.strictEqual(h.visible(), true);
  assert.ok(!h.win().calls.includes('ignore-mouse'), `ventana normal, sin click-through: ${JSON.stringify(h.win().calls)}`);
});

t.check('mousedown sin mouseup: el arrastre caduca (sin cerrarse)', async () => {
  const h = await boot();
  await click(h);
  h.setCursor(cardPoint(h));
  await advance(300);
  h.ipc['card:drag-start']({}, cardPoint(h));
  h.setCursor(AWAY);
  await advance(h.panelLogic.DRAG_IDLE_MS + 500);
  assert.strictEqual(h.card.isDragging(), false, 'el arrastre colgado caduca');
  assert.strictEqual(h.visible(), true, 'sin cerrarse');
});

t.check('clic en el icono a mitad de arrastre: se cierra, el arrastre se olvida y un drag-move tardio no mueve', async () => {
  const h = await boot();
  await click(h);
  h.setCursor(cardPoint(h));
  await advance(300);
  h.ipc['card:drag-start']({}, cardPoint(h));
  await click(h);
  assert.strictEqual(h.visible(), false);
  assert.strictEqual(h.card.isDragging(), false);
  const before = h.card.bounds();
  h.ipc['card:drag-move']({}, { x: 10, y: 10 });
  assert.deepStrictEqual(h.card.bounds(), before, 'no se mueve');
});

t.check('el ancla se busca al abrir, pero NO con el panel a la vista (tooltip vacio = icono "oculto")', async () => {
  const h = await boot();
  const before = h.anchorCalls;
  await click(h);
  assert.ok(h.anchorCalls > before, 'al abrir con clic se busca el icono');
  const opened = h.anchorCalls;
  await advance(35000);
  assert.strictEqual(h.visible(), true);
  assert.strictEqual(h.anchorCalls, opened, 'con el panel abierto no se vuelve a buscar');
});

/* ---------------------------------------------------------- chincheta */

t.section('chincheta: siempre encima, o no:');

/**
 * Llamadas a la ventana hechas por `fn` (un clic, fijar...), en orden.
 */
async function callsDuring(h, fn) {
  const from = h.win().calls.length;
  await fn();
  return h.win().calls.slice(from);
}

/**
 * ¿`calls` muestra el panel como una ventana NORMAL activada? `show()` +
 * `focus()` y NUNCA topmost, ni un instante. Si se subiera sin activarlo
 * (topmost y soltar con `showInactive`), la ventana que estaba activa seguiria
 * siendolo y un clic en ella no la pondria por encima del panel (medido en
 * Windows real: docs/panel.md, «Ventana normal»).
 */
function assertActivatedNormal(calls, what) {
  assert.ok(!calls.some((c) => c.startsWith('aot:true')), `${what}: nunca topmost: ${JSON.stringify(calls)}`);
  assert.ok(!calls.includes('showInactive'), `${what}: no se muestra sin activar: ${JSON.stringify(calls)}`);
  const shown = calls.indexOf('show');
  const focused = calls.lastIndexOf('focus');
  assert.ok(focused >= 0, `${what}: se activa (focus): ${JSON.stringify(calls)}`);
  assert.ok(shown < 0 || shown < focused, `${what}: se muestra y luego se activa: ${JSON.stringify(calls)}`);
}

t.check('sin chincheta la ventana es NORMAL: activable, no siempre encima y sin click-through', async () => {
  const h = await boot();
  assert.notStrictEqual(h.win().options.focusable, false, 'focusable (no WS_EX_NOACTIVATE)');
  assert.strictEqual(h.win().aot, false, 'sin chincheta, alwaysOnTop false');
  await click(h);
  h.setCursor(AWAY);
  await advance(1000);
  h.setCursor(cardPoint(h));
  await advance(1000);
  assert.ok(!h.win().calls.includes('ignore-mouse'), `nunca click-through: ${JSON.stringify(h.win().calls)}`);
});

t.check('sin chincheta: abrir lo muestra y lo ACTIVA (show + focus), sin pasar por topmost', async () => {
  const h = await boot();
  const calls = await callsDuring(h, () => click(h));
  assert.strictEqual(h.visible(), true);
  assertActivatedNormal(calls, 'clic');
  assert.strictEqual(h.win().aot, false, 'no se queda siempre encima');
});

t.check('quitar la chincheta con el panel abierto: alwaysOnTop false, sigue abierto y activable', async () => {
  const h = await boot({ config: { ...BASE, pinned: true } });
  await click(h);
  assert.strictEqual(h.win().aot, true);
  const calls = await callsDuring(h, async () => {
    h.ipc['card:pin']({});
    await advance(2000);
  });
  assert.strictEqual(h.win().aot, false, 'sin chincheta, alwaysOnTop false');
  assert.ok(!calls.some((c) => c.startsWith('aot:true')), `no vuelve a topmost: ${JSON.stringify(calls)}`);
  assert.strictEqual(h.visible(), true, 'sigue abierto');
  assert.notStrictEqual(h.win().options.focusable, false, 'el clic en la chincheta lo activa (ventana activable)');
});

t.check('sin chincheta: clic cierra (toggle igual) y reabrir lo vuelve a subir al frente', async () => {
  const h = await boot();
  await click(h);
  const closing = await callsDuring(h, () => click(h));
  assert.strictEqual(h.visible(), false, 'el segundo clic lo cierra');
  assert.ok(!closing.some((c) => c.startsWith('aot:true')), `cerrar no sube nada: ${JSON.stringify(closing)}`);
  const reopen = await callsDuring(h, () => click(h));
  assert.strictEqual(h.visible(), true);
  assertActivatedNormal(reopen, 'reabrir');
  assert.strictEqual(h.win().aot, false);
});

t.check('sin chincheta: con el panel abierto, refrescos y el rearmado del cierre no lo vuelven a subir', async () => {
  const h = await boot();
  await click(h);
  const later = await callsDuring(h, async () => {
    h.setCursor(AWAY);
    await advance(3000);
    h.setCursor(cardPoint(h));
    await advance(300);
    h.ipc['card:refresh']({});
    await advance(2000);
  });
  assert.strictEqual(h.visible(), true);
  assert.ok(!later.some((c) => c.startsWith('aot:true')), `sin subidas extra: ${JSON.stringify(later)}`);
});

t.check('con chincheta: abrir no lo baja nunca (alwaysOnTop true screen-saver todo el rato) y lo activa', async () => {
  const h = await boot({ config: { ...BASE, pinned: true } });
  assert.strictEqual(h.win().aot, true);
  const calls = await callsDuring(h, () => click(h));
  assert.strictEqual(h.visible(), true);
  assert.ok(!calls.includes('aot:false'), `fijado no se suelta: ${JSON.stringify(calls)}`);
  assert.strictEqual(h.win().aot, true);
  assert.strictEqual(h.win().aotLevel, 'screen-saver');
  assert.ok(calls.includes('focus'), `se activa como al abrir sin chincheta: ${JSON.stringify(calls)}`);
});

t.check('fijar con el panel abierto lo deja encima y no lo baja; desfijar lo suelta', async () => {
  const h = await boot();
  await click(h);
  const pin = await callsDuring(h, async () => {
    h.ipc['card:pin']({});
    await advance(5000);
  });
  assert.ok(!pin.includes('aot:false'), `fijar no lo baja: ${JSON.stringify(pin)}`);
  assert.strictEqual(h.win().aot, true);
  h.ipc['card:pin']({});
  assert.strictEqual(h.win().aot, false);
});

t.check('chincheta -> alwaysOnTop true (screen-saver); quitarla -> false; se guarda', async () => {
  const h = await boot();
  await click(h);
  h.ipc['card:pin']({});
  assert.strictEqual(h.win().aot, true);
  assert.strictEqual(h.win().aotLevel, 'screen-saver');
  assert.strictEqual(h.disk().pinned, true, 'en disco');
  assert.strictEqual(h.lastState().pinned, true, 'el boton lo refleja');
  h.ipc['card:pin']({});
  assert.strictEqual(h.win().aot, false);
  assert.strictEqual(h.disk().pinned, false);
  assert.strictEqual(h.lastState().pinned, false);
});

t.check('la chincheta sobrevive a un reinicio: la ventana nace siempre encima y el boton sale pulsado', async () => {
  let h = await boot();
  h.ipc['card:pin']({});
  h = await boot({ restart: true });
  assert.strictEqual(h.win().aot, true, 'tras reiniciar, alwaysOnTop true');
  assert.strictEqual(h.card.isPinned(), true);
  await click(h);
  assert.strictEqual(h.lastState().pinned, true, 'el primer estado al abrir ya lleva pinned');
});

t.check('fijado tampoco se cierra solo; el clic en el icono lo cierra igual', async () => {
  const h = await boot({ config: { ...BASE, pinned: true } });
  await click(h);
  h.setCursor(AWAY);
  await advance(60000);
  assert.strictEqual(h.visible(), true);
  await click(h);
  assert.strictEqual(h.visible(), false);
});

/* ------------------------------------------- clic con el panel tapado */

t.section('clic en el icono con el panel abierto pero TAPADO por otra ventana:');

/** Eventos `panel` (con sus detalles) de debug.log. */
const panelEvents = () =>
  fs
    .readFileSync(path.join(userData, 'debug.log'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((entry) => entry.panel);

t.check('abierto + tapado: el clic lo sube al frente activandolo (sin topmost) y NO lo cierra', async () => {
  const h = await boot();
  await click(h);
  h.cover.covered = true;
  const calls = await callsDuring(h, () => click(h));
  assert.strictEqual(h.visible(), true, 'sigue abierto');
  assert.ok(!calls.includes('hide'), `no se oculta: ${JSON.stringify(calls)}`);
  assertActivatedNormal(calls, 'subir');
  assert.strictEqual(h.win().aot, false, 'no se queda siempre encima');
  assert.strictEqual(h.cover.calls, 1, 'se pregunto al detector');
  h.cover.covered = false;
  await click(h);
  assert.strictEqual(h.visible(), false, 'ya a la vista, el siguiente clic lo cierra');
});

t.check('perder el foco no cierra ni cambia nada (nadie escucha blur); el clic en el icono sigue el toggle', async () => {
  const h = await boot();
  await click(h);
  assert.ok(!(h.win().events || []).includes('blur'), `sin cierre por perdida de foco: ${JSON.stringify(h.win().events)}`);
  // Al pulsar el icono el panel ya ha perdido el foco: lo que decide es si
  // esta tapado (z-order), no el foco. A la vista -> cierra.
  await click(h);
  assert.strictEqual(h.visible(), false);
});

t.check('abierto + a la vista: el clic lo cierra (toggle de siempre)', async () => {
  const h = await boot();
  await click(h);
  await click(h);
  assert.strictEqual(h.visible(), false);
  assert.strictEqual(h.cover.calls, 1, 'se pregunto al detector');
});

t.check('cerrado: el clic lo abre y lo sube sin preguntar al detector (ni arranca nada para luego)', async () => {
  const h = await boot();
  h.cover.covered = true;
  const calls = await callsDuring(h, () => click(h));
  assert.strictEqual(h.visible(), true);
  assertActivatedNormal(calls, 'abrir');
  assert.strictEqual(h.cover.calls, 0, 'con el panel cerrado no hay nada que tapar');
});

t.check('con chincheta y a la vista: el clic lo cierra (tras preguntar al detector)', async () => {
  const h = await boot({ config: { ...BASE, pinned: true } });
  await click(h);
  await click(h);
  assert.strictEqual(h.visible(), false);
  assert.strictEqual(h.cover.calls, 1, 'tambien fijado se pregunta: una ventana siempre encima puede taparlo');
});

t.check('con chincheta y tapado por una ventana siempre encima: el clic lo sube y sigue siempre encima', async () => {
  const h = await boot({ config: { ...BASE, pinned: true, debug: true } });
  await click(h);
  h.cover.covered = true;
  h.cover.by = 'Administrador de tareas [TaskManagerWindow]';
  const calls = await callsDuring(h, () => click(h));
  assert.strictEqual(h.visible(), true, 'no se cierra');
  assert.ok(!calls.includes('hide'), JSON.stringify(calls));
  assert.ok(!calls.includes('aot:false'), `fijado no se suelta nunca: ${JSON.stringify(calls)}`);
  assert.ok(calls.includes('focus'), `se sube activandolo: ${JSON.stringify(calls)}`);
  assert.strictEqual(h.win().aot, true, 'sigue siempre encima');
  assert.strictEqual(h.win().aotLevel, 'screen-saver');
  const last = panelEvents().filter((e) => e.panel === 'clic-icono').pop();
  assert.strictEqual(last.accion, 'subir');
  assert.strictEqual(last.por, 'Administrador de tareas [TaskManagerWindow]');
  h.cover.covered = false;
  await click(h);
  assert.strictEqual(h.visible(), false, 'ya a la vista, el siguiente clic lo cierra');
});

t.check('el detector falla: cae al toggle (cierra) y lo deja en la traza', async () => {
  const h = await boot({ config: { ...BASE, debug: true } });
  await click(h);
  h.cover.fail = true;
  await click(h);
  assert.strictEqual(h.visible(), false, 'cerrado como siempre');
  const last = panelEvents().filter((e) => e.panel === 'clic-icono').pop();
  assert.ok(last, 'hay traza clic-icono');
  assert.strictEqual(last.accion, 'cerrar');
  assert.strictEqual(last.covered, null);
  assert.ok(/roto/.test(last.error || ''), JSON.stringify(last));
});

t.check('el detector no responde: a los COVER_TIMEOUT_MS cae al toggle (cierra)', async () => {
  const h = await boot({ config: { ...BASE, debug: true } });
  await click(h);
  h.cover.hang = true;
  h.setCursor(OVER_ICON);
  await advance(450);
  h.tray().handlers.click();
  await advance(h.panelLogic.COVER_TIMEOUT_MS - 50);
  assert.strictEqual(h.visible(), true, 'mientras se espera, no se hace nada');
  await advance(100);
  assert.strictEqual(h.visible(), false, 'pasado el tope, cierra');
  const last = panelEvents().filter((e) => e.panel === 'clic-icono').pop();
  assert.strictEqual(last.accion, 'cerrar');
  assert.ok(/tiempo/.test(last.error || ''), JSON.stringify(last));
});

t.check('doble clic rapido con el panel tapado: una sola accion (subido y abierto)', async () => {
  const h = await boot();
  await click(h);
  h.cover.covered = true;
  h.setCursor(OVER_ICON);
  await advance(450);
  h.tray().handlers.click();
  await advance(100);
  h.tray().handlers.click();
  await advance(600);
  assert.strictEqual(h.visible(), true);
  assert.strictEqual(h.cover.calls, 1, 'el segundo clic del doble clic no cuenta');
});

t.check('un clic mientras se evalua el anterior no hace nada (ni cierra ni pregunta otra vez)', async () => {
  const h = await boot();
  await click(h);
  h.cover.covered = true;
  h.cover.delayMs = 900;
  h.setCursor(OVER_ICON);
  await advance(450);
  h.tray().handlers.click();
  await advance(500);
  h.tray().handlers.click(); // fuera del filtro de 400 ms, pero con la consulta en marcha
  await advance(600);
  assert.strictEqual(h.visible(), true, 'subido, no cerrado');
  assert.strictEqual(h.cover.calls, 1);
});

t.check('tras subirlo, el ocultado a los 10 s se rearma desde cero (como al abrir)', async () => {
  const h = await boot();
  await click(h);
  h.setCursor(AWAY);
  await advance(8000);
  h.cover.covered = true;
  // Clic sin pasar el raton por el icono (el sondeo no ve el puntero encima):
  // lo que rearma la cuenta es la subida, no el hover.
  h.tray().handlers.click();
  await advance(9500);
  assert.strictEqual(h.visible(), true, 'a los 9,5 s de subirlo sigue abierto');
  await advance(1000);
  assert.strictEqual(h.visible(), false, 'y a los 10 s se oculta');
});

t.check('si se oculta solo mientras se evalua, el clic lo abre (no lo deja cerrado)', async () => {
  const h = await boot();
  await click(h);
  h.cover.hang = true;
  await advance(450); // fuera del filtro del doble clic
  h.tray().handlers.click();
  h.card.hide();
  await advance(h.panelLogic.COVER_TIMEOUT_MS + 100);
  assert.strictEqual(h.visible(), true);
});

t.check('traza clic-icono en debug.log: accion, covered, por y ms', async () => {
  const h = await boot({ config: { ...BASE, debug: true } });
  await click(h);
  h.cover.covered = true;
  await click(h);
  const clics = panelEvents().filter((e) => e.panel === 'clic-icono');
  assert.strictEqual(clics[0].accion, 'abrir');
  const subir = clics[clics.length - 1];
  assert.strictEqual(subir.accion, 'subir');
  assert.strictEqual(subir.covered, true);
  assert.strictEqual(subir.por, 'Bloc de notas [Notepad]');
  assert.ok(Number.isFinite(subir.ms), JSON.stringify(subir));
});

/* ------------------------------------------------------------ posicion */

t.section('posicion del panel: se guarda, se respeta y se recoloca:');

t.check('sin posicion guardada se coloca junto al icono', async () => {
  const h = await boot();
  await click(h);
  const box = h.card.bounds();
  assert.strictEqual(box.x + box.width, ICON.x + ICON.width + 6, 'alineado a la derecha del icono');
  assert.ok(box.y + box.height <= ICON.y, 'encima de la barra');
});

t.check('arrastrar -> cerrar -> reabrir: misma posicion (con chincheta o sin ella)', async () => {
  const h = await boot();
  await click(h);
  await drag(h, -800, -400);
  const moved = h.card.bounds();
  assert.deepStrictEqual(h.disk().panelPosition, { x: moved.x, y: moved.y }, 'se guarda en config.json');
  await click(h);
  assert.strictEqual(h.visible(), false);
  await click(h);
  assert.deepStrictEqual(h.card.bounds(), moved, 'reabierto donde se dejo');
  h.ipc['card:pin']({});
  await click(h);
  await click(h);
  assert.deepStrictEqual(h.card.bounds(), moved, 'fijado, tambien');
});

t.check('reinicio simulado -> misma posicion', async () => {
  let h = await boot();
  await click(h);
  await drag(h, -700, -300);
  const moved = h.card.bounds();
  h = await boot({ restart: true });
  await click(h);
  assert.strictEqual(h.card.bounds().x, moved.x);
  assert.strictEqual(h.card.bounds().y, moved.y);
});

t.check('la posicion guardada en un monitor que ya no existe se recoloca dentro del workArea', async () => {
  const h = await boot({ config: { ...BASE, panelPosition: { x: 3500, y: 300 } } });
  await click(h);
  const box = h.card.bounds();
  assert.ok(inArea(box, PRIMARY.workArea), `dentro de la pantalla: ${JSON.stringify(box)}`);
});

t.check('una posicion medio fuera de un monitor que si existe se ajusta a su workArea', async () => {
  const h = await boot({ config: { ...BASE, panelPosition: { x: 4400, y: 1000 } }, displays: [PRIMARY, SECOND] });
  await click(h);
  const box = h.card.bounds();
  assert.ok(inArea(box, SECOND.workArea), `dentro del segundo monitor: ${JSON.stringify(box)}`);
});

t.check('monitor quitado con el panel abierto encima -> vuelve dentro del workArea', async () => {
  const h = await boot({ displays: [PRIMARY, SECOND] });
  await click(h);
  await drag(h, 1600, -300); // al segundo monitor
  assert.ok(h.card.bounds().x >= SECOND.bounds.x, 'esta en el segundo monitor');
  h.displays.splice(1, 1);
  h.screenHandlers['display-removed']();
  await flush();
  assert.ok(inArea(h.card.bounds(), PRIMARY.workArea), `recolocado: ${JSON.stringify(h.card.bounds())}`);
});

t.check('cambio de resolucion (display-metrics-changed) -> sigue dentro del workArea', async () => {
  const h = await boot();
  await click(h);
  await drag(h, -1500, -500);
  h.displays[0] = { ...PRIMARY, bounds: { x: 0, y: 0, width: 1280, height: 720 }, workArea: { x: 0, y: 0, width: 1280, height: 680 } };
  h.screenHandlers['display-metrics-changed']();
  await flush();
  assert.ok(inArea(h.card.bounds(), h.displays[0].workArea), JSON.stringify(h.card.bounds()));
});

t.check('menu "Colocar junto al icono": borra la posicion guardada y vuelve al ancla', async () => {
  const h = await boot();
  await click(h);
  const atIcon = h.card.bounds();
  await drag(h, -900, -400);
  assert.notDeepStrictEqual(h.card.bounds(), atIcon);
  const item = h.menuItem(/^Colocar junto al icono$/);
  assert.ok(item, 'el menu tiene la entrada');
  item.click();
  assert.deepStrictEqual(h.card.bounds(), atIcon, 'abierto: vuelve al ancla ya');
  assert.strictEqual(h.disk().panelPosition, null, 'y se borra de config.json');
  await click(h);
  await click(h);
  assert.deepStrictEqual(h.card.bounds(), atIcon, 'y al reabrir sigue junto al icono');
});

/* ---------------------------------------------------------- menu */

t.section('menu del icono:');

t.check('menu "Copiar informe de errores": copia al portapapeles un texto redactado y sin la configuracion', async () => {
  const CLAVE = 'sk-ant-oat01-ClaveDelMenuNoSale0123456789';
  const h = await boot({ config: { updateCheck: false, accounts: [{ id: 'mm', provider: 'minimax', label: 'MM', enabled: true, credentials: { apiKey: CLAVE } }] }, fetch: async () => { throw new Error('sin red: ' + CLAVE); } });
  await flush();
  const item = h.menuItem(/^Copiar informe de errores$/);
  assert.ok(item, 'el menu tiene la entrada');
  require('fs').writeFileSync(require('path').join(h.userData, 'crash.log'), `fallo Bearer abc.DEF-123_xyz== en C:\\Users\\carch\\x ${CLAVE}\n`);
  item.click();
  assert.strictEqual(h.clipboard.length, 1, 'escribe una vez en el portapapeles');
  const text = h.clipboard[0];
  assert.ok(text.includes('MM') && text.includes('minimax'), 'lleva las cuentas');
  assert.ok(!text.includes(CLAVE) && !text.includes('ClaveDelMenuNoSale'), 'sin la credencial');
  assert.ok(!text.includes('abc.DEF'), 'ni el Bearer del log');
  assert.ok(!text.includes('carch'), 'ni el nombre de usuario');
  assert.ok(text.includes('[redactado]'), 'y se ve que se redacto');
});
t.check('sin entradas duplicadas: un solo "Refrescar ahora" y ningun "Actualizar datos"', async () => {
  const h = await boot();
  const labels = h.menu().map((item) => item.label).filter(Boolean);
  assert.strictEqual(labels.filter((l) => l === 'Refrescar ahora').length, 1);
  assert.ok(!labels.includes('Actualizar datos'), labels.join(' | '));
  assert.strictEqual(new Set(labels).size, labels.length, `repetidas: ${labels.join(' | ')}`);
});

t.section('Copiar resumen y exportar historial (S5):');

t.check('menu "Copiar resumen": copia una linea por cuenta, con el correo enmascarado', async () => {
  const h = await boot({ config: AVISOS({ accounts: [{ id: 'a', provider: 'minimax', label: 'carlos@ejemplo.com', credentials: { apiKey: 'ka' } }] }), fetch: quotaFetch({ left: 90 }) });
  await flush();
  const item = h.menuItem(/^Copiar resumen$/);
  assert.ok(item, 'el menu tiene la entrada');
  item.click();
  assert.strictEqual(h.clipboard.length, 1);
  const text = h.clipboard[0];
  assert.ok(text.includes('c***@ejemplo.com: '), text);
  assert.ok(!text.includes('carlos@') && !text.includes('ka\n'), text);
  assert.ok(/10 ?% usado/.test(text), text);
});

t.check('menu "Exportar historial...": cancelar el dialogo no escribe nada', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  await flush();
  h.dialog.result = { canceled: true };
  const item = h.menuItem(/^Exportar historial/);
  assert.ok(item && item.enabled !== false, 'hay historial: entrada activa');
  await item.click();
  await flush();
  assert.strictEqual(h.dialog.calls.length, 1);
  assert.deepStrictEqual(fs.readdirSync(h.userData).filter((n) => /\.(csv|json)$/.test(n) && n !== 'config.json'), []);
});

t.check('menu "Exportar historial...": con ruta .csv escribe las filas; con .json, un array', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  await flush();
  const csvPath = path.join(h.userData, 'sal.csv');
  h.dialog.result = { canceled: false, filePath: csvPath };
  await h.menuItem(/^Exportar historial/).click();
  await flush();
  const csv = fs.readFileSync(csvPath, 'utf8').split('\n').filter(Boolean);
  assert.strictEqual(csv[0], 't_iso,id,window,pct,value,unit');
  assert.strictEqual(csv.length, 1 + historyRows().length);
  assert.ok(csv.every((l) => !l.includes('Aaa')), 'sin etiquetas');
  const jsonPath = path.join(h.userData, 'sal.json');
  h.dialog.result = { canceled: false, filePath: jsonPath };
  await h.menuItem(/^Exportar historial/).click();
  await flush();
  const json = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  assert.deepStrictEqual(json.map((r) => [r.id, r.window, r.pct]).sort(), [['a', '5h', 10], ['a', 'weekly', 10]]);
});

t.check('menu "Exportar historial...": sin historial o desactivado, entrada inactiva y sin dialogo', async () => {
  const h = await boot({ config: AVISOS({ history: { enabled: false, days: 60 } }), fetch: quotaFetch({ left: 90 }) });
  await flush();
  const item = h.menuItem(/^Exportar historial/);
  assert.ok(item, 'la entrada sigue en el menu');
  assert.strictEqual(item.enabled, false);
  assert.ok(/sin datos/.test(item.label), item.label);
  await item.click();
  assert.strictEqual(h.dialog.calls.length, 0);
});

t.check('exportar: un fallo de escritura no rompe la app', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  await flush();
  h.dialog.result = { canceled: false, filePath: path.join(h.userData, 'no-existe', 'x', 'a.csv') };
  fs.writeFileSync(path.join(h.userData, 'no-existe'), 'es un fichero');
  await h.menuItem(/^Exportar historial/).click();
  await flush();
  assert.ok(h.menu().length > 0, 'el menu sigue funcionando');
});
/* -------------------------------------------------- actualizaciones */

t.section('actualizaciones (menu y ventana de ajustes):');

t.check('"Buscar ahora" de los ajustes pasa por el proceso principal (fase available) y usa el canal elegido', async () => {
  const h = await boot({ config: { ...BASE, updateCheck: true, updateAutoDownload: false, updateChannel: 'stable' }, fetch: okReleases });
  const result = await h.handles['settings:checkUpdates']({}, 'beta');
  assert.strictEqual(result.available, true, 'con el canal del desplegable (beta) la encuentra');
  assert.strictEqual(result.latest.version, '1.0.0-beta.0200');
  const snap = await h.handles['settings:get']({});
  assert.strictEqual(snap.update.phase, 'available', 'el estado del proceso principal cambia');
  assert.strictEqual(snap.update.version, '1.0.0-beta.0200');
  assert.ok(h.menuItem(/^(Actualizar a|Descargar) 1\.0\.0-beta\.0200/), 'y el menu lo ofrece');
});

t.check('menu "Actualizar a X" con la fase available -> empieza la descarga', async () => {
  process.env.APPIMAGE = '/tmp/Usagia.AppImage';
  try {
    const h = await boot({ config: { ...BASE, updateCheck: true, updateAutoDownload: false }, packaged: true, fetch: okReleases });
    await advance(6000); // la comprobacion de arranque (5 s)
    assert.strictEqual((await h.handles['settings:get']({})).update.phase, 'available');
    const item = h.menuItem(/^Actualizar a 1\.0\.0-beta\.0200$/);
    assert.ok(item, 'sale "Actualizar a"');
    item.click();
    await flush();
    assert.strictEqual((await h.handles['settings:get']({})).update.phase, 'downloading');
  } finally {
    delete process.env.APPIMAGE;
  }
});

t.check('updateCheck apagado: "Buscar actualizaciones" del menu SI pregunta (manual)', async () => {
  const h = await boot({ config: { ...BASE, updateCheck: false }, fetch: okReleases });
  await advance(10 * 1000);
  assert.strictEqual(h.fetchCalls.length, 0, 'apagado: nada automatico');
  h.menuItem(/^Buscar actualizaciones$/).click();
  await advance(10);
  assert.strictEqual(h.fetchCalls.filter((u) => u.includes('api.github.com')).length, 1, 'el manual hace la peticion');
  assert.strictEqual((await h.handles['settings:get']({})).update.phase, 'available');
});

t.check('updateCheck apagado: "Buscar ahora" de los ajustes tambien funciona', async () => {
  const h = await boot({ config: { ...BASE, updateCheck: false }, fetch: okReleases });
  const result = await h.handles['settings:checkUpdates']({}, 'auto');
  assert.strictEqual(result.available, true);
  assert.strictEqual(h.fetchCalls.length, 1);
});

t.check('apagar updateCheck no borra el aviso que ya habia', async () => {
  const h = await boot({ config: { ...BASE, updateCheck: true, updateAutoDownload: false }, fetch: okReleases });
  await advance(6000);
  await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { updateCheck: false } });
  await advance(10);
  h.menuItem(/^Buscar actualizaciones$/).click();
  await advance(10);
  await click(h);
  const state = h.lastState();
  assert.strictEqual(state.updateInfo && state.updateInfo.version, '1.0.0-beta.0200');
  assert.strictEqual(state.updateState.phase, 'available');
});

t.check('modo debug: el hover no comprueba; abrir con clic si, y reabrir antes de 1 min no repite', async () => {
  const h = await boot({ config: { ...BASE, updateCheck: true, debug: true }, fetch: async () => ({ ok: true, status: 200, text: async () => '[]' }) });
  h.setCursor(OVER_ICON);
  await advance(500);
  assert.strictEqual(h.fetchCalls.length, 0, 'hover: ni abre ni comprueba');
  await click(h);
  assert.strictEqual(h.fetchCalls.length, 1, 'abrir con clic en modo debug comprueba');
  await click(h);
  await click(h);
  assert.strictEqual(h.fetchCalls.length, 1, 'reabrir antes de 1 min no repite');
});

/* ------------------- cambiar de canal: instala la ultima de ese canal */

t.section('cambiar el canal al guardar: descarga la ultima de ese canal (incluida una BAJADA):');

const rel2 = (tag, assets = true, manifestOpts = {}) => ({
  tag_name: tag,
  prerelease: /-beta\./.test(tag),
  html_url: `https://github.com/carcheky/usagia/releases/tag/${tag}`,
  assets: assets
    ? [
        { name: `Usagia-${tag.slice(1)}-linux-x86_64.AppImage`, size: 10, browser_download_url: `https://x/${tag}`, digest: SHA_10_CEROS },
        ...manifestAssets(tag, `Usagia-${tag.slice(1)}-linux-x86_64.AppImage`, manifestOpts),
      ]
    : [],
});
// Instalada: 1.0.0-beta.0100. La estable 0.9.0 es MAS ANTIGUA (bajada).
const releasesDe = (...tags) => async () => ({ ok: true, status: 200, text: async () => JSON.stringify(tags.map((tag) => (typeof tag === 'string' ? rel2(tag) : tag))) });
const github = (h) => h.fetchCalls.filter((u) => u.includes('api.github.com')).length;

t.check('auto -> stable con una beta instalada: baja la estable MAS ANTIGUA y queda en descarga, marcada como bajada', async () => {
  process.env.APPIMAGE = '/tmp/Usagia.AppImage';
  try {
    const h = await boot({ config: { ...BASE, updateChannel: 'auto' }, packaged: true, fetch: releasesDe('v1.0.0-beta.0100', 'v0.9.0') });
    const result = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { updateChannel: 'stable' } });
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.channelSwitch.available, true);
    assert.strictEqual(result.channelSwitch.downgrade, true);
    // Antes de bajar nada se baja y se verifica el manifiesto firmado (AUD-02).
    for (let i = 0; i < 20 && (await h.handles['settings:get']({})).update.phase === 'available'; i += 1) await flush();
    const snap = await h.handles['settings:get']({});
    assert.strictEqual(snap.update.phase, 'downloading', 'no instala sola: baja y deja lista');
    assert.strictEqual(snap.update.version, '0.9.0');
    assert.strictEqual(snap.update.downgrade, true);
    assert.strictEqual(snap.update.channel, 'stable');
    assert.strictEqual(h.disk().updateChannel, 'stable');
  } finally {
    delete process.env.APPIMAGE;
  }
});

t.check('...y si el instalador ya estaba bajado queda LISTA (la bajada no se rechaza: se instala al salir o con "Instalar ahora")', async () => {
  process.env.APPIMAGE = '/tmp/Usagia.AppImage';
  try {
    const h = await boot({ config: { ...BASE, updateChannel: 'auto' }, packaged: true, fetch: releasesDe('v1.0.0-beta.0100', 'v0.9.0') });
    const dir = path.join(userData, 'updater');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'Usagia-0.9.0-linux-x86_64.AppImage'), Buffer.alloc(10));
    await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { updateChannel: 'stable' } });
    // Lo ya bajado se vuelve a comprobar (SHA-256, AUD-02) antes de darlo por
    // listo: es lectura de disco de verdad, asi que se le dan unas vueltas.
    for (let i = 0; i < 20 && (await h.handles['settings:get']({})).update.phase !== 'ready'; i += 1) await flush();
    const snap = await h.handles['settings:get']({});
    assert.strictEqual(snap.update.phase, 'ready');
    assert.strictEqual(snap.update.downgrade, true);
  } finally {
    delete process.env.APPIMAGE;
  }
});

/**
 * Cambia a «estable» con la release 0.9.0 dada. Devuelve el estado de la
 * actualizacion, lo que respondio el guardado (`channelSwitch`), el arnes y
 * lo que quedo en la carpeta del actualizador.
 */
async function cambiarAEstableTodo(release, { preBajado = false } = {}) {
  process.env.APPIMAGE = '/tmp/Usagia.AppImage';
  try {
    const h = await boot({ config: { ...BASE, updateChannel: 'auto' }, packaged: true, fetch: releasesDe('v1.0.0-beta.0100', release) });
    const dir = path.join(userData, 'updater');
    if (preBajado) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'Usagia-0.9.0-linux-x86_64.AppImage'), Buffer.alloc(10));
    }
    const saved = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { updateChannel: 'stable' } });
    for (let i = 0; i < 20 && (await h.handles['settings:get']({})).update.phase === 'available'; i += 1) await flush();
    const update = (await h.handles['settings:get']({})).update;
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f !== 'update.log') : [];
    return { update, result: saved.channelSwitch, h, files };
  } finally {
    delete process.env.APPIMAGE;
  }
}

/** Lo mismo, solo el estado de la actualizacion. */
async function cambiarAEstable(release, opts) {
  return (await cambiarAEstableTodo(release, opts)).update;
}

// Cambiar de canal solo OFRECE una version verificable (fallo real del
// 2026-12-07: la estable 1.0.0 no lleva manifiesto firmado; se ofrecia y
// luego se rechazaba). Una no verificable no se ofrece, no se baja nada y la
// ventana dice por que.
t.check('cambio de canal: una estable SIN manifiesto firmado NO se ofrece, no baja nada y dice por que', async () => {
  const sinManifiesto = rel2('v0.9.0');
  sinManifiesto.assets = sinManifiesto.assets.filter((a) => !a.name.startsWith('checksums'));
  const { update, result, h, files } = await cambiarAEstableTodo(sinManifiesto);
  assert.strictEqual(result.available, false, 'no se ofrece');
  assert.strictEqual(result.unverifiable, true);
  assert.match(result.reason, /la estable publicada \(0\.9\.0\) no lleva manifiesto firmado/);
  assert.match(result.reason, /no se puede instalar de forma segura/);
  assert.strictEqual(update.phase, 'idle', `fase ${update.phase}`);
  assert.deepStrictEqual(h.downloads, [], 'no se pide el binario');
  assert.deepStrictEqual(files, [], 'ni .part ni fichero a medias');
  assert.strictEqual(h.lastState ? (h.lastState() || {}).updateInfo || null : null, null, 'el panel no avisa de nada');
});

t.check('cambio de canal: manifiesto sin firma o de OTRA clave -> NO se ofrece y se dice por que', async () => {
  for (const [opts, motivo] of [[{ key: OTHER_KEYS }, /no se puede verificar.*firma no valida/], [{ sign: false }, /no se puede verificar.*sin firma/]]) {
    const { update, result, h, files } = await cambiarAEstableTodo(rel2('v0.9.0', true, opts));
    assert.strictEqual(result.available, false);
    assert.strictEqual(result.unverifiable, true);
    assert.match(result.reason, motivo);
    assert.strictEqual(update.phase, 'idle');
    assert.deepStrictEqual(h.downloads, []);
    assert.deepStrictEqual(files, []);
  }
});

t.check('cambio de canal: con una estable FIRMADA se ofrece y se baja como siempre', async () => {
  const { update, result, h } = await cambiarAEstableTodo(rel2('v0.9.0'));
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.downgrade, true);
  assert.strictEqual(update.phase, 'downloading');
  assert.strictEqual(h.downloads.length, 1);
});

t.check('AUD-02: si el hash del manifiesto no es el del instalador ya bajado, NO queda listo', async () => {
  const update = await cambiarAEstable(rel2('v0.9.0', true, { sha256: 'f'.repeat(64) }), { preBajado: true });
  assert.notStrictEqual(update.phase, 'ready', 'no se da por bueno un binario que no casa con el manifiesto');
});

t.check('AUD-02: manifiesto valido y hash que cuadra -> el instalador ya bajado queda LISTO', async () => {
  const update = await cambiarAEstable(rel2('v0.9.0'), { preBajado: true });
  assert.strictEqual(update.phase, 'ready', `fase ${update.phase}: ${update.error}`);
});

t.check('stable -> beta con la ultima beta ya instalada: "ya tienes la ultima", sin descarga ni aviso', async () => {
  const h = await boot({ config: { ...BASE, updateChannel: 'stable' }, packaged: true, fetch: releasesDe('v1.0.0-beta.0100', 'v0.9.0') });
  const result = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { updateChannel: 'beta' } });
  assert.strictEqual(result.channelSwitch.available, false);
  assert.strictEqual(result.channelSwitch.upToDate, true);
  assert.strictEqual((await h.handles['settings:get']({})).update.phase, 'idle');
});

t.check('guardar SIN cambiar el canal no busca nada', async () => {
  const h = await boot({ config: { ...BASE, updateChannel: 'stable' }, packaged: true, fetch: releasesDe('v1.0.0-beta.0100', 'v0.9.0') });
  const result = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { updateChannel: 'stable', refreshSeconds: 90 } });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.channelSwitch, undefined);
  assert.strictEqual(github(h), 0);
});

t.check('cambiar a auto no instala nada ni busca', async () => {
  const h = await boot({ config: { ...BASE, updateChannel: 'stable' }, packaged: true, fetch: releasesDe('v1.0.0-beta.0100', 'v0.9.0') });
  const result = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { updateChannel: 'auto' } });
  assert.strictEqual(result.channelSwitch, undefined);
  assert.strictEqual(github(h), 0);
  assert.strictEqual((await h.handles['settings:get']({})).update.phase, 'idle');
});

t.check('canal sin ninguna release con binario: mensaje claro (noBinary), sin error ni descarga', async () => {
  const h = await boot({ config: { ...BASE, updateChannel: 'auto' }, packaged: true, fetch: releasesDe({ ...rel2('v0.9.0', false) }, 'v1.0.0-beta.0100') });
  const result = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { updateChannel: 'stable' } });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.channelSwitch.noBinary, true);
  assert.strictEqual(result.channelSwitch.error, null);
  const snap = await h.handles['settings:get']({});
  assert.strictEqual(snap.update.phase, 'idle');
});

t.check('un fallo de red al cambiar de canal NO impide guardar', async () => {
  const h = await boot({ config: { ...BASE, updateChannel: 'auto' }, packaged: true });
  const result = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { updateChannel: 'stable' } });
  assert.strictEqual(result.ok, true);
  assert.ok(result.channelSwitch.error, 'se cuenta el motivo');
  assert.strictEqual(h.disk().updateChannel, 'stable', 'el canal se guarda igual');
});
/* -------------------------------------------------- ventana de ajustes */

t.section('ventana de ajustes y configuracion:');

t.check('un campo vacio (refreshSeconds) no cambia el valor: ni 0 ni un defecto silencioso', async () => {
  const h = await boot({ config: { ...BASE, refreshSeconds: 300 } });
  for (const empty of [null, '', Number('')]) {
    const result = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { refreshSeconds: empty } });
    assert.strictEqual(result.ok, true);
    assert.strictEqual(h.config.load().refreshSeconds, 300, `vacio (${JSON.stringify(empty)}) no cambia`);
    assert.strictEqual(h.disk().refreshSeconds, 300);
  }
  await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { refreshSeconds: 90 } });
  assert.strictEqual(h.config.load().refreshSeconds, 90, 'un valor de verdad si se guarda');
});

t.check('claves obsoletas (hoverMode, showOnHover, hoverCloseDelayMs): fuera al leer y al guardar', async () => {
  const h = await boot({ config: { ...BASE, hoverMode: 'tooltip', showOnHover: true, hoverCloseDelayMs: 1000 } });
  const cfg = h.config.load();
  for (const key of ['hoverMode', 'showOnHover', 'hoverCloseDelayMs']) {
    assert.ok(!(key in cfg), `${key} no se lee`);
  }
  h.ipc['card:pin']({});
  const disk = h.disk();
  for (const key of ['hoverMode', 'showOnHover', 'hoverCloseDelayMs']) {
    assert.ok(!(key in disk), `${key} desaparece del fichero al guardar`);
  }
  await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { hoverCloseDelayMs: 500 } });
  assert.ok(!('hoverCloseDelayMs' in h.disk()), 'los ajustes no lo vuelven a meter');
  assert.ok(!('hoverCloseDelayMs' in (await h.handles['settings:get']({})).general), 'ni la ventana lo pinta');
});

/* ------------------------------------------------------------- trazas */

t.section('trazas en debug.log (modo debug):');

t.check('abrir, fijar, mover, colocar junto al icono y cerrar quedan en debug.log', async () => {
  const h = await boot({ config: { ...BASE, debug: true } });
  await click(h);
  h.ipc['card:pin']({});
  await drag(h, -500, -200);
  h.menuItem(/^Colocar junto al icono$/).click();
  await click(h);
  const events = fs
    .readFileSync(path.join(userData, 'debug.log'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line).panel)
    .filter(Boolean);
  for (const name of ['ancla', 'abierto-con-clic', 'al-frente', 'fijar', 'arrastre-inicio', 'arrastre-fin', 'posicion-guardada', 'colocar-junto-al-icono', 'cerrado-con-clic']) {
    assert.ok(events.includes(name), `falta ${name} en ${JSON.stringify(events)}`);
  }
});

t.check('el ocultado automatico deja rastro: armado, cancelado y cerrado-por-inactividad', async () => {
  const h = await boot({ config: { ...BASE, debug: true } });
  await click(h);
  h.setCursor(AWAY);
  await advance(3000);
  h.setCursor(cardPoint(h));
  await advance(300);
  h.setCursor(AWAY);
  await advance(10500);
  assert.strictEqual(h.visible(), false);
  const events = fs
    .readFileSync(path.join(userData, 'debug.log'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line).panel)
    .filter(Boolean);
  for (const name of ['autocierre-armado', 'autocierre-cancelado', 'cerrado-por-inactividad']) {
    assert.ok(events.includes(name), `falta ${name} en ${JSON.stringify(events)}`);
  }
});

t.check('el panel le dice al pie si se oculta solo y a los cuantos segundos', async () => {
  const h = await boot();
  await click(h);
  assert.strictEqual(h.lastState().autoHideSeconds, 10);
});

/* ---------------------------------------------------- refresco rapido */

t.section('refresco rapido (doble clic en el boton de actualizar):');

/** Refrescos hechos: con el modo debug cada uno deja una linea `results` en debug.log. */
const refreshes = () => {
  const file = path.join(userData, 'debug.log');
  if (!fs.existsSync(file)) return 0;
  return fs.readFileSync(file, 'utf8').split('\n').filter((line) => line.includes('"results"')).length;
};
const FAST = { ...BASE, debug: true, refreshSeconds: 120 };

t.check('doble clic -> 0 refrescos extra y luego uno cada 30 s; el estado lo lleva al panel', async () => {
  const h = await boot({ config: FAST });
  await advance(1000);
  const start = refreshes();
  h.ipc['card:fast-refresh']({});
  await flush();
  assert.strictEqual(refreshes(), start, 'el doble clic no refresca por si mismo');
  assert.strictEqual(h.disk().fastRefresh, true, 'se guarda en config.json');
  await advance(29000);
  assert.strictEqual(refreshes(), start, 'antes de 30 s, nada');
  await advance(1000);
  assert.strictEqual(refreshes(), start + 1, 'a los 30 s');
  await advance(60000);
  assert.strictEqual(refreshes(), start + 3, 'y cada 30 s');
  await click(h);
  assert.strictEqual(h.lastState().fastRefresh, true, 'el boton sale marcado');
  assert.strictEqual(h.lastState().fastRefreshSeconds, 30);
});

t.check('otro doble clic -> vuelve al intervalo normal (refreshSeconds)', async () => {
  const h = await boot({ config: FAST });
  h.ipc['card:fast-refresh']({});
  await advance(30000);
  h.ipc['card:fast-refresh']({});
  await flush();
  assert.strictEqual(h.disk().fastRefresh, false);
  const start = refreshes();
  await advance(119000);
  assert.strictEqual(refreshes(), start, 'ya no cada 30 s');
  await advance(1000);
  assert.strictEqual(refreshes(), start + 1, 'cada 120 s, como antes');
});

t.check('reinicio simulado -> sigue activo (y el boton marcado)', async () => {
  let h = await boot({ config: FAST });
  h.ipc['card:fast-refresh']({});
  h = await boot({ restart: true });
  const start = refreshes();
  await advance(30000);
  assert.strictEqual(refreshes(), start + 1, 'tras reiniciar sigue cada 30 s');
  await click(h);
  assert.strictEqual(h.lastState().fastRefresh, true);
});

t.check('cambiar fastRefreshSeconds en los ajustes reprograma en caliente; vacio no cambia; minimo 15', async () => {
  const h = await boot({ config: { ...FAST, fastRefresh: true } });
  await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { fastRefreshSeconds: 45 } });
  await flush();
  const start = refreshes();
  await advance(44000);
  assert.strictEqual(refreshes(), start, 'no a los 30 s');
  await advance(1000);
  assert.strictEqual(refreshes(), start + 1, 'a los 45 s');
  for (const empty of [null, '', Number('')]) {
    await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { fastRefreshSeconds: empty } });
    assert.strictEqual(h.disk().fastRefreshSeconds, 45, `vacio (${JSON.stringify(empty)}) no cambia`);
  }
  await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { fastRefreshSeconds: 5 } });
  assert.strictEqual(h.config.load().fastRefreshSeconds, 15, 'no baja de 15 s');
  assert.strictEqual((await h.handles['settings:get']({})).general.fastRefreshSeconds, 15, 'la ventana lo pinta');
});

/* -------------------------------------- hora del siguiente refresco */

t.section('el panel sabe cuando toca el siguiente refresco (nextRefreshAt):');

/** Avanza hasta justo antes de la hora anunciada (sin refresco) y 1 ms mas (con el). */
async function tickAt(h, expectedInMs) {
  const state = h.lastState();
  assert.strictEqual(state.nextRefreshAt - Date.now(), expectedInMs);
  const start = refreshes();
  await advance(expectedInMs - 1);
  assert.strictEqual(refreshes(), start, 'antes de la hora anunciada, nada');
  await advance(1);
  assert.strictEqual(refreshes(), start + 1, 'a la hora anunciada');
}

/** Panel abierto y fijado (no se oculta solo mientras avanza el reloj). */
async function pinnedPanel(extra = {}) {
  const h = await boot({ config: { ...FAST, pinned: true, ...extra } });
  await click(h);
  return h;
}

t.check('AUD-06: con el modo debug, debug.log rota al pasar de 1 MiB (no crece sin limite)', async () => {
  const h = await boot({ config: { ...BASE, debug: true } });
  const log = path.join(userData, 'debug.log');
  fs.writeFileSync(log, 'x'.repeat(1024 * 1024 + 10));
  h.ipc['card:refresh']();
  await flush();
  await advance(10);
  assert.ok(fs.statSync(log).size < 1024 * 1024, `debug.log mide ${fs.statSync(log).size}`);
  assert.ok(fs.existsSync(`${log}.1`), 'lo anterior queda en debug.log.1');
  assert.ok(fs.statSync(`${log}.1`).size > 1024 * 1024);
});

t.check('AUD-05: un intervalo enorme en config.json no desborda el temporizador (tope de 1 dia)', async () => {
  const h = await pinnedPanel({ refreshSeconds: 3000000 });
  assert.strictEqual(h.lastState().refreshEverySeconds, 86400);
  assert.ok(h.lastState().nextRefreshAt - Date.now() <= 2 ** 31 - 1);
});

t.check('intervalo normal: la hora prevista es la del tic real, y la del siguiente tras cada tic', async () => {
  const h = await pinnedPanel();
  assert.strictEqual(h.lastState().refreshEverySeconds, 120);
  assert.strictEqual(h.lastState().refreshFailed, false);
  await advance(h.lastState().nextRefreshAt - Date.now());
  await tickAt(h, 120000);
});

t.check('refresco manual y al abrir NO reprograman: sigue anunciando el mismo tic', async () => {
  const h = await pinnedPanel();
  const due = h.lastState().nextRefreshAt;
  await advance(40000);
  const start = refreshes();
  h.ipc['card:refresh']({});
  await flush();
  assert.strictEqual(refreshes(), start + 1);
  assert.strictEqual(h.lastState().nextRefreshAt, due);
  await click(h);
  await advance(35000);
  await click(h);
  assert.strictEqual(refreshes(), start + 2, 'al abrir refresca (datos de mas de 30 s)');
  assert.strictEqual(h.lastState().nextRefreshAt, due);
  await tickAt(h, due - Date.now());
});

t.check('refresco rapido y vuelta al normal: la hora prevista se reprograma', async () => {
  const h = await pinnedPanel();
  await advance(7000);
  h.ipc['card:fast-refresh']({});
  await flush();
  assert.strictEqual(h.lastState().refreshEverySeconds, 30);
  await tickAt(h, 30000);
  h.ipc['card:fast-refresh']({});
  await flush();
  await tickAt(h, 120000);
});

t.check('guardar ajustes reprograma y lo anuncia', async () => {
  const h = await pinnedPanel();
  await advance(7000);
  await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { refreshSeconds: 90 } });
  await flush();
  assert.strictEqual(h.lastState().refreshEverySeconds, 90);
  await tickAt(h, 90000);
});

/* ------------------------------------------------ orden de las cuentas */

t.section('orden de las cuentas: el de Configuracion manda en tarjeta, tooltip y menu:');

const ORDEN = {
  updateCheck: false,
  accounts: [
    { id: 'a', provider: 'minimax', label: 'Aaa', credentials: { apiKey: 'ka' } },
    { id: 'd', provider: 'minimax', label: 'Ddd', enabled: false, credentials: { apiKey: 'kd' } },
    { id: 'b', provider: 'minimax', label: 'Bbb', credentials: { apiKey: 'kb' } },
    { id: 'c', provider: 'minimax', label: 'Ccc', credentials: { apiKey: 'kc' } },
  ],
};

/** fetch que NO responde hasta que la prueba lo libera, cuenta a cuenta (por su clave). */
function gatedFetch() {
  const gates = [];
  const fetch = (url, options) =>
    new Promise((resolve) => {
      const key = String(options.headers.Authorization).replace('Bearer ', '');
      gates.push({ key, resolve: () => resolve({ ok: false, status: 500, text: async () => '{}' }) });
    });
  const release = async (...keys) => {
    for (const key of keys) {
      for (const gate of gates.filter((g) => g.key === key)) {
        gates.splice(gates.indexOf(gate), 1);
        gate.resolve();
      }
      await flush();
    }
  };
  return { fetch, release, pending: () => gates.map((g) => g.key) };
}

const tipOrder = (h) => h.tray().tip.split('\n').map((l) => l.replace(/^Usagia · /, '').split(':')[0]);
const menuOrder = (h) => h.menu().filter((i) => /: /.test(i.label || '')).map((i) => i.label.split(':')[0]);
const cardOrder = (h) => h.lastState().providers.map((p) => p.label);

t.check('las respuestas llegan en desorden y el orden NO cambia (tooltip, menu y tarjeta)', async () => {
  const g = gatedFetch();
  const h = await boot({ config: ORDEN, fetch: g.fetch });
  await g.release('kc', 'kb', 'ka'); // la ultima responde la primera
  await advance(10);
  assert.deepStrictEqual(tipOrder(h), ['Aaa', 'Bbb', 'Ccc'], h.tray().tip);
  assert.deepStrictEqual(menuOrder(h), ['Aaa', 'Bbb', 'Ccc'], 'el menu sigue el mismo orden; la deshabilitada no sale');
  await click(h);
  assert.deepStrictEqual(cardOrder(h), ['Aaa', 'Bbb', 'Ccc']);
});

t.check('guardar otro orden desde Configuracion: tarjeta, tooltip y menu lo siguen YA, y despues de que lleguen los datos', async () => {
  const g = gatedFetch();
  const h = await boot({ config: ORDEN, fetch: g.fetch });
  await g.release('ka', 'kb', 'kc');
  await advance(10);
  const [a, d, b, c] = (await h.handles['settings:get']({})).accounts;
  assert.deepStrictEqual([a.id, d.id, b.id, c.id], ['a', 'd', 'b', 'c'], 'Configuracion lista las cuentas en el orden guardado');
  const saved = await h.handles['settings:save']({}, { accounts: [c, a, d, b], general: {} });
  assert.strictEqual(saved.ok, true);
  await flush();
  // Sin esperar al refresco (sus peticiones siguen sin responder).
  assert.deepStrictEqual(tipOrder(h), ['Ccc', 'Aaa', 'Bbb'], `el tooltip se rehace en caliente: ${h.tray().tip}`);
  await click(h); // al abrir, la tarjeta recibe el estado con el orden nuevo
  assert.deepStrictEqual(cardOrder(h), ['Ccc', 'Aaa', 'Bbb'], 'la tarjeta se rehace en caliente');
  assert.deepStrictEqual(h.disk().accounts.map((x) => x.id), ['c', 'a', 'd', 'b'], 'el orden queda en config.json (la deshabilitada conserva su sitio)');
  assert.deepStrictEqual(menuOrder(h), ['Ccc', 'Aaa', 'Bbb']);
  // Las respuestas llegan en otro orden: nada cambia.
  await g.release('kb', 'kc', 'ka');
  await advance(10);
  assert.deepStrictEqual(cardOrder(h), ['Ccc', 'Aaa', 'Bbb']);
  // Con el panel cerrado, el tooltip vuelve con el orden nuevo.
  await click(h);
  assert.strictEqual(h.visible(), false);
  assert.deepStrictEqual(tipOrder(h), ['Ccc', 'Aaa', 'Bbb'], h.tray().tip);
  // Cada fila conserva el id de su cuenta (la clave de resultados y cachés).
  await click(h);
  assert.deepStrictEqual(h.lastState().providers.map((p) => p.id), ['c', 'a', 'b']);
});

t.check('reinicio simulado: el orden guardado sigue siendo el mismo', async () => {
  const g = gatedFetch();
  let h = await boot({ config: ORDEN, fetch: g.fetch });
  const [a, d, b, c] = (await h.handles['settings:get']({})).accounts;
  await h.handles['settings:save']({}, { accounts: [b, c, a, d], general: {} });
  const g2 = gatedFetch();
  h = await boot({ restart: true, fetch: g2.fetch });
  await g2.release('ka', 'kb', 'kc');
  await advance(10);
  assert.deepStrictEqual(tipOrder(h), ['Bbb', 'Ccc', 'Aaa'], h.tray().tip);
  assert.deepStrictEqual(menuOrder(h), ['Bbb', 'Ccc', 'Aaa']);
});

/* ------------------------------------- ventana del tooltip por cuenta */

t.section('ventana del tooltip por cuenta (solo el tooltip nativo):');

const mmBody = {
  model_remains: [
    { model_name: 'general', current_interval_remaining_percent: 90, current_weekly_remaining_percent: 30, remains_time: 3600000, weekly_remains_time: 86400000 },
  ],
};
const mmFetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify(mmBody) });
const VENTANA = {
  updateCheck: false,
  accounts: [
    { id: 'm', provider: 'minimax', label: 'Mmm', credentials: { apiKey: 'km' } },
    { id: 'n', provider: 'minimax', label: 'Nnn', credentials: { apiKey: 'kn' } },
  ],
};

t.check('guardar la ventana por cuenta cambia el tooltip en caliente; el panel NO cambia; el reinicio la conserva', async () => {
  let h = await boot({ config: VENTANA, fetch: mmFetch });
  await advance(10);
  assert.strictEqual(h.tray().tip, 'Usagia · Mmm: 70% sem\nNnn: 70% sem', 'auto = la ventana mas agotada');
  await click(h);
  const panelAntes = JSON.stringify(h.lastState().providers);
  await click(h); // cerrar
  const snap = await h.handles['settings:get']({});
  assert.strictEqual(snap.catalog.find((c) => c.id === 'minimax').tooltipWindows, true);
  const [m, n] = snap.accounts;
  assert.strictEqual(m.tooltipWindow, 'auto');
  const saved = await h.handles['settings:save']({}, { accounts: [{ ...m, tooltipWindow: '5h' }, { ...n, tooltipWindow: 'both' }], general: {} });
  assert.strictEqual(saved.ok, true);
  await flush();
  // Sin esperar al refresco (el de antes ya termino, el nuevo usa el fetch de arriba).
  assert.strictEqual(h.tray().tip, 'Usagia · Mmm: 10% 5 h\nNnn: 10% 5 h · 70% sem', h.tray().tip);
  assert.deepStrictEqual(h.disk().accounts.map((a) => a.tooltipWindow), ['5h', 'both']);
  await click(h);
  assert.strictEqual(JSON.stringify(h.lastState().providers), panelAntes, 'el panel sigue igual');
  assert.ok(!('tooltipWindow' in h.lastState().providers[0]), 'la tarjeta ni se entera');
  await click(h);
  h = await boot({ restart: true, fetch: mmFetch });
  await advance(10);
  assert.strictEqual(h.tray().tip, 'Usagia · Mmm: 10% 5 h\nNnn: 10% 5 h · 70% sem', 'tras reiniciar sigue igual');
});

t.section('--verbose: coordenadas del boton de configuracion:');

t.check('en un monitor que no empieza en x=0, el «fisico» no suma dos veces el origen del monitor', async () => {
  const h = await boot({ displays: [SECOND] });
  await click(h);
  const box = h.card.bounds();
  assert.ok(box.x >= SECOND.bounds.x, `el panel esta en el segundo monitor: ${JSON.stringify(box)}`);
  const logs = [];
  const log = console.log;
  process.argv.push('--verbose');
  console.log = (...args) => logs.push(args.join(' '));
  try {
    h.ipc['card:size']({}, { width: 380, height: box.height, gear: { x: 10, y: 20 } });
  } finally {
    console.log = log;
    process.argv.splice(process.argv.indexOf('--verbose'), 1);
  }
  const line = logs.find((l) => l.includes('boton de configuracion'));
  assert.ok(line, `sin traza: ${JSON.stringify(logs)}`);
  const after = h.card.bounds();
  const want = { x: after.x + 10, y: after.y + 20 };
  // Escala 1: el punto fisico es el mismo que el DIP.
  assert.ok(line.includes(`fisico ${JSON.stringify(want)}`), line);
});

/* ------------------- protecciones de Electron (AUD-03 de la auditoria) */

t.section('protecciones: protocolo app:// y enlaces externos (AUD-03):');

t.check('app:// sirve el renderer y rechaza (403) lo que se escapa de src/renderer', async () => {
  const h = await boot();
  const handler = h.protocols.app;
  assert.strictEqual(typeof handler, 'function', 'se registra el manejador de app://');
  const ok = await handler({ url: 'app://bundle/card.html' });
  assert.strictEqual(ok.status, 200);
  for (const url of [
    'app://bundle/%2e%2e/main/main.js',
    'app://bundle/%2E%2E%2Fmain%2Fconfig.js',
    'app://bundle/..%5Cmain%5Cmain.js',
    'app://bundle/%2e%2e/renderer-otro/x.js',
  ]) {
    // Nunca se sirve: 403 si escapa tras decodificar (`%2F`, `%5C`); 404 si el
    // analizador de URL ya normalizo el `..` dentro de renderer.
    const res = await handler({ url });
    assert.notStrictEqual(res.status, 200, `${url} se sirvio`);
  }
});

t.check('el panel solo abre http(s) fuera: ni file:, ni javascript:, ni un ejecutable', async () => {
  const h = await boot();
  for (const url of ['file:///C:/Windows/System32/calc.exe', 'javascript:alert(1)', 'ms-settings:', '\\\\servidor\\x.exe', 'HTTPS-no://x']) {
    h.ipc['card:open']({}, url);
  }
  assert.deepStrictEqual(h.opened, []);
  h.ipc['card:open']({}, 'https://claude.ai/settings/usage');
  assert.deepStrictEqual(h.opened, ['https://claude.ai/settings/usage']);
});

t.check('la ventana de configuracion solo abre http(s) fuera', async () => {
  const h = await boot();
  for (const url of ['file:///C:/x.exe', 'javascript:alert(1)', 'ms-settings:', 42, null]) {
    const r = await h.handles['settings:open']({}, url);
    assert.strictEqual(r.ok, false, String(url));
  }
  assert.deepStrictEqual(h.opened, []);
  assert.strictEqual((await h.handles['settings:open']({}, 'https://platform.deepseek.com/api_keys')).ok, true);
  assert.deepStrictEqual(h.opened, ['https://platform.deepseek.com/api_keys']);
});

t.section('IPC: solo atiende a las paginas de la app (AUD-14):');

const AJENOS = [
  {},
  { senderFrame: null },
  { senderFrame: { url: 'https://evil.example/' } },
  { senderFrame: { url: 'app://bundle.evil/card.html' } },
  { senderFrame: { url: 'file:///C:/x.html' } },
];

t.check('un emisor que no es app://bundle no recibe las claves ni guarda nada', async () => {
  const h = await boot({ config: ORDEN });
  for (const event of AJENOS) {
    const snap = await h.rawHandles['settings:get'](event);
    assert.ok(!snap || !snap.accounts, `settings:get respondio a ${JSON.stringify(event)}`);
    const saved = await h.rawHandles['settings:save'](event, { accounts: [], general: {} });
    assert.strictEqual(saved && saved.ok, false);
  }
  assert.strictEqual(h.disk().accounts.length, 4, 'las cuentas siguen ahi');
});

t.check('un emisor ajeno no abre enlaces ni cambia la chincheta', async () => {
  const h = await boot();
  for (const event of AJENOS) {
    h.rawIpc['card:open'](event, 'https://claude.ai/settings/usage');
    h.rawIpc['card:pin'](event);
  }
  assert.deepStrictEqual(h.opened, []);
  assert.strictEqual(h.disk().pinned, undefined);
  // La propia app si.
  h.rawIpc['card:open']({ senderFrame: { url: 'app://bundle/card.html' } }, 'https://claude.ai/settings/usage');
  assert.deepStrictEqual(h.opened, ['https://claude.ai/settings/usage']);
});

t.section('modo humo del binario empaquetado (AUD-10):');

t.check('--smoke: lee el renderer del asar, escribe el informe y sale con 0 sin crear bandeja ni ventanas', async () => {
  const out = path.join(home, `humo-${Date.now()}.json`);
  process.env.USAGIA_SMOKE_FILE = out;
  process.argv.push('--smoke');
  try {
    const h = await boot({ packaged: true });
    // Lee card.html de disco de verdad: se le dan unas vueltas.
    for (let i = 0; i < 20 && !fs.existsSync(out); i += 1) await flush();
    const report = JSON.parse(fs.readFileSync(out, 'utf8'));
    assert.strictEqual(report.ok, true);
    assert.strictEqual(report.version, '1.0.0-beta.0100');
    assert.ok(report.rendererBytes > 0, 'leyo card.html');
    assert.deepStrictEqual(h.exits, [0]);
    assert.strictEqual(h.trays.length, 0);
    assert.strictEqual(h.windows.length, 0);
    assert.ok(!fs.existsSync(path.join(userData, 'watchdog.running')), 'el humo no arma el watchdog');
  } finally {
    process.argv.splice(process.argv.indexOf('--smoke'), 1);
    delete process.env.USAGIA_SMOKE_FILE;
  }
});

t.section('watchdog de la app instalada (AUD-07, decision del usuario):');

const crashText = () => {
  try {
    return fs.readFileSync(path.join(userData, 'crash.log'), 'utf8');
  } catch {
    return '';
  }
};

/** Quita los manejadores de proceso que deja main.js (este proceso es el de las pruebas). */
function sinManejadoresDeProceso() {
  process.removeAllListeners('uncaughtException');
  process.removeAllListeners('unhandledRejection');
}

t.check('instalada: una excepcion sin capturar relanza la app con --relanzada y lo anota', async () => {
  try {
    const h = await boot({ packaged: true });
    assert.ok(fs.existsSync(path.join(userData, 'watchdog.running')), 'marcador de sesion en marcha');
    process.emit('uncaughtException', new Error('fallo de prueba'));
    // Los argumentos con los que arranco (sin el ejecutable) y --relanzada.
    assert.deepStrictEqual(h.relaunches, [{ args: [...process.argv.slice(1), '--relanzada'] }]);
    assert.deepStrictEqual(h.exits, [1]);
    assert.match(crashText(), /fallo de prueba.*relanzando \(intento 1\/3\)/);
    assert.ok(!fs.existsSync(path.join(userData, 'watchdog.running')), 'el guardian no relanza por duplicado');
  } finally {
    sinManejadoresDeProceso();
  }
});

t.check('instalada: cerrarla a proposito (before-quit) no relanza y quita el marcador', async () => {
  try {
    const h = await boot({ packaged: true });
    for (const fn of h.appHandlers['before-quit'] || []) fn();
    assert.ok(!fs.existsSync(path.join(userData, 'watchdog.running')));
    assert.deepStrictEqual(h.relaunches, []);
    for (const fn of h.appHandlers['session-end'] || []) fn();
    assert.ok((h.appHandlers['session-end'] || []).length >= 1, 'el fin de sesion de Windows tambien es un cierre');
  } finally {
    sinManejadoresDeProceso();
  }
});

t.check('instalada: si se cae el renderer del panel, se recarga esa ventana (sin relanzar la app)', async () => {
  try {
    const h = await boot({ packaged: true });
    const panel = h.windows[0];
    const gone = panel.wcHandlers['render-process-gone'] || [];
    assert.strictEqual(gone.length, 1);
    gone[0]({}, { reason: 'crashed', exitCode: 3 });
    assert.strictEqual(panel.reloads, 1);
    assert.deepStrictEqual(h.relaunches, []);
    assert.match(crashText(), /ventana panel.*recarga \(intento 1\/3\)/);
  } finally {
    sinManejadoresDeProceso();
  }
});

t.check('en desarrollo (sin empaquetar) el watchdog no hace nada: manda scripts/run.js', async () => {
  try {
    const h = await boot();
    assert.ok(!fs.existsSync(path.join(userData, 'watchdog.running')));
    process.emit('uncaughtException', new Error('x'));
    assert.deepStrictEqual(h.relaunches, []);
  } finally {
    sinManejadoresDeProceso();
  }
});

t.check('instalada: con el tope de relanzamientos alcanzado, una excepcion anota, quita los manejadores y sale con 1 (B-3)', async () => {
  try {
    const h = await boot({ packaged: true });
    const ts = Array.from({ length: 3 }, (_, i) => now - i * 1000);
    fs.writeFileSync(path.join(userData, 'watchdog.json'), JSON.stringify({ relaunches: ts }));
    process.emit('uncaughtException', new Error('otra vez'));
    assert.deepStrictEqual(h.relaunches, []);
    assert.deepStrictEqual(h.exits, [1]);
    assert.match(crashText(), /tope de 3 relanzamientos/);
    assert.strictEqual(process.listenerCount('uncaughtException'), 0, 'ya no queda el manejador');
  } finally {
    sinManejadoresDeProceso();
  }
});
t.check('instalada: con los renderers caidos y el tope de recreaciones agotado, la bandeja avisa y ofrece Reiniciar y Salir (B-5)', async () => {
  try {
    const h = await boot({ packaged: true });
    const panel = h.windows[0];
    const gone = panel.wcHandlers['render-process-gone'][0];
    const tray = h.trays[0];
    const ts = Array.from({ length: 3 }, (_, i) => now - i * 1000);
    fs.writeFileSync(path.join(userData, 'watchdog.json'), JSON.stringify({ relaunches: ts }));
    for (let i = 0; i < 3; i += 1) gone({}, { reason: 'crashed', exitCode: 3 });
    assert.ok(!/no puede mostrar el panel/.test(tray.tip), 'mientras se recarga no hay aviso');
    gone({}, { reason: 'crashed', exitCode: 3 });
    assert.deepStrictEqual(h.relaunches, []);
    assert.ok(tray.tip.startsWith('Usagia'), 'el tooltip sigue empezando por el marcador: ' + tray.tip);
    assert.match(tray.tip.split('\n')[0], /no puede mostrar el panel.*Rein/);
    assert.ok(tray.tip.length <= 127, 'cabe en el presupuesto de Windows');
    tray.handlers['right-click']();
    const labels = tray.lastMenu.map((i) => i.label);
    assert.ok(labels.includes('Reiniciar Usagia') && labels.includes('Salir'), labels.join(' | '));
    // Volver a pintar el panel limpia el aviso.
    for (const fn of panel.wcHandlers['did-finish-load'] || []) fn();
    assert.ok(!/no puede mostrar el panel/.test(tray.tip), 'aviso limpiado: ' + tray.tip);
    tray.handlers['right-click']();
    assert.ok(!tray.lastMenu.some((i) => i.label === 'Reiniciar Usagia'));
  } finally {
    sinManejadoresDeProceso();
  }
});
t.section('refresco: guardar mientras hay uno en curso (M-1):');

t.check('guardar con un refresco en vuelo lanza otro despues, con la config nueva', async () => {
  const g = gatedFetch();
  const un = { updateCheck: false, accounts: [{ id: 'a', provider: 'minimax', label: 'Aaa', credentials: { apiKey: 'ka' } }] };
  const h = await boot({ config: un, fetch: g.fetch });
  assert.deepStrictEqual(g.pending(), ['ka'], 'el refresco inicial esta en vuelo');
  await h.handles['settings:save']({}, {
    accounts: [
      { id: 'a', provider: 'minimax', label: 'Aaa', credentials: { apiKey: 'ka' } },
      { id: 'z', provider: 'minimax', label: 'Zzz', credentials: { apiKey: 'kz' } },
    ],
    general: {},
  });
  await flush();
  await g.release('ka');
  await flush();
  assert.ok(g.pending().includes('kz'), `la cuenta nueva se consulta en el segundo refresco (pendientes: ${g.pending()})`);
  await g.release('kz', 'ka');
});
t.section('arranque: un fallo no deja el proceso invisible (M-3):');

t.check('si createTray lanza: se anota en crash.log y se sale con 1', async () => {
  const h = await boot({ failTray: true });
  assert.deepStrictEqual(h.exits, [1]);
  assert.match(crashText(), /bandeja rota/);
});
t.section('IPC y arrastre: un mal dato o un manejador roto no tumban la app (B-4):');

t.check('arrastre: un punto no finito no inicia el arrastre', async () => {
  const h = await boot();
  await click(h);
  h.ipc['card:drag-start']({}, { x: 'a', y: NaN });
  assert.strictEqual(h.card.isDragging(), false);
});

t.check('un manejador IPC que lanza se anota en crash.log y no sube', async () => {
  const h = await boot();
  h.card.startDrag = () => { throw new Error('manejador roto'); };
  assert.doesNotThrow(() => h.ipc['card:drag-start']({}, { x: 1, y: 1 }));
  assert.match(crashText(), /manejador roto/);
});

t.check('un clic en la bandeja que lanza se anota y no sube', async () => {
  const h = await boot();
  h.card.isVisible = () => { throw new Error('clic roto'); };
  assert.doesNotThrow(() => h.tray().handlers.click());
  assert.match(crashText(), /clic roto/);
});

/* ------------------------------------------------ avisos de cuota (S1) */

t.section('avisos de cuota (S1): notificacion nativa, solo Windows empaquetado:');

/** Una cuenta Minimax; `quota.left` es el % que queda en las dos ventanas y se puede cambiar entre refrescos. */
function quotaFetch(quota) {
  return async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({
      model_remains: [{ model_name: 'general', current_interval_remaining_percent: quota.left, current_weekly_remaining_percent: quota.left, remains_time: 3600000, weekly_remains_time: 86400000 }],
    }),
  });
}
const AVISOS = (extra = {}) => ({ updateCheck: false, accounts: [{ id: 'a', provider: 'minimax', label: 'Aaa', credentials: { apiKey: 'ka' } }], ...extra });

/** Arranca con la cuota al 90 %, la baja al 10 % y deja pasar tres refrescos (uno basta con 2 lecturas). */
async function bajarLaCuota({ packaged = true, platform = 'win32', config } = {}) {
  const quota = { left: 90 };
  const h = await boot({ config: config || AVISOS(), packaged, fetch: quotaFetch(quota), notify: true });
  Object.defineProperty(process, 'platform', { value: platform });
  try {
    quota.left = 10;
    await advance(120000);
    await advance(120000);
    await advance(120000);
  } finally {
    Object.defineProperty(process, 'platform', { value: 'linux' });
  }
  return h;
}

t.check('instalada en Windows: al entrar en critico sale UNA notificacion con el nombre de la cuenta', async () => {
  const h = await bajarLaCuota();
  assert.strictEqual(h.notifications.length, 1, JSON.stringify(h.notifications));
  assert.ok(h.notifications[0].title.includes('Aaa'), h.notifications[0].title);
  assert.ok(h.notifications[0].body.length > 0);
});

t.check('en desarrollo (sin empaquetar) o en Linux no hay avisos de cuota', async () => {
  assert.deepStrictEqual((await bajarLaCuota({ packaged: false })).notifications, [], 'sin empaquetar');
  assert.deepStrictEqual((await bajarLaCuota({ platform: 'linux' })).notifications, [], 'Linux');
});

t.check('alerts.enabled=false en config.json: no hay notificacion', async () => {
  const h = await bajarLaCuota({ config: AVISOS({ alerts: { enabled: false, warning: false } }) });
  assert.deepStrictEqual(h.notifications, []);
});

/* ------------------------------------- iniciar con Windows (S6) */

t.section('iniciar con Windows (S6): el registro del sistema es la fuente de verdad:');

/** Ejecuta `fn` como si fuera Windows (y con `env` extra), y lo deja como estaba. */
async function enWindows(fn, env = {}) {
  const before = {};
  for (const key of Object.keys(env)) { before[key] = process.env[key]; process.env[key] = env[key]; }
  Object.defineProperty(process, 'platform', { value: 'win32' });
  try {
    return await fn();
  } finally {
    Object.defineProperty(process, 'platform', { value: 'linux' });
    for (const key of Object.keys(env)) { if (before[key] === undefined) delete process.env[key]; else process.env[key] = before[key]; }
  }
}
const GENERAL_VACIO = (extra) => ({ accounts: BASE.accounts, general: extra });

t.check('inicio: la casilla refleja el registro del sistema (apagada de serie) y no abre el panel solo', async () => {
  await enWindows(async () => {
    const h = await boot({ packaged: true });
    const snap = await h.handles['settings:get']({});
    assert.strictEqual(snap.general.launchAtLogin, false, 'desactivado por defecto');
    assert.strictEqual(snap.startup.available, true);
    assert.strictEqual(h.visible(), false, 'arrancar no abre el panel');
    h.login.open = true;
    assert.strictEqual((await h.handles['settings:get']({})).general.launchAtLogin, true, 'lo que diga el registro');
    assert.ok(h.login.gets.length > 0);
    for (const call of h.login.gets) assert.deepStrictEqual({ path: call.path, args: call.args }, { path: process.execPath, args: [] });
  });
});

t.check('inicio: guardar activa y desactiva con la misma path y args, y no escribe si no cambia', async () => {
  await enWindows(async () => {
    const h = await boot({ packaged: true });
    assert.strictEqual((await h.handles['settings:save']({}, GENERAL_VACIO({ launchAtLogin: true }))).ok, true);
    assert.deepStrictEqual(h.login.sets, [{ openAtLogin: true, path: process.execPath, args: [] }]);
    assert.strictEqual((await h.handles['settings:get']({})).general.launchAtLogin, true);
    await h.handles['settings:save']({}, GENERAL_VACIO({ launchAtLogin: true }));
    await h.handles['settings:save']({}, GENERAL_VACIO({ debug: false }));
    assert.strictEqual(h.login.sets.length, 1, 'sin cambio o sin la clave, no se toca el registro');
    await h.handles['settings:save']({}, GENERAL_VACIO({ launchAtLogin: false }));
    assert.deepStrictEqual(h.login.sets[1], { openAtLogin: false, path: process.execPath, args: [] });
    assert.strictEqual('launchAtLogin' in h.disk(), false, 'no se guarda en config.json');
  });
});

t.check('inicio: el portable registra PORTABLE_EXECUTABLE_FILE al leer y al escribir', async () => {
  const env = { PORTABLE_EXECUTABLE_DIR: 'C:\\Tools', PORTABLE_EXECUTABLE_FILE: 'C:\\Tools\\Usagia.exe' };
  await enWindows(async () => {
    const h = await boot({ packaged: true });
    await h.handles['settings:get']({});
    await h.handles['settings:save']({}, GENERAL_VACIO({ launchAtLogin: true }));
    assert.ok(h.login.gets.length > 0 && h.login.sets.length === 1);
    for (const call of [...h.login.gets, ...h.login.sets]) assert.strictEqual(call.path, 'C:\\Tools\\Usagia.exe');
  }, env);
});

t.check('inicio: sin empaquetar o fuera de Windows no se llama nunca al registro y la casilla queda no disponible', async () => {
  await enWindows(async () => {
    const h = await boot({ packaged: false });
    const snap = await h.handles['settings:get']({});
    assert.strictEqual(snap.startup.available, false);
    assert.strictEqual(snap.general.launchAtLogin, false);
    await h.handles['settings:save']({}, GENERAL_VACIO({ launchAtLogin: true }));
    assert.deepStrictEqual([h.login.gets.length, h.login.sets.length], [0, 0], 'desarrollo');
  });
  const linux = await boot({ packaged: true });
  const snap = await linux.handles['settings:get']({});
  assert.strictEqual(snap.startup.available, false);
  await linux.handles['settings:save']({}, GENERAL_VACIO({ launchAtLogin: true }));
  assert.deepStrictEqual([linux.login.gets.length, linux.login.sets.length], [0, 0], 'Linux');
});

/* ---------------------------------- refrescar tras suspender (S9) */

t.section('refrescar tras suspender o desbloquear (S9): un refresco retrasado, una vez por evento:');

/** Una cuenta Minimax cuyo fetch se cuenta y se puede romper o retener. */
function conteoFetch() {
  const probe = { calls: 0, fail: false, hold: null };
  probe.fetch = async () => {
    probe.calls += 1;
    if (probe.hold) await probe.hold;
    if (probe.fail) throw new Error('sin red');
    return { ok: true, status: 200, text: async () => JSON.stringify({ model_remains: [{ model_name: 'general', current_interval_remaining_percent: 90, current_weekly_remaining_percent: 90, remains_time: 3600000, weekly_remains_time: 86400000 }] }) };
  };
  return probe;
}

t.check('resume: un solo refresco a los ~5 s, no antes', async () => {
  const probe = conteoFetch();
  const h = await boot({ config: AVISOS(), fetch: probe.fetch });
  await advance(60000);
  const base = probe.calls;
  h.power('resume');
  await advance(4500);
  assert.strictEqual(probe.calls, base, 'la red tarda en volver: espera');
  await advance(1000);
  assert.strictEqual(probe.calls, base + 1);
  await advance(30000);
  assert.strictEqual(probe.calls, base + 1, 'y no se repite');
});

t.check('resume y unlock-screen seguidos: un solo refresco', async () => {
  const probe = conteoFetch();
  const h = await boot({ config: AVISOS(), fetch: probe.fetch });
  await advance(60000);
  const base = probe.calls;
  h.power('resume');
  await advance(1500);
  h.power('unlock-screen');
  await advance(8000);
  assert.strictEqual(probe.calls, base + 1);
  h.power('unlock-screen');
  await advance(6000);
  assert.strictEqual(probe.calls, base + 2, 'un evento posterior (ya servido el anterior) vuelve a refrescar');
});

t.check('resume con un refresco en curso: no se duplica ni se encola otro', async () => {
  const probe = conteoFetch();
  const h = await boot({ config: AVISOS(), fetch: probe.fetch });
  await advance(60000);
  let release;
  probe.hold = new Promise((resolve) => { release = resolve; });
  h.ipc['card:refresh']({});
  await flush();
  const enCurso = probe.calls;
  h.power('resume');
  await advance(6000);
  assert.strictEqual(probe.calls, enCurso, 'el que esta en marcha basta');
  release();
  probe.hold = null;
  await advance(1000);
  assert.strictEqual(probe.calls, enCurso, 'tampoco se encola uno despues');
});

t.check('resume con la red caida: la fila queda en error, sin reintentos en bucle, y el siguiente tic la recupera', async () => {
  const probe = conteoFetch();
  const h = await boot({ config: AVISOS(), fetch: probe.fetch });
  await click(h); // con el panel oculto el renderer no recibe estado
  await advance(60000);
  probe.fail = true;
  const base = probe.calls;
  h.power('resume');
  await advance(6000);
  assert.strictEqual(probe.calls, base + 1);
  assert.strictEqual(h.lastState().providers[0].status, 'error');
  await advance(50000);
  assert.strictEqual(probe.calls, base + 1, 'no reintenta en bucle');
  probe.fail = false;
  await advance(120000);
  assert.strictEqual(h.lastState().providers[0].status, 'ok', 'el tic normal la recupera');
});

/* ----------------------------------------------- historial de consumo (S3) */

t.section('historial de consumo (S3): se escribe en cada refresco, se poda al arrancar y se puede borrar:');

const historyFile = () => path.join(userData, 'history.jsonl');
const historyRows = () => (fs.existsSync(historyFile()) ? fs.readFileSync(historyFile(), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

t.check('el refresco guarda una muestra por ventana con el id de la cuenta y sin etiquetas', async () => {
  await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  const rows = historyRows();
  assert.deepStrictEqual(rows.map((r) => [r.id, r.w, r.pct]).sort(), [['a', '5h', 10], ['a', 'weekly', 10]]);
  const text = fs.readFileSync(historyFile(), 'utf8');
  assert.ok(!text.includes('Aaa') && !/en \d/.test(text), 'ni la etiqueta de la cuenta ni el texto de reset');
});

t.check('refrescos con el mismo valor no anaden lineas; un cambio, si', async () => {
  const quota = { left: 90 };
  await boot({ config: AVISOS(), fetch: quotaFetch(quota) });
  await advance(120000);
  await advance(120000);
  assert.strictEqual(historyRows().length, 2, 'mismo valor a los 2 y 4 min: nada nuevo');
  quota.left = 50;
  await advance(120000);
  assert.strictEqual(historyRows().length, 4, 'cambia: una linea por ventana');
});

t.check('history.enabled=false en config.json: no se escribe nada', async () => {
  await boot({ config: AVISOS({ history: { enabled: false, days: 60 } }), fetch: quotaFetch({ left: 90 }) });
  await advance(120000);
  assert.ok(!fs.existsSync(historyFile()));
});

t.check('al arrancar se poda lo anterior a `days`', async () => {
  await boot({ config: AVISOS({ history: { enabled: true, days: 7 } }), fetch: quotaFetch({ left: 90 }) });
  fs.writeFileSync(historyFile(), [
    JSON.stringify({ t: now - 8 * 86400000, id: 'a', w: '5h', pct: 1 }),
    JSON.stringify({ t: now - 86400000, id: 'a', w: '5h', pct: 2 }),
  ].join('\n') + '\n');
  await boot({ restart: true, config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  assert.deepStrictEqual(historyRows().map((r) => r.pct).filter((p) => p < 10), [2]);
});

t.check('«Borrar historial» (IPC de ajustes) vacia el fichero, y los ajustes dicen cuanto ocupa', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  const snap = await h.handles['settings:get']({});
  assert.ok(snap.historyBytes > 0, 'tamano actual');
  assert.deepStrictEqual({ ...snap.general.history }, { enabled: true, days: 60, spark: true });
  const res = await h.handles['settings:clearHistory']({});
  assert.strictEqual(res.ok, true);
  assert.ok(!fs.existsSync(historyFile()));
  assert.strictEqual((await h.handles['settings:get']({})).historyBytes, 0);
});

t.check('el IPC de borrar solo atiende a paginas de la app', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  const res = await h.rawHandles['settings:clearHistory']({ senderFrame: { url: 'https://evil.example/' } });
  assert.strictEqual(res.ok, false);
  assert.ok(fs.existsSync(historyFile()), 'no se borro');
});

t.check('guardar los ajustes con history apagado lo guarda y deja de escribir', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  await h.handles['settings:clearHistory']({});
  const res = await h.handles['settings:save']({}, { accounts: AVISOS().accounts, general: { history: { enabled: false, days: 30 } } });
  assert.strictEqual(res.ok, true);
  assert.deepStrictEqual({ ...h.disk().history }, { enabled: false, days: 30, spark: true });
  await advance(120000);
  assert.ok(!fs.existsSync(historyFile()));
});

/* ----------------------------------------- grafica de 24 h en la tarjeta (S3b) */

t.section('grafica de 24 h (S3b): el estado de la tarjeta lleva la serie del historial:');

/** Arranca, abre el panel y siembra tres muestras antiguas de la ventana 5h de la cuenta `a`. */
async function bootConSerie(history) {
  const h = await boot({ config: AVISOS(history ? { history } : {}), fetch: quotaFetch({ left: 90 }) });
  await click(h);
  const rows = [[3, 5], [2, 6], [1, 7]].map(([hoursAgo, pct]) => JSON.stringify({ t: now - hoursAgo * 3600000, id: 'a', w: '5h', pct }));
  fs.appendFileSync(historyFile(), rows.join('\n') + '\n');
  await advance(120000);
  return h;
}
const metricDe = (h, w) => h.lastState().providers[0].metrics.find((m) => m.window === w);

t.check('con el historial y spark activos, la ventana con datos lleva su serie (y la de un solo punto, no)', async () => {
  const h = await bootConSerie();
  assert.deepStrictEqual(metricDe(h, '5h').spark, [5, 6, 7, 10]);
  assert.strictEqual(metricDe(h, 'weekly').spark, undefined, 'un solo punto: sin serie');
});

t.check('history.spark=false: el estado no lleva ninguna serie', async () => {
  const h = await bootConSerie({ enabled: true, days: 60, spark: false });
  assert.strictEqual(metricDe(h, '5h').spark, undefined);
});

t.check('history.enabled=false: sin serie y sin error', async () => {
  const h = await bootConSerie({ enabled: false, days: 60, spark: true });
  assert.ok(h.lastState(), 'la tarjeta recibe estado');
  assert.strictEqual(metricDe(h, '5h').spark, undefined);
});

t.check('un historial ilegible no tumba el estado', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  await click(h);
  fs.writeFileSync(historyFile(), 'basura\n{no json\n');
  await advance(120000);
  assert.strictEqual(metricDe(h, '5h').spark, undefined);
  assert.strictEqual(h.lastState().providers[0].status, 'ok');
});

t.check('«Borrar historial» quita la serie en el siguiente estado', async () => {
  const h = await bootConSerie();
  assert.ok(metricDe(h, '5h').spark);
  await h.handles['settings:clearHistory']({});
  await advance(120000);
  assert.strictEqual(metricDe(h, '5h').spark, undefined);
});

t.check('los ajustes llevan history.spark y guardarlo lo persiste', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  assert.strictEqual((await h.handles['settings:get']({})).general.history.spark, true);
  const res = await h.handles['settings:save']({}, { accounts: AVISOS().accounts, general: { history: { enabled: true, days: 60, spark: false } } });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(h.disk().history.spark, false);
});

/* ------------------------------------------------- atajo global (S8b) */

t.section('atajo global (S8b): abre y cierra el panel como el clic del icono:');

const ATAJO = (shortcut = {}) => ({ ...BASE, shortcut: { enabled: true, accelerator: 'CommandOrControl+Alt+U', ...shortcut } });
/** Pulsa el atajo (fuera del filtro de repeticion de 400 ms). */
async function pulsar(h, acc = 'CommandOrControl+Alt+U') {
  h.setCursor(AWAY);
  await advance(450);
  h.shortcuts.registered.get(acc)();
  await flush();
  await advance(150);
}

t.check('por defecto (sin la clave) no registra ningun atajo', async () => {
  const h = await boot();
  assert.strictEqual(h.shortcuts.calls.length, 0);
  assert.strictEqual(h.shortcuts.registered.size, 0);
});

t.check('enabled=false: no registra', async () => {
  const h = await boot({ config: ATAJO({ enabled: false }) });
  assert.strictEqual(h.shortcuts.calls.length, 0);
});

t.check('enabled=true: registra el acelerador al arrancar y el atajo abre y cierra el panel igual que el clic', async () => {
  const h = await boot({ config: ATAJO() });
  assert.deepStrictEqual([...h.shortcuts.registered.keys()], ['CommandOrControl+Alt+U']);
  assert.strictEqual(h.visible(), false);
  await pulsar(h);
  assert.strictEqual(h.visible(), true, 'el atajo abre');
  await pulsar(h);
  assert.strictEqual(h.visible(), false, 'el atajo cierra');
  // La misma secuencia que el clic: tras abrir con el atajo, el clic del icono cierra.
  await pulsar(h);
  assert.strictEqual(h.visible(), true);
  await click(h);
  assert.strictEqual(h.visible(), false, 'el clic cierra lo abierto con el atajo');
});

t.check('el atajo con el panel tapado lo sube (misma accion que el clic)', async () => {
  const h = await boot({ config: ATAJO() });
  await pulsar(h);
  assert.strictEqual(h.visible(), true);
  h.cover.covered = true;
  const calls = await callsDuring(h, () => pulsar(h));
  assert.strictEqual(h.visible(), true, 'sigue abierto');
  assert.ok(!calls.includes('hide'), `no se oculta: ${JSON.stringify(calls)}`);
  assert.strictEqual(h.cover.calls, 1, 'se pregunto al detector, como con el clic');
});

t.check('will-quit libera el atajo', async () => {
  const h = await boot({ config: ATAJO() });
  for (const fn of h.appHandlers['will-quit'] || []) fn();
  assert.strictEqual(h.shortcuts.registered.size, 0);
});

t.check('atajo ocupado: no revienta, no se repite y la app arranca', async () => {
  const fake = { busy: ['CommandOrControl+Alt+U'] };
  const h = await boot({ config: ATAJO(), beforeMain: (f) => { f.shortcuts.busy.push(...fake.busy); } });
  assert.strictEqual(h.shortcuts.calls.length, 1);
  assert.strictEqual(h.shortcuts.registered.size, 0);
  assert.deepStrictEqual(h.exits, []);
  await advance(60000);
  assert.strictEqual(h.shortcuts.calls.length, 1, 'sin reintentos en bucle');
  const snap = await h.handles['settings:get']({});
  assert.strictEqual(snap.shortcutStatus.reason, 'ocupado');
});

t.check('guardar los ajustes aplica el atajo y devuelve el estado real del registro', async () => {
  const h = await boot();
  const acc = 'CommandOrControl+Alt+U';
  let res = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { shortcut: { enabled: true, accelerator: acc } } });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.shortcut.ok, true);
  assert.strictEqual(res.shortcut.message, 'Registrado');
  assert.ok(h.shortcuts.registered.has(acc));
  assert.deepStrictEqual({ ...h.disk().shortcut }, { enabled: true, accelerator: acc });
  // Otro acelerador: se suelta el anterior.
  res = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { shortcut: { enabled: true, accelerator: 'Ctrl+Alt+K' } } });
  assert.deepStrictEqual([...h.shortcuts.registered.keys()], ['Ctrl+Alt+K']);
  // Ocupado.
  h.shortcuts.busy.push('Ctrl+Alt+J');
  res = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { shortcut: { enabled: true, accelerator: 'Ctrl+Alt+J' } } });
  assert.strictEqual(res.ok, true, 'guardar no falla');
  assert.strictEqual(res.shortcut.ok, false);
  assert.strictEqual(res.shortcut.message, 'Ese atajo está ocupado por otra aplicación');
  // Formato no valido: se conserva el guardado y se avisa.
  res = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { shortcut: { enabled: true, accelerator: 'basura' } } });
  assert.strictEqual(res.shortcut.ok, false);
  assert.strictEqual(res.shortcut.message, 'Formato no válido');
  // Desactivar: se suelta.
  res = await h.handles['settings:save']({}, { accounts: BASE.accounts, general: { shortcut: { enabled: false, accelerator: 'Ctrl+Alt+K' } } });
  assert.strictEqual(res.shortcut.ok, true);
  assert.strictEqual(h.shortcuts.registered.size, 0);
});

/* ------------------------------------- umbrales de color y vista compacta (S7, S10) */

t.section('umbrales de color (S7): se leen de la configuracion y guardar los aplica y repinta:');

const lastIcon = (h) => h.tray().images[h.tray().images.length - 1];

t.check('con la cuota al 30 %: de serie el icono y el punto son amarillos', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 30 }) });
  await click(h);
  assert.strictEqual(h.lastState().providers[0].tone, 'warning');
  assert.strictEqual(lastIcon(h), 'tray-warn.png');
});

t.check('thresholds en config.json cambian el icono y el punto de la tarjeta', async () => {
  const h = await boot({ config: AVISOS({ thresholds: { warning: 0.25, critical: 0.1 } }), fetch: quotaFetch({ left: 30 }) });
  await click(h);
  assert.strictEqual(h.lastState().providers[0].tone, 'ok');
  assert.strictEqual(lastIcon(h), 'tray-ok.png');
  const rojo = await boot({ config: AVISOS({ thresholds: { warning: 0.6, critical: 0.35 } }), fetch: quotaFetch({ left: 30 }) });
  await click(rojo);
  assert.strictEqual(rojo.lastState().providers[0].tone, 'critical');
  assert.strictEqual(lastIcon(rojo), 'tray-crit.png');
});

t.check('guardar los ajustes con otros umbrales aplica y repinta icono y tarjeta sin esperar', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 30 }) });
  await click(h);
  assert.strictEqual(h.lastState().providers[0].tone, 'warning');
  const snap = await h.handles['settings:get']({});
  assert.deepStrictEqual({ ...snap.general.thresholds }, { warning: 0.5, critical: 0.2 });
  const res = await h.handles['settings:save']({}, { accounts: AVISOS().accounts, general: { thresholds: { warning: 0.25, critical: 0.1 } } });
  assert.strictEqual(res.ok, true);
  assert.deepStrictEqual({ ...h.disk().thresholds }, { warning: 0.25, critical: 0.1 });
  assert.strictEqual(h.lastState().providers[0].tone, 'ok');
  assert.strictEqual(lastIcon(h), 'tray-ok.png');
});

t.check('guardar umbrales invalidos no cambia lo guardado', async () => {
  const h = await boot({ config: AVISOS({ thresholds: { warning: 0.6, critical: 0.3 } }), fetch: quotaFetch({ left: 30 }) });
  const res = await h.handles['settings:save']({}, { accounts: AVISOS().accounts, general: { thresholds: { warning: 0.2, critical: 0.5 } } });
  assert.strictEqual(res.ok, true);
  assert.deepStrictEqual({ ...h.disk().thresholds }, { warning: 0.6, critical: 0.3 });
});

t.check('los avisos de cuota usan los umbrales configurados (35 % critico: avisa con 30 %)', async () => {
  const quota = { left: 90 };
  const h = await boot({ config: AVISOS({ thresholds: { warning: 0.6, critical: 0.35 } }), packaged: true, fetch: quotaFetch(quota), notify: true });
  Object.defineProperty(process, 'platform', { value: 'win32' });
  try {
    quota.left = 30;
    await advance(120000);
    await advance(120000);
    await advance(120000);
  } finally {
    Object.defineProperty(process, 'platform', { value: 'linux' });
  }
  assert.strictEqual(h.notifications.length, 1, JSON.stringify(h.notifications));
});

t.section('vista compacta (S10): el estado lleva `compact`:');

t.check('de serie el estado lleva compact=false', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  await click(h);
  assert.strictEqual(h.lastState().compact, false);
  assert.strictEqual((await h.handles['settings:get']({})).general.compact, false);
});

t.check('compact=true en config.json llega al estado de la tarjeta', async () => {
  const h = await boot({ config: AVISOS({ compact: true }), fetch: quotaFetch({ left: 90 }) });
  await click(h);
  assert.strictEqual(h.lastState().compact, true);
});

t.check('guardar compact en los ajustes se persiste y se manda al momento a la tarjeta', async () => {
  const h = await boot({ config: AVISOS(), fetch: quotaFetch({ left: 90 }) });
  await click(h);
  const res = await h.handles['settings:save']({}, { accounts: AVISOS().accounts, general: { compact: true } });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(h.disk().compact, true);
  assert.strictEqual(h.lastState().compact, true);
  await h.handles['settings:save']({}, { accounts: AVISOS().accounts, general: { compact: false } });
  assert.strictEqual(h.lastState().compact, false);
});

t.finish('OK: el proceso principal hace lo que promete el panel', () => t.removeDir(home));
