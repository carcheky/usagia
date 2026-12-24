'use strict';

// Atajo global de teclado (S8b): src/main/shortcut.js (puro, sin Electron) y
// config.shortcut. El cableado con main.js esta en test-main.js.

const t = require('./test-lib');
const { assert } = t;
const home = t.fakeHome('usagia-shortcut');

const shortcut = require('../src/main/shortcut');
const config = require('../src/main/config');
const settings = require('../src/main/settings');

/** Un globalShortcut falso: `busy` = aceleradores que otra aplicacion ya tiene. */
function fakeGlobal({ busy = [], throws = false } = {}) {
  const g = { registered: new Map(), registerCalls: [], unregisterCalls: [] };
  g.register = (acc, fn) => {
    g.registerCalls.push(acc);
    if (throws) throw new Error('globalShortcut roto');
    if (busy.includes(acc)) return false;
    g.registered.set(acc, fn);
    return true;
  };
  g.unregister = (acc) => {
    g.unregisterCalls.push(acc);
    g.registered.delete(acc);
  };
  return g;
}

t.section('validate (formato de acelerador):');

t.check('aceleradores validos: al menos un modificador y una tecla al final', () => {
  for (const a of ['CommandOrControl+Alt+U', 'Ctrl+Shift+F12', 'Alt+Space', 'Super+1', 'CmdOrCtrl+Alt+Left', 'Control+Alt+Shift+A', 'ctrl+alt+u']) {
    assert.strictEqual(shortcut.validate(a), true, a);
  }
});

t.check('invalidos: vacio, sin modificador, sin tecla, dos teclas, basura, no string', () => {
  for (const a of ['', '   ', 'U', 'F5', 'Ctrl', 'Ctrl+Alt', 'Ctrl+', '+U', 'Ctrl++U', 'Ctrl+A+B', 'Hola+U', 'Ctrl+Alt+Nada', 'Ctrl Alt U', null, undefined, 42, {}, []]) {
    assert.strictEqual(shortcut.validate(a), false, JSON.stringify(a));
  }
});

t.section('apply:');

t.check('activado: registra el acelerador y devuelve ok', () => {
  const g = fakeGlobal();
  const r = shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'CommandOrControl+Alt+U', onTrigger: () => {} });
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual([...g.registered.keys()], ['CommandOrControl+Alt+U']);
  shortcut.release({ globalShortcut: g });
});

t.check('el atajo dispara onTrigger', () => {
  const g = fakeGlobal();
  let n = 0;
  shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'Ctrl+Alt+U', onTrigger: () => { n += 1; } });
  g.registered.get('Ctrl+Alt+U')();
  assert.strictEqual(n, 1);
  shortcut.release({ globalShortcut: g });
});

t.check('cambiar de atajo desregistra el anterior', () => {
  const g = fakeGlobal();
  shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'Ctrl+Alt+U', onTrigger: () => {} });
  const r = shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'Ctrl+Alt+K', onTrigger: () => {} });
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(g.unregisterCalls, ['Ctrl+Alt+U']);
  assert.deepStrictEqual([...g.registered.keys()], ['Ctrl+Alt+K']);
  shortcut.release({ globalShortcut: g });
});

t.check('desactivar desregistra y no vuelve a registrar', () => {
  const g = fakeGlobal();
  shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'Ctrl+Alt+U', onTrigger: () => {} });
  const r = shortcut.apply({ globalShortcut: g, enabled: false, accelerator: 'Ctrl+Alt+U', onTrigger: () => {} });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(g.registered.size, 0);
  assert.strictEqual(g.registerCalls.length, 1);
});

t.check('con enabled=false desde el principio no registra nada', () => {
  const g = fakeGlobal();
  shortcut.apply({ globalShortcut: g, enabled: false, accelerator: 'Ctrl+Alt+U', onTrigger: () => {} });
  assert.deepStrictEqual(g.registerCalls, []);
});

t.check('release libera el atajo activo (will-quit) y es idempotente', () => {
  const g = fakeGlobal();
  shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'Ctrl+Alt+U', onTrigger: () => {} });
  shortcut.release({ globalShortcut: g });
  shortcut.release({ globalShortcut: g });
  assert.strictEqual(g.registered.size, 0);
  assert.deepStrictEqual(g.unregisterCalls, ['Ctrl+Alt+U']);
});

t.check('ocupado: register() devuelve false -> {ok:false, reason:"ocupado"}, sin excepcion y sin reintentos', () => {
  const g = fakeGlobal({ busy: ['Ctrl+Alt+U'] });
  const r = shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'Ctrl+Alt+U', onTrigger: () => {} });
  assert.deepStrictEqual({ ok: r.ok, reason: r.reason }, { ok: false, reason: 'ocupado' });
  assert.strictEqual(g.registerCalls.length, 1, 'no se repite en bucle');
  assert.strictEqual(shortcut.status().reason, 'ocupado');
});

t.check('un atajo ocupado no deja registrado el anterior', () => {
  const g = fakeGlobal({ busy: ['Ctrl+Alt+K'] });
  shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'Ctrl+Alt+U', onTrigger: () => {} });
  shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'Ctrl+Alt+K', onTrigger: () => {} });
  assert.strictEqual(g.registered.size, 0);
  shortcut.release({ globalShortcut: g });
  assert.deepStrictEqual(g.unregisterCalls, ['Ctrl+Alt+U'], 'no desregistra lo que no registro');
});

t.check('formato no valido: {ok:false, reason:"formato"} y no llama a register', () => {
  const g = fakeGlobal();
  const r = shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'U', onTrigger: () => {} });
  assert.deepStrictEqual({ ok: r.ok, reason: r.reason }, { ok: false, reason: 'formato' });
  assert.deepStrictEqual(g.registerCalls, []);
});

t.check('si globalShortcut lanza: se captura, se anota y devuelve ok:false', () => {
  const g = fakeGlobal({ throws: true });
  const notes = [];
  const r = shortcut.apply({ globalShortcut: g, enabled: true, accelerator: 'Ctrl+Alt+U', onTrigger: () => {}, note: (x) => notes.push(String(x)) });
  assert.strictEqual(r.ok, false);
  assert.ok(notes.some((n) => /globalShortcut roto/.test(n)), notes.join('|'));
});

t.check('sin globalShortcut (Electron sin el modulo): no lanza', () => {
  const r = shortcut.apply({ globalShortcut: undefined, enabled: true, accelerator: 'Ctrl+Alt+U', onTrigger: () => {} });
  assert.strictEqual(r.ok, false);
  shortcut.release({ globalShortcut: undefined });
});

t.check('mensajes de estado para la ventana', () => {
  assert.strictEqual(shortcut.message({ ok: true, reason: 'registrado' }), 'Registrado');
  assert.strictEqual(shortcut.message({ ok: false, reason: 'ocupado' }), 'Ese atajo está ocupado por otra aplicación');
  assert.strictEqual(shortcut.message({ ok: false, reason: 'formato' }), 'Formato no válido');
  assert.strictEqual(shortcut.message({ ok: true, reason: 'desactivado' }), '');
});

t.section('configuracion (config.shortcut y ajustes):');

const load = (obj) => {
  t.writeFile(config.configPath(), JSON.stringify(obj));
  config.invalidate();
  return config.load().shortcut;
};
const DEFAULT = { enabled: false, accelerator: 'CommandOrControl+Alt+U' };

t.check('un config sin la clave toma {enabled:false, accelerator:"CommandOrControl+Alt+U"}', () => {
  assert.deepStrictEqual({ ...load({}) }, DEFAULT);
  assert.deepStrictEqual({ ...config.DEFAULTS.shortcut }, DEFAULT);
});

t.check('valores validos se conservan; enabled solo booleano', () => {
  assert.deepStrictEqual({ ...load({ shortcut: { enabled: true, accelerator: 'Ctrl+Shift+F9' } }) }, { enabled: true, accelerator: 'Ctrl+Shift+F9' });
  assert.strictEqual(load({ shortcut: { enabled: 'si' } }).enabled, false);
});

t.check('acelerador invalido, vacio o no string vuelve al de serie', () => {
  for (const accelerator of ['', 'U', 'Ctrl', 5, null, [], 'Ctrl+Alt+Nada']) {
    assert.strictEqual(load({ shortcut: { enabled: true, accelerator } }).accelerator, DEFAULT.accelerator, JSON.stringify(accelerator));
  }
  for (const s of ['no', 5, [], null]) assert.deepStrictEqual({ ...load({ shortcut: s }) }, DEFAULT, JSON.stringify(s));
});

t.check('generalPatch: acepta enabled y un acelerador valido; descarta uno invalido (conserva el guardado)', () => {
  load({ shortcut: { enabled: false, accelerator: 'Ctrl+Alt+K' } });
  assert.deepStrictEqual({ ...settings.generalPatch({ shortcut: { enabled: true, accelerator: ' Ctrl+Alt+J ' } }).shortcut }, { enabled: true, accelerator: 'Ctrl+Alt+J' });
  assert.deepStrictEqual({ ...settings.generalPatch({ shortcut: { enabled: true, accelerator: 'basura' } }).shortcut }, { enabled: true, accelerator: 'Ctrl+Alt+K' });
  assert.strictEqual(settings.generalPatch({}).shortcut, undefined);
});

t.check('snapshot lleva general.shortcut y el estado del registro', () => {
  load({ shortcut: { enabled: true, accelerator: 'Ctrl+Alt+K' } });
  const snap = settings.snapshot();
  assert.deepStrictEqual({ ...snap.general.shortcut }, { enabled: true, accelerator: 'Ctrl+Alt+K' });
  assert.ok(snap.shortcutStatus && typeof snap.shortcutStatus.message === 'string');
});

t.finish('OK: el atajo global se valida, se registra y se libera', () => t.removeDir(home));
