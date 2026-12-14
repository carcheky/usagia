'use strict';

// Exportar el historial (S5): src/main/export.js, puro y sin Electron.

const t = require('./test-lib');
const { assert } = t;
const { toCsv, toJson } = require('../src/main/export');

const ROWS = [
  { t: Date.UTC(2026, 11, 14, 12, 0, 0), id: 'a', w: '5h', pct: 10 },
  { t: Date.UTC(2026, 11, 14, 11, 0, 0), id: 'b', w: 'weekly', pct: 52.5 },
];

t.section('toCsv / toJson:');

t.check('CSV: cabecera, fecha ISO UTC y una linea por muestra ordenada por fecha', () => {
  const lines = toCsv(ROWS).split('\n').filter(Boolean);
  assert.strictEqual(lines[0], 't_iso,id,window,pct,value,unit');
  assert.strictEqual(lines[1], '2026-12-14T11:00:00.000Z,b,weekly,52.5,,');
  assert.strictEqual(lines[2], '2026-12-14T12:00:00.000Z,a,5h,10,,');
  assert.strictEqual(lines.length, 3);
});

t.check('CSV: comas, comillas y saltos de linea en un campo se escapan', () => {
  const csv = toCsv([{ t: 0, id: 'a,"b"\nc', w: 'x', pct: 1 }]);
  assert.ok(csv.includes('"a,""b""\nc"'), csv);
});

t.check('CSV vacio: solo la cabecera', () => {
  assert.strictEqual(toCsv([]).trim(), 't_iso,id,window,pct,value,unit');
});

t.check('JSON: array valido, ordenado, con los mismos campos y ninguno extra', () => {
  const out = JSON.parse(toJson(ROWS));
  assert.strictEqual(out.length, 2);
  assert.deepStrictEqual(out[0], { t_iso: '2026-12-14T11:00:00.000Z', id: 'b', window: 'weekly', pct: 52.5 });
  assert.deepStrictEqual(Object.keys(out[1]), ['t_iso', 'id', 'window', 'pct']);
});

t.check('JSON vacio: []; entradas con campos de mas no los filtran al fichero', () => {
  assert.deepStrictEqual(JSON.parse(toJson([])), []);
  const out = JSON.parse(toJson([{ t: 0, id: 'a', w: 'x', pct: 1, label: 'yo@correo.com' }]));
  assert.ok(!('label' in out[0]));
});

t.check('saldo: la muestra con v y u sale en value/unit (JSON: solo esas claves extra)', () => {
  const csv = toCsv([{ t: 0, id: 'a', w: 'balance', v: 5, u: 'USD' }]);
  assert.ok(csv.includes(',a,balance,'), csv);
  assert.ok(csv.trim().endsWith(',a,balance,,5,USD'), csv);
  assert.deepStrictEqual(JSON.parse(toJson([{ t: 0, id: 'a', w: 'balance', v: 5, u: 'USD' }]))[0], { t_iso: '1970-01-01T00:00:00.000Z', id: 'a', window: 'balance', value: 5, unit: 'USD' });
});

t.finish('OK: la exportacion pasa');
