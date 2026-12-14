'use strict';

// Migracion de la estable v1.0.0 a la version nueva: la configuracion que
// dejaba v1.0.0 en disco tiene que seguir valiendo SIN que el usuario haga
// nada (cuentas, ids, credenciales, intervalo) y no se puede perder.
//
// Los ficheros de partida NO estan escritos a mano: los genero el codigo real
// de v1.0.0 (`node scripts/fixtures/v1.0.0/generar.js`), junto con las
// cuentas efectivas que v1.0.0 leia de cada uno (`*.cuentas.json`). Ver
// docs/migracion-estable.md.

const fs = require('fs');
const path = require('path');
const t = require('./test-lib');

const home = t.fakeHome('usagia-migracion');
const { assert } = t;
const root = path.join(__dirname, '..', 'src', 'main');
const FIX = path.join(__dirname, 'fixtures', 'v1.0.0');

const config = require(path.join(root, 'config'));
const instances = require(path.join(root, 'instances'));

const file = config.configPath();
const dir = path.dirname(file);
const fixture = (name) => fs.readFileSync(path.join(FIX, `${name}.json`), 'utf8');
const v1Accounts = (name) => JSON.parse(fs.readFileSync(path.join(FIX, `${name}.cuentas.json`), 'utf8'));
const disk = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const backups = () => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.startsWith('config.ilegible-')) : []);

/** Deja en disco la configuracion `name` de v1.0.0 (o nada) y vacia la cache. */
function install(name) {
  t.removeDir(dir);
  if (name !== null) t.writeFile(file, fixture(name));
  config.invalidate();
}

/** Lo que importa de una cuenta (sin marcadores internos como `_encrypted`). */
const essence = (list) => list.map(({ id, provider, label, enabled, credentials }) => ({ id, provider, label, enabled, credentials }));

const CON_FICHERO = ['autodeteccion-guardada', 'cuentas', 'sin-hover', 'heredada-providers', 'claves-desconocidas'];

/* ------------------------------------------------------- lectura de v1 */

t.section('lectura de una configuracion de v1.0.0:');

for (const name of CON_FICHERO) {
  t.check(`${name}: las cuentas efectivas son las MISMAS que leia v1.0.0 (ids, nombres, interruptor y credencial)`, () => {
    install(name);
    assert.deepStrictEqual(essence(instances.list()), v1Accounts(name));
  });
}

t.check('cuentas: se conservan el intervalo y las credenciales en claro (v1.0.0 no cifraba)', () => {
  install('cuentas');
  const cfg = config.load();
  assert.strictEqual(cfg.refreshSeconds, 300);
  assert.strictEqual(cfg.accounts[0].credentials.apiKey, 'mm-key-trabajo-0001');
  assert.strictEqual(cfg.accounts[0]._encrypted, undefined, 'una credencial en claro no se marca como cifrada');
});

t.check('los ajustes nuevos salen con su valor por defecto (panel sin chincheta, junto al icono, actualizaciones activas en canal auto)', () => {
  install('cuentas');
  const cfg = config.load();
  assert.strictEqual(cfg.pinned, false);
  assert.strictEqual(cfg.panelPosition, null);
  assert.strictEqual(cfg.updateCheck, true);
  assert.strictEqual(cfg.updateChannel, 'auto');
  assert.strictEqual(cfg.updateAutoDownload, true);
  assert.strictEqual(cfg.updateInstallOnQuit, true);
  assert.deepStrictEqual(cfg.migrations, {});
});

t.check('history.spark: un config de v1.0.0 (sin la clave) sale con la grafica activada', () => {
  for (const name of CON_FICHERO) {
    install(name);
    assert.deepStrictEqual({ ...config.load().history }, { enabled: true, days: 60, spark: true }, name);
  }
});

t.check('showOnHover, hoverCloseDelayMs (y hoverMode) desaparecen de la configuracion en memoria', () => {
  for (const name of ['cuentas', 'sin-hover']) {
    install(name);
    const cfg = config.load();
    for (const key of ['showOnHover', 'hoverCloseDelayMs', 'hoverMode']) {
      assert.ok(!(key in cfg), `${name}: ${key} sigue en la configuracion`);
    }
  }
});

t.check('heredada-providers: la activacion por proveedor y la credencial global siguen valiendo', () => {
  install('heredada-providers');
  const cfg = config.load();
  assert.deepStrictEqual(cfg.providers, { claude: { enabled: false } });
  assert.deepStrictEqual(cfg.credentials, { minimax: 'mm-key-global-0004' });
  assert.strictEqual(config.isProviderEnabled('claude'), false);
});

t.check('sin config.json: arranca con los valores por defecto y NO crea el fichero al leer', () => {
  install(null);
  const cfg = config.load();
  assert.strictEqual(cfg.refreshSeconds, 120);
  assert.deepStrictEqual(essence(instances.list()).map((a) => a.id), ['minimax', 'claude', 'antigravity', 'deepseek']);
  assert.strictEqual(fs.existsSync(file), false);
});

t.check('truncada: no revienta, arranca con los valores por defecto', () => {
  install('truncada');
  const cfg = config.load();
  assert.strictEqual(cfg.refreshSeconds, 120);
  assert.deepStrictEqual(cfg.accounts, []);
});

/* ----------------------------------------------- primer guardado nuevo */

t.section('primer guardado de la version nueva sobre una configuracion de v1.0.0:');

t.check('fijar la chincheta (un guardado parcial) conserva cuentas, credenciales, intervalo y claves desconocidas', () => {
  install('claves-desconocidas');
  config.save({ pinned: true });
  const saved = disk();
  assert.strictEqual(saved.pinned, true);
  assert.strictEqual(saved.tema, 'oscuro', 'clave desconocida conservada');
  assert.strictEqual(saved.locale, 'en');
  assert.strictEqual(saved.accounts.length, 4, 'tambien la cuenta del proveedor que ya no existe');
  config.invalidate();
  assert.deepStrictEqual(essence(instances.list()), v1Accounts('claves-desconocidas'));
});

t.check('reordenar las cuentas de v1.0.0 y guardar conserva ids, nombres, interruptor y credenciales; solo cambia el orden', () => {
  install('cuentas');
  const antes = essence(instances.list());
  assert.ok(antes.length >= 2, 'la fixture tiene varias cuentas');
  const al_reves = [...config.load().accounts].reverse();
  config.save({ accounts: al_reves });
  config.invalidate();
  const despues = essence(instances.list());
  assert.deepStrictEqual(despues.map((a) => a.id), antes.map((a) => a.id).reverse(), 'el orden guardado es el que se lee');
  const porId = (list) => Object.fromEntries(list.map((a) => [a.id, a]));
  assert.deepStrictEqual(porId(despues), porId(antes), 'cada cuenta sigue siendo la misma');
});

t.check('las cuentas de v1.0.0 (sin tooltipWindow) salen en auto, y guardar sin tocarlas sigue valiendo', () => {
  for (const name of CON_FICHERO) {
    install(name);
    assert.ok(instances.list().every((a) => a.tooltipWindow === 'auto'), `${name}: auto`);
  }
  install('cuentas');
  config.save({ pinned: true });
  config.invalidate();
  assert.ok(instances.list().every((a) => a.tooltipWindow === 'auto'));
  assert.deepStrictEqual(essence(instances.list()), v1Accounts('cuentas'));
});

t.check('el guardado borra del fichero showOnHover y hoverCloseDelayMs', () => {
  install('sin-hover');
  config.save({ panelPosition: { x: 10, y: 20 } });
  const saved = disk();
  assert.ok(!('showOnHover' in saved));
  assert.ok(!('hoverCloseDelayMs' in saved));
  assert.deepStrictEqual(saved.panelPosition, { x: 10, y: 20 });
  assert.strictEqual(saved.refreshSeconds, 60);
});

t.check('idempotente: guardar dos veces lo mismo deja el fichero identico', () => {
  install('cuentas');
  config.save({ pinned: true });
  const once = fs.readFileSync(file, 'utf8');
  config.invalidate();
  config.save({ pinned: true });
  assert.strictEqual(fs.readFileSync(file, 'utf8'), once);
  config.invalidate();
  config.save({});
  assert.strictEqual(fs.readFileSync(file, 'utf8'), once);
});

/* --------------------------------------- un fichero ilegible no se pisa */

t.section('un config.json ilegible no se pierde al guardar:');

t.check('truncada: el primer guardado deja una copia con el contenido ORIGINAL antes de escribir', () => {
  install('truncada');
  config.load();
  config.save({ pinned: true });
  const copies = backups();
  assert.strictEqual(copies.length, 1, `copias: ${JSON.stringify(copies)}`);
  assert.match(copies[0], /^config\.ilegible-\d{8}-\d{6}\.json$/);
  assert.strictEqual(fs.readFileSync(path.join(dir, copies[0]), 'utf8'), fixture('truncada'));
  assert.strictEqual(disk().pinned, true, 'y el guardado sigue adelante');
});

t.check('truncada: el segundo guardado (el fichero ya es legible) no hace otra copia', () => {
  install('truncada');
  config.save({ pinned: true });
  config.save({ pinned: false });
  assert.strictEqual(backups().length, 1);
});

t.check('un JSON que no es un objeto (null, lista, texto) tambien se copia antes de pisarlo', () => {
  for (const content of ['null', '[1,2]', '"x"']) {
    t.removeDir(dir);
    t.writeFile(file, content);
    config.invalidate();
    config.save({ pinned: true });
    const copies = backups();
    assert.strictEqual(copies.length, 1, `${content}: ${JSON.stringify(copies)}`);
    assert.strictEqual(fs.readFileSync(path.join(dir, copies[0]), 'utf8'), content);
  }
});

t.check('si la copia falla, NO se escribe encima: el guardado falla y el fichero roto sigue intacto', () => {
  install('truncada');
  const copy = fs.copyFileSync;
  fs.copyFileSync = () => {
    throw new Error('EPERM simulado');
  };
  try {
    assert.throws(() => config.save({ pinned: true }), /ilegible/);
  } finally {
    fs.copyFileSync = copy;
  }
  assert.strictEqual(fs.readFileSync(file, 'utf8'), fixture('truncada'));
});

t.check('un fichero vacio o inexistente no deja copia (no hay nada que perder)', () => {
  install(null);
  config.save({ pinned: true });
  assert.deepStrictEqual(backups(), []);
  t.removeDir(dir);
  t.writeFile(file, '  \n');
  config.invalidate();
  config.save({ pinned: true });
  assert.deepStrictEqual(backups(), []);
});

t.check('un fichero legible de v1.0.0 nunca deja copia', () => {
  for (const name of CON_FICHERO) {
    install(name);
    config.save({ pinned: true });
    assert.deepStrictEqual(backups(), [], name);
  }
});

t.finish('OK: la configuracion de v1.0.0 sigue valiendo', () => t.removeDir(home));
