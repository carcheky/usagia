'use strict';

// Regenera los config.json de esta carpeta con el CODIGO REAL de la estable
// v1.0.0 (commit c57d3df): extrae su `src/` con `git archive`, la carga con un
// Electron falso y pulsa "Guardar" en su ventana de configuracion
// (`settings:save`) con lo que mandaba su renderer. No se escribe a mano lo
// que v1.0.0 dejaba en disco: se le pide a v1.0.0 que lo escriba.
//
//   node scripts/fixtures/v1.0.0/generar.js
//
// Lo usan scripts/test-migracion.js y scripts/test-main.js (arranque de la
// version nueva sobre la configuracion de un usuario de v1.0.0). Ver
// docs/migracion-estable.md.

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');

const V1 = 'c57d3df';
const OUT = __dirname;
const repo = path.join(__dirname, '..', '..', '..');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'usagia-v1-'));
const tar = path.join(tmp, 'v1.tar');
execFileSync('git', ['archive', '--format=tar', '-o', tar, V1, 'src'], { cwd: repo });
execFileSync('tar', ['-xf', tar, '-C', tmp]);
const SRC = path.join(tmp, 'src');

// Sin variables de credenciales de la maquina: no deben colarse en el fichero.
const home = path.join(tmp, 'home');
fs.mkdirSync(home);
for (const key of ['HOME', 'USERPROFILE']) process.env[key] = home;
process.env.APPDATA = path.join(home, 'AppData', 'Roaming');

const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return request === 'electron' ? 'electron' : resolveFilename.call(this, request, ...rest);
};
require.cache.electron = { id: 'electron', filename: 'electron', loaded: true, exports: {} };

/** Carga el settings.js de v1.0.0 sobre `userData` y devuelve sus handlers. */
function v1(userData) {
  for (const key of Object.keys(require.cache)) if (key.startsWith(SRC)) delete require.cache[key];
  const handles = {};
  require.cache.electron.exports = {
    app: { getPath: () => userData },
    ipcMain: { handle: (channel, fn) => { handles[channel] = fn; }, on() {} },
    BrowserWindow: class {},
    shell: {},
  };
  const settings = require(path.join(SRC, 'main', 'settings.js'));
  settings.register();
  return {
    handles,
    config: require(path.join(SRC, 'main', 'config.js')),
    instances: require(path.join(SRC, 'main', 'instances.js')),
  };
}

/**
 * Guarda como lo hacia la ventana de v1.0.0. Deja `<nombre>.json` (el
 * config.json que escribio v1.0.0) y `<nombre>.cuentas.json` (las cuentas
 * EFECTIVAS que v1.0.0 leia de ese fichero: ids, etiquetas, interruptor y
 * credencial). Las pruebas comparan lo que lee la version nueva con esto.
 */
function guardar(nombre, construir) {
  const userData = path.join(tmp, nombre);
  fs.mkdirSync(userData, { recursive: true });
  const ctx = v1(userData);
  construir(ctx);
  const file = path.join(userData, 'config.json');
  const text = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(path.join(OUT, `${nombre}.json`), text.endsWith('\n') ? text : `${text}\n`);
  ctx.config.invalidate();
  const cuentas = JSON.stringify(ctx.instances.list(), null, 2);
  fs.writeFileSync(path.join(OUT, `${nombre}.cuentas.json`), `${cuentas}\n`);
  return text;
}

const general = (extra = {}) => ({ refreshSeconds: 120, hoverCloseDelayMs: 400, showOnHover: true, ...extra });

// 1. Primer "Guardar" sin tocar nada: la ventana listaba la autodeteccion
//    (una cuenta por proveedor, id = id del proveedor) y se guarda tal cual.
guardar('autodeteccion-guardada', ({ handles }) => {
  const snap = handles['settings:get']();
  handles['settings:save']({}, {
    accounts: snap.accounts.map((a) => ({ ...a, credentials: { apiKey: a.credentials.apiKey } })),
    general: general(),
  });
});

// 2. Varias cuentas, dos del mismo proveedor, credenciales EN CLARO (v1.0.0
//    no cifraba), una desactivada y una sin credencial (cascada).
guardar('cuentas', ({ handles }) => {
  handles['settings:save']({}, {
    accounts: [
      { provider: 'minimax', label: 'Trabajo', enabled: true, credentials: { apiKey: 'mm-key-trabajo-0001' } },
      { provider: 'minimax', label: 'Personal', enabled: true, credentials: { apiKey: 'mm-key-personal-0002' } },
      { provider: 'claude', label: 'Claude', enabled: true, credentials: { apiKey: 'sk-ant-oat01-fixture-token' } },
      { provider: 'deepseek', label: 'DeepSeek', enabled: false, credentials: { apiKey: 'sk-deepseek-fixture' } },
      { provider: 'antigravity', label: 'Antigravity', enabled: true, credentials: { apiKey: '' } },
    ],
    general: general({ refreshSeconds: 300 }),
  });
});

// 3. Tarjeta al pasar el raton DESACTIVADA y cierre diferido cambiado.
guardar('sin-hover', ({ handles }) => {
  handles['settings:save']({}, {
    accounts: [{ provider: 'minimax', label: 'Minimax', enabled: true, credentials: { apiKey: 'mm-key-0003' } }],
    general: general({ showOnHover: false, hoverCloseDelayMs: 1500, refreshSeconds: 60 }),
  });
});

// 4. Configuracion "obsoleta" que v1.0.0 seguia leyendo (editada a mano):
//    activacion por proveedor y credenciales globales, sin cuentas.
guardar('heredada-providers', ({ config }) => {
  config.save({ providers: { claude: { enabled: false } }, credentials: { minimax: 'mm-key-global-0004' } });
});

// 5. Claves desconocidas y cuentas raras editadas a mano: sin id, proveedor
//    que no existe, id repetido. v1.0.0 las conservaba en el fichero.
guardar('claves-desconocidas', ({ config }) => {
  config.save({
    tema: 'oscuro',
    locale: 'en',
    accounts: [
      { provider: 'minimax', label: 'Sin id', credentials: { apiKey: 'mm-key-0005' } },
      { id: 'x', provider: 'gemini', label: 'Gemini' },
      { id: 'dup', provider: 'deepseek', label: 'Uno', credentials: { apiKey: 'sk-ds-1' } },
      { id: 'dup', provider: 'deepseek', label: 'Dos', credentials: { apiKey: 'sk-ds-2' } },
    ],
  });
});

// 6. Truncado a media escritura (writeFileSync no es atomico): el JSON de
//    `cuentas` cortado por la mitad.
const cuentas = fs.readFileSync(path.join(OUT, 'cuentas.json'), 'utf8');
fs.writeFileSync(path.join(OUT, 'truncada.json'), cuentas.slice(0, Math.floor(cuentas.length / 2)));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`fixtures de v1.0.0 (${V1}) regenerados en ${path.relative(repo, OUT)}`);
