'use strict';

// Tests del cifrado de credenciales.
//
// En Node puro (donde corren las pruebas) safeStorage NO existe, así que el
// cifrado cae a "dejar en claro". Lo que se prueba aquí es:
// 1. El formato enc:v1:<base64> se reconoce.
// 2. Sin safeStorage, encrypt() devuelve el texto tal cual.
// 3. Sin safeStorage, decrypt() de un texto cifrado devuelve null.
// 4. Las cuentas con credenciales cifradas se marcan con _encrypted.
// 5. La cascada de credenciales salta las cifradas en Node puro.

const path = require('path');
const t = require('./test-lib');

const { fakeHome, check, finish } = t;
fakeHome();

const crypto = require(path.join(__dirname, '..', 'src', 'main', 'crypto'));
const config = require(path.join(__dirname, '..', 'src', 'main', 'config'));

// Limpiar la caché entre pruebas.
function resetConfig() {
  config.invalidate();
}

// === crypto.js ===

check('isAvailable es false en Node puro', () => {
  if (crypto.isAvailable()) throw new Error('debería ser false');
});

check('isEncrypted reconoce el prefijo', () => {
  if (!crypto.isEncrypted('enc:v1:abc123')) throw new Error('debería reconocer enc:v1:');
  if (crypto.isEncrypted('sk-abc')) throw new Error('no debería reconocer texto plano');
  if (crypto.isEncrypted(null)) throw new Error('null no debería ser cifrado');
  if (crypto.isEncrypted('')) throw new Error('vacío no debería ser cifrado');
});

check('encrypt sin safeStorage devuelve el texto tal cual', () => {
  const plain = 'mi-clave-secreta';
  const result = crypto.encrypt(plain);
  if (result !== plain) throw new Error(`esperaba ${plain}, got ${result}`);
});

check('decrypt de texto plano devuelve el texto tal cual', () => {
  const plain = 'mi-clave-secreta';
  const result = crypto.decrypt(plain);
  if (result !== plain) throw new Error(`esperaba ${plain}, got ${result}`);
});

check('decrypt de texto cifrado sin safeStorage devuelve null', () => {
  const encrypted = 'enc:v1:YWJjMTIz';
  const result = crypto.decrypt(encrypted);
  if (result !== null) throw new Error(`esperaba null, got ${result}`);
});

// === config.js: cifrado al guardar/leer ===

check('config cifra las credenciales al guardar (en Node puro se queda en claro)', () => {
  resetConfig();
  // En Node puro, el cifrado no está disponible, así que se queda en claro.
  const accounts = [
    { provider: 'minimax', label: 'Test', credentials: { apiKey: 'sk-test-123' } },
  ];
  config.save({ accounts });
  const loaded = config.load();
  // En Node puro las credenciales se quedan en claro (crypto.encrypt devuelve lo mismo).
  const key = loaded.accounts[0]?.credentials?.apiKey;
  if (key !== 'sk-test-123') {
    throw new Error(`esperaba sk-test-123, got ${key}`);
  }
});

check('config descifra credenciales cifradas (en Node puro las marca con _encrypted)', () => {
  resetConfig();
  // Simular que alguien guardó una credencial cifrada (desde Electron).
  const fs = require('fs');
  const cfgPath = config.configPath();
  const fakeEncrypted = {
    accounts: [
      {
        provider: 'minimax',
        label: 'Cifrada',
        credentials: { apiKey: 'enc:v1:YWJjMTIz' },
      },
    ],
  };
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  fs.writeFileSync(cfgPath, JSON.stringify(fakeEncrypted), 'utf8');
  config.invalidate();

  const loaded = config.load();
  const acc = loaded.accounts[0];
  // La credencial cifrada no se pudo descifrar en Node puro.
  if (acc.credentials.apiKey !== undefined) {
    throw new Error(`no debería haber apiKey, got ${acc.credentials.apiKey}`);
  }
  if (!acc._encrypted) {
    throw new Error('debería tener _encrypted: true');
  }
});

check('config no rompe las credenciales en claro existentes', () => {
  resetConfig();
  // Configuración antigua con credenciales en claro.
  const fs = require('fs');
  const cfgPath = config.configPath();
  const existing = {
    accounts: [
      { provider: 'minimax', label: 'Vieja', credentials: { apiKey: 'sk-old-key' } },
    ],
  };
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  fs.writeFileSync(cfgPath, JSON.stringify(existing), 'utf8');
  config.invalidate();

  const loaded = config.load();
  const key = loaded.accounts[0]?.credentials?.apiKey;
  if (key !== 'sk-old-key') {
    throw new Error(`esperaba sk-old-key, got ${key}`);
  }
});

// === Dentro de Electron (AUD-01 de docs/auditoria-2026-12-07.md) ===
//
// Un Electron falso en la cache de `require`: `crypto.js` pide `electron` en
// cada llamada, asi que cambiar `fakeElectron.safeStorage` cambia lo que ve.
// Dos casos que la app tiene que aguantar:
//  - el cifrado no esta disponible: la clave NO se guarda en claro (README:
//    «nunca en texto plano»), la ventana recibe el error;
//  - Electron 46: solo queda la API asincrona (`encryptStringAsync` y
//    `decryptStringAsync`); la sincrona se elimina.

const fs = require('fs');
const electronId = require.resolve('electron');
const realElectron = require.cache[electronId];
const userData = path.join(process.env.APPDATA, 'Usagia');
const handles = {};
const fakeElectron = {
  app: { getPath: () => userData, getVersion: () => '1.0.0', isPackaged: false },
  // Las llamadas van como si vinieran de una pagina de la app (AUD-14).
  ipcMain: {
    handle: (channel, fn) => {
      handles[channel] = (event, ...args) => fn({ ...(event || {}), senderFrame: { url: 'app://bundle/settings.html' } }, ...args);
    },
    on() {},
  },
  BrowserWindow: class {},
  shell: {},
  safeStorage: null,
};
const SOLO_ASINCRONA = {
  isAsyncEncryptionAvailable: async () => true,
  encryptStringAsync: async (text) => Buffer.from(`cifrado:${text}`, 'utf8'),
  decryptStringAsync: async (buffer) => ({ result: buffer.toString('utf8').replace(/^cifrado:/, ''), shouldReEncrypt: false }),
};
const NO_DISPONIBLE = {
  isEncryptionAvailable: () => false,
  isAsyncEncryptionAvailable: async () => false,
};
const CANARIO = 'clave-ficticia-canario-0001';

function enElectron(safeStorage) {
  fakeElectron.safeStorage = safeStorage;
  require.cache[electronId] = { id: electronId, filename: electronId, loaded: true, exports: fakeElectron };
}
function fueraDeElectron() {
  if (realElectron) require.cache[electronId] = realElectron;
  else delete require.cache[electronId];
}
function enDisco() {
  return fs.readFileSync(config.configPath(), 'utf8');
}
const cuenta = (apiKey) => ({ id: 'deepseek:x', provider: 'deepseek', label: 'X', enabled: true, credentials: { apiKey } });

check('Electron sin cifrado: la clave NO se guarda en claro y la ventana recibe el error', async () => {
  enElectron(NO_DISPONIBLE);
  try {
    fs.mkdirSync(userData, { recursive: true });
    fs.writeFileSync(config.configPath(), '{}', 'utf8');
    config.invalidate();
    const settings = require(path.join(__dirname, '..', 'src', 'main', 'settings'));
    settings.register({});
    const result = await handles['settings:save']({}, { accounts: [cuenta(CANARIO)], general: {} });
    t.assert.strictEqual(result.ok, false, 'guardar sin cifrado tiene que fallar');
    t.assert.match(result.error, /cifr/i);
    t.assert.ok(!enDisco().includes(CANARIO), 'el canario no puede acabar en disco en claro');
  } finally {
    fueraDeElectron();
  }
});

check('Electron 46 (solo API asincrona): Guardar cifra y la clave se vuelve a leer', async () => {
  enElectron(SOLO_ASINCRONA);
  try {
    fs.writeFileSync(config.configPath(), '{}', 'utf8');
    config.invalidate();
    delete require.cache[require.resolve(path.join(__dirname, '..', 'src', 'main', 'settings'))];
    const settings = require(path.join(__dirname, '..', 'src', 'main', 'settings'));
    settings.register({});
    const result = await handles['settings:save']({}, { accounts: [cuenta(CANARIO)], general: {} });
    t.assert.strictEqual(result.ok, true, `guardar tiene que funcionar: ${result.error}`);
    t.assert.ok(!enDisco().includes(CANARIO), 'en disco no puede quedar en claro');
    t.assert.match(enDisco(), /enc:v1:/);
    t.assert.strictEqual(config.load().accounts[0].credentials.apiKey, CANARIO, 'se lee de vuelta en la misma sesion');
  } finally {
    fueraDeElectron();
  }
});

check('Electron 46: al arrancar, config.unlock() descifra lo guardado sin la API sincrona', async () => {
  enElectron(SOLO_ASINCRONA);
  try {
    const cifrada = `enc:v1:${Buffer.from(`cifrado:${CANARIO}`, 'utf8').toString('base64')}`;
    fs.writeFileSync(config.configPath(), JSON.stringify({ accounts: [cuenta(cifrada)] }), 'utf8');
    crypto.forget();
    await config.unlock();
    t.assert.strictEqual(config.load().accounts[0].credentials.apiKey, CANARIO);
  } finally {
    fueraDeElectron();
  }
});

// === AUD-04: una clave que este equipo no puede descifrar ===

// Cifra y descifra lo suyo, pero un valor cifrado en OTRO equipo (o con otro
// usuario, o tras restablecer la contrasena) no lo puede leer.
const AJENO = `enc:v1:${Buffer.from('cifrado-en-otro-equipo', 'utf8').toString('base64')}`;
const ESTE_EQUIPO = {
  isEncryptionAvailable: () => true,
  encryptString: (text) => Buffer.from(`cifrado:${text}`, 'utf8'),
  decryptString: (buffer) => {
    const text = buffer.toString('utf8');
    if (!text.startsWith('cifrado:')) throw new Error('DPAPI: clave de otro usuario');
    return text.slice('cifrado:'.length);
  },
};

async function ventanaConClaveAjena() {
  enElectron(ESTE_EQUIPO);
  fs.writeFileSync(config.configPath(), JSON.stringify({ accounts: [cuenta(AJENO)] }), 'utf8');
  crypto.forget();
  config.invalidate();
  delete require.cache[require.resolve(path.join(__dirname, '..', 'src', 'main', 'settings'))];
  const settings = require(path.join(__dirname, '..', 'src', 'main', 'settings'));
  settings.register({});
  return (await handles['settings:get']()).accounts[0];
}

check('AUD-04: la ventana sabe que hay una clave guardada que no se puede leer, y lo dice', async () => {
  try {
    const acc = await ventanaConClaveAjena();
    t.assert.strictEqual(acc.credentials.apiKey, undefined, 'la clave ilegible no llega a la ventana');
    t.assert.strictEqual(acc.credentialUnreadable, true);
    t.assert.match(acc.notice, /no puede descifrar/);
  } finally {
    fueraDeElectron();
  }
});

check('AUD-04: «Guardar» con el campo vacio CONSERVA la clave cifrada que no se pudo leer', async () => {
  try {
    const acc = await ventanaConClaveAjena();
    const result = await handles['settings:save']({}, { accounts: [{ ...acc, credentials: { apiKey: '' } }], general: {} });
    t.assert.strictEqual(result.ok, true, result.error);
    t.assert.strictEqual(JSON.parse(enDisco()).accounts[0].credentials.apiKey, AJENO, 'sigue en disco tal cual');
  } finally {
    fueraDeElectron();
  }
});

check('AUD-04: si se pega una clave nueva, sustituye a la ilegible (ya cifrada)', async () => {
  try {
    const acc = await ventanaConClaveAjena();
    await handles['settings:save']({}, { accounts: [{ ...acc, credentials: { apiKey: CANARIO } }], general: {} });
    const guardada = JSON.parse(enDisco()).accounts[0].credentials.apiKey;
    t.assert.notStrictEqual(guardada, AJENO);
    t.assert.ok(guardada.startsWith('enc:v1:') && !enDisco().includes(CANARIO));
  } finally {
    fueraDeElectron();
  }
});

// === Migracion: claves en claro heredadas de v1.0.0 se cifran al arrancar ===

const FIXTURE_V1 = path.join(__dirname, 'fixtures', 'v1.0.0', 'cuentas.json');
const dirCfg = () => path.dirname(config.configPath());
const copiasPreCifrado = () => fs.readdirSync(dirCfg()).filter((f) => f.startsWith('config.pre-cifrado-'));
const crashLogText = () => {
  const f = path.join(dirCfg(), 'crash.log');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
};
function instalaV1() {
  fs.rmSync(dirCfg(), { recursive: true, force: true });
  fs.mkdirSync(dirCfg(), { recursive: true });
  fs.copyFileSync(FIXTURE_V1, config.configPath());
  config.invalidate();
  crypto.forget();
}
const clavesV1 = () => JSON.parse(fs.readFileSync(FIXTURE_V1, 'utf8')).accounts.map((a) => a.credentials.apiKey).filter(Boolean);

check('migracion: config 1.0.0 con claves en claro se cifra y, al comprobar que descifra igual, borra la copia', async () => {
  enElectron(SOLO_ASINCRONA);
  try {
    instalaV1();
    const original = fs.readFileSync(config.configPath(), 'utf8');
    await config.encryptLegacyPlaintext();
    const raw = JSON.parse(enDisco());
    for (const acc of raw.accounts) {
      for (const v of Object.values(acc.credentials)) t.assert.ok(v.startsWith('enc:v1:'), `${acc.id} sin cifrar`);
    }
    for (const k of clavesV1()) t.assert.ok(!enDisco().includes(k), 'queda una clave en claro');
    t.assert.ok(original.includes(clavesV1()[0]), 'el original llevaba claves en claro');
    t.assert.strictEqual(copiasPreCifrado().length, 0, 'la copia en claro se borra al comprobar el descifrado');
    await config.unlock();
    const plain = config.load().accounts.map((a) => a.credentials.apiKey).filter(Boolean);
    t.assert.deepStrictEqual(plain, clavesV1());
    t.assert.ok(!fs.existsSync(`${config.configPath()}.tmp`));
  } finally {
    fueraDeElectron();
  }
});

check('migracion: es idempotente (segunda ejecucion no cambia nada ni crea copia)', async () => {
  enElectron(SOLO_ASINCRONA);
  try {
    instalaV1();
    await config.encryptLegacyPlaintext();
    const despues = enDisco();
    await config.encryptLegacyPlaintext();
    t.assert.strictEqual(enDisco(), despues);
    t.assert.strictEqual(copiasPreCifrado().length, 0);
  } finally {
    fueraDeElectron();
  }
});

check('migracion: sin cifrado disponible no toca nada, avisa una vez y no registra valores', async () => {
  enElectron(NO_DISPONIBLE);
  try {
    instalaV1();
    const original = enDisco();
    await config.encryptLegacyPlaintext();
    await config.encryptLegacyPlaintext();
    t.assert.strictEqual(enDisco(), original);
    t.assert.strictEqual(copiasPreCifrado().length, 0);
    const log = crashLogText();
    t.assert.strictEqual(log.split('\n').filter((l) => /cifr/i.test(l)).length, 1, 'una sola anotacion');
    for (const k of clavesV1()) t.assert.ok(!log.includes(k), 'el log no puede llevar claves');
  } finally {
    fueraDeElectron();
  }
});

// safeStorage que cifra mal: al descifrar no devuelve lo que se cifro.
const CIFRA_MAL = {
  isAsyncEncryptionAvailable: async () => true,
  encryptStringAsync: async (text) => Buffer.from(`cifrado:${text}`, 'utf8'),
  decryptStringAsync: async () => ({ result: 'otra-cosa', shouldReEncrypt: false }),
};

check('migracion: si lo escrito no descifra igual, conserva la copia en claro y lo anota sin valores', async () => {
  enElectron(CIFRA_MAL);
  try {
    instalaV1();
    const original = enDisco();
    await config.encryptLegacyPlaintext();
    const copias = copiasPreCifrado();
    t.assert.strictEqual(copias.length, 1, 'la copia se conserva');
    t.assert.strictEqual(fs.readFileSync(path.join(dirCfg(), copias[0]), 'utf8'), original);
    const log = crashLogText();
    t.assert.strictEqual(log.split('\n').filter((l) => /no coincide|comprob/i.test(l)).length, 1, 'una anotacion');
    for (const k of clavesV1()) t.assert.ok(!log.includes(k), 'el log no puede llevar claves');
    t.assert.ok(!log.includes('otra-cosa'), 'ni lo descifrado');
  } finally {
    fueraDeElectron();
  }
});

check('migracion: con descifrado correcto el log no recibe valores ni queda copia', async () => {
  enElectron(SOLO_ASINCRONA);
  try {
    instalaV1();
    await config.encryptLegacyPlaintext();
    const log = crashLogText();
    for (const k of clavesV1()) t.assert.ok(!log.includes(k), 'el log no puede llevar claves');
    t.assert.strictEqual(copiasPreCifrado().length, 0);
  } finally {
    fueraDeElectron();
  }
});

finish('el cifrado funciona en Node puro y dentro de Electron');
