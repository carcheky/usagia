'use strict';

// Pruebas de los modulos auxiliares del proceso principal que se pueden
// cargar en Node puro (sin ventanas): la cabecera de la fila, las
// transcripciones locales de Claude, la traduccion de rutas del asar, la
// zona de hover, la configuracion y el saneado de la ventana de ajustes.
//
// Node PURO: lo lanza scripts/test.js (npm test).

const fs = require('fs');
const path = require('path');
const t = require('./test-lib');

const home = t.fakeHome('usagia-local');

const root = path.join(__dirname, '..', 'src', 'main');
const summary = require(path.join(root, 'summary'));
const jsonl = require(path.join(root, 'local', 'jsonl-tokens'));
const scriptPath = require(path.join(root, 'local', 'script-path'));
const hover = require(path.join(root, 'hover'));
const hoverMode = require(path.join(root, 'hover-mode'));
const freshness = require(path.join(root, 'freshness'));
const cardState = require(path.join(root, 'card-state'));
const config = require(path.join(root, 'config'));
const settings = require(path.join(root, 'settings'));
const tooltip = require(path.join(root, 'tooltip'));
const updateCheckPolicy = require(path.join(root, 'update-check-policy'));
const { assert } = t;

/* ------------------------------------------------------------- summary */

t.section('cabecera de la fila (primarySummary):');

t.check('los estados que no son "ok" tienen su texto fijo', () => {
  assert.strictEqual(summary.primarySummary(null), '—');
  assert.strictEqual(summary.primarySummary({ status: 'unconfigured' }), 'sin credencial');
  assert.strictEqual(summary.primarySummary({ status: 'error', metrics: [{ pct: 1 }] }), 'error');
  assert.strictEqual(summary.primarySummary({ status: 'warning', metrics: [] }), 'cuota no disponible');
});

t.check('con cuotas: la ventana MAS AGOTADA, con el porcentaje DELANTE', () => {
  const r = {
    status: 'ok',
    metrics: [
      { label: 'ventana 5 h', value: '12% usado', pct: 0.12 },
      { label: 'semanal', value: '74% usado', pct: 0.74 },
      { label: 'tokens', value: '3 k', pct: null },
    ],
  };
  assert.strictEqual(summary.primarySummary(r), '74% usado · semanal');
});

t.check('la cabecera ignora los EXTRAS (limite con ambito de un modelo)', () => {
  // Caso real del 2026-11-16: la 5 h al 20 %, la semanal al 61 %, y el tope
  // semanal del modelo "Fable" al 100 %. Ese ultimo es un extra (solo afecta
  // a ese modelo): la cabecera dice lo que pasa con la cuota general.
  const r = {
    status: 'ok',
    metrics: [
      { label: 'ventana 5 h', value: '20% usado', pct: 0.2, window: '5h' },
      { label: 'semanal', value: '61% usado', pct: 0.61, window: 'weekly' },
      { label: 'Fable (tope semanal)', value: '100% usado', pct: 1, window: 'weekly_scoped' },
    ],
  };
  assert.strictEqual(summary.primarySummary(r), '61% usado · semanal');
});

t.check('la cabecera propia del proveedor (headline) manda', () => {
  const r = { status: 'ok', headline: '$33.64 · aguanta 12 meses', metrics: [{ label: 'x', value: '1', pct: 0.9 }] };
  assert.strictEqual(summary.primarySummary(r), '$33.64 · aguanta 12 meses');
});

t.check('sin porcentajes: los dos primeros valores; sin metricas: el resumen', () => {
  assert.strictEqual(
    summary.primarySummary({
      status: 'ok',
      metrics: [
        { label: 'saldo', value: '$5', pct: null },
        { label: 'bonus', value: '¥4', pct: null },
        { label: 'gasto', value: '$1', pct: null },
      ],
    }),
    '$5 / ¥4'
  );
  assert.strictEqual(summary.primarySummary({ status: 'ok', metrics: [], summary: 'nada' }), 'nada');
  assert.strictEqual(summary.primarySummary({ status: 'ok', metrics: [] }), '—');
});

t.check('shortSummary (menu): dos valores cortos y "usado" solo si todo es porcentaje', () => {
  assert.strictEqual(
    summary.shortSummary({
      status: 'ok',
      metrics: [
        { short: '12%', value: '12% usado', pct: 0.12 },
        { short: '74%', value: '74% usado', pct: 0.74 },
        { short: '1%', value: '1% usado', pct: 0.01 },
      ],
    }),
    '12% / 74% usado'
  );
  assert.strictEqual(
    summary.shortSummary({ status: 'ok', metrics: [{ value: '$5', pct: null }, { value: '3 k', pct: null }] }),
    '$5 / 3 k'
  );
  assert.strictEqual(summary.shortSummary({ status: 'warning' }), 'cuota no disponible');
  assert.strictEqual(summary.shortSummary({ status: 'unconfigured' }), 'sin credencial');
  assert.strictEqual(summary.shortSummary({ status: 'error' }), 'error');
  assert.strictEqual(summary.shortSummary(null), '—');
});

/* ------------------------------------------------------ jsonl-tokens */

t.section('transcripciones locales (jsonl-tokens):');

const projects = path.join(home, '.claude', 'projects');
const now = Date.now();
const since = now - 24 * 3600 * 1000;

t.check('suma los tokens de las lineas dentro de la ventana y cuenta peticiones', () => {
  const recent = new Date(now - 3600 * 1000).toISOString();
  const old = new Date(now - 48 * 3600 * 1000).toISOString();
  t.writeFile(
    path.join(projects, 'a', 'uno.jsonl'),
    [
      JSON.stringify({ timestamp: recent, message: { usage: { input_tokens: 100, output_tokens: 10 } } }),
      JSON.stringify({ timestamp: recent, usage: { cache_read_input_tokens: 1000, cache_creation_input_tokens: 5 } }),
      JSON.stringify({ timestamp: old, message: { usage: { input_tokens: 9999 } } }), // fuera de ventana
      JSON.stringify({ timestamp: recent, message: { usage: { input_tokens: 0 } } }), // sin tokens: no es peticion
      JSON.stringify({ timestamp: recent, type: 'user' }), // sin usage
      '{ linea rota',
      '',
    ].join('\n')
  );
  const r = jsonl.aggregate(projects, since);
  assert.deepStrictEqual(r, { input: 100, output: 10, cacheRead: 1000, cacheWrite: 5, requests: 2, files: 1 });
});

t.check('un fichero que no se ha tocado desde antes de la ventana se salta entero', () => {
  const file = path.join(projects, 'b', 'viejo.jsonl');
  t.writeFile(file, JSON.stringify({ message: { usage: { input_tokens: 5000 } } }));
  const ancient = new Date(now - 5 * 24 * 3600 * 1000);
  fs.utimesSync(file, ancient, ancient);
  const r = jsonl.aggregate(projects, since);
  assert.strictEqual(r.input, 100, 'los 5000 del fichero viejo no cuentan');
  assert.strictEqual(r.files, 2, 'pero el fichero se lista');
});

t.check('sin carpeta de proyectos no revienta: todo a cero', () => {
  const r = jsonl.aggregate(path.join(home, 'no-existe'), since);
  assert.deepStrictEqual(r, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, requests: 0, files: 0 });
});

t.check('claudeProjectsDir apunta a ~/.claude/projects', () => {
  assert.strictEqual(jsonl.claudeProjectsDir(), projects);
});

/* ------------------------------------------------------- script-path */

t.section('rutas de los scripts (script-path):');

t.check('fuera del asar, la ruta es la del repo y el fichero existe', () => {
  const file = scriptPath.script('find-tray-icon.ps1');
  assert.strictEqual(file, path.join(scriptPath.ROOT, 'scripts', 'find-tray-icon.ps1'));
  assert.ok(fs.existsSync(file), `falta ${file}`);
});

t.check('dentro de app.asar se traduce a app.asar.unpacked (conservando el separador)', () => {
  // El bug de beta.3: la tarjeta nunca salia en la app instalada porque
  // PowerShell no puede ejecutar un .ps1 que vive dentro del asar.
  const base = path.join(home, 'resources');
  const unpacked = path.join(base, 'app.asar.unpacked', 'scripts', 'x.ps1');
  t.writeFile(unpacked, '# ps');
  const inside = path.join(base, 'app.asar', 'scripts', 'x.ps1');
  assert.strictEqual(scriptPath.realPath(inside), unpacked);
  // Si no esta desempaquetado, se deja la ruta original (no se inventa).
  const other = path.join(base, 'app.asar', 'scripts', 'no-desempaquetado.ps1');
  assert.strictEqual(scriptPath.realPath(other), other);
  // Sin "app.asar" en la ruta, no se toca nada.
  assert.strictEqual(scriptPath.realPath(unpacked), unpacked);
});

/* ----------------------------------------------------------- hover */

t.section('zona de hover (hover.inside):');

t.check('dentro, fuera y en el margen', () => {
  const rect = { x: 100, y: 200, width: 24, height: 24 };
  assert.strictEqual(hover.inside({ x: 112, y: 212 }, rect), true);
  assert.strictEqual(hover.inside({ x: 97, y: 212 }, rect, 4), true, 'margen por la izquierda');
  assert.strictEqual(hover.inside({ x: 95, y: 212 }, rect, 4), false);
  assert.strictEqual(hover.inside({ x: 112, y: 229 }, rect, 6), true, 'margen por abajo');
  assert.strictEqual(hover.inside({ x: 112, y: 231 }, rect, 6), false);
  assert.strictEqual(hover.inside({ x: 112, y: 212 }, null), false, 'sin ancla no hay zona');
});

/* ------------------------------------------------------- frescura */

t.section('frescura de los datos (al abrir la tarjeta):');

t.check('mas de 30 s = viejo; justo 30 s = todavia vale', () => {
  const now = 1700000000000;
  assert.strictEqual(freshness.STALE_MS, 30 * 1000);
  assert.strictEqual(freshness.isStale(0, now), true, 'sin datos nunca hay nada fresco');
  assert.strictEqual(freshness.isStale(now - 1000, now), false);
  assert.strictEqual(freshness.isStale(now - 30000, now), false, 'el limite es "mas de", no "igual a"');
  assert.strictEqual(freshness.isStale(now - 30001, now), true);
});

/* ------------------------------------------------- estado de la tarjeta */

t.section('estado de la tarjeta (card-state):');

t.check('con la tarjeta oculta el estado NO se manda (3d6369b): se guarda', () => {
  const enviados = [];
  const canal = cardState.createCardState((estado) => enviados.push(estado));
  assert.strictEqual(canal.offer({ fase: 'refrescando' }, { visible: false }), false);
  assert.deepStrictEqual(enviados, [], 'la tarjeta oculta no se repinta de fondo');
});

t.check('al mostrarse la tarjeta le llega el estado pendiente (solo el ultimo)', () => {
  const enviados = [];
  const canal = cardState.createCardState((estado) => enviados.push(estado));
  canal.offer({ fase: 'refrescando' }, { visible: false });
  canal.offer({ fase: 'listo' }, { visible: false });
  assert.strictEqual(canal.shown(), true);
  assert.deepStrictEqual(enviados, [{ fase: 'listo' }], 'los intermedios no se ven');
  assert.strictEqual(canal.shown(), false, 'no se repite');
  assert.strictEqual(enviados.length, 1);
});

t.check('con la tarjeta visible el estado se manda ya', () => {
  const enviados = [];
  const canal = cardState.createCardState((estado) => enviados.push(estado));
  assert.strictEqual(canal.offer({ fase: 'listo' }, { visible: true }), true);
  assert.deepStrictEqual(enviados, [{ fase: 'listo' }]);
});

t.check('force manda el estado aunque la tarjeta este oculta (la carga inicial)', () => {
  const enviados = [];
  const canal = cardState.createCardState((estado) => enviados.push(estado));
  assert.strictEqual(canal.offer({ fase: 'cargando' }, { visible: false, force: true }), true);
  assert.deepStrictEqual(enviados, [{ fase: 'cargando' }]);
});

t.check('el preview: la tarjeta recibe los datos aunque el refresco se pidiera oculta', () => {
  // El fallo del 2026-12-06: el preview pide los datos con la tarjeta oculta
  // (el estado se queda pendiente) y luego la muestra. Sin el envio al
  // mostrarse, la captura salia con "actualizando..." en vez de los datos.
  const enviados = [];
  const canal = cardState.createCardState((estado) => enviados.push(estado));
  canal.offer({ fase: 'refrescando' }, { visible: false });
  canal.offer({ fase: 'listo', datos: 42 }, { visible: false });
  canal.shown();
  assert.deepStrictEqual(enviados, [{ fase: 'listo', datos: 42 }]);
  assert.deepStrictEqual(enviados[0].datos, 42, 'la captura tiene que enseñar los datos');
});

/* ---------------------------------------------------------- config */

t.section('configuracion (config):');

t.check('los valores por defecto y la ruta del fichero', () => {
  config.invalidate();
  const cfg = config.load();
  assert.strictEqual(cfg.refreshSeconds, 120);
  // La casilla "Mostrar la tarjeta al pasar el raton" desaparece: el raton lo
  // decide `hoverMode`.
  assert.strictEqual(cfg.showOnHover, undefined);
  assert.strictEqual(cfg.hoverMode, 'panel');
  assert.strictEqual(cfg.hoverCloseDelayMs, 6000);
  // Debug desactivado por defecto.
  assert.strictEqual(cfg.debug, false);
  // De fabrica: buscar actualizaciones, en el canal automático.
  assert.strictEqual(cfg.updateCheck, true);
  assert.strictEqual(cfg.updateChannel, 'auto');
  // Desatendido de fabrica: se baja sola y se instala al cerrar.
  assert.strictEqual(cfg.updateAutoDownload, true);
  assert.strictEqual(cfg.updateInstallOnQuit, true);
  assert.deepStrictEqual(cfg.accounts, []);
  assert.ok(config.configPath().startsWith(home), config.configPath());
  assert.ok(config.configPath().endsWith(path.join('Usagia', 'config.json')));
});

t.check('un canal de actualización desconocido vuelve al automático (y updateCheck solo acepta booleanos)', () => {
  t.writeFile(config.configPath(), { updateChannel: 'nightly', updateCheck: 'si' });
  config.invalidate();
  const cfg = config.load();
  assert.strictEqual(cfg.updateChannel, 'auto');
  assert.strictEqual(cfg.updateCheck, true, 'un valor no booleano usa el defecto');

  t.writeFile(config.configPath(), { updateChannel: 'beta', updateCheck: false });
  config.invalidate();
  assert.strictEqual(config.load().updateChannel, 'beta');
  assert.strictEqual(config.load().updateCheck, false);
});

t.check('un fichero roto o con tipos malos se normaliza en vez de reventar', () => {
  t.writeFile(config.configPath(), '{ roto');
  config.invalidate();
  assert.deepStrictEqual(config.load().accounts, []);

  t.writeFile(config.configPath(), { accounts: 'no es lista', providers: null, credentials: 'x', refreshSeconds: 30 });
  config.invalidate();
  const cfg = config.load();
  assert.deepStrictEqual(cfg.accounts, []);
  assert.deepStrictEqual(cfg.providers, {});
  assert.deepStrictEqual(cfg.credentials, {});
  assert.strictEqual(cfg.refreshSeconds, 30);

  t.writeFile(config.configPath(), { accounts: [null, 'texto', 7, { provider: 'minimax' }] });
  config.invalidate();
  assert.deepStrictEqual(config.load().accounts, [{ provider: 'minimax' }]);
});

t.check('save() aplica un parche, persiste y conserva lo demas', () => {
  t.writeFile(config.configPath(), { refreshSeconds: 45, debug: true });
  config.invalidate();
  config.save({ hoverCloseDelayMs: 900 });
  config.invalidate();
  const cfg = config.load();
  assert.strictEqual(cfg.refreshSeconds, 45);
  assert.strictEqual(cfg.debug, true);
  assert.strictEqual(cfg.hoverCloseDelayMs, 900);
  // La casilla que desaparece no vuelve a salir por la puerta de atrás.
  assert.strictEqual(cfg.showOnHover, undefined);
});

t.check('migracion: hoverCloseDelayMs 400 pasa a 6000 una sola vez, respeta 0 y valores propios', () => {
  t.writeFile(config.configPath(), { hoverCloseDelayMs: 400 });
  config.invalidate();
  assert.strictEqual(config.load().hoverCloseDelayMs, 6000);
  assert.strictEqual(config.load().migrations.hoverCloseDelay6s, true);

  t.writeFile(config.configPath(), { hoverCloseDelayMs: 0 });
  config.invalidate();
  assert.strictEqual(config.load().hoverCloseDelayMs, 0, 'el 0 es un valor propio');

  t.writeFile(config.configPath(), { hoverCloseDelayMs: 900 });
  config.invalidate();
  assert.strictEqual(config.load().hoverCloseDelayMs, 900);

  // Ya migrada: un 400 elegido a mano despues no se vuelve a tocar.
  t.writeFile(config.configPath(), { hoverCloseDelayMs: 400, migrations: { hoverCloseDelay6s: true } });
  config.invalidate();
  assert.strictEqual(config.load().hoverCloseDelayMs, 400);
});

t.check('migracion: guardar un 400 a mano tras migrar no se revierte, y el indicador se escribe', () => {
  t.writeFile(config.configPath(), { hoverCloseDelayMs: 400 });
  config.invalidate();
  config.save({ refreshSeconds: 60 });
  assert.strictEqual(JSON.parse(fs.readFileSync(config.configPath(), 'utf8')).hoverCloseDelayMs, 6000);
  assert.strictEqual(JSON.parse(fs.readFileSync(config.configPath(), 'utf8')).migrations.hoverCloseDelay6s, true);
  config.save({ hoverCloseDelayMs: 400 });
  config.invalidate();
  assert.strictEqual(config.load().hoverCloseDelayMs, 400);
});
t.check('isProviderEnabled: el formato antiguo por proveedor', () => {
  t.writeFile(config.configPath(), { providers: { claude: { enabled: false }, minimax: { enabled: 'si' } } });
  config.invalidate();
  assert.strictEqual(config.isProviderEnabled('claude'), false);
  assert.strictEqual(config.isProviderEnabled('minimax'), true, 'un valor no booleano usa el defecto');
  assert.strictEqual(config.isProviderEnabled('deepseek'), true);
  assert.strictEqual(config.isProviderEnabled('deepseek', false), false);
});

/* -------------------------------------------------------- settings */

t.section('ventana de configuracion (settings.sanitizeAccounts):');

t.check('lo que llega del renderer se normaliza: ids unicos, proveedores reales, credenciales limpias', () => {
  const out = settings.sanitizeAccounts([
    { provider: 'minimax', label: ' Trabajo ', credentials: { apiKey: ' sk-1 ', basura: 3 } },
    { provider: 'minimax', label: 'Trabajo', credentials: { apiKey: '' } },
    { provider: 'inventado', label: 'no' },
    null,
    { id: 'minimax:trabajo', provider: 'claude', label: 'Trabajo', enabled: false },
  ]);
  assert.deepStrictEqual(
    out.map((a) => [a.id, a.provider, a.label, a.enabled, a.credentials]),
    [
      ['minimax:trabajo', 'minimax', 'Trabajo', true, { apiKey: 'sk-1' }],
      ['minimax:trabajo-2', 'minimax', 'Trabajo 2', true, {}],
      ['minimax:trabajo-3', 'claude', 'Trabajo 3', false, {}],
    ]
  );
  assert.deepStrictEqual(settings.sanitizeAccounts('nada'), []);
});

t.check('snapshot() lleva catalogo, cuentas, ajustes generales, version y la ruta del fichero', () => {
  t.writeFile(config.configPath(), { refreshSeconds: 77, updateChannel: 'beta', accounts: [{ provider: 'deepseek', label: 'DS' }] });
  config.invalidate();
  const snap = settings.snapshot();
  assert.strictEqual(snap.catalog.length, 4);
  assert.deepStrictEqual(
    snap.accounts.map((a) => a.label),
    ['DS']
  );
  assert.strictEqual(snap.general.refreshSeconds, 77);
  assert.strictEqual(snap.general.updateCheck, true);
  assert.strictEqual(snap.general.updateChannel, 'beta');
  assert.ok(typeof snap.currentVersion === 'string');
  assert.strictEqual(snap.configPath, config.configPath());
});

t.check('test() prueba una credencial sin guardarla y no revienta con un proveedor desconocido', async () => {
  const bad = await settings.test({ provider: 'inventado' });
  assert.strictEqual(bad.status, 'error');
  assert.strictEqual(bad.error, 'proveedor desconocido');

  const calls = t.mockFetch(() => ({
    body: { model_remains: [{ model_name: 'general', current_interval_remaining_percent: 80, current_weekly_remaining_percent: 50 }] },
  }));
  const ok = await settings.test({ provider: 'minimax', label: 'Prueba', credentials: { apiKey: ' sk-cp-prueba ' } });
  assert.strictEqual(ok.status, 'ok', ok.error);
  assert.strictEqual(calls[0].headers.Authorization, 'Bearer sk-cp-prueba');
  assert.strictEqual(ok.summary, 'ventana 5 h: 20% usado · semanal: 50% usado');
  // No se ha guardado nada.
  config.invalidate();
  assert.ok(!JSON.stringify(config.load()).includes('sk-cp-prueba'));
});

/* ------------------------------------------- claude-cli (renovar el token) */

t.section('claude-cli:');

const cp = require('child_process');
const claudeCli = require(path.join(root, 'local', 'claude-cli'));
const CLAUDE_BIN = process.platform === 'win32' ? 'claude.exe' : 'claude';
const nativeClaude = path.join(home, '.local', 'bin', CLAUDE_BIN);

/** Sustituye execFile por `fake(file, args, options)`; devuelve las llamadas hechas. */
function fakeExecFile(fake) {
  const calls = [];
  cp.execFile = (file, args, options, cb) => {
    calls.push({ file, args, options });
    const err = fake(file, args, options, calls.length);
    setImmediate(() => cb(err || null, '', ''));
    return { kill() {} };
  };
  return calls;
}

const realExecFile = cp.execFile;

t.check('run(): sale bien -> ok, con `claude -p /usage`, sin ventana y con limite de 30 s', async () => {
  const calls = fakeExecFile(() => null);
  const r = await claudeCli.run(['-p', '/usage']);
  cp.execFile = realExecFile;
  assert.deepStrictEqual(r, { ok: true });
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].file, 'claude', 'primero se busca por el PATH');
  assert.deepStrictEqual(calls[0].args, ['-p', '/usage']);
  assert.strictEqual(calls[0].options.windowsHide, true);
  assert.strictEqual(calls[0].options.timeout, 30000);
});

t.check('run(): si no esta en el PATH, prueba ~/.local/bin (instalacion nativa)', async () => {
  t.writeFile(nativeClaude, '');
  const calls = fakeExecFile((file) => (file === 'claude' ? Object.assign(new Error('spawn claude ENOENT'), { code: 'ENOENT' }) : null));
  const r = await claudeCli.run(['-p', '/usage']);
  cp.execFile = realExecFile;
  assert.deepStrictEqual(r, { ok: true });
  assert.strictEqual(calls.length, 2);
  assert.strictEqual(calls[1].file, nativeClaude);
});

t.check('run(): ENOENT en todos los sitios -> no-instalado', async () => {
  const calls = fakeExecFile(() => Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }));
  const r = await claudeCli.run(['-p', '/usage']);
  cp.execFile = realExecFile;
  assert.deepStrictEqual(r, { ok: false, reason: 'no-instalado' });
  assert.strictEqual(calls.length, 2, 'PATH y ~/.local/bin');
});

t.check('run(): sin ~/.local/bin/claude no se intenta un fichero que no existe', async () => {
  fs.rmSync(nativeClaude, { force: true });
  const calls = fakeExecFile(() => Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }));
  const r = await claudeCli.run(['-p', '/usage']);
  cp.execFile = realExecFile;
  assert.deepStrictEqual(r, { ok: false, reason: 'no-instalado' });
  assert.strictEqual(calls.length, 1);
});

t.check('run(): agota el tiempo -> reason tiempo (y no prueba otro binario)', async () => {
  t.writeFile(nativeClaude, '');
  const calls = fakeExecFile(() => Object.assign(new Error('timed out'), { killed: true, signal: 'SIGTERM' }));
  const r = await claudeCli.run(['-p', '/usage']);
  cp.execFile = realExecFile;
  assert.deepStrictEqual(r, { ok: false, reason: 'tiempo' });
  assert.strictEqual(calls.length, 1);
});

t.check('run(): sale con error -> reason error', async () => {
  fakeExecFile(() => Object.assign(new Error('Command failed'), { code: 1 }));
  const r = await claudeCli.run(['-p', '/usage']);
  cp.execFile = realExecFile;
  assert.deepStrictEqual(r, { ok: false, reason: 'error' });
});

/* ------------------------------------------------- hoverMode y tooltip */

t.section('hoverMode y tooltip nativo con el panel abierto:');

t.check('hoverMode: por defecto "panel", solo acepta "panel" o "tooltip"', () => {
  t.writeFile(config.configPath(), {});
  config.invalidate();
  assert.strictEqual(config.DEFAULTS.hoverMode, 'panel');
  assert.strictEqual(config.load().hoverMode, 'panel');

  t.writeFile(config.configPath(), { hoverMode: 'tooltip' });
  config.invalidate();
  assert.strictEqual(config.load().hoverMode, 'tooltip');

  for (const raro of ['Tooltip', 'raton', 3, null, true]) {
    t.writeFile(config.configPath(), { hoverMode: raro });
    config.invalidate();
    assert.strictEqual(config.load().hoverMode, 'panel', `${String(raro)} vuelve al defecto`);
  }
});

t.check('migracion: showOnHover=false pasa a hoverMode="tooltip" (una sola vez)', () => {
  // La casilla "Mostrar la tarjeta al pasar el raton" desaparece: quien la
  // tenia desmarcada quiere solo el tooltip del sistema.
  t.writeFile(config.configPath(), { showOnHover: false });
  config.invalidate();
  assert.strictEqual(config.load().hoverMode, 'tooltip');
  assert.strictEqual(config.load().migrations.hoverModeFromShowOnHover, true);
  assert.strictEqual(config.load().showOnHover, undefined, 'la casilla ya no esta');

  // showOnHover=true (o que no exista) no cambia nada: el defecto es "panel".
  t.writeFile(config.configPath(), { showOnHover: true });
  config.invalidate();
  assert.strictEqual(config.load().hoverMode, 'panel');

  t.writeFile(config.configPath(), {});
  config.invalidate();
  assert.strictEqual(config.load().hoverMode, 'panel');
});

t.check('migracion: un hoverMode ya guardado manda (no se toca)', () => {
  t.writeFile(config.configPath(), { showOnHover: false, hoverMode: 'panel' });
  config.invalidate();
  assert.strictEqual(config.load().hoverMode, 'panel');

  t.writeFile(config.configPath(), { showOnHover: false, hoverMode: 'tooltip' });
  config.invalidate();
  assert.strictEqual(config.load().hoverMode, 'tooltip');
});

t.check('migracion: no se repite (cambiar showOnHover despues no mueve el hoverMode)', () => {
  t.writeFile(config.configPath(), { showOnHover: false });
  config.invalidate();
  assert.strictEqual(config.load().hoverMode, 'tooltip');
  // La migracion ya esta hecha: aunque showOnHover siga a false, el hoverMode
  // no vuelve al defecto.
  t.writeFile(config.configPath(), {
    showOnHover: false,
    migrations: { hoverModeFromShowOnHover: true },
  });
  config.invalidate();
  assert.strictEqual(config.load().hoverMode, 'panel');
});

t.check('el raton: en modo panel abre la tarjeta; en modo tooltip no, pero deja los datos al dia', () => {
  // Modo panel (el defecto): el raton abre la tarjeta.
  assert.deepStrictEqual(
    hoverMode.alPasarPorElIcono({ hoverMode: 'panel', overIcon: true, panelVisible: false, pinned: false }),
    { abrir: true, refrescar: true }
  );
  // Si ya esta a la vista, no se vuelve a abrir ni a refrescar.
  assert.deepStrictEqual(
    hoverMode.alPasarPorElIcono({ hoverMode: 'panel', overIcon: true, panelVisible: true, pinned: false }),
    { abrir: false, refrescar: false }
  );
  // Modo tooltip: el raton NO abre la tarjeta, pero refresca los datos viejos
  // para que el texto del tooltip del sistema este al dia.
  assert.deepStrictEqual(
    hoverMode.alPasarPorElIcono({ hoverMode: 'tooltip', overIcon: true, panelVisible: false, pinned: false }),
    { abrir: false, refrescar: true }
  );
  // Fuera del icono no se hace nada, y con la tarjeta fijada se queda abierta.
  assert.deepStrictEqual(
    hoverMode.alPasarPorElIcono({ hoverMode: 'panel', overIcon: false, panelVisible: false, pinned: false }),
    { abrir: false, refrescar: false }
  );
  assert.deepStrictEqual(
    hoverMode.alPasarPorElIcono({ hoverMode: 'tooltip', overIcon: true, panelVisible: false, pinned: true }),
    { abrir: false, refrescar: false }
  );
  assert.strictEqual(hoverMode.abreConHover('panel'), true);
  assert.strictEqual(hoverMode.abreConHover('tooltip'), false);
});

t.check('settings: generalPatch sanea hoverMode y snapshot lo devuelve', () => {
  assert.strictEqual(settings.generalPatch({ hoverMode: 'tooltip' }).hoverMode, 'tooltip');
  assert.strictEqual(settings.generalPatch({ hoverMode: 'panel' }).hoverMode, 'panel');
  assert.ok(!('hoverMode' in settings.generalPatch({ hoverMode: 'otro' })), 'un valor raro no se guarda');
  assert.ok(!('hoverMode' in settings.generalPatch({})));
  // El resto de ajustes sigue pasando por el mismo saneado.
  const patch = settings.generalPatch({ refreshSeconds: 5, hoverCloseDelayMs: 0 });
  assert.strictEqual(patch.refreshSeconds, 30, 'minimo 30 s');
  assert.strictEqual(patch.hoverCloseDelayMs, 0);
  // La casilla que desaparece ya no se guarda (aunque alguien la mande).
  assert.ok(!('showOnHover' in settings.generalPatch({ showOnHover: false })));

  t.writeFile(config.configPath(), { hoverMode: 'tooltip' });
  config.invalidate();
  assert.strictEqual(settings.snapshot().general.hoverMode, 'tooltip');
  assert.strictEqual(settings.snapshot().general.showOnHover, undefined);
});

t.check('el texto del tooltip nativo se vacia con el panel visible y vuelve al cerrarlo', () => {
  assert.strictEqual(tooltip.visibleText('Usagia · Claude: 40%', true), '');
  assert.strictEqual(tooltip.visibleText('Usagia · Claude: 40%', false), 'Usagia · Claude: 40%');
  assert.strictEqual(tooltip.visibleText('', false), '');
});

/* ------------------------------- estado de la actualizacion (ventana de ajustes) */

t.section('estado de la actualizacion en la ventana de ajustes:');

t.check('snapshot() lleva el estado de la actualizacion, saneado', () => {
  // Sin hook: no hay nada que instalar y la ventana no se rompe.
  settings.setUpdateStateHook(null);
  assert.deepStrictEqual(settings.snapshot().update, {
    phase: 'idle',
    version: '',
    percent: 0,
    error: '',
  });

  // Con hook: el estado llega tal cual.
  settings.setUpdateStateHook(() => ({ phase: 'ready', version: '1.2.3', percent: 100, error: '' }));
  assert.deepStrictEqual(settings.snapshot().update, {
    phase: 'ready',
    version: '1.2.3',
    percent: 100,
    error: '',
  });

  // Una fase que no existe vuelve a idle; el porcentaje se recorta.
  settings.setUpdateStateHook(() => ({ phase: 'inventado', version: '9', percent: 250, error: 'x' }));
  const raro = settings.snapshot().update;
  assert.strictEqual(raro.phase, 'idle');
  assert.strictEqual(raro.percent, 100);
  assert.strictEqual(raro.version, '9');
  assert.strictEqual(raro.error, 'x');

  // Un estado que no es un objeto no rompe nada.
  settings.setUpdateStateHook(() => null);
  assert.strictEqual(settings.snapshot().update.phase, 'idle');
  settings.setUpdateStateHook(() => 'basura');
  assert.strictEqual(settings.snapshot().update.phase, 'idle');
  settings.setUpdateStateHook(null);
});

/* ------------------------------------------- comprobar al mostrar el panel */

t.check('debeComprobarActualizaciones: solo con debug, updateCheck y enfriamiento cumplido', () => {
  const ahora = 1700000000000;
  const base = { debug: true, updateCheck: true, ultimoChequeoMs: 0, ahoraMs: ahora };
  assert.strictEqual(updateCheckPolicy.INTERVALO_MINIMO_MS, 60 * 1000);
  assert.strictEqual(updateCheckPolicy.debeComprobarActualizaciones({ ...base, debug: false }), false, 'sin debug no');
  assert.strictEqual(updateCheckPolicy.debeComprobarActualizaciones(base), true, 'debug y nunca comprobado');
  assert.strictEqual(
    updateCheckPolicy.debeComprobarActualizaciones({ ...base, ultimoChequeoMs: ahora - 30 * 1000 }),
    false, 'dentro del enfriamiento');
  assert.strictEqual(
    updateCheckPolicy.debeComprobarActualizaciones({ ...base, ultimoChequeoMs: ahora - 60 * 1000 }),
    true, 'justo al minuto ya vale');
  assert.strictEqual(
    updateCheckPolicy.debeComprobarActualizaciones({ ...base, updateCheck: false }), false, 'updateCheck apagado');
  assert.strictEqual(
    updateCheckPolicy.debeComprobarActualizaciones({ ...base, ultimoChequeoMs: ahora - 5000, intervaloMinimoMs: 1000 }),
    true, 'el intervalo se puede cambiar');
});
t.finish('OK: los modulos locales pasan', () => {
  t.restoreFetch();
  t.removeDir(home);
});
