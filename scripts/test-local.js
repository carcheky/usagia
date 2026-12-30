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
const panelLogic = require(path.join(root, 'panel-logic'));
const freshness = require(path.join(root, 'freshness'));
const cardState = require(path.join(root, 'card-state'));
const config = require(path.join(root, 'config'));
const settings = require(path.join(root, 'settings'));
const autostart = require(path.join(root, 'autostart'));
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

// Botones reales de la barra de tareas (volcado de UI Automation del
// 2026-12-06 en la maquina del usuario, panel abierto): Usagia esta ANCLADA a
// la barra de tareas y su boton de tarea se llama "Usagia: ...". El icono de
// la bandeja va sin nombre con el panel abierto (tooltip vacio).
const TASKBAR_DUMP = [
  { name: 'Usagia: 1 ventana en ejecución anclado', cls: 'Taskbar.TaskListButtonAutomationPeer', x: 1892, y: 1032, w: 44, h: 48 },
  { name: 'Mostrar iconos ocultos', cls: 'SystemTray.NormalButton', x: 1994, y: 1032, w: 32, h: 48 },
  { name: '', cls: 'SystemTray.NormalButton', x: 2026, y: 1032, w: 32, h: 48 },
  { name: ' Claude', cls: 'SystemTray.NormalButton', x: 2058, y: 1032, w: 32, h: 48 },
  { name: 'Reloj 18:35', cls: 'SystemTray.OmniButton', x: 2474, y: 1032, w: 70, h: 48 },
];

t.check('pickTrayIcon: el boton de la barra de tareas "Usagia: ..." NO es el icono de la bandeja', () => {
  const buttons = TASKBAR_DUMP.map((b) => (b.x === 2026 ? { ...b, name: 'Usagia\nClaude: 12%' } : b));
  const res = hover.pickTrayIcon(buttons, 'Usagia');
  assert.deepStrictEqual(res, { rect: { x: 2026, y: 1032, width: 32, height: 48 }, hidden: false });
});

t.check('pickTrayIcon: sin el icono en la bandeja visible es "oculto" (area de la bandeja), aunque este anclada', () => {
  const res = hover.pickTrayIcon(TASKBAR_DUMP, 'Usagia');
  assert.strictEqual(res.hidden, true);
  assert.deepStrictEqual(res.rect, { x: 1994, y: 1032, width: 2544 - 1994, height: 48 });
});

t.check('pickTrayIcon: sin botones de bandeja no hay ancla', () => {
  assert.deepStrictEqual(hover.pickTrayIcon([], 'Usagia'), { rect: null, hidden: false });
  assert.deepStrictEqual(hover.pickTrayIcon(null, 'Usagia'), { rect: null, hidden: false });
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
  // El raton ya no tiene ajustes (hover = tooltip, clic = abre/cierra).
  assert.strictEqual(cfg.showOnHover, undefined);
  assert.strictEqual(cfg.hoverMode, undefined);
  assert.strictEqual(cfg.pinned, false);
  // El panel no se cierra solo: el cierre diferido no tiene ajuste.
  assert.strictEqual(cfg.hoverCloseDelayMs, undefined);
  // Sin posicion guardada: junto al icono.
  assert.strictEqual(cfg.panelPosition, null);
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

t.check('avisos de cuota (S1): sin la clave, o con basura, valen los de serie; lo parcial se completa', () => {
  const porDefecto = { enabled: true, warning: false };
  assert.deepStrictEqual(config.DEFAULTS.alerts, porDefecto);
  for (const file of [{}, { alerts: 'si' }, { alerts: [1] }, { alerts: null }, { alerts: { enabled: 'no', warning: 1 } }]) {
    t.writeFile(config.configPath(), file);
    config.invalidate();
    assert.deepStrictEqual(config.load().alerts, porDefecto, JSON.stringify(file));
  }
  t.writeFile(config.configPath(), { alerts: { warning: true } });
  config.invalidate();
  assert.deepStrictEqual(config.load().alerts, { enabled: true, warning: true });
  t.writeFile(config.configPath(), { alerts: { enabled: false } });
  config.invalidate();
  assert.deepStrictEqual(config.load().alerts, { enabled: false, warning: false });
  // Y no se comparte el objeto de serie: tocar uno no cambia los defectos.
  t.writeFile(config.configPath(), {});
  config.invalidate();
  config.load().alerts.enabled = false;
  assert.strictEqual(config.DEFAULTS.alerts.enabled, true);
});

t.check('settings: generalPatch de los avisos solo deja pasar booleanos y completa con lo guardado', () => {
  t.writeFile(config.configPath(), { alerts: { enabled: true, warning: true } });
  config.invalidate();
  assert.deepStrictEqual(settings.generalPatch({}), {}, 'sin alerts no se toca');
  assert.deepStrictEqual(settings.generalPatch({ alerts: { enabled: false, warning: false } }), { alerts: { enabled: false, warning: false } });
  assert.deepStrictEqual(settings.generalPatch({ alerts: { enabled: false } }), { alerts: { enabled: false, warning: true } }, 'lo que falta se conserva');
  assert.deepStrictEqual(settings.generalPatch({ alerts: { enabled: 'no', warning: 0 } }), { alerts: { enabled: true, warning: true } }, 'lo que no es booleano no cuenta');
  assert.deepStrictEqual(settings.generalPatch({ alerts: 'x' }), {});
  assert.deepStrictEqual(settings.snapshot().general.alerts, { enabled: true, warning: true });
});

t.check('umbrales de color (S7): sin la clave o con basura valen los de serie; el invariante critical < warning', () => {
  const porDefecto = { warning: 0.5, critical: 0.2 };
  assert.deepStrictEqual({ ...config.DEFAULTS.thresholds }, porDefecto);
  const leer = (file) => {
    t.writeFile(config.configPath(), file);
    config.invalidate();
    return { ...config.load().thresholds };
  };
  for (const file of [
    {},
    { thresholds: 'x' },
    { thresholds: [0.5, 0.2] },
    { thresholds: null },
    { thresholds: { warning: 'a', critical: 'b' } },
    { thresholds: { warning: 0.99, critical: 0.2 } },
    { thresholds: { warning: 0.5, critical: 0.01 } },
    { thresholds: { warning: NaN, critical: Infinity } },
    // Fuera del invariante: critico >= amarillo, o separados menos de 0,05.
    { thresholds: { warning: 0.3, critical: 0.3 } },
    { thresholds: { warning: 0.3, critical: 0.5 } },
    { thresholds: { warning: 0.3, critical: 0.27 } },
  ]) {
    assert.deepStrictEqual(leer(file), porDefecto, JSON.stringify(file));
  }
  assert.deepStrictEqual(leer({ thresholds: { warning: 0.6, critical: 0.35 } }), { warning: 0.6, critical: 0.35 });
  assert.deepStrictEqual(leer({ thresholds: { warning: 0.95, critical: 0.05 } }), { warning: 0.95, critical: 0.05 }, 'los extremos valen');
  assert.deepStrictEqual(leer({ thresholds: { warning: 0.3, critical: 0.25 } }), { warning: 0.3, critical: 0.25 }, 'justo 0,05 de separacion');
  // Lo que falta se completa con lo de serie (si el resultado cumple el invariante).
  assert.deepStrictEqual(leer({ thresholds: { warning: 0.6 } }), { warning: 0.6, critical: 0.2 });
  assert.deepStrictEqual(leer({ thresholds: { critical: 0.1 } }), { warning: 0.5, critical: 0.1 });
  // Y no se comparte el objeto de serie.
  leer({});
  config.load().thresholds.warning = 0.9;
  assert.strictEqual(config.DEFAULTS.thresholds.warning, 0.5);
});

t.check('umbrales de color (S7): generalPatch solo deja pasar un par valido; snapshot los lleva', () => {
  t.writeFile(config.configPath(), { thresholds: { warning: 0.6, critical: 0.3 } });
  config.invalidate();
  assert.deepStrictEqual(settings.generalPatch({}), {}, 'sin thresholds no se toca');
  assert.deepStrictEqual(settings.generalPatch({ thresholds: { warning: 0.7, critical: 0.4 } }), { thresholds: { warning: 0.7, critical: 0.4 } });
  assert.deepStrictEqual(settings.generalPatch({ thresholds: { warning: 0.3, critical: 0.5 } }), {}, 'invariante roto: se conserva lo guardado');
  assert.deepStrictEqual(settings.generalPatch({ thresholds: { warning: 'x', critical: null } }), {});
  assert.deepStrictEqual(settings.generalPatch({ thresholds: 'x' }), {});
  assert.deepStrictEqual({ ...settings.snapshot().general.thresholds }, { warning: 0.6, critical: 0.3 });
});

t.check('vista compacta (S10): `compact` es false de serie y solo acepta booleanos; generalPatch igual', () => {
  assert.strictEqual(config.DEFAULTS.compact, false);
  for (const file of [{}, { compact: 'si' }, { compact: 1 }, { compact: null }]) {
    t.writeFile(config.configPath(), file);
    config.invalidate();
    assert.strictEqual(config.load().compact, false, JSON.stringify(file));
  }
  t.writeFile(config.configPath(), { compact: true });
  config.invalidate();
  assert.strictEqual(config.load().compact, true);
  assert.strictEqual(settings.snapshot().general.compact, true);
  assert.deepStrictEqual(settings.generalPatch({}), {}, 'sin compact no se toca');
  assert.deepStrictEqual(settings.generalPatch({ compact: false }), { compact: false });
  assert.deepStrictEqual(settings.generalPatch({ compact: 'si' }), {}, 'lo que no es booleano no cuenta');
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
  config.save({ panelPosition: { x: 10.4, y: 20 } });
  config.invalidate();
  const cfg = config.load();
  assert.strictEqual(cfg.refreshSeconds, 45);
  assert.strictEqual(cfg.debug, true);
  assert.deepStrictEqual(cfg.panelPosition, { x: 10, y: 20 });
  // La casilla que desaparece no vuelve a salir por la puerta de atrás.
  assert.strictEqual(cfg.showOnHover, undefined);
});

t.check('hoverCloseDelayMs (el cierre diferido que ya no existe) se descarta al leer y al guardar', () => {
  for (const value of [400, 0, 900]) {
    t.writeFile(config.configPath(), { hoverCloseDelayMs: value, migrations: { hoverCloseDelay6s: true } });
    config.invalidate();
    assert.ok(!('hoverCloseDelayMs' in config.load()), `no se lee (${value})`);
  }
  config.save({ refreshSeconds: 60 });
  const raw = JSON.parse(fs.readFileSync(config.configPath(), 'utf8'));
  assert.ok(!('hoverCloseDelayMs' in raw), 'desaparece del fichero');
  assert.strictEqual(raw.migrations.hoverCloseDelay6s, true, 'el indicador viejo es inofensivo y se conserva');
  config.save({ hoverCloseDelayMs: 400 });
  assert.ok(!('hoverCloseDelayMs' in JSON.parse(fs.readFileSync(config.configPath(), 'utf8'))), 'ni a la fuerza');
});

t.check('refresco rapido: fastRefresh booleano (false) y fastRefreshSeconds 30 por defecto, minimo 15', () => {
  t.writeFile(config.configPath(), {});
  config.invalidate();
  assert.strictEqual(config.load().fastRefresh, false);
  assert.strictEqual(config.load().fastRefreshSeconds, 30);
  assert.strictEqual(config.MIN_FAST_REFRESH_SECONDS, 15);
  for (const [value, expected] of [[45, 45], [44.6, 45], [5, 15], [0, 30], ['x', 30], [null, 30], [-3, 30]]) {
    t.writeFile(config.configPath(), { fastRefreshSeconds: value, fastRefresh: 'si' });
    config.invalidate();
    assert.strictEqual(config.load().fastRefreshSeconds, expected, JSON.stringify(value));
    assert.strictEqual(config.load().fastRefresh, false, 'lo que no es true vale false');
  }
  t.writeFile(config.configPath(), { fastRefresh: true });
  config.invalidate();
  assert.strictEqual(config.load().fastRefresh, true);
});

t.check('settings: fastRefreshSeconds vacio no entra en el parche, se acota a 15 y la ventana lo recibe', () => {
  for (const empty of [undefined, null, '', 0, -5, 'abc']) {
    assert.deepStrictEqual(settings.generalPatch({ fastRefreshSeconds: empty }), {}, JSON.stringify(empty));
  }
  assert.deepStrictEqual(settings.generalPatch({ fastRefreshSeconds: '20' }), { fastRefreshSeconds: 20 });
  assert.deepStrictEqual(settings.generalPatch({ fastRefreshSeconds: 3 }), { fastRefreshSeconds: 15 });
  assert.deepStrictEqual(settings.generalPatch({ fastRefresh: true }), {}, 'el estado lo cambia el doble clic, no la ventana');
  t.writeFile(config.configPath(), { fastRefreshSeconds: 40 });
  config.invalidate();
  assert.strictEqual(settings.snapshot().general.fastRefreshSeconds, 40);
});

t.check('panelPosition: {x, y} finitos (redondeados) o null', () => {
  for (const [value, expected] of [
    [{ x: 1.6, y: -2.2 }, { x: 2, y: -2 }],
    [{ x: 'a', y: 1 }, null],
    [{ x: 1 }, null],
    ['10,20', null],
    [null, null],
  ]) {
    t.writeFile(config.configPath(), { panelPosition: value });
    config.invalidate();
    assert.deepStrictEqual(config.load().panelPosition, expected, JSON.stringify(value));
  }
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

t.check('el orden de las cuentas que manda la ventana es el que se guarda, con los ids intactos', () => {
  const entrada = [
    { id: 'c3', provider: 'deepseek', label: 'DS' },
    { id: 'c1', provider: 'minimax', label: 'Trabajo', enabled: false },
    { id: 'c2', provider: 'claude', label: 'Claude' },
    { id: 'new-x1', provider: 'minimax', label: 'Nueva' },
  ];
  const out = settings.sanitizeAccounts(entrada);
  assert.deepStrictEqual(out.map((a) => a.id), ['c3', 'c1', 'c2', 'new-x1'], 'ni se reordena ni se cambia un id');
  // Reordenar de nuevo (otro orden) no cambia ningun id ni etiqueta.
  const otro = settings.sanitizeAccounts([entrada[2], entrada[3], entrada[0], entrada[1]]);
  assert.deepStrictEqual(otro.map((a) => a.id), ['c2', 'new-x1', 'c3', 'c1']);
  assert.deepStrictEqual(otro.map((a) => a.label), ['Claude', 'Nueva', 'DS', 'Trabajo']);
});

t.check('lo que manda la ventana conserva tooltipWindow (valido) y sanea el invalido a auto', () => {
  const out = settings.sanitizeAccounts([
    { id: 'p', provider: 'claude', label: 'P', tooltipWindow: 'both' },
    { id: 'q', provider: 'minimax', label: 'Q', tooltipWindow: 'nada' },
    { id: 'r', provider: 'deepseek', label: 'R' },
  ]);
  assert.deepStrictEqual(out.map((a) => a.tooltipWindow), ['both', 'auto', 'auto']);
  assert.deepStrictEqual(settings.snapshot().catalog.map((c) => c.tooltipWindows), [true, true, true, false, false, false]);
});

t.check('guardar un orden y volver a leerlo (config.json y snapshot) lo conserva; una cuenta nueva va al final', () => {
  t.writeFile(config.configPath(), { accounts: [
    { id: 'a', provider: 'minimax', label: 'A' },
    { id: 'b', provider: 'claude', label: 'B' },
    { id: 'c', provider: 'deepseek', label: 'C' },
  ] });
  config.invalidate();
  assert.deepStrictEqual(settings.snapshot().accounts.map((a) => a.id), ['a', 'b', 'c'], 'una config existente conserva su orden');
  const reordenado = [settings.snapshot().accounts[2], settings.snapshot().accounts[0], settings.snapshot().accounts[1]];
  config.save({ accounts: settings.sanitizeAccounts([...reordenado, { id: 'new-1', provider: 'minimax', label: 'Nueva' }]) });
  config.invalidate();
  assert.deepStrictEqual(settings.snapshot().accounts.map((a) => a.id), ['c', 'a', 'b', 'new-1']);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(config.configPath(), 'utf8')).accounts.map((a) => a.id), ['c', 'a', 'b', 'new-1']);
});

t.check('snapshot() lleva catalogo, cuentas, ajustes generales, version y la ruta del fichero', () => {
  t.writeFile(config.configPath(), { refreshSeconds: 77, updateChannel: 'beta', accounts: [{ provider: 'deepseek', label: 'DS' }] });
  config.invalidate();
  const snap = settings.snapshot();
  assert.strictEqual(snap.catalog.length, 6, 'el selector de proveedor ofrece tambien OpenRouter y Moonshot');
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

t.check('test() de Claude no sirve el resultado cacheado de la prueba anterior ni usa la cache de cuentas', async () => {
  const body = { five_hour: { utilization: 10, resets_at: null }, seven_day: { utilization: 20, resets_at: null } };
  const calls = t.mockFetch(() => ({ body }));
  const a = await settings.test({ provider: 'claude', credentials: { apiKey: 'sk-ant-oat01-aaaa' } });
  const b = await settings.test({ provider: 'claude', credentials: { apiKey: 'sk-ant-oat01-bbbb' } });
  assert.strictEqual(a.status, 'ok', a.error);
  assert.strictEqual(b.status, 'ok', b.error);
  const tokens = calls.map((c) => c.headers.Authorization);
  assert.ok(tokens.includes('Bearer sk-ant-oat01-aaaa'), 'primera prueba: ' + tokens);
  assert.ok(tokens.includes('Bearer sk-ant-oat01-bbbb'), 'la segunda prueba no hizo su peticion: ' + tokens);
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
  // Hermetico: sin un claude.cmd real de la maquina en el PATH.
  const realPath = process.env.PATH;
  process.env.PATH = home;
  const calls = fakeExecFile(() => Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }));
  const r = await claudeCli.run(['-p', '/usage']);
  cp.execFile = realExecFile;
  process.env.PATH = realPath;
  assert.deepStrictEqual(r, { ok: false, reason: 'no-instalado' });
  assert.strictEqual(calls.length, 1);
});

t.check('run(): en Windows encuentra claude.cmd (lo que instala npm) en el PATH y lo ejecuta de verdad', async () => {
  if (process.platform !== 'win32') return;
  fs.rmSync(nativeClaude, { force: true });
  const bin = path.join(home, 'npm-bin');
  const out = path.join(home, 'args-cmd.txt');
  t.writeFile(path.join(bin, 'claude.cmd'), '@echo off\r\necho %* > "' + out + '"\r\n');
  const oldPath = process.env.PATH;
  process.env.PATH = bin;
  try {
    const r = await claudeCli.run(['-p', '/usage']);
    assert.deepStrictEqual(r, { ok: true });
    assert.strictEqual(fs.readFileSync(out, 'utf8').trim(), '-p /usage');
  } finally {
    process.env.PATH = oldPath;
  }
});

t.check('run(): en Windows rechaza argumentos que cmd.exe interpretaria (sin inyeccion)', async () => {
  if (process.platform !== 'win32') return;
  const bin = path.join(home, 'npm-bin');
  const out = path.join(home, 'inyectado.txt');
  const oldPath = process.env.PATH;
  process.env.PATH = bin;
  try {
    const r = await claudeCli.run(['-p', '/usage & echo x > "' + out + '"']);
    assert.strictEqual(r.ok, false);
    assert.ok(!fs.existsSync(out), 'se ejecuto el argumento');
  } finally {
    process.env.PATH = oldPath;
  }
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

/* ------------------------------------------------- raton fijo, fijar y arrastre */

t.section('panel: hover = tooltip, clic = abre/cierra, fijar y arrastre:');

t.check('config: hoverMode y showOnHover ya no existen y una config vieja se sanea sin romper', () => {
  assert.ok(!('hoverMode' in config.DEFAULTS), 'el ajuste desaparece de los defectos');
  t.writeFile(config.configPath(), { hoverMode: 'tooltip', showOnHover: false, refreshSeconds: 45 });
  config.invalidate();
  const cfg = config.load();
  assert.strictEqual(cfg.hoverMode, undefined);
  assert.strictEqual(cfg.showOnHover, undefined);
  assert.strictEqual(cfg.refreshSeconds, 45, 'el resto se respeta');
  // Un guardado posterior los quita tambien del fichero.
  config.save({ debug: true });
  const raw = JSON.parse(fs.readFileSync(config.configPath(), 'utf8'));
  assert.ok(!('hoverMode' in raw) && !('showOnHover' in raw), 'desaparecen del fichero al guardar');
  // El indicador de la migracion que ya no existe no rompe nada.
  t.writeFile(config.configPath(), { migrations: { hoverModeFromShowOnHover: true } });
  config.invalidate();
  assert.strictEqual(config.load().hoverMode, undefined);
});

t.check('config: pinned es booleano, false por defecto, se guarda y lo raro vale false', () => {
  t.writeFile(config.configPath(), {});
  config.invalidate();
  assert.strictEqual(config.DEFAULTS.pinned, false);
  assert.strictEqual(config.load().pinned, false);
  config.save({ pinned: true });
  config.invalidate();
  assert.strictEqual(config.load().pinned, true);
  config.save({ pinned: false });
  config.invalidate();
  assert.strictEqual(config.load().pinned, false);
  for (const raro of ['true', 1, null, {}, 'si']) {
    t.writeFile(config.configPath(), { pinned: raro });
    config.invalidate();
    assert.strictEqual(config.load().pinned, false, `${JSON.stringify(raro)} vale false`);
  }
  assert.strictEqual(panelLogic.normalizePinned(true), true);
  assert.strictEqual(panelLogic.normalizePinned('true'), false);
  assert.strictEqual(panelLogic.normalizePinned(undefined), false);
});

t.check('settings: generalPatch ignora hoverMode/showOnHover/hoverCloseDelayMs/pinned/panelPosition y snapshot no los devuelve', () => {
  const patch = settings.generalPatch({
    hoverMode: 'tooltip',
    showOnHover: false,
    hoverCloseDelayMs: 1000,
    pinned: true,
    panelPosition: { x: 1, y: 2 },
  });
  assert.deepStrictEqual(patch, {}, 'ninguno entra en el parche');
  // El resto de ajustes sigue pasando por el mismo saneado.
  const resto = settings.generalPatch({ refreshSeconds: 5 });
  assert.strictEqual(resto.refreshSeconds, 30, 'minimo 30 s');
  assert.ok(!('hoverCloseDelayMs' in settings.snapshot().general), 'la ventana ya no tiene el cierre diferido');

  t.writeFile(config.configPath(), { hoverMode: 'tooltip', pinned: true });
  config.invalidate();
  const general = settings.snapshot().general;
  assert.strictEqual(general.hoverMode, undefined);
  assert.strictEqual(general.showOnHover, undefined);
  assert.ok(!('pinned' in general), 'fijar se cambia desde el panel, no desde la ventana');
  // Y guardar la ventana de ajustes no desfija el panel.
  config.save(settings.generalPatch({ refreshSeconds: 60 }));
  config.invalidate();
  assert.strictEqual(config.load().pinned, true);
});

t.check('URL de «Releases»: solo la pagina de releases del repo', () => {
  assert.strictEqual(panelLogic.RELEASES_URL, 'https://github.com/carcheky/usagia/releases');
  assert.strictEqual(panelLogic.isReleasesUrl(panelLogic.RELEASES_URL), true);
  assert.strictEqual(panelLogic.isReleasesUrl('https://github.com/carcheky/usagia/releases/'), true);
  for (const mala of [
    'http://github.com/carcheky/usagia/releases',
    'https://github.com/carcheky/usagia/releases/../../evil',
    'https://github.com/carcheky/usagia/releases?x=1',
    'https://evil.example/https://github.com/carcheky/usagia/releases',
    'https://github.com/otro/repo/releases',
    'file:///C:/Windows/System32/calc.exe',
    'javascript:alert(1)',
    '',
    null,
    undefined,
    42,
    {},
  ]) {
    assert.strictEqual(panelLogic.isReleasesUrl(mala), false, `${String(mala)} no vale`);
  }
});

t.check('settings: un campo vacio no entra en el parche (ni 0 ni un defecto silencioso)', () => {
  for (const empty of [undefined, null, '', '   ', 0, Number(''), -5, 'abc']) {
    assert.deepStrictEqual(settings.generalPatch({ refreshSeconds: empty }), {}, `vacio: ${JSON.stringify(empty)}`);
  }
  assert.deepStrictEqual(settings.generalPatch({ refreshSeconds: '90' }), { refreshSeconds: 90 });
});

t.check('autoOcultar: sin chincheta se oculta a los AUTO_HIDE_MS (10 s) con el raton fuera del icono y del panel', () => {
  assert.strictEqual(panelLogic.AUTO_HIDE_MS, 10000);
  const base = { visible: true, pinned: false, dragging: false, overIcon: false, overCard: false };
  // Primer instante fuera: empieza a contar, no se oculta.
  assert.deepStrictEqual(panelLogic.autoOcultar({ ...base, awaySince: null, now: 1000 }), { awaySince: 1000, ocultar: false });
  // Sigue fuera: la cuenta no se reinicia.
  assert.deepStrictEqual(panelLogic.autoOcultar({ ...base, awaySince: 1000, now: 10999 }), { awaySince: 1000, ocultar: false });
  // A los 10 s justos: se oculta.
  assert.deepStrictEqual(panelLogic.autoOcultar({ ...base, awaySince: 1000, now: 11000 }), { awaySince: 1000, ocultar: true });
});

t.check('autoOcultar: chincheta, arrastre, raton en el icono o en el panel, o panel cerrado -> no cuenta (y se cancela)', () => {
  const armed = { visible: true, pinned: false, dragging: false, overIcon: false, overCard: false, awaySince: 1000, now: 60000 };
  for (const cambio of [{ pinned: true }, { dragging: true }, { overIcon: true }, { overCard: true }, { visible: false }]) {
    assert.deepStrictEqual(panelLogic.autoOcultar({ ...armed, ...cambio }), { awaySince: null, ocultar: false }, JSON.stringify(cambio));
  }
  // Un retraso propio (las pruebas, o un ajuste futuro).
  assert.strictEqual(panelLogic.autoOcultar({ ...armed, awaySince: 1000, now: 1500, delayMs: 500 }).ocultar, true);
});

t.check('el cierre diferido viejo (debeCerrarPorInactividad, debeRecolocar) no vuelve', () => {
  assert.strictEqual(panelLogic.debeCerrarPorInactividad, undefined);
  assert.strictEqual(panelLogic.debeRecolocar, undefined);
});

t.check('arrastre: la posicion sigue al puntero y no se pierde fuera de la pantalla', () => {
  const pos = panelLogic.dragPosition({
    origin: { x: 1000, y: 400 },
    start: { x: 1100, y: 450 },
    current: { x: 1060, y: 500 },
  });
  assert.deepStrictEqual(pos, { x: 960, y: 450 });
  const area = { x: 0, y: 0, width: 1920, height: 1040 };
  const size = { width: 380, height: 300 };
  assert.deepStrictEqual(panelLogic.clampToArea({ x: 500, y: 200 }, size, area), { x: 500, y: 200 });
  // Muy a la derecha / abajo: queda un margen a la vista.
  assert.deepStrictEqual(panelLogic.clampToArea({ x: 5000, y: 5000 }, size, area), { x: 1880, y: 1000 });
  // Muy a la izquierda / arriba: no sale por arriba y deja un margen por la izquierda.
  assert.deepStrictEqual(panelLogic.clampToArea({ x: -5000, y: -50 }, size, area), { x: -340, y: 0 });
});

t.check('dipToPhysical: escala la distancia al origen del monitor, sin sumar el origen dos veces', () => {
  const primary = { scaleFactor: 1.5, bounds: { x: 0, y: 0 } };
  assert.deepStrictEqual(panelLogic.dipToPhysical({ x: 100, y: 40 }, primary), { x: 150, y: 60 });
  const second = { scaleFactor: 1, bounds: { x: 2560, y: 0 } };
  assert.deepStrictEqual(panelLogic.dipToPhysical({ x: 2600, y: 10 }, second), { x: 2600, y: 10 });
  const scaled = { scaleFactor: 2, bounds: { x: 1280, y: 0 }, nativeOrigin: { x: 1920, y: 0 } };
  assert.deepStrictEqual(panelLogic.dipToPhysical({ x: 1300, y: 5 }, scaled), { x: 1960, y: 10 });
  assert.deepStrictEqual(panelLogic.dipToPhysical({ x: 7, y: 8 }, null), { x: 7, y: 8 });
});

t.check('posicionEnPantalla: la guardada se ajusta al workArea del monitor que mas la contiene', () => {
  const size = { width: 380, height: 300 };
  const primary = { workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
  const second = { workArea: { x: 1920, y: 0, width: 1280, height: 984 } };
  // Dentro: tal cual.
  assert.deepStrictEqual(panelLogic.posicionEnPantalla({ pos: { x: 100, y: 200 }, size, displays: [primary, second] }), { x: 100, y: 200 });
  // En el segundo monitor y medio fuera por abajo a la derecha: entra entera en el segundo.
  assert.deepStrictEqual(
    panelLogic.posicionEnPantalla({ pos: { x: 3100, y: 900 }, size, displays: [primary, second] }),
    { x: 1920 + 1280 - 380, y: 984 - 300 }
  );
  // El monitor ya no esta: a la principal (la primera), entera dentro.
  assert.deepStrictEqual(panelLogic.posicionEnPantalla({ pos: { x: 3100, y: 100 }, size, displays: [primary] }), { x: 1920 - 380, y: 100 });
  // Por encima / a la izquierda de todo: al borde.
  assert.deepStrictEqual(panelLogic.posicionEnPantalla({ pos: { x: -900, y: -50 }, size, displays: [primary] }), { x: 0, y: 0 });
  // Sin posicion o sin pantallas: nada.
  assert.strictEqual(panelLogic.posicionEnPantalla({ pos: null, size, displays: [primary] }), null);
  assert.strictEqual(panelLogic.posicionEnPantalla({ pos: { x: 1, y: 1 }, size, displays: [] }), null);
});


t.check('el texto del tooltip nativo se vacia con el panel visible y vuelve al cerrarlo', () => {
  assert.strictEqual(tooltip.visibleText('Usagia · Claude: 40%', true), '');
  assert.strictEqual(tooltip.visibleText('Usagia · Claude: 40%', false), 'Usagia · Claude: 40%');
  assert.strictEqual(tooltip.visibleText('', false), '');
});

/* ------------------------------- estado de la actualizacion (ventana de ajustes) */

t.section('arrastre que caduca (panelLogic.arrastreVigente):');

t.check('arrastreVigente: sin arrastre, no; con actividad reciente, si; sin mousemove en DRAG_IDLE_MS, caduca', () => {
  const idle = panelLogic.DRAG_IDLE_MS;
  assert.ok(Number.isFinite(idle) && idle > 0 && idle <= 5000, `tope razonable: ${idle}`);
  assert.strictEqual(panelLogic.arrastreVigente({ drag: null, now: 10 }), false);
  assert.strictEqual(panelLogic.arrastreVigente({ drag: { lastAt: 1000 }, now: 1000 + idle - 1 }), true);
  assert.strictEqual(panelLogic.arrastreVigente({ drag: { lastAt: 1000 }, now: 1000 + idle }), false,
    'un drag-start sin drag-end (mouseup perdido) no bloquea el cierre para siempre');
  assert.strictEqual(panelLogic.arrastreVigente({ drag: {}, now: 10 }), false, 'sin marca de tiempo no vale');
});

t.section('clic en el icono con el panel tapado (panelLogic.accionAlClicar / covered.hwndOf):');

t.check('accionAlClicar: cerrado abre; abierto y tapado sube (con chincheta o sin ella); a la vista o sin saberlo, cierra', () => {
  const accion = panelLogic.accionAlClicar;
  assert.strictEqual(typeof accion, 'function');
  for (const pinned of [false, true]) {
    for (const covered of [true, false, null]) {
      assert.strictEqual(accion({ visible: false, pinned, covered }), 'abrir', `cerrado (pinned ${pinned}, ${covered})`);
    }
    assert.strictEqual(accion({ visible: true, pinned, covered: true }), 'subir', `tapado (pinned ${pinned}): lo sube`);
    assert.strictEqual(accion({ visible: true, pinned, covered: false }), 'cerrar', `a la vista (pinned ${pinned}): cierra`);
    assert.strictEqual(accion({ visible: true, pinned, covered: null }), 'cerrar', `sin saberlo (pinned ${pinned}): cierra`);
    assert.strictEqual(accion({ visible: true, pinned, covered: 'si' }), 'cerrar', 'solo true cuenta como tapado');
  }
});

t.check('debeConsultarTapado: con el panel abierto, tenga o no chincheta (una ventana siempre encima puede taparlo)', () => {
  assert.strictEqual(panelLogic.debeConsultarTapado({ visible: true, pinned: false }), true);
  assert.strictEqual(panelLogic.debeConsultarTapado({ visible: true, pinned: true }), true);
  assert.strictEqual(panelLogic.debeConsultarTapado({ visible: false, pinned: false }), false);
  assert.strictEqual(panelLogic.debeConsultarTapado({ visible: false, pinned: true }), false);
  assert.ok(panelLogic.COVER_TIMEOUT_MS >= 500 && panelLogic.COVER_TIMEOUT_MS <= 2000, `tope razonable: ${panelLogic.COVER_TIMEOUT_MS}`);
});

t.check('covered.hwndOf: HWND de 64 y 32 bits en decimal; sin buffer, null', () => {
  const covered = require(path.join(root, 'covered'));
  const b64 = Buffer.alloc(8);
  b64.writeBigUInt64LE(1773454n);
  assert.strictEqual(covered.hwndOf(b64), '1773454');
  const b32 = Buffer.alloc(4);
  b32.writeUInt32LE(4242);
  assert.strictEqual(covered.hwndOf(b32), '4242');
  assert.strictEqual(covered.hwndOf(null), null);
  assert.strictEqual(covered.hwndOf(Buffer.alloc(2)), null);
});

t.check('covered.check fuera de Windows: no se sabe (covered null) y no lanza PowerShell', async () => {
  const covered = require(path.join(root, 'covered'));
  const original = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: 'linux' });
  try {
    const res = await covered.check(Buffer.alloc(8));
    assert.strictEqual(res.covered, null);
  } finally {
    Object.defineProperty(process, 'platform', original);
  }
});

/** covered.js con un `execFile` falso y la plataforma en win32. */
async function withFakeExec(fake, fn) {
  const cp = require('child_process');
  const original = cp.execFile;
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  cp.execFile = fake;
  Object.defineProperty(process, 'platform', { value: 'win32' });
  try {
    return await fn(require(path.join(root, 'covered')));
  } finally {
    cp.execFile = original;
    Object.defineProperty(process, 'platform', platform);
  }
}

/** Hijo falso: registra si se mato y si se cerro su stdin. */
function fakeChild() {
  const child = { killed: false, stdinClosed: false };
  child.kill = () => { child.killed = true; return true; };
  child.stdin = { end: () => { child.stdinClosed = true; }, on() {} };
  return child;
}

const HWND = (() => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(1773454n);
  return b;
})();

t.check('covered.check: una consulta = un PowerShell de consulta unica (-Hwnd, sin servidor) que sale solo', async () => {
  const runs = [];
  await withFakeExec((file, args, options, callback) => {
    const child = fakeChild();
    runs.push({ file, args, options, child });
    setImmediate(() => callback(null, '{"ok":true,"covered":true,"fraction":0.5,"by":"Bloc [Notepad]"}\r\n', ''));
    return child;
  }, async (covered) => {
    const a = await covered.check(HWND);
    const b = await covered.check(HWND);
    assert.deepStrictEqual(a, { covered: true, by: 'Bloc [Notepad]', fraction: 0.5 });
    assert.strictEqual(b.covered, true);
  });
  assert.strictEqual(runs.length, 2, 'un proceso por consulta');
  for (const run of runs) {
    assert.strictEqual(run.file, 'powershell.exe');
    assert.ok(run.args.some((a) => /panel-covered\.ps1$/.test(a)), JSON.stringify(run.args));
    const at = run.args.indexOf('-Hwnd');
    assert.ok(at >= 0 && run.args[at + 1] === '1773454', JSON.stringify(run.args));
    assert.ok(!run.args.includes('-Serve'), 'sin modo servidor');
    assert.strictEqual(run.options.windowsHide, true);
    assert.strictEqual(run.child.stdinClosed, true, 'stdin cerrado: el script no espera nada');
  }
});

t.check('covered.check: pasado el tope, mata el proceso y responde «no se sabe»', async () => {
  let child = null;
  const res = await withFakeExec(() => {
    child = fakeChild();
    return child; // no responde nunca
  }, (covered) => covered.check(HWND, { timeoutMs: 30 }));
  assert.strictEqual(res.covered, null);
  assert.ok(/tiempo/.test(res.error || ''), JSON.stringify(res));
  assert.strictEqual(child.killed, true, 'el hijo no se queda colgado');
});

t.check('covered.check: fallo del script o salida ilegible -> «no se sabe» con el motivo', async () => {
  const res = await withFakeExec((file, args, options, callback) => {
    setImmediate(() => callback(new Error('powershell no esta'), '', ''));
    return fakeChild();
  }, (covered) => covered.check(HWND));
  assert.strictEqual(res.covered, null);
  assert.ok(/powershell no esta/.test(res.error), JSON.stringify(res));
  const bad = await withFakeExec((file, args, options, callback) => {
    setImmediate(() => callback(null, '{"ok":false,"reason":"hwnd no valido"}', ''));
    return fakeChild();
  }, (covered) => covered.check(HWND));
  assert.strictEqual(bad.covered, null);
  assert.ok(/hwnd no valido/.test(bad.error), JSON.stringify(bad));
});

t.check('sin PowerShell residente: covered.js no tiene servidor (warm/release/stop) y el script no tiene -Serve', () => {
  const covered = require(path.join(root, 'covered'));
  for (const name of ['warm', 'release', 'stop', 'IDLE_MS']) {
    assert.strictEqual(covered[name], undefined, `${name} ya no existe`);
  }
  const ps1 = fs.readFileSync(path.join(__dirname, 'panel-covered.ps1'), 'utf8');
  assert.ok(!/Serve/i.test(ps1), 'panel-covered.ps1 sin modo servidor');
  assert.ok(!/ReadLine/.test(ps1), 'ni bucle leyendo stdin');
});

/**
 * Ventanas REALES (solo Windows): un «panel» y otra ventana de OTRO proceso
 * encima (scripts/fixtures/covered-window.ps1), y panel-covered.ps1 de verdad.
 * Devuelve la respuesta del detector, o null si no se pudieron abrir ventanas.
 */
async function coveredWithRealWindows({ opacity }) {
  const cp = require('child_process');
  const fixture = path.join(__dirname, 'fixtures', 'covered-window.ps1');
  const ps = (args) => cp.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ...args], { windowsHide: false });
  const firstLine = (child) => new Promise((resolve) => {
    let buf = '';
    const timer = setTimeout(() => resolve(null), 15000);
    child.stdout.on('data', (d) => {
      buf += d;
      const m = /^(\d+)\s*$/m.exec(buf);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    child.on('exit', () => { clearTimeout(timer); resolve(null); });
  });
  const kids = [];
  try {
    // El «panel» tambien es «siempre encima» (como con chincheta): asi las
    // ventanas normales de la maquina no lo tapan y solo cuenta la de prueba.
    const panel = ps([fixture, '-X', '200', '-Y', '200', '-W', '300', '-H', '300', '-TopMost']);
    kids.push(panel);
    const panelHwnd = await firstLine(panel);
    if (!panelHwnd) return null;
    const cover = ps([fixture, '-X', '150', '-Y', '150', '-W', '400', '-H', '400', '-TopMost', '-Opacity', String(opacity)]);
    kids.push(cover);
    if (!(await firstLine(cover))) return null;
    const out = cp.execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'panel-covered.ps1'), '-Hwnd', panelHwnd], { encoding: 'utf8' });
    return JSON.parse(out.trim());
  } finally {
    for (const k of kids) { try { k.kill(); } catch { /* ya salio */ } }
  }
}

t.check('panel-covered.ps1 (ventanas reales): una ventana opaca encima tapa; una «siempre encima» con alfa 0 (HASS.Agent) NO tapa', async () => {
  if (process.platform !== 'win32') return console.log('    (omitida: solo Windows)');
  const opaque = await coveredWithRealWindows({ opacity: 1 });
  if (!opaque || !opaque.ok) return console.log(`    (omitida: no se pudieron abrir ventanas: ${JSON.stringify(opaque)})`);
  assert.strictEqual(opaque.covered, true, `control opaco: ${JSON.stringify(opaque)}`);
  const invisible = await coveredWithRealWindows({ opacity: 0 });
  assert.ok(invisible && invisible.ok, JSON.stringify(invisible));
  assert.strictEqual(invisible.covered, false, `ventana invisible contada como tapando: ${JSON.stringify(invisible)}`);
});

t.section('trazas del panel (panel-trace):');

const { createPanelTrace } = require(path.join(root, 'panel-trace'));

function traceWith({ debug, verbose, failAppend = false }) {
  const files = [];
  const lines = [];
  const trace = createPanelTrace({
    isDebug: () => debug,
    isVerbose: () => verbose,
    logPath: () => 'X:/debug.log',
    append: (file, text) => {
      if (failAppend) throw new Error('disco lleno');
      files.push({ file, text });
    },
    log: (line) => lines.push(line),
    now: () => Date.UTC(2026, 11, 6, 17, 29, 26),
  });
  return { trace, files, lines };
}

t.check('panel-trace: con debug escribe una linea JSON en debug.log con el evento y los detalles', () => {
  const { trace, files, lines } = traceWith({ debug: true, verbose: false });
  trace('estado', { motivo: 'fijado' });
  assert.strictEqual(files.length, 1);
  assert.strictEqual(files[0].file, 'X:/debug.log');
  assert.ok(files[0].text.endsWith('\n'));
  assert.deepStrictEqual(JSON.parse(files[0].text), {
    timestamp: '2026-12-06T17:29:26.000Z',
    panel: 'estado',
    motivo: 'fijado',
  });
  assert.strictEqual(lines.length, 0, 'sin --verbose no sale por consola');
});

t.check('panel-trace: con --verbose sale por consola; sin debug ni verbose no hace nada', () => {
  const v = traceWith({ debug: false, verbose: true });
  v.trace('cierre-armado', { ms: 1000 });
  assert.strictEqual(v.files.length, 0);
  assert.deepStrictEqual(v.lines, ['[usagia] panel cierre-armado {"ms":1000}']);
  const off = traceWith({ debug: false, verbose: false });
  off.trace('abierto-con-clic');
  assert.strictEqual(off.files.length + off.lines.length, 0);
});

t.check('panel-trace: un detalle llamado panel o timestamp no pisa el evento ni la hora', () => {
  const { trace, files, lines } = traceWith({ debug: true, verbose: true });
  trace('estado', { panel: { x: 1 }, timestamp: 'otra' });
  const entry = JSON.parse(files[0].text);
  assert.strictEqual(entry.panel, 'estado');
  assert.strictEqual(entry.timestamp, '2026-12-06T17:29:26.000Z');
  assert.ok(lines[0].startsWith('[usagia] panel estado '), lines[0]);
});

t.check('panel-trace: un fallo al escribir no rompe el sondeo del puntero', () => {
  const { trace } = traceWith({ debug: true, verbose: false, failAppend: true });
  assert.doesNotThrow(() => trace('cerrado-por-inactividad'));
});

t.section('estado de la actualizacion en la ventana de ajustes:');

t.check('snapshot() lleva el estado de la actualizacion, saneado', () => {
  // Sin hook: no hay nada que instalar y la ventana no se rompe.
  settings.setUpdateStateHook(null);
  assert.deepStrictEqual(settings.snapshot().update, {
    phase: 'idle',
    version: '',
    percent: 0,
    error: '',
    downgrade: false,
    channel: '',
  });

  // Con hook: el estado llega tal cual.
  settings.setUpdateStateHook(() => ({ phase: 'ready', version: '1.2.3', percent: 100, error: '' }));
  assert.deepStrictEqual(settings.snapshot().update, {
    phase: 'ready',
    version: '1.2.3',
    percent: 100,
    error: '',
    downgrade: false,
    channel: '',
  });

  // Con marcas de cambio de canal (bajada): llegan saneadas.
  settings.setUpdateStateHook(() => ({ phase: 'ready', version: '1.1.0', percent: 100, error: '', downgrade: true, channel: 'stable' }));
  assert.strictEqual(settings.snapshot().update.downgrade, true);
  assert.strictEqual(settings.snapshot().update.channel, 'stable');
  settings.setUpdateStateHook(() => ({ phase: 'ready', version: '1.1.0', percent: 100, error: '', downgrade: 'si', channel: 'nightly' }));
  assert.strictEqual(settings.snapshot().update.downgrade, false);
  assert.strictEqual(settings.snapshot().update.channel, '');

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
t.section('tope de los intervalos de refresco (AUD-05 de docs/auditoria-2026-12-07.md):');

// setInterval de Node no admite mas de 2^31-1 ms (~24,8 dias): por encima,
// avisa y usa 1 ms, y la app refrescaba sin parar.
const TOPE_NODE_MS = 2 ** 31 - 1;

t.check('la ventana no acepta un intervalo enorme: se recorta al tope (1 dia)', () => {
  assert.strictEqual(config.MAX_REFRESH_SECONDS, 86400);
  assert.deepStrictEqual(settings.generalPatch({ refreshSeconds: 3000000 }), { refreshSeconds: 86400 });
  assert.deepStrictEqual(settings.generalPatch({ fastRefreshSeconds: 3000000 }), { fastRefreshSeconds: 86400 });
  assert.deepStrictEqual(settings.generalPatch({ refreshSeconds: 86400 }), { refreshSeconds: 86400 });
});

t.check('un config.json escrito a mano con un intervalo enorme se recorta al leerlo', () => {
  t.writeFile(config.configPath(), { refreshSeconds: 1e12, fastRefreshSeconds: 9e9 });
  config.invalidate();
  const cfg = config.load();
  assert.ok(cfg.refreshSeconds * 1000 <= TOPE_NODE_MS, `refreshSeconds=${cfg.refreshSeconds}`);
  assert.strictEqual(cfg.refreshSeconds, 86400);
  assert.strictEqual(cfg.fastRefreshSeconds, 86400);
  t.writeFile(config.configPath(), {});
  config.invalidate();
});

t.section('local/ps.js: que shell se usa y que se dice si falta (AUD-13):');

/** Carga ps.js de cero con `execFile` falso: `exists` dice que ejecutables hay. */
async function runPs(exists, opts) {
  const cpMod = require('child_process');
  const real = cpMod.execFile;
  const calls = [];
  cpMod.execFile = (file, args, options, cb) => {
    calls.push(file);
    setImmediate(() =>
      exists.includes(file)
        ? cb(null, '{"ok":true}', '')
        : cb(Object.assign(new Error(`spawn ${file} ENOENT`), { code: 'ENOENT' }), '', '')
    );
  };
  try {
    delete require.cache[require.resolve(path.join(root, 'local', 'ps'))];
    const ps = require(path.join(root, 'local', 'ps'));
    const result = await ps.runScript('x.ps1', [], 1000, opts);
    return { result, calls };
  } finally {
    cpMod.execFile = real;
  }
}

t.check('si no esta pwsh.exe, prueba el siguiente candidato (ENOENT no corta la busqueda)', async () => {
  const { result, calls } = await runPs(['pwsh']);
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(calls.slice(0, 2), ['pwsh.exe', 'pwsh']);
});

t.check('con pwshOnly (Claude Desktop necesita AesGcm) no se cae a Windows PowerShell 5.1 y lo dice claro', async () => {
  const { result, calls } = await runPs(['powershell.exe'], { pwshOnly: true });
  assert.strictEqual(result.ok, false);
  assert.ok(!calls.includes('powershell.exe'), `llamadas: ${calls.join(', ')}`);
  assert.match(result.stderr, /PowerShell 7/);
  assert.doesNotMatch(result.stderr, /ENOENT/);
});

t.section('watchdog de la app instalada (AUD-07, decision del usuario):');

const MIN = 60 * 1000;

t.check('decide: cerrar a proposito o fin de sesion es un cierre limpio (nunca relanza)', () => {
  const wd = require(path.join(root, 'watchdog'));
  for (const kind of ['quit', 'session-end']) {
    assert.strictEqual(wd.decide({ kind, state: wd.emptyState(), now: 0 }).action, 'clean');
  }
});

t.check('decide: el proceso principal muere -> relanza hasta 3 veces en 15 min y luego se rinde', () => {
  const wd = require(path.join(root, 'watchdog'));
  assert.strictEqual(wd.MAX_RELAUNCHES, 3);
  assert.strictEqual(wd.WINDOW_MS, 15 * MIN);
  const now = 100 * MIN;
  const st = (n) => ({ relaunches: Array.from({ length: n }, (_, i) => now - (i + 1) * MIN) });
  assert.deepStrictEqual(wd.decide({ kind: 'main-fatal', state: st(0), now }), { action: 'relaunch', attempt: 1, max: 3 });
  assert.deepStrictEqual(wd.decide({ kind: 'main-fatal', state: st(2), now }), { action: 'relaunch', attempt: 3, max: 3 });
  assert.deepStrictEqual(wd.decide({ kind: 'main-fatal', state: st(3), now }), { action: 'give-up', attempt: 3, max: 3 });
  // Los relanzamientos de hace mas de 15 min ya no cuentan.
  const viejos = { relaunches: [now - 16 * MIN, now - 20 * MIN, now - 30 * MIN] };
  assert.deepStrictEqual(wd.decide({ kind: 'main-fatal', state: viejos, now }), { action: 'relaunch', attempt: 1, max: 3 });
});

t.check('decide: un renderer caido se recarga (3 veces en 15 min); despues se relanza todo', () => {
  const wd = require(path.join(root, 'watchdog'));
  const now = 100 * MIN;
  const base = { kind: 'renderer-gone', reason: 'crashed', state: wd.emptyState(), now };
  assert.deepStrictEqual(wd.decide({ ...base, recreations: [] }), { action: 'reload', attempt: 1, max: 3 });
  assert.deepStrictEqual(wd.decide({ ...base, recreations: [now - MIN, now - 2 * MIN] }), { action: 'reload', attempt: 3, max: 3 });
  assert.deepStrictEqual(wd.decide({ ...base, recreations: [now - MIN, now - 2 * MIN, now - 3 * MIN] }), {
    action: 'relaunch',
    attempt: 1,
    max: 3,
    escalated: true,
  });
  assert.strictEqual(wd.decide({ ...base, reason: 'clean-exit', recreations: [] }).action, 'ignore', 'una salida limpia del renderer no es una caida');
});

t.check('decide: una promesa rechazada sin capturar solo se anota (no relanza)', () => {
  const wd = require(path.join(root, 'watchdog'));
  assert.strictEqual(wd.decide({ kind: 'rejection', state: wd.emptyState(), now: 0 }).action, 'log');
});

t.check('estado: sobrevive al reinicio en disco y un fichero roto vale como vacio', () => {
  const wd = require(path.join(root, 'watchdog'));
  const file = path.join(home, 'wd', 'watchdog.json');
  wd.writeState(file, { relaunches: [1, 2] });
  assert.deepStrictEqual(wd.readState(file), { relaunches: [1, 2] });
  fs.writeFileSync(file, '{roto');
  assert.deepStrictEqual(wd.readState(file), { relaunches: [] });
  assert.deepStrictEqual(wd.readState(path.join(home, 'wd', 'no-existe.json')), { relaunches: [] });
});

t.check('guardian: el script lee pid, marcador y exe del entorno (nada de rutas en el texto)', () => {
  const wd = require(path.join(root, 'watchdog'));
  const script = wd.guardianScript();
  for (const v of ['USAGIA_WD_PID', 'USAGIA_WD_MARKER', 'USAGIA_WD_EXE']) assert.ok(script.includes(`$env:${v}`), v);
  assert.match(script, /--relanzada/);
  assert.doesNotMatch(script, /[A-Z]:\\/);
});

/** Un runtime del watchdog con todo falso: devuelve el runtime y lo que hizo. */
function watchdogRuntime({ argv = [], platform = 'win32', packaged = true, now = 100 * MIN, state } = {}) {
  const wd = require(path.join(root, 'watchdog'));
  const dir = fs.mkdtempSync(path.join(home, 'wd-'));
  if (state) wd.writeState(path.join(dir, 'watchdog.json'), state);
  const did = { relaunch: [], exit: [], guardians: [], logs: [], reloads: 0, unrecoverable: [] };
  const rt = wd.createRuntime({
    userDataDir: dir,
    execPath: 'C:\\Program Files\\Usagia\\Usagia.exe',
    pid: 4242,
    argv: ['C:\\Program Files\\Usagia\\Usagia.exe', ...argv],
    platform,
    packaged,
    now: () => now,
    log: (line) => did.logs.push(line),
    spawnGuardian: (env) => did.guardians.push(env),
    relaunch: (args) => did.relaunch.push(args),
    exit: (code) => did.exit.push(code),
    onUnrecoverable: (name) => did.unrecoverable.push(name),
  });
  return { wd, rt, did, dir };
}

t.check('runtime: arranque normal crea el marcador, arma el guardian y reinicia la cuenta', () => {
  const { rt, did, dir, wd } = watchdogRuntime({ state: { relaunches: [100 * MIN - MIN] } });
  assert.deepStrictEqual(rt.start(), { armed: true, relaunched: false });
  assert.strictEqual(fs.readFileSync(path.join(dir, 'watchdog.running'), 'utf8').trim(), '4242');
  assert.strictEqual(did.guardians.length, 1);
  assert.strictEqual(did.guardians[0].USAGIA_WD_PID, '4242');
  assert.deepStrictEqual(wd.readState(path.join(dir, 'watchdog.json')).relaunches, [], 'arrancarla a mano es empezar de cero');
});

t.check('runtime: arranque tras un relanzamiento cuenta el intento y lo deja en crash.log', () => {
  const now = 100 * MIN;
  const { rt, did, dir, wd } = watchdogRuntime({ argv: ['--relanzada'], state: { relaunches: [now - MIN] } });
  assert.deepStrictEqual(rt.start(), { armed: true, relaunched: true });
  assert.strictEqual(wd.readState(path.join(dir, 'watchdog.json')).relaunches.length, 2);
  assert.ok(did.logs.some((l) => /relanzada/.test(l) && /2\/3/.test(l)), did.logs.join('\n'));
});

t.check('runtime: con el tope alcanzado NO arma el guardian (sin bucle) y lo dice', () => {
  const now = 100 * MIN;
  const { rt, did } = watchdogRuntime({ argv: ['--relanzada'], state: { relaunches: [now - MIN, now - 2 * MIN] } });
  assert.deepStrictEqual(rt.start(), { armed: false, relaunched: true });
  assert.strictEqual(did.guardians.length, 0);
  assert.ok(did.logs.some((l) => /tope/.test(l)), did.logs.join('\n'));
});

t.check('runtime: excepcion sin capturar -> quita el marcador, relanza con --relanzada y sale con 1', () => {
  const { rt, did, dir } = watchdogRuntime();
  rt.start();
  rt.onFatal(new Error('se rompio algo'));
  assert.ok(!fs.existsSync(path.join(dir, 'watchdog.running')), 'el guardian no relanza otra vez');
  assert.deepStrictEqual(did.relaunch, [['--relanzada']]);
  assert.deepStrictEqual(did.exit, [1]);
  assert.ok(did.logs.some((l) => /se rompio algo/.test(l) && /1\/3/.test(l)), did.logs.join('\n'));
});

t.check('runtime: un fallo de disco al arrancar no tira el arranque: guardian sin armar y anotado', () => {
  const wd = require(path.join(root, 'watchdog'));
  const did = { logs: [], guardians: 0 };
  const fsImpl = { ...fs, writeFileSync() { throw new Error('disco lleno'); }, mkdirSync() {} };
  const rt = wd.createRuntime({ userDataDir: path.join(home, 'wd-roto'), execPath: 'x', pid: 1, argv: ['x'], platform: 'win32', packaged: true, now: () => 0, log: (l) => did.logs.push(l), spawnGuardian: () => { did.guardians += 1; }, relaunch() {}, exit() {}, fsImpl });
  assert.deepStrictEqual(rt.start(), { armed: false, relaunched: false });
  assert.strictEqual(did.guardians, 0);
  assert.ok(did.logs.some((l) => /disco lleno/.test(l)), did.logs.join('\n'));
});
t.check('guardian: reenvia los argumentos originales (por el entorno, citados, sin inyeccion)', () => {
  const wd = require(path.join(root, 'watchdog'));
  const script = wd.guardianScript();
  assert.ok(script.includes('$env:USAGIA_WD_ARGS'), 'lee los argumentos del entorno');
  assert.match(script, /ConvertFrom-Json/);
  assert.match(script, /--relanzada/);
  assert.doesNotMatch(script, /--verbose/, 'ningun argumento va dentro del texto del script');
  const { rt, did } = watchdogRuntime({ argv: ['--verbose', '--dir=a b', '--relanzada'] });
  rt.start();
  assert.deepStrictEqual(JSON.parse(did.guardians[0].USAGIA_WD_ARGS), ['--verbose', '--dir=a b']);
});
t.check('runtime: cierre a proposito -> quita su marcador y no relanza nada', () => {
  const { rt, did, dir } = watchdogRuntime();
  rt.start();
  rt.onQuit();
  assert.ok(!fs.existsSync(path.join(dir, 'watchdog.running')));
  assert.deepStrictEqual(did.relaunch, []);
});

t.check('runtime: una segunda instancia (que nunca arranco el watchdog) no toca el marcador de la primera', () => {
  const primera = watchdogRuntime();
  primera.rt.start();
  const wd = primera.wd;
  const segunda = wd.createRuntime({ userDataDir: primera.dir, execPath: 'x', pid: 7, argv: ['x'], platform: 'win32', packaged: true, now: () => 0, log() {}, spawnGuardian() {}, relaunch() {}, exit() {} });
  segunda.onQuit();
  assert.ok(fs.existsSync(path.join(primera.dir, 'watchdog.running')));
});

t.check('runtime: el renderer del panel se cae -> recarga esa ventana; a la cuarta, relanza todo', () => {
  const { rt, did } = watchdogRuntime();
  rt.start();
  const win = { webContents: { reload: () => { did.reloads += 1; } }, isDestroyed: () => false };
  for (let i = 0; i < 3; i += 1) rt.onRendererGone('panel', { reason: 'crashed', exitCode: 5 }, win);
  assert.strictEqual(did.reloads, 3);
  assert.deepStrictEqual(did.relaunch, []);
  rt.onRendererGone('panel', { reason: 'crashed', exitCode: 5 }, win);
  assert.strictEqual(did.reloads, 3);
  assert.deepStrictEqual(did.relaunch, [['--relanzada']]);
  assert.ok(did.logs.some((l) => /panel/.test(l) && /recarga/.test(l) && /1\/3/.test(l)), did.logs.join('\n'));
});

t.check('runtime: renderer caido con recreaciones y relanzamientos agotados -> avisa (onUnrecoverable) y no sale (B-5)', () => {
  const { rt, did } = watchdogRuntime({ argv: ['--relanzada'], state: { relaunches: [100 * MIN - 3000, 100 * MIN - 2000, 100 * MIN - 1000] } });
  rt.start();
  const win = { webContents: { reload: () => { did.reloads += 1; } }, isDestroyed: () => false };
  for (let i = 0; i < 3; i += 1) rt.onRendererGone('panel', { reason: 'crashed', exitCode: 5 }, win);
  assert.deepStrictEqual(did.unrecoverable, [], 'mientras recarga no avisa');
  assert.strictEqual(rt.onRendererGone('panel', { reason: 'crashed', exitCode: 5 }, win), 'give-up');
  assert.deepStrictEqual(did.unrecoverable, ['panel']);
  assert.deepStrictEqual(did.relaunch, []);
  assert.deepStrictEqual(did.exit, []);
});

t.check('runtime: sin empaquetar (npm start) no hace nada: ahi manda scripts/run.js', () => {
  const { rt, did, dir } = watchdogRuntime({ packaged: false });
  assert.deepStrictEqual(rt.start(), { armed: false, relaunched: false });
  assert.ok(!fs.existsSync(path.join(dir, 'watchdog.running')));
  rt.onFatal(new Error('x'));
  assert.deepStrictEqual(did.relaunch, []);
});

t.check('runtime: fuera de Windows no hay guardian (solo los relanzamientos desde dentro)', () => {
  const { rt, did } = watchdogRuntime({ platform: 'linux' });
  assert.deepStrictEqual(rt.start(), { armed: false, relaunched: false });
  assert.strictEqual(did.guardians.length, 0);
  rt.onFatal(new Error('x'));
  assert.deepStrictEqual(did.relaunch, [['--relanzada']]);
});

t.check('guardian: se lanza oculto (wscript + VBS), suelto, con el script codificado y el entorno', () => {
  const wd = require(path.join(root, 'watchdog'));
  const dir = fs.mkdtempSync(path.join(home, 'wdg-'));
  const calls = [];
  const fakeSpawn = (file, args, options) => {
    calls.push({ file, args, options });
    return { unref() { calls[calls.length - 1].unref = true; } };
  };
  wd.spawnGuardianProcess({ USAGIA_WD_PID: '42', USAGIA_WD_MARKER: 'm', USAGIA_WD_EXE: 'e' }, { dir, spawnImpl: fakeSpawn });
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].file, 'wscript.exe');
  assert.strictEqual(calls[0].options.detached, true);
  assert.strictEqual(calls[0].options.env.USAGIA_WD_PID, '42');
  assert.ok(calls[0].unref, 'no retiene a la app');
  const vbs = fs.readFileSync(calls[0].args[0], 'utf16le');
  assert.match(vbs, /-EncodedCommand /);
  assert.match(vbs, /, 0, False/, 'ventana oculta y sin esperar');
  const encoded = /-EncodedCommand ([A-Za-z0-9+/=]+)/.exec(vbs)[1];
  assert.strictEqual(Buffer.from(encoded, 'base64').toString('utf16le'), wd.guardianScript());
});

t.section('log-file.appendCapped (AUD-06):');

t.check('anade lineas y, al pasar del tope, rota a <fichero>.1 (una sola copia)', () => {
  const logFile = require(path.join(root, 'log-file'));
  const file = path.join(home, 'rota', 'debug.log');
  for (let i = 0; i < 5; i += 1) logFile.appendCapped(file, `${'a'.repeat(30)}\n`, { maxBytes: 100 });
  assert.ok(fs.statSync(file).size <= 100, `mide ${fs.statSync(file).size}`);
  assert.ok(fs.existsSync(`${file}.1`));
  for (let i = 0; i < 10; i += 1) logFile.appendCapped(file, `${'b'.repeat(30)}\n`, { maxBytes: 100 });
  const files = fs.readdirSync(path.dirname(file)).sort();
  assert.deepStrictEqual(files, ['debug.log', 'debug.log.1'], 'nunca mas de dos ficheros');
  assert.strictEqual(logFile.DEFAULT_MAX_BYTES, 1024 * 1024);
});

/* ------------------------------------------------ iniciar con Windows (S6) */

t.section('iniciar con Windows (autostart.js, puro):');

/** Un `app` falso con el "registro" de arranque: guarda lo que se le pide y contesta con ello. */
function fakeLoginApp({ packaged = true, open = false } = {}) {
  const app = {
    isPackaged: packaged,
    gets: [],
    sets: [],
    open,
    getLoginItemSettings(opts) { app.gets.push(opts); return { openAtLogin: app.open }; },
    setLoginItemSettings(opts) { app.sets.push(opts); app.open = opts.openAtLogin; },
  };
  return app;
}

t.check('autostart: solo existe en Windows empaquetado (en desarrollo y en Linux queda no disponible, con motivo)', () => {
  assert.strictEqual(autostart.snapshot({ app: fakeLoginApp(), platform: 'win32', env: {} }).available, true);
  const dev = autostart.snapshot({ app: fakeLoginApp({ packaged: false }), platform: 'win32', env: {} });
  assert.strictEqual(dev.available, false);
  assert.ok(dev.reason.length > 0);
  const linux = autostart.snapshot({ app: fakeLoginApp(), platform: 'linux', env: {} });
  assert.strictEqual(linux.available, false);
  assert.ok(linux.reason.length > 0);
  assert.strictEqual(autostart.snapshot({ app: null, platform: 'win32', env: {} }).available, false, 'sin Electron (Node puro)');
});

t.check('autostart: no disponible nunca toca el registro, ni al leer ni al escribir', () => {
  const app = fakeLoginApp({ packaged: false });
  const snap = autostart.snapshot({ app, platform: 'win32', env: {} });
  assert.strictEqual(snap.enabled, false);
  assert.deepStrictEqual(autostart.apply({ app, platform: 'win32', env: {} }, true), { ok: false, changed: false, reason: snap.reason });
  assert.deepStrictEqual([app.gets.length, app.sets.length], [0, 0]);
});

t.check('autostart: activar y desactivar registran con la MISMA path y args que la lectura', () => {
  const app = fakeLoginApp();
  const ctx = { app, platform: 'win32', env: {} };
  assert.strictEqual(autostart.snapshot(ctx).enabled, false, 'desactivado de serie');
  assert.strictEqual(autostart.apply(ctx, true).ok, true);
  assert.strictEqual(autostart.snapshot(ctx).enabled, true, 'la fuente de verdad es el registro');
  assert.strictEqual(autostart.apply(ctx, false).ok, true);
  assert.strictEqual(autostart.snapshot(ctx).enabled, false);
  assert.deepStrictEqual(app.sets.map((s) => s.openAtLogin), [true, false]);
  for (const call of [...app.sets, ...app.gets]) {
    assert.strictEqual(call.path, process.execPath);
    assert.deepStrictEqual(call.args, autostart.ARGS);
  }
  assert.deepStrictEqual(autostart.ARGS, [], 'args fijos y sin datos del usuario');
});

t.check('autostart: no escribe si ya esta como se pide', () => {
  const app = fakeLoginApp({ open: true });
  const out = autostart.apply({ app, platform: 'win32', env: {} }, true);
  assert.deepStrictEqual([out.ok, out.changed, app.sets.length], [true, false, 0]);
});

t.check('autostart: el portable registra PORTABLE_EXECUTABLE_FILE, no process.execPath', () => {
  const app = fakeLoginApp();
  const env = { PORTABLE_EXECUTABLE_DIR: 'C:\\Tools', PORTABLE_EXECUTABLE_FILE: 'C:\\Tools\\Usagia-portable.exe' };
  autostart.apply({ app, platform: 'win32', env }, true);
  autostart.snapshot({ app, platform: 'win32', env });
  for (const call of [...app.sets, ...app.gets]) assert.strictEqual(call.path, 'C:\\Tools\\Usagia-portable.exe');
  // Portable sin la ruta del exe: no hay nada seguro que registrar.
  const sinFile = autostart.snapshot({ app: fakeLoginApp(), platform: 'win32', env: { PORTABLE_EXECUTABLE_DIR: 'C:\\Tools' } });
  assert.strictEqual(sinFile.available, false);
});

t.check('updates.isPortable: la deteccion del portable es una sola (la usa canAutoUpdate)', () => {
  const updates = require(path.join(root, 'updates'));
  assert.strictEqual(updates.isPortable({ PORTABLE_EXECUTABLE_DIR: 'C:\\x' }), true);
  assert.strictEqual(updates.isPortable({}), false);
});

t.check('settings: generalPatch ignora launchAtLogin (vive en el registro, no en config.json)', () => {
  assert.deepStrictEqual(settings.generalPatch({ launchAtLogin: true }), {});
  assert.strictEqual('launchAtLogin' in config.load(), false);
});
t.section('resumen completo (fullSummary, «Copiar resumen»):');

t.check('fullSummary: una linea por cuenta con lo que queda por ventana', () => {
  const text = summary.fullSummary([
    { instance: { label: 'Claude (cuenta)' }, result: { status: 'ok', metrics: [{ label: '5 h', value: '75 %', pct: 0.75 }, { label: 'semanal', value: '52 %', pct: 0.52 }] } },
    { instance: { label: 'Otra' }, result: { status: 'unconfigured' } },
    { instance: { label: 'Saldo' }, result: { status: 'ok', metrics: [{ label: 'saldo', value: '$5', pct: null }] } },
  ]);
  assert.deepStrictEqual(text.split('\n'), [
    'Claude (cuenta): 5 h 75 % usado · semanal 52 % usado',
    'Otra: sin credencial',
    'Saldo: saldo $5',
  ]);
});

t.check('fullSummary: no repite «usado» si el value ya lo trae (forma real de claude/minimax)', () => {
  const text = summary.fullSummary([
    { instance: { label: 'Claude' }, result: { status: 'ok', metrics: [
      { label: 'ventana 5 h', value: '70% usado', pct: 0.7 },
      { label: 'semanal', value: '61% usado', pct: 0.61 },
      { label: 'tokens 24 h', value: '265.7 M' },
    ] } },
    { instance: { label: 'Sin sufijo' }, result: { status: 'ok', metrics: [{ label: '5 h', value: '5 %', pct: 0.05 }] } },
    { instance: { label: 'Saldo' }, result: { status: 'ok', metrics: [{ label: 'saldo', value: '$5' }] } },
  ]);
  assert.deepStrictEqual(text.split('\n'), [
    'Claude: ventana 5 h 70% usado · semanal 61% usado · tokens 24 h 265.7 M',
    'Sin sufijo: 5 h 5 % usado',
    'Saldo: saldo $5',
  ]);
  assert.ok(!/usado usado/.test(text), text);
});

t.check('fullSummary: etiquetas con correo enmascaradas y todo redactado', () => {
  const text = summary.fullSummary([
    { instance: { label: 'carlos@ejemplo.com' }, result: { status: 'ok', metrics: [{ label: '5 h', value: '1 %', pct: 0.01 }] } },
    { instance: { label: 'K' }, result: { status: 'ok', headline: 'tok sk-ant-oat01-SecretoSecretoSecreto123' } },
  ]);
  assert.ok(!text.includes('carlos@'), text);
  assert.ok(text.includes('c***@ejemplo.com'), text);
  assert.ok(!text.includes('SecretoSecreto'), text);
});

t.check('fullSummary: sin cuentas, texto vacio', () => {
  assert.strictEqual(summary.fullSummary([]), '');
});
t.finish('OK: los modulos locales pasan', () => {
  t.restoreFetch();
  t.removeDir(home);
});
