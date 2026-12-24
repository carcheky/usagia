'use strict';

// Serie de la grafica de 24 h (S3b): src/main/spark.js, funciones PURAS.
// Las filas son las muestras de history.read(): {t, id, w, pct}.

const t = require('./test-lib');
const { sparkSeries, sparkMap } = require('../src/main/spark');
const { windowIds } = require('../src/main/history');

const { assert } = t;
const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const row = (minAgo, pct, extra = {}) => ({ t: NOW - minAgo * 60000, id: 'a', w: '5h', pct, ...extra });
const opts = { now: NOW, hours: 24, maxPoints: 48 };

t.section('sparkSeries (cajones de tiempo):');

t.check('menos de 3 puntos: sin serie (null)', () => {
  assert.strictEqual(sparkSeries([], opts), null);
  assert.strictEqual(sparkSeries([row(60, 10), row(30, 20)], opts), null);
  assert.strictEqual(sparkSeries(undefined, opts), null);
});

t.check('tres puntos en cajones distintos: la serie sale en orden de tiempo', () => {
  assert.deepStrictEqual(sparkSeries([row(10, 30), row(120, 10), row(60, 20)], opts), [10, 20, 30]);
});

t.check('agrupa por cajon y se queda con el ULTIMO valor de cada uno', () => {
  // cajon = 24 h / 48 = 30 min: 100, 95 y 90 min atras caen en cajones de 30 min
  const rows = [row(200, 5), row(100, 10), row(95, 11), row(94, 12), row(10, 40)];
  const out = sparkSeries(rows, opts);
  assert.ok(out.includes(12) && !out.includes(10) && !out.includes(11), JSON.stringify(out));
  assert.deepStrictEqual(out, [5, 12, 40]);
});

t.check('submuestrea a maxPoints como mucho', () => {
  const rows = [];
  for (let i = 0; i < 1000; i += 1) rows.push(row((i * 1440) / 1000, i % 100));
  const out = sparkSeries(rows, opts);
  assert.ok(out.length <= 48 && out.length >= 40, `longitud ${out.length}`);
  assert.ok(sparkSeries(rows, { ...opts, maxPoints: 10 }).length <= 10);
});

t.check('descarta lo anterior a la ventana y lo posterior a now', () => {
  const rows = [row(25 * 60, 99), row(180, 1), row(120, 2), row(60, 3), row(-30, 77)];
  assert.deepStrictEqual(sparkSeries(rows, opts), [1, 2, 3]);
});

t.check('los valores quedan en 0-100 y lo no numerico se ignora', () => {
  const rows = [row(180, -5), row(120, 140), row(60, 50), row(30, 'x'), row(20, NaN), row(10, null)];
  assert.deepStrictEqual(sparkSeries(rows, opts), [0, 100, 50]);
});

t.check('no depende del orden de entrada ni modifica la entrada', () => {
  const rows = [row(10, 30), row(120, 10), row(60, 20)];
  const copy = JSON.stringify(rows);
  assert.deepStrictEqual(sparkSeries(rows, opts), [10, 20, 30]);
  assert.strictEqual(JSON.stringify(rows), copy);
});

t.check('hours y maxPoints invalidos caen a 24 y 48', () => {
  assert.deepStrictEqual(sparkSeries([row(180, 1), row(120, 2), row(60, 3)], { now: NOW, hours: 'x', maxPoints: -1 }), [1, 2, 3]);
});

t.section('sparkMap (por cuenta y ventana):');

t.check('dos cuentas del mismo proveedor y dos ventanas van separadas', () => {
  const rows = [];
  for (const [id, w, base] of [['a', '5h', 10], ['a', 'weekly', 50], ['b', '5h', 70]]) {
    for (const min of [180, 120, 60]) rows.push({ t: NOW - min * 60000, id, w, pct: base + min / 60 });
  }
  const map = sparkMap(rows, opts);
  assert.deepStrictEqual(map.get('a|5h'), [13, 12, 11]);
  assert.deepStrictEqual(map.get('a|weekly'), [53, 52, 51]);
  assert.deepStrictEqual(map.get('b|5h'), [73, 72, 71]);
});

t.check('una ventana sin datos suficientes no aparece; el saldo (v) se ignora', () => {
  const rows = [row(60, 10), row(30, 20), { t: NOW - 60000, id: 'a', w: 'balance', v: 3, u: 'USD' }];
  assert.strictEqual(sparkMap(rows, opts).size, 0);
});

t.section('windowIds (misma clave que el historial):');

t.check('alinea con las metricas, repite con #2 y deja null en las que no se guardan', () => {
  const ids = windowIds([
    { label: 'x', window: '5h', pct: 0.1 },
    { label: 'Tokens', kind: 'tokens', count: 5 },
    { label: 'x', window: '5h', pct: 0.2 },
    { label: 'Saldo', kind: 'balance', balance: 3 },
    { label: 'Solo etiqueta', pct: 0.3 },
  ]);
  assert.deepStrictEqual(ids, ['5h', null, '5h#2', 'balance', 'solo-etiqueta']);
});

t.finish('OK: la serie de la grafica hace lo que promete');
