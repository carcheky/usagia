'use strict';

// Historial local de consumo (S3): src/main/history.js, sin Electron.
// Una linea JSONL por muestra {t, id, w, pct} en history.jsonl.

const fs = require('fs');
const path = require('path');
const t = require('./test-lib');

const home = t.fakeHome('usagia-history');
const { assert } = t;
const { createHistory } = require('../src/main/history');

const T0 = Date.UTC(2026, 11, 14, 12, 0, 0);
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
let n = 0;

/** Un historial nuevo en su propia carpeta, con reloj manual. */
function make(opts = {}) {
  const dir = path.join(home, `d${++n}`);
  const clock = { t: T0 };
  const h = createHistory({ dir, now: () => clock.t, ...opts });
  const file = path.join(dir, 'history.jsonl');
  const lines = () => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
  return { dir, clock, h, file, lines };
}

/** Una lectura de cuota correcta con metricas {w: pctUsado(0..1)}. */
const quota = (windows, extra = {}) => ({
  status: 'ok',
  summary: 'x',
  metrics: Object.entries(windows).map(([window, pct]) => ({ label: `ventana ${window}`, window, pct, value: `${Math.round(pct * 100)}% usado`, reset: 'en 3 h 12 min' })),
  ...extra,
});
const entry = (id, result, label = 'Cuenta de prueba') => ({ id, label, result });

t.section('que se guarda y cuando:');

t.check('solo se guardan resultados con status ok', () => {
  const x = make();
  x.h.append([
    entry('a', { status: 'error', metrics: [{ window: '5h', pct: 0.5 }] }),
    entry('b', { status: 'unconfigured', metrics: [] }),
    entry('c', { status: 'warning', metrics: [{ window: '5h', pct: 0.5 }] }),
    entry('d', null),
    entry('e', undefined),
  ]);
  assert.deepStrictEqual(x.lines(), []);
  x.h.append([entry('a', quota({ '5h': 0.5 }))]);
  assert.strictEqual(x.lines().length, 1);
});

t.check('la linea es {t, id, w, pct} con pct = % usado (0..100)', () => {
  const x = make();
  x.h.append([entry('claude', quota({ '5h': 0.375 }))]);
  assert.deepStrictEqual(JSON.parse(x.lines()[0]), { t: T0, id: 'claude', w: '5h', pct: 37.5 });
});

t.check('una muestra por cuenta+ventana cuando cambia el valor', () => {
  const x = make();
  x.h.append([entry('a', quota({ '5h': 0.1, weekly: 0.2 }))]);
  assert.strictEqual(x.lines().length, 2);
  x.clock.t += 30 * 1000;
  x.h.append([entry('a', quota({ '5h': 0.1, weekly: 0.2 }))]);
  assert.strictEqual(x.lines().length, 2, 'igual y a los 30 s: nada');
  x.clock.t += 30 * 1000;
  x.h.append([entry('a', quota({ '5h': 0.15, weekly: 0.2 }))]);
  assert.strictEqual(x.lines().length, 3, 'solo cambia una ventana: una linea');
  assert.strictEqual(JSON.parse(x.lines()[2]).w, '5h');
});

t.check('si no cambia, una muestra cada 10 min (no antes)', () => {
  const x = make();
  x.h.append([entry('a', quota({ '5h': 0.1 }))]);
  x.clock.t += 10 * MIN - 1000;
  x.h.append([entry('a', quota({ '5h': 0.1 }))]);
  assert.strictEqual(x.lines().length, 1, 'a los 9:59 no');
  x.clock.t += 1000;
  x.h.append([entry('a', quota({ '5h': 0.1 }))]);
  assert.strictEqual(x.lines().length, 2, 'a los 10:00 si');
  x.clock.t += 5 * MIN;
  x.h.append([entry('a', quota({ '5h': 0.1 }))]);
  assert.strictEqual(x.lines().length, 2, 'y el reloj de los 10 min cuenta desde la ultima escrita');
});

t.check('dos cuentas del mismo proveedor van separadas (por instance.id)', () => {
  const x = make();
  x.h.append([entry('claude:uno', quota({ '5h': 0.1 })), entry('claude:dos', quota({ '5h': 0.9 }))]);
  assert.strictEqual(x.lines().length, 2);
  assert.deepStrictEqual(x.h.read({ id: 'claude:uno' }).map((s) => s.pct), [10]);
  assert.deepStrictEqual(x.h.read({ id: 'claude:dos' }).map((s) => s.pct), [90]);
  x.clock.t += MIN;
  x.h.append([entry('claude:uno', quota({ '5h': 0.1 })), entry('claude:dos', quota({ '5h': 0.5 }))]);
  assert.strictEqual(x.lines().length, 3, 'solo la que cambio escribe; el estado no se mezcla');
});

t.check('el saldo guarda valor y unidad en campos aparte; tokens, peticiones y autonomia no', () => {
  const x = make();
  x.h.append([entry('ds', {
    status: 'ok',
    metrics: [
      { label: 'saldo', value: '12.34 USD', pct: null, kind: 'balance', balance: 12.34 },
      { label: 'aguanta', value: '9 d', pct: null, kind: 'runway', window: 'runway-long' },
      { label: 'tokens 12/2026', value: '1,2 M', pct: null, kind: 'tokens', count: 1200000 },
      { label: 'peticiones mes', value: '40', pct: null, count: 40 },
    ],
  })]);
  assert.deepStrictEqual(x.lines().map((l) => JSON.parse(l)), [{ t: T0, id: 'ds', w: 'balance', v: 12.34, u: 'USD' }]);
});

t.check('nunca se guarda una etiqueta de cuenta, un correo ni el texto de reset', () => {
  const x = make();
  x.h.append([entry('claude:x', quota({ '5h': 0.2 }), 'Trabajo juan@example.com')]);
  const text = fs.readFileSync(x.file, 'utf8');
  for (const forbidden of ['juan', 'example.com', 'Trabajo', 'Cuenta de prueba', 'en 3 h 12 min', 'reset', 'label', 'ventana 5h']) {
    assert.ok(!text.includes(forbidden), `no debe aparecer «${forbidden}»: ${text}`);
  }
});

t.check('con enabled=false no escribe nada (y con enabled=true vuelve a escribir)', () => {
  const flag = { on: false };
  const x = make({ enabled: () => flag.on });
  x.h.append([entry('a', quota({ '5h': 0.5 }))]);
  assert.ok(!fs.existsSync(x.file), 'apagado: ni se crea el fichero');
  flag.on = true;
  x.h.append([entry('a', quota({ '5h': 0.5 }))]);
  assert.strictEqual(x.lines().length, 1);
});

t.section('leer:');

t.check('read filtra por fecha, cuenta y ventana, en orden', () => {
  const x = make();
  for (let i = 0; i < 4; i += 1) {
    x.h.append([entry('a', quota({ '5h': 0.1 * (i + 1), weekly: 0.5 })), entry('b', quota({ '5h': 0.9 - i * 0.1 }))]);
    x.clock.t += MIN;
  }
  assert.strictEqual(x.h.read().length, 9, 'sin filtros devuelve todo (5 de a + 4 de b)');
  assert.strictEqual(x.h.read({ id: 'a' }).length, 5);
  assert.deepStrictEqual(x.h.read({ id: 'a', window: '5h' }).map((s) => s.pct), [10, 20, 30, 40]);
  assert.strictEqual(x.h.read({ sinceMs: T0 + 2 * MIN, id: 'b' }).length, 2);
  assert.deepStrictEqual(x.h.read({ id: 'zz' }), []);
  assert.deepStrictEqual(make().h.read(), [], 'sin fichero: lista vacia, sin lanzar');
});

t.check('una linea corrupta se ignora al leer, al anadir y al podar', () => {
  const x = make();
  t.writeFile(x.file, [
    JSON.stringify({ t: T0 - DAY, id: 'a', w: '5h', pct: 10 }),
    '{esto no es json',
    '',
    '{"t":"mal","id":1}',
    '[1,2,3]',
    JSON.stringify({ t: T0 - 1000, id: 'a', w: '5h', pct: 20 }),
  ].join('\n') + '\n');
  assert.deepStrictEqual(x.h.read().map((s) => s.pct), [10, 20]);
  x.h.append([entry('a', quota({ '5h': 0.3 }))]);
  assert.deepStrictEqual(x.h.read().map((s) => s.pct), [10, 20, 30]);
  x.h.prune();
  assert.deepStrictEqual(x.h.read().map((s) => s.pct), [10, 20, 30]);
  assert.ok(x.lines().every((l) => { try { JSON.parse(l); return true; } catch { return false; } }), 'la poda reescribe sin basura');
});

t.section('podar:');

const sample = (ageMs, extra = {}) => JSON.stringify({ t: T0 - ageMs, id: 'a', w: '5h', pct: 5, ...extra });

t.check('poda por fecha: lo anterior a `days` se va y lo reciente se queda', () => {
  const x = make({ days: 60 });
  t.writeFile(x.file, [sample(61 * DAY), sample(60 * DAY + MIN), sample(59 * DAY), sample(MIN)].join('\n') + '\n');
  x.h.prune();
  assert.strictEqual(x.lines().length, 2);
  assert.deepStrictEqual(x.h.read().map((s) => s.t), [T0 - 59 * DAY, T0 - MIN]);
});

t.check('`days` puede ser una funcion (la lee en cada poda)', () => {
  const days = { v: 60 };
  const x = make({ days: () => days.v });
  t.writeFile(x.file, [sample(40 * DAY), sample(2 * DAY)].join('\n') + '\n');
  x.h.prune();
  assert.strictEqual(x.lines().length, 2, '60 dias: caben las dos');
  days.v = 7;
  x.h.prune();
  assert.strictEqual(x.lines().length, 1, '7 dias: se va la de 40');
  days.v = 1;
  x.h.prune();
  assert.strictEqual(x.lines().length, 0);
});

t.check('poda por tamano: queda por debajo del tope y se conserva lo mas nuevo', () => {
  const x = make({ maxBytes: 2000 });
  const rows = [];
  for (let i = 100; i > 0; i -= 1) rows.push(sample(i * MIN));
  t.writeFile(x.file, rows.join('\n') + '\n');
  assert.ok(fs.statSync(x.file).size > 2000);
  x.h.prune();
  assert.ok(fs.statSync(x.file).size <= 2000, `tamano ${fs.statSync(x.file).size}`);
  const kept = x.h.read();
  assert.ok(kept.length > 5 && kept.length < 100, `quedan ${kept.length}`);
  assert.strictEqual(kept[kept.length - 1].t, T0 - MIN, 'la muestra mas reciente sigue');
  assert.ok(kept[0].t > T0 - 100 * MIN, 'la mas antigua se fue');
});

t.check('el tope de tamano tambien se respeta al anadir (sin esperar a la poda diaria)', () => {
  const x = make({ maxBytes: 3000 });
  for (let i = 0; i < 300; i += 1) {
    x.clock.t += 5 * MIN;
    x.h.append([entry('a', quota({ '5h': (i % 100) / 100 }))]);
    assert.ok(fs.statSync(x.file).size <= 3000 + 200, `iteracion ${i}: ${fs.statSync(x.file).size}`);
  }
  assert.ok(x.h.read().length > 0);
});

t.check('escritura atomica: si falla entre .tmp y rename, el fichero queda intacto y sin .tmp', () => {
  const fsImpl = { ...fs, renameSync: () => { throw new Error('disco lleno a medias'); } };
  const x = make({ fsImpl, days: 1 });
  const before = [sample(5 * DAY), sample(MIN)].join('\n') + '\n';
  t.writeFile(x.file, before);
  assert.doesNotThrow(() => x.h.prune());
  assert.strictEqual(fs.readFileSync(x.file, 'utf8'), before, 'el original no se toca');
  assert.ok(!fs.existsSync(`${x.file}.tmp`), 'el .tmp no se queda');
});

t.check('la poda escribe con .tmp + rename (nunca trunca el fichero en sitio)', () => {
  const calls = [];
  const fsImpl = {
    ...fs,
    writeFileSync: (f, ...rest) => { calls.push(`write:${path.basename(f)}`); return fs.writeFileSync(f, ...rest); },
    renameSync: (a, b) => { calls.push(`rename:${path.basename(a)}>${path.basename(b)}`); return fs.renameSync(a, b); },
  };
  const x = make({ fsImpl, days: 1 });
  t.writeFile(x.file, [sample(5 * DAY), sample(MIN)].join('\n') + '\n');
  x.h.prune();
  assert.deepStrictEqual(calls, ['write:history.jsonl.tmp', 'rename:history.jsonl.tmp>history.jsonl']);
});

t.check('prune sin fichero o sin nada que quitar no escribe', () => {
  const calls = [];
  const fsImpl = { ...fs, writeFileSync: (...a) => { calls.push('w'); return fs.writeFileSync(...a); } };
  const x = make({ fsImpl });
  x.h.prune();
  t.writeFile(x.file, sample(MIN) + '\n');
  x.h.prune();
  assert.deepStrictEqual(calls, []);
});

t.section('borrar y fallos de disco:');

t.check('clear() borra el historial (y el .tmp que hubiera) y deja volver a escribir', () => {
  const x = make();
  x.h.append([entry('a', quota({ '5h': 0.5 }))]);
  t.writeFile(`${x.file}.tmp`, 'resto');
  assert.ok(x.h.size() > 0);
  assert.strictEqual(x.h.clear(), true);
  assert.ok(!fs.existsSync(x.file) && !fs.existsSync(`${x.file}.tmp`));
  assert.strictEqual(x.h.size(), 0);
  assert.strictEqual(x.h.clear(), true, 'borrar lo que no existe tambien vale');
  x.h.append([entry('a', quota({ '5h': 0.5 }))]);
  assert.strictEqual(x.lines().length, 1, 'tras borrar vuelve a escribir la misma lectura (el estado se olvida)');
});

t.check('si el disco falla, append/prune/clear no lanzan y se anota UNA vez en crash.log', () => {
  const fsImpl = {
    ...fs,
    appendFileSync: (f, ...rest) => {
      if (String(f).endsWith('history.jsonl')) throw new Error('disco roto');
      return fs.appendFileSync(f, ...rest);
    },
  };
  const x = make({ fsImpl });
  assert.doesNotThrow(() => x.h.append([entry('a', quota({ '5h': 0.5 }))]));
  assert.doesNotThrow(() => x.h.append([entry('a', quota({ '5h': 0.6 }))]));
  const crash = fs.readFileSync(path.join(x.dir, 'crash.log'), 'utf8').split('\n').filter((l) => /historial/i.test(l));
  assert.strictEqual(crash.length, 1, crash.join('\n'));
  assert.ok(!/disco roto.*disco roto/.test(crash[0]));
});

t.check('si la carpeta de datos es un fichero (nada se puede crear), no lanza', () => {
  const blocker = path.join(home, 'bloqueo');
  t.writeFile(blocker, 'soy un fichero');
  const h = createHistory({ dir: path.join(blocker, 'dentro'), now: () => T0 });
  assert.doesNotThrow(() => h.append([entry('a', quota({ '5h': 0.5 }))]));
  assert.doesNotThrow(() => h.prune());
  assert.doesNotThrow(() => h.clear());
  assert.deepStrictEqual(h.read(), []);
  assert.strictEqual(h.size(), 0);
});

t.section('configuracion (config.history y ajustes):');

const config = require('../src/main/config');
const settings = require('../src/main/settings');

t.check('un config sin la clave toma history {enabled: true, days: 60, spark: true}', () => {
  t.writeFile(config.configPath(), '{}');
  config.invalidate();
  assert.deepStrictEqual({ ...config.load().history }, { enabled: true, days: 60, spark: true });
  assert.deepStrictEqual({ ...config.DEFAULTS.history }, { enabled: true, days: 60, spark: true });
});

t.check('days se recorta a 7..365 y lo que no es numero vuelve a 60; enabled solo booleano', () => {
  const cases = [[1, 7], [7, 7], [90, 90], [9999, 365], ['30', 30], [null, 60], ['x', 60], [0, 60], [-5, 60], [12.6, 13]];
  for (const [days, expected] of cases) {
    t.writeFile(config.configPath(), JSON.stringify({ history: { enabled: false, days } }));
    config.invalidate();
    assert.strictEqual(config.load().history.days, expected, `days=${JSON.stringify(days)}`);
    assert.strictEqual(config.load().history.enabled, false);
  }
  for (const history of ['no', 5, [], null, { enabled: 'si' }]) {
    t.writeFile(config.configPath(), JSON.stringify({ history }));
    config.invalidate();
    assert.deepStrictEqual({ ...config.load().history }, { enabled: true, days: 60, spark: true }, JSON.stringify(history));
  }
});

t.check('history.spark: solo booleano (si no, true); false se conserva y generalPatch lo cambia sin tocar lo demas', () => {
  for (const [spark, expected] of [[false, false], [true, true], ['no', true], [0, true], [null, true], [undefined, true]]) {
    t.writeFile(config.configPath(), JSON.stringify({ history: { enabled: true, days: 20, spark } }));
    config.invalidate();
    assert.strictEqual(config.load().history.spark, expected, `spark=${JSON.stringify(spark)}`);
  }
  t.writeFile(config.configPath(), JSON.stringify({ history: { enabled: true, days: 20, spark: true } }));
  config.invalidate();
  assert.deepStrictEqual({ ...settings.generalPatch({ history: { spark: false } }).history }, { enabled: true, days: 20, spark: false });
  assert.deepStrictEqual({ ...settings.generalPatch({ history: { spark: 'x' } }).history }, { enabled: true, days: 20, spark: true });
});

t.check('guardar y volver a leer conserva history; DEFAULTS no se toca', () => {
  t.writeFile(config.configPath(), '{}');
  config.invalidate();
  config.save({ history: { enabled: false, days: 14, spark: true } });
  assert.deepStrictEqual({ ...JSON.parse(fs.readFileSync(config.configPath(), 'utf8')).history }, { enabled: false, days: 14, spark: true });
  config.load().history.days = 999;
  assert.strictEqual(config.DEFAULTS.history.days, 60);
});

t.check('generalPatch: history saneado (casilla booleana, dias recortados, vacio no cambia)', () => {
  t.writeFile(config.configPath(), JSON.stringify({ history: { enabled: true, days: 20 } }));
  config.invalidate();
  assert.deepStrictEqual({ ...settings.generalPatch({ history: { enabled: false, days: 1000 } }).history }, { enabled: false, days: 365, spark: true });
  assert.deepStrictEqual({ ...settings.generalPatch({ history: { enabled: 'x', days: null } }).history }, { enabled: true, days: 20, spark: true });
  assert.deepStrictEqual({ ...settings.generalPatch({ history: { days: '' } }).history }, { enabled: true, days: 20, spark: true });
  assert.strictEqual(settings.generalPatch({}).history, undefined, 'sin la clave no se toca');
  assert.strictEqual(settings.generalPatch({ history: 'x' }).history, undefined);
});

t.check('snapshot lleva history, el tamano del fichero y se puede borrar por el gancho', () => {
  t.writeFile(config.configPath(), '{}');
  config.invalidate();
  settings.setHistoryHooks({ size: () => 1234, clear: () => true });
  const snap = settings.snapshot();
  assert.deepStrictEqual({ ...snap.general.history }, { enabled: true, days: 60, spark: true });
  assert.strictEqual(snap.historyBytes, 1234);
  settings.setHistoryHooks(null);
  assert.strictEqual(settings.snapshot().historyBytes, 0);
});

t.finish('OK: el historial guarda, poda y borra sin romper nada', () => t.removeDir(home));
