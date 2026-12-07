'use strict';

// Pruebas de scripts/run.js (watchdog y respaldo de GPU del lanzador de
// desarrollo, `npm start`).
//
// Antes esta suite probaba una COPIA de la logica, escrita aqui dentro: se
// podia romper run.js sin que nada se pusiera rojo (AUD-03 de
// docs/auditoria-2026-12-07.md). Ahora run.js exporta `decideExit` (pura) y
// solo lanza Electron si se ejecuta directamente, asi que se importa la de
// verdad y cargarla no arranca nada.

const path = require('path');
const t = require('./test-lib');

const run = require(path.join(__dirname, 'run.js'));
const { assert } = t;
const GPU = run.GPU_FATAL_CODE;
const decide = (s) => run.decideExit({ signal: null, oneShot: false, gpuFallbackUsed: false, livedMs: 0, restarts: 0, ...s });

t.section('run.js (respaldo de GPU):');

t.check('cargar run.js no lanza nada y exporta la decision', () => {
  assert.strictEqual(typeof run.decideExit, 'function');
  assert.strictEqual(GPU, 2147483651);
});

t.check('app de larga vida: GPU fatal -> gpu-fallback', () => {
  assert.strictEqual(decide({ code: GPU }).action, 'gpu-fallback');
});

t.check('app de larga vida: GPU fatal ya usado -> restart', () => {
  assert.strictEqual(decide({ code: GPU, gpuFallbackUsed: true }).action, 'restart');
});

t.check('app de larga vida: cierre normal -> exit-clean con 0', () => {
  assert.deepStrictEqual(decide({ code: 0 }), { action: 'exit-clean', exitCode: 0, restarts: 0 });
});

t.check('app de larga vida: otro error -> restart y cuenta la racha', () => {
  assert.deepStrictEqual(decide({ code: 1, restarts: 2 }), { action: 'restart', exitCode: 1, restarts: 3 });
});

t.section('run.js (modos one-shot):');

t.check('one-shot: GPU fatal -> gpu-fallback (antes salia sin probarlo)', () => {
  assert.strictEqual(decide({ code: GPU, oneShot: true }).action, 'gpu-fallback');
});

t.check('one-shot: GPU fatal ya usado -> exit-error', () => {
  assert.strictEqual(decide({ code: GPU, oneShot: true, gpuFallbackUsed: true }).action, 'exit-error');
});

t.check('one-shot: otro error -> exit-error (no reintenta)', () => {
  assert.deepStrictEqual(decide({ code: 1, oneShot: true }), { action: 'exit-error', exitCode: 1, restarts: 0 });
});

t.check('one-shot: cierre normal -> exit-clean', () => {
  assert.strictEqual(decide({ code: 0, oneShot: true }).action, 'exit-clean');
});

t.section('run.js (rachas y senales):');

t.check('una muerte por senal no se confunde con un cierre limpio (128+N)', () => {
  const r = decide({ code: null, signal: 'SIGTERM', oneShot: true });
  assert.strictEqual(r.action, 'exit-error');
  assert.ok(r.exitCode > 128, `codigo ${r.exitCode}`);
});

t.check('tras MAX_RESTARTS caidas seguidas abandona', () => {
  assert.strictEqual(decide({ code: 1, restarts: run.MAX_RESTARTS }).action, 'give-up');
});

t.check('una vida larga rompe la racha: vuelve a contar desde 1', () => {
  const r = decide({ code: 1, restarts: run.MAX_RESTARTS, livedMs: run.HEALTHY_LIFETIME_MS + 1 });
  assert.deepStrictEqual(r, { action: 'restart', exitCode: 1, restarts: 1 });
});

t.finish('OK: run.js');
