'use strict';

// Avisos de umbral y de reposicion de cuota (S1): src/main/alerts.js, el
// modulo PURO (sin Electron). Lo que se envia de verdad (la notificacion
// nativa) se prueba en test-main.js; aqui, solo cuando avisa y cuando no.
//
// Un resultado es `{ status, metrics }` como los de los proveedores; el
// criterio de «critico» es el de availability.js (providerTone), no uno propio.

const t = require('./test-lib');
const { assert } = t;
const alerts = require('../src/main/alerts');
const availability = require('../src/main/availability');

const MIN = 60 * 1000;
let clock = 0;
const make = (options = {}) => alerts.createAlerts({ now: () => clock, ...options });

/** Una cuenta Minimax con `left5h` y `leftWeek` (lo que QUEDA, 0..1). */
const mm = (left5h, leftWeek, status = 'ok') => ({
  status,
  metrics: [
    { label: 'ventana 5 h', window: '5h', pct: 1 - left5h },
    { label: 'semanal', window: 'weekly', pct: 1 - leftWeek },
  ],
});
/** Una cuenta con solo la ventana semanal. */
const weekly = (left) => ({ status: 'ok', metrics: [{ label: 'semanal', window: 'weekly', pct: 1 - left }] });
const entry = (id, result, label = id) => ({ id, label, result });
const kinds = (list) => list.map((a) => a.kind);

const OK = () => mm(0.9, 0.9);
const CRIT = () => mm(0.1, 0.1);

t.section('estados y confirmacion:');

t.check('la primera lectura no avisa aunque este critica', () => {
  const a = make();
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), []);
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), [], 'seguir critica tampoco es un cambio');
});

t.check('ok -> critico con dos lecturas seguidas avisa una vez', () => {
  const a = make();
  a.observe([entry('a', OK(), 'Claude')]);
  assert.deepStrictEqual(a.observe([entry('a', CRIT(), 'Claude')]), [], 'la primera lectura critica solo se anota');
  const out = a.observe([entry('a', CRIT(), 'Claude')]);
  assert.deepStrictEqual(kinds(out), ['critical']);
  assert.strictEqual(out[0].id, 'a');
  assert.ok(out[0].title.includes('Claude'), out[0].title);
  assert.ok(out[0].body.length > 0);
});

t.check('una lectura aislada no avisa', () => {
  const a = make();
  a.observe([entry('a', OK())]);
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), []);
  assert.deepStrictEqual(a.observe([entry('a', OK())]), []);
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), [], 'la cuenta vuelve a empezar de uno');
});

t.check('error y warning del proveedor no cambian el estado', () => {
  const a = make();
  a.observe([entry('a', OK())]);
  a.observe([entry('a', CRIT())]);
  // Un corte de red (status error: providerTone daria «critical») y un
  // proveedor sin cuota consultable (warning) no cuentan como lectura.
  for (const status of ['error', 'warning']) {
    assert.deepStrictEqual(a.observe([entry('a', { status, metrics: [] })]), [], status);
  }
  assert.deepStrictEqual(kinds(a.observe([entry('a', CRIT())])), ['critical'], 'la lectura critica anterior sigue contando');
});

t.check('un error en una cuenta ok no la vuelve critica', () => {
  const a = make();
  a.observe([entry('a', OK())]);
  for (let i = 0; i < 4; i += 1) assert.deepStrictEqual(a.observe([entry('a', { status: 'error', metrics: [], error: 'x' })]), []);
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), [], 'sigue haciendo falta confirmar');
});

t.check('no repite el mismo estado', () => {
  const a = make();
  a.observe([entry('a', OK())]);
  a.observe([entry('a', CRIT())]);
  assert.strictEqual(a.observe([entry('a', CRIT())]).length, 1);
  for (let i = 0; i < 5; i += 1) assert.deepStrictEqual(a.observe([entry('a', CRIT())]), []);
});

t.section('histeresis, reposicion y enfriamiento:');

t.check('histeresis: entra por debajo del 20 % y no sale hasta el 25 %', () => {
  const { critical } = availability.THRESHOLDS;
  const a = make();
  a.observe([entry('a', OK())]);
  a.observe([entry('a', weekly(critical - 0.05))]);
  assert.strictEqual(a.observe([entry('a', weekly(critical - 0.05))]).length, 1, 'entra en critico');
  // 22 %: ya no es critico para providerTone, pero aun no ha salido de la banda.
  for (let i = 0; i < 4; i += 1) assert.deepStrictEqual(a.observe([entry('a', weekly(0.22))]), [], 'sigue critico, no repone');
  a.observe([entry('a', weekly(0.26))]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', weekly(0.26))])), ['recovered'], 'a partir del 25 % repone');
});

t.check('el borde exacto: 24 % no repone y 25 % si', () => {
  const a = make();
  a.observe([entry('a', OK())]);
  a.observe([entry('a', weekly(0.1))]);
  a.observe([entry('a', weekly(0.1))]);
  a.observe([entry('a', weekly(0.24))]);
  assert.deepStrictEqual(a.observe([entry('a', weekly(0.24))]), []);
  a.observe([entry('a', weekly(0.25))]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', weekly(0.25))])), ['recovered']);
});

t.check('la reposicion avisa una vez', () => {
  const a = make();
  a.observe([entry('a', OK(), 'Minimax')]);
  a.observe([entry('a', CRIT())]);
  a.observe([entry('a', CRIT())]);
  a.observe([entry('a', OK(), 'Minimax')]);
  const out = a.observe([entry('a', OK(), 'Minimax')]);
  assert.deepStrictEqual(kinds(out), ['recovered']);
  assert.ok(out[0].title.includes('Minimax'), out[0].title);
  assert.deepStrictEqual(a.observe([entry('a', OK())]), [], 'no se repite');
});

t.check('enfriamiento: el mismo aviso de la misma cuenta no se repite antes de 30 min', () => {
  clock = 1000;
  const a = make();
  a.observe([entry('a', OK())]);
  a.observe([entry('a', CRIT())]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', CRIT())])), ['critical']);
  a.observe([entry('a', OK())]);
  a.observe([entry('a', OK())]);
  clock += 5 * MIN;
  a.observe([entry('a', CRIT())]);
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), [], 'a los 5 min: enfriando');
  a.observe([entry('a', OK())]);
  a.observe([entry('a', OK())]);
  clock += 31 * MIN;
  a.observe([entry('a', CRIT())]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', CRIT())])), ['critical'], 'pasados 30 min vuelve a avisar');
});

t.check('el enfriamiento es por tipo: critico y reposicion no se tapan entre si', () => {
  clock = 5000;
  const a = make();
  a.observe([entry('a', OK())]);
  a.observe([entry('a', CRIT())]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', CRIT())])), ['critical']);
  a.observe([entry('a', OK())]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', OK())])), ['recovered'], 'dentro de los 30 min del critico');
});

t.check('dos cuentas del mismo proveedor son independientes', () => {
  const a = make();
  a.observe([entry('x:1', OK(), 'A'), entry('x:2', OK(), 'B')]);
  a.observe([entry('x:1', CRIT(), 'A'), entry('x:2', OK(), 'B')]);
  const out = a.observe([entry('x:1', CRIT(), 'A'), entry('x:2', OK(), 'B')]);
  assert.deepStrictEqual(out.map((o) => [o.id, o.kind]), [['x:1', 'critical']]);
  a.observe([entry('x:1', CRIT(), 'A'), entry('x:2', CRIT(), 'B')]);
  const out2 = a.observe([entry('x:1', CRIT(), 'A'), entry('x:2', CRIT(), 'B')]);
  assert.deepStrictEqual(out2.map((o) => [o.id, o.kind]), [['x:2', 'critical']]);
});

t.section('que cuenta como critico (lo decide availability):');

t.check('una ventana de 5 h agotada no es critica si queda cuota larga', () => {
  const a = make();
  a.observe([entry('a', OK())]);
  for (let i = 0; i < 5; i += 1) assert.deepStrictEqual(a.observe([entry('a', mm(0, 0.9))]), []);
});

t.check('una ventana larga agotada si', () => {
  const a = make();
  a.observe([entry('a', OK())]);
  a.observe([entry('a', weekly(0))]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', weekly(0))])), ['critical']);
});

t.check('el saldo bajo de DeepSeek es critico', () => {
  const saldo = (tone) => ({ status: 'ok', metrics: [{ label: 'saldo', kind: 'balance', tone }] });
  const a = make();
  a.observe([entry('d', saldo('ok'), 'DeepSeek')]);
  a.observe([entry('d', saldo('critical'), 'DeepSeek')]);
  const out = a.observe([entry('d', saldo('critical'), 'DeepSeek')]);
  assert.deepStrictEqual(kinds(out), ['critical']);
  assert.ok(out[0].body.length > 0, 'sin porcentaje, el cuerpo sigue diciendo algo');
});

t.section('ciclo de vida de las cuentas:');

t.check('una cuenta que desaparece se olvida', () => {
  const a = make();
  a.observe([entry('a', OK())]);
  a.observe([entry('a', CRIT())]);
  a.observe([]); // la cuenta se desactiva
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), [], 'al volver es una primera lectura');
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), []);
});

t.check('el cambio de id al guardar cuenta como primera lectura (provider -> provider:slug)', () => {
  const a = make();
  a.observe([entry('minimax', OK())]);
  a.observe([entry('minimax', CRIT())]);
  // Al guardar en autodetección el id pasa a `provider:slug`.
  assert.deepStrictEqual(a.observe([entry('minimax:mi-cuenta', CRIT())]), []);
  assert.deepStrictEqual(a.observe([entry('minimax:mi-cuenta', CRIT())]), [], 'sigue critica: sin cambio, sin aviso');
});

t.section('ajustes:');

t.check('warning solo si esta activado', () => {
  const AMAR = () => mm(0.4, 0.4);
  const off = make();
  off.observe([entry('a', OK())]);
  off.observe([entry('a', AMAR())]);
  assert.deepStrictEqual(off.observe([entry('a', AMAR())]), [], 'por defecto no hay avisos amarillos');

  const on = make({ warning: true });
  on.observe([entry('a', OK(), 'Claude')]);
  on.observe([entry('a', AMAR(), 'Claude')]);
  const out = on.observe([entry('a', AMAR(), 'Claude')]);
  assert.deepStrictEqual(kinds(out), ['warning']);
  assert.ok(out[0].title.includes('Claude'));
});

t.check('enabled=false no avisa', () => {
  const a = make({ enabled: false });
  a.observe([entry('a', OK())]);
  a.observe([entry('a', CRIT())]);
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), []);
});

t.check('enabled y warning se pueden dar como funciones y se leen en cada lectura', () => {
  let enabled = false;
  const a = make({ enabled: () => enabled });
  a.observe([entry('a', OK())]);
  a.observe([entry('a', CRIT())]);
  assert.deepStrictEqual(a.observe([entry('a', CRIT())]), []);
  enabled = true;
  a.observe([entry('a', OK())]);
  a.observe([entry('a', OK())]);
  assert.strictEqual(a.observe([entry('a', CRIT())]).length + a.observe([entry('a', CRIT())]).length, 1);
});

t.check('los umbrales salen de availability.THRESHOLDS, no de una copia', () => {
  assert.ok(availability.THRESHOLDS.critical > 0 && availability.THRESHOLDS.critical < 0.5);
  // Con el umbral crítico de availability (0,2), un 19 % es critico y un 21 % no.
  const a = make();
  a.observe([entry('a', OK())]);
  a.observe([entry('a', weekly(0.21))]);
  assert.deepStrictEqual(a.observe([entry('a', weekly(0.21))]), []);
  a.observe([entry('a', weekly(0.19))]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', weekly(0.19))])), ['critical']);
});

t.section('umbrales configurados (S7):');

t.check('con otro umbral critico, avisa con lo configurado y no con el 20 % fijo', () => {
  const thresholds = { warning: 0.6, critical: 0.35 };
  const a = make({ thresholds });
  a.observe([entry('a', OK())]);
  // Queda el 30 %: con el 35 % configurado ya es critico (con el 20 % no lo seria).
  a.observe([entry('a', weekly(0.3))]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', weekly(0.3))])), ['critical']);
});

t.check('la histeresis sigue al umbral configurado (+5 puntos)', () => {
  const a = make({ thresholds: { warning: 0.6, critical: 0.35 } });
  a.observe([entry('a', OK())]);
  a.observe([entry('a', weekly(0.3))]);
  a.observe([entry('a', weekly(0.3))]);
  // 38 %: ya no es critico, pero no ha llegado al 40 %.
  for (let i = 0; i < 3; i += 1) assert.deepStrictEqual(a.observe([entry('a', weekly(0.38))]), [], 'sigue critico');
  a.observe([entry('a', weekly(0.41))]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', weekly(0.41))])), ['recovered']);
});

t.check('los umbrales pueden ser una funcion y se leen en cada lectura (el usuario los cambia sin reiniciar)', () => {
  let thresholds = { warning: 0.5, critical: 0.2 };
  const a = make({ thresholds: () => thresholds });
  a.observe([entry('a', OK())]);
  a.observe([entry('a', weekly(0.3))]);
  assert.deepStrictEqual(a.observe([entry('a', weekly(0.3))]), [], 'con el 20 % el 30 % no es critico');
  thresholds = { warning: 0.6, critical: 0.35 };
  a.observe([entry('a', weekly(0.3))]);
  assert.deepStrictEqual(kinds(a.observe([entry('a', weekly(0.3))])), ['critical'], 'con el 35 % si');
});

t.check('el aviso amarillo dice el umbral configurado', () => {
  const a = make({ warning: true, thresholds: { warning: 0.3, critical: 0.1 } });
  a.observe([entry('a', OK(), 'Claude')]);
  a.observe([entry('a', weekly(0.25), 'Claude')]);
  const out = a.observe([entry('a', weekly(0.25), 'Claude')]);
  assert.deepStrictEqual(kinds(out), ['warning']);
  assert.ok(out[0].body.includes('30 %'), out[0].body);
  assert.ok(!/mitad/.test(out[0].body), out[0].body);
});

t.finish('avisos de cuota ok');
