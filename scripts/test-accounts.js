'use strict';

// Pruebas de las CUENTAS (instancias): la app admite varias cuentas del
// mismo proveedor y cada una puede tener su propia credencial.
//
// Node PURO (sin Electron): el job `verify` del pipeline lo ejecuta, asi que
// no puede depender de la GUI ni de credenciales reales.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

// La carpeta de datos se decide ANTES de cargar el modulo de configuracion.
const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'usagia-cuentas-'));
process.env.APPDATA = path.join(fakeHome, 'AppData', 'Roaming');
process.env.XDG_CONFIG_HOME = path.join(fakeHome, '.config');
process.env.USERPROFILE = fakeHome;
process.env.HOME = fakeHome;

const root = path.join(__dirname, '..', 'src', 'main');
const config = require(path.join(root, 'config'));
const instances = require(path.join(root, 'instances'));
const creds = require(path.join(root, 'credentials'));

let failures = 0;

function check(name, fn) {
  try {
    fn();
    console.log(`  OK   ${name}`);
  } catch (err) {
    failures += 1;
    console.log(`  FALLO ${name}: ${err.message}`);
  }
}

function writeConfig(data) {
  config.invalidate();
  const file = config.configPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  config.invalidate();
}

console.log('cuentas:');

check('sin configuracion hay una instancia por proveedor de cuota (los de saldo con clave propia no)', () => {
  writeConfig({});
  const list = instances.list();
  assert.strictEqual(list.length, 4, `esperaba 4 instancias, hay ${list.length}`);
  for (const p of ['openrouter', 'moonshot']) {
    assert.ok(!list.some((i) => i.provider === p), `${p} no se autodetecta`);
  }
  const ids = list.map((i) => i.provider);
  for (const p of ['minimax', 'claude', 'antigravity', 'deepseek']) {
    assert.ok(ids.includes(p), `falta el proveedor ${p}`);
  }
  // En autodeteccion las credenciales estan vacias: las busca el sistema.
  assert.deepStrictEqual(list[0].credentials, {});
});

check('una cuenta de OpenRouter o Moonshot anadida a mano se lista, con su clave y su id', () => {
  writeConfig({
    accounts: [
      { id: 'or1', provider: 'openrouter', label: 'OR', credentials: { apiKey: 'sk-or-v1-x' } },
      { id: 'ms1', provider: 'moonshot', credentials: { apiKey: 'sk-m' } },
    ],
  });
  const list = instances.list();
  assert.deepStrictEqual(list.map((i) => [i.id, i.provider, i.label, i.enabled]), [['or1', 'openrouter', 'OR', true], ['ms1', 'moonshot', 'Moonshot (Kimi)', true]]);
  assert.strictEqual(list[0].credentials.apiKey, 'sk-or-v1-x');
});

check('se admiten varias cuentas del mismo proveedor', () => {
  writeConfig({
    accounts: [
      { id: 'a1', provider: 'minimax', label: 'Trabajo', credentials: { apiKey: 'sk-cp-1' } },
      { id: 'a2', provider: 'minimax', label: 'Personal', credentials: { apiKey: 'sk-cp-2' } },
      { id: 'a3', provider: 'claude', label: 'Claude', credentials: { apiKey: 'sk-ant-oat-1' } },
    ],
  });
  const list = instances.list();
  assert.strictEqual(list.length, 3);
  assert.deepStrictEqual(
    list.map((i) => i.label),
    ['Trabajo', 'Personal', 'Claude']
  );
  assert.deepStrictEqual(
    list.map((i) => i.credentials.apiKey),
    ['sk-cp-1', 'sk-cp-2', 'sk-ant-oat-1']
  );
  // Cada cuenta conserva su id: es la clave de los resultados y de las caches.
  assert.deepStrictEqual(
    list.map((i) => i.id),
    ['a1', 'a2', 'a3']
  );
});

check('los nombres repetidos se distinguen con un sufijo', () => {
  writeConfig({
    accounts: [
      { provider: 'minimax', label: 'Minimax' },
      { provider: 'minimax', label: 'Minimax' },
      { provider: 'minimax', label: 'Minimax' },
    ],
  });
  const list = instances.list();
  assert.deepStrictEqual(
    list.map((i) => i.label),
    ['Minimax', 'Minimax 2', 'Minimax 3']
  );
});

check('las cuentas sin nombre toman el del proveedor', () => {
  writeConfig({ accounts: [{ provider: 'deepseek' }, { provider: 'deepseek' }] });
  const list = instances.list();
  assert.deepStrictEqual(
    list.map((i) => i.label),
    ['DeepSeek', 'DeepSeek 2']
  );
});

check('las cuentas sin id reciben un id ESTABLE entre llamadas', () => {
  // Sin esto, el resultado guardado con un id no se encontraba con el
  // siguiente `list()` y la fila se quedaba en "…" para siempre.
  writeConfig({
    accounts: [
      { provider: 'minimax', label: 'Trabajo' },
      { provider: 'minimax', label: 'Trabajo' },
      { provider: 'claude', label: 'Cuenta Ñoña' },
    ],
  });
  const first = instances.list().map((i) => i.id);
  const second = instances.list().map((i) => i.id);
  assert.deepStrictEqual(first, second);
  assert.deepStrictEqual(first, ['minimax:trabajo', 'minimax:trabajo-2', 'claude:cuenta-nona']);
  assert.strictEqual(new Set(first).size, 3, 'los ids derivados tienen que ser unicos');
});

check('los ids de cuentas que se parecen NO pueden coincidir', () => {
  // El id derivado sale de un slug de la etiqueta: "Trabajo!" y "Trabajo?"
  // dan el mismo slug. Si comparten id, la fila de una ensena la cuota de
  // la otra (el id es la clave de state.results y de las caches por cuenta).
  writeConfig({
    accounts: [
      { provider: 'minimax', label: 'Trabajo!' },
      { provider: 'minimax', label: 'Trabajo?' },
      { provider: 'minimax', label: 'Trabajo-2' },
    ],
  });
  const ids = instances.list().map((i) => i.id);
  assert.strictEqual(new Set(ids).size, 3, `los ids tienen que ser unicos: ${ids.join(', ')}`);
  // Y tienen que seguir siendo estables entre llamadas.
  assert.deepStrictEqual(ids, instances.list().map((i) => i.id));
});

check('un id escrito a mano no puede pisar al de otra cuenta', () => {
  writeConfig({
    accounts: [
      { id: 'minimax:trabajo', provider: 'minimax', label: 'Trabajo!' },
      { provider: 'minimax', label: 'Trabajo?' },
    ],
  });
  const ids = instances.list().map((i) => i.id);
  assert.strictEqual(new Set(ids).size, 2, `los ids tienen que ser unicos: ${ids.join(', ')}`);
  assert.strictEqual(ids[0], 'minimax:trabajo', 'el id escrito a mano se respeta');
});

check('las cuentas de un proveedor desconocido se descartan', () => {
  writeConfig({
    accounts: [
      { provider: 'minimax', label: 'Vale' },
      { provider: 'inventado', label: 'No existe' },
    ],
  });
  const list = instances.list();
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].label, 'Vale');
});

check('una cuenta puede estar desactivada', () => {
  writeConfig({
    accounts: [
      { provider: 'minimax', label: 'Minimax', enabled: true },
      { provider: 'claude', label: 'Claude', enabled: false },
    ],
  });
  const list = instances.list();
  assert.strictEqual(list.length, 2);
  assert.strictEqual(list.find((i) => i.provider === 'claude').enabled, false);
});

check('cada cuenta usa SU credencial, no la de otra', () => {
  writeConfig({
    accounts: [
      { id: 'a1', provider: 'minimax', label: 'Trabajo', credentials: { apiKey: 'sk-cp-trabajo' } },
      { id: 'a2', provider: 'minimax', label: 'Personal', credentials: { apiKey: 'sk-cp-personal' } },
    ],
  });
  const cfg = config.load();
  const [trabajo, personal] = instances.list();
  const one = creds.fromUserConfig(cfg, 'minimax', 'apiKey', trabajo);
  const two = creds.fromUserConfig(cfg, 'minimax', 'apiKey', personal);
  assert.strictEqual(one.value, 'sk-cp-trabajo');
  assert.strictEqual(two.value, 'sk-cp-personal');
});

check('sin credencial propia se cae a la credencial global del proveedor', () => {
  writeConfig({
    credentials: { minimax: { apiKey: 'sk-cp-global' } },
    accounts: [{ id: 'a1', provider: 'minimax', label: 'Sin clave propia' }],
  });
  const cfg = config.load();
  const instance = instances.list()[0];
  assert.strictEqual(creds.fromUserConfig(cfg, 'minimax', 'apiKey', instance).value, 'sk-cp-global');
});

check('la credencial de la cuenta tiene prioridad sobre la global', () => {
  writeConfig({
    credentials: { minimax: { apiKey: 'sk-cp-global' } },
    accounts: [
      { id: 'a1', provider: 'minimax', label: 'Propia', credentials: { apiKey: 'sk-cp-propia' } },
    ],
  });
  const cfg = config.load();
  const instance = instances.list()[0];
  assert.strictEqual(creds.fromUserConfig(cfg, 'minimax', 'apiKey', instance).value, 'sk-cp-propia');
});

check('guardar y volver a leer conserva las cuentas', () => {
  writeConfig({});
  config.save({
    accounts: [
      { id: 'x1', provider: 'minimax', label: 'Guardada', credentials: { apiKey: 'sk-cp-x' } },
      { id: 'x2', provider: 'claude', label: 'Tambien', enabled: false },
    ],
  });
  const list = instances.list();
  assert.strictEqual(list.length, 2);
  assert.strictEqual(list[0].label, 'Guardada');
  assert.strictEqual(list[0].credentials.apiKey, 'sk-cp-x');
  assert.strictEqual(list[1].enabled, false);
});

check('si el disco falla, guardar lanza y la cache no cambia', () => {
  writeConfig({ accounts: [{ id: 'k1', provider: 'minimax', label: 'Antes' }] });
  assert.strictEqual(instances.list()[0].label, 'Antes');

  // Se bloquea la carpeta de datos poniendo un FICHERO donde iria.
  const dir = path.dirname(config.configPath());
  fs.rmSync(dir, { recursive: true, force: true });
  fs.writeFileSync(dir, 'bloqueo');
  try {
    assert.throws(
      () => config.save({ accounts: [{ id: 'k2', provider: 'minimax', label: 'Despues' }] }),
      /no se pudo guardar/
    );
    // La configuracion en memoria sigue siendo la que hay en disco.
    assert.strictEqual(instances.list()[0].label, 'Antes');
  } finally {
    fs.rmSync(dir, { force: true });
  }
});

check('un corte entre escribir y renombrar deja config.json intacto y sin .tmp', () => {
  writeConfig({ accounts: [{ id: 'k1', provider: 'minimax', label: 'Antes' }] });
  const file = config.configPath();
  const before = fs.readFileSync(file, 'utf8');
  const realRename = fs.renameSync;
  let renamedFrom = null;
  fs.renameSync = (from) => {
    renamedFrom = from;
    throw new Error('corte simulado');
  };
  try {
    assert.throws(
      () => config.save({ accounts: [{ id: 'k2', provider: 'minimax', label: 'Despues' }] }),
      /no se pudo guardar/
    );
  } finally {
    fs.renameSync = realRename;
  }
  assert.strictEqual(renamedFrom, file + '.tmp', 'el temporal va junto a config.json (mismo volumen)');
  assert.strictEqual(fs.readFileSync(file, 'utf8'), before, 'config.json cambio');
  JSON.parse(fs.readFileSync(file, 'utf8'));
  const left = fs.readdirSync(path.dirname(file)).filter((n) => n.endsWith('.tmp'));
  assert.deepStrictEqual(left, [], 'queda un .tmp');
});

check('un config.json ilegible al leer queda anotado en crash.log', () => {
  const file = config.configPath();
  config.invalidate();
  fs.writeFileSync(file, '{"accounts": [{"id": "k1", "prov', 'utf8');
  const log = path.join(path.dirname(file), 'crash.log');
  fs.rmSync(log, { force: true });
  config.load();
  const text = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
  assert.ok(/config\.json/.test(text) && /ilegible/.test(text), 'crash.log: ' + text);
  config.invalidate();
});
check('borrar todas las cuentas vuelve a la autodeteccion', () => {
  writeConfig({
    accounts: [{ id: 'x1', provider: 'minimax', label: 'Temporal' }],
  });
  assert.strictEqual(instances.list().length, 1);
  config.save({ accounts: [] });
  assert.strictEqual(instances.list().length, 4);
});

check('el catalogo expone los proveedores con su campo de credencial', () => {
  const catalog = instances.catalog();
  assert.strictEqual(catalog.length, 6);
  assert.ok(catalog.some((c) => c.id === 'openrouter') && catalog.some((c) => c.id === 'moonshot'), 'el selector los ofrece');
  for (const item of catalog) {
    assert.ok(item.label, `el proveedor ${item.id} no tiene etiqueta`);
    assert.ok(item.credential.field, `el proveedor ${item.id} no tiene campo de credencial`);
    assert.ok(item.credential.hint, `el proveedor ${item.id} no tiene pista`);
    assert.ok(/^https:\/\//.test(item.url), `el proveedor ${item.id} no tiene su pagina de uso`);
  }
  // Los que se autentican pegando una clave tienen, ademas, la pagina donde
  // se crea: es a donde lleva el boton "Obtener token" de Configuracion.
  const byId = Object.fromEntries(catalog.map((item) => [item.id, item]));
  // La clave del M Plan esta en "Plan Details" del sitio GLOBAL
  // (platform.minimax.io/console/plan), no en la lista de API keys del sitio
  // chino (platform.minimaxi.com).
  assert.strictEqual(
    byId.minimax.keysUrl,
    'https://platform.minimax.io/console/plan',
    'Minimax lleva a Plan Details, donde se copia la clave sk-cp-'
  );
  assert.strictEqual(
    byId.minimax.url,
    'https://platform.minimax.io/console/usage',
    'Minimax abre su pagina de uso global, no la del sitio chino'
  );
  assert.ok(byId.deepseek.keysUrl, 'DeepSeek tiene pagina de claves');
  // Claude (OAuth de Claude Code) y Antigravity (sesion del IDE) no crean el
  // token en una web: sin keysUrl, el boton cae a su pagina de uso.
  assert.strictEqual(byId.claude.keysUrl, null);
  assert.strictEqual(byId.antigravity.keysUrl, null);
  // Antigravity no publica cuota: su enlace es Google One, donde se gestiona
  // la suscripción que le da la cuota (no la web de marketing del IDE).
  assert.strictEqual(
    byId.antigravity.url,
    'https://one.google.com/ai',
    'Antigravity enlaza a Google One'
  );
});

check('pinned se guarda y se lee, y un valor raro vuelve a false', () => {
  writeConfig({});
  config.save({ pinned: true });
  config.invalidate();
  assert.strictEqual(config.load().pinned, true);
  config.save({ pinned: false });
  config.invalidate();
  assert.strictEqual(config.load().pinned, false);
  config.save({ pinned: 'basura' });
  config.invalidate();
  assert.strictEqual(config.load().pinned, false);
});
check('tooltipWindow: por defecto auto; un valor invalido tambien; los validos se conservan', () => {
  writeConfig({
    accounts: [
      { id: 'a', provider: 'claude', label: 'A' },
      { id: 'b', provider: 'claude', label: 'B', tooltipWindow: '5h' },
      { id: 'c', provider: 'minimax', label: 'C', tooltipWindow: 'weekly' },
      { id: 'd', provider: 'minimax', label: 'D', tooltipWindow: 'both' },
      { id: 'e', provider: 'minimax', label: 'E', tooltipWindow: 'basura' },
      { id: 'f', provider: 'minimax', label: 'F', tooltipWindow: 7 },
    ],
  });
  assert.deepStrictEqual(
    instances.list().map((i) => i.tooltipWindow),
    ['auto', '5h', 'weekly', 'both', 'auto', 'auto']
  );
  // La autodeteccion tambien es auto.
  writeConfig({});
  assert.ok(instances.list().every((i) => i.tooltipWindow === 'auto'));
});

check('tooltipWindow: guardar, leer y reordenar no pierde la clave', () => {
  writeConfig({});
  config.save({
    accounts: [
      { id: 'x1', provider: 'claude', label: 'Uno', tooltipWindow: 'both' },
      { id: 'x2', provider: 'minimax', label: 'Dos', tooltipWindow: '5h' },
    ],
  });
  config.invalidate();
  const [uno, dos] = instances.list();
  assert.deepStrictEqual([uno.tooltipWindow, dos.tooltipWindow], ['both', '5h']);
  config.save({ accounts: [dos, uno] });
  config.invalidate();
  assert.deepStrictEqual(instances.list().map((i) => [i.id, i.tooltipWindow]), [['x2', '5h'], ['x1', 'both']]);
  assert.deepStrictEqual(
    JSON.parse(fs.readFileSync(config.configPath(), 'utf8')).accounts.map((a) => a.tooltipWindow),
    ['5h', 'both']
  );
});

check('el catalogo dice que proveedores tienen ventanas de 5 h y semanal (Claude, Minimax, Antigravity; no DeepSeek ni los de saldo)', () => {
  const byId = Object.fromEntries(instances.catalog().map((c) => [c.id, c.tooltipWindows]));
  assert.deepStrictEqual(byId, { minimax: true, claude: true, antigravity: true, deepseek: false, openrouter: false, moonshot: false });
});
fs.rmSync(fakeHome, { recursive: true, force: true });

console.log(failures ? `\nFALLO: ${failures} prueba(s) fallida(s)` : '\nOK: todas las pruebas pasan');
process.exit(failures ? 1 : 0);
