'use strict';

// Pruebas de la logica PURA de scripts/release.js: como se clasifica un
// commit, que decide la version, como se numera la siguiente beta (cuatro
// digitos) y que entra en el changelog. Lo demas (git y la API de GitHub)
// no se toca aqui.
//
// Equivocarse aqui cuesta una release mal numerada o un changelog con ruido,
// y hasta ahora solo se comprobaba publicando. Node PURO (npm test).

const path = require('path');
const t = require('./test-lib');

const rel = require(path.join(__dirname, 'release.js'));
const { assert } = t;

const c = (asunto, cuerpo = '', sha = 'abcdef1234567890') => rel.clasificar(sha, asunto, cuerpo);

t.section('clasificar commits:');

t.check('tipo, ambito, texto y cambios incompatibles', () => {
  assert.deepStrictEqual(c('feat: nueva cosa'), { sha: 'abcdef1234567890', asunto: 'feat: nueva cosa', texto: 'nueva cosa', tipo: 'feat', rompe: false });
  assert.strictEqual(c('fix(android): arregla').texto, 'arregla');
  assert.strictEqual(c('fix(android): arregla').tipo, 'fix');
  assert.strictEqual(c('feat!: rompe').rompe, true);
  assert.strictEqual(c('refactor: x', 'BREAKING CHANGE: la config cambia').rompe, true);
  assert.strictEqual(c('  docs: con espacios  ').tipo, 'docs');
  // Un mensaje que no es convencional no tiene tipo (commitlint lo habria parado antes).
  const libre = c('Merge branch x');
  assert.strictEqual(libre.tipo, '');
  assert.strictEqual(libre.texto, 'Merge branch x');
});

t.check('solo feat, fix, perf y los incompatibles son publicables', () => {
  for (const asunto of ['feat: a', 'fix: b', 'perf: c', 'chore!: d']) {
    assert.strictEqual(rel.publicable(c(asunto)), true, asunto);
  }
  for (const asunto of ['ci: a', 'chore: b', 'docs: c', 'test: d', 'refactor: e', 'build: f', 'style: g', 'nada']) {
    assert.strictEqual(rel.publicable(c(asunto)), false, asunto);
  }
});

t.section('version base:');

t.check('sin estable previa la base es 1.0.0, pase lo que pase', () => {
  assert.strictEqual(rel.siguienteBase(null, [c('feat!: x')]), '1.0.0');
  assert.strictEqual(rel.siguienteBase(null, []), '1.0.0');
});

t.check('fix -> parche, feat -> menor, incompatible -> mayor (gana el mas alto)', () => {
  assert.strictEqual(rel.siguienteBase('1.2.3', [c('fix: a')]), '1.2.4');
  assert.strictEqual(rel.siguienteBase('1.2.3', [c('fix: a'), c('feat: b')]), '1.3.0');
  assert.strictEqual(rel.siguienteBase('1.2.3', [c('feat: b'), c('fix!: c')]), '2.0.0');
  assert.strictEqual(rel.siguienteBase('1.2.3', [c('perf: d')]), '1.2.4');
  // Sin commits publicables sigue saliendo un parche (quien decide no
  // publicar es main(), al ver la lista vacia).
  assert.strictEqual(rel.siguienteBase('1.2.3', []), '1.2.4');
});

t.check('la ultima estable es la MAYOR, no la ultima de la lista', () => {
  const releases = [
    { tag_name: 'v1.0.0-beta.0003' },
    { tag_name: 'v1.2.0' },
    { tag_name: 'v1.10.0' },
    { tag_name: 'v1.9.1' },
    { tag_name: 'v2.0.0-beta.0001' },
  ];
  assert.strictEqual(rel.ultimaEstableDe(releases), '1.10.0', 'orden numerico, no alfabetico');
  assert.strictEqual(rel.ultimaEstableDe([{ tag_name: 'v1.0.0-beta.0001' }]), null);
  assert.strictEqual(rel.ultimaEstableDe([]), null);
});

t.check('los borradores no cuentan como publicados', () => {
  const list = rel.sinBorradores([{ tag_name: 'a', draft: true }, { tag_name: 'b', draft: false }, { tag_name: 'c' }]);
  assert.deepStrictEqual(
    list.map((r) => r.tag_name),
    ['b', 'c']
  );
});

t.section('siguiente tag:');

t.check('en beta: la mayor beta de ESA base + 1, con cuatro digitos', () => {
  const releases = [
    { tag_name: 'v1.0.0-beta.0009' },
    { tag_name: 'v1.0.0-beta.0010' },
    { tag_name: 'v1.0.0-beta.0002' },
    { tag_name: 'v1.1.0-beta.0004' }, // otra base: no cuenta
  ];
  const { tag, anterior } = rel.siguienteTag('beta', '1.0.0', releases, null);
  assert.strictEqual(tag, 'v1.0.0-beta.0011');
  assert.strictEqual(anterior, 'v1.0.0-beta.0010');
});

t.check('en beta: la primera beta de una base nueva es la 0001 y compara con la estable', () => {
  const releases = [{ tag_name: 'v1.0.0' }, { tag_name: 'v1.0.0-beta.0012' }];
  const { tag, anterior } = rel.siguienteTag('beta', '1.1.0', releases, '1.0.0');
  assert.strictEqual(tag, 'v1.1.0-beta.0001');
  assert.strictEqual(anterior, 'v1.0.0');
  // Sin ninguna release, no hay anterior.
  assert.deepStrictEqual(rel.siguienteTag('beta', '1.0.0', [], null), { tag: 'v1.0.0-beta.0001', anterior: null });
});

t.check('en beta: una beta vieja sin relleno ("beta.6") se cuenta y se referencia por su tag REAL', () => {
  // Reconstruir "beta.0006" daria un tag que no existe y `git rev-parse`
  // tumbaria la publicacion.
  const releases = [{ tag_name: 'v1.0.0-beta.6' }, { tag_name: 'v1.0.0-beta.0004' }];
  const { tag, anterior } = rel.siguienteTag('beta', '1.0.0', releases, null);
  assert.strictEqual(tag, 'v1.0.0-beta.0007');
  assert.strictEqual(anterior, 'v1.0.0-beta.6');
});

t.check('en main: la estable, comparada con la estable anterior (nunca con una beta)', () => {
  const releases = [{ tag_name: 'v1.0.0' }, { tag_name: 'v1.0.1-beta.0003' }];
  assert.deepStrictEqual(rel.siguienteTag('main', '1.0.1', releases, '1.0.0'), { tag: 'v1.0.1', anterior: 'v1.0.0' });
  assert.deepStrictEqual(rel.siguienteTag('main', '1.0.0', [], null), { tag: 'v1.0.0', anterior: null });
});

t.check('mas de 9999 betas no rompe el formato (crece a cinco digitos)', () => {
  const { tag } = rel.siguienteTag('beta', '1.0.0', [{ tag_name: 'v1.0.0-beta.9999' }], null);
  assert.strictEqual(tag, 'v1.0.0-beta.10000');
});

t.section('changelog:');

t.check('agrupa por tipo, en orden, con enlace al commit, y enlaza la comparacion', () => {
  const commits = [
    c('fix: arregla la cosa', '', '1111111aaaaaaa'),
    c('feat: añade algo', '', '2222222bbbbbbb'),
    c('perf: va mas rapido', '', '3333333ccccccc'),
    c('feat!: cambia el formato', '', '4444444ddddddd'),
  ];
  const body = rel.notas(commits, 'v1.0.0-beta.0010', 'v1.0.0-beta.0011');
  const lines = body.split('\n');
  const headers = lines.filter((l) => l.startsWith('### '));
  assert.deepStrictEqual(headers, ['### Cambios incompatibles', '### Novedades', '### Correcciones', '### Rendimiento']);
  assert.ok(body.includes('* arregla la cosa ([1111111](https://github.com/'), body);
  assert.ok(body.includes('/commit/1111111aaaaaaa))'), body);
  // El incompatible NO se repite en Novedades.
  assert.strictEqual(body.split('cambia el formato').length, 2, body);
  assert.ok(body.includes('**Cambios completos**: https://github.com/'), body);
  assert.ok(body.includes('/compare/v1.0.0-beta.0010...v1.0.0-beta.0011'), body);
  assert.ok(body.endsWith('\n'));
});

t.check('sin release anterior no hay enlace de comparacion, y los grupos vacios no salen', () => {
  const body = rel.notas([c('fix: solo esto')], null, 'v1.0.0-beta.0001');
  assert.ok(!body.includes('Cambios completos'), body);
  assert.ok(!body.includes('### Novedades'), body);
  assert.ok(body.startsWith('### Correcciones'), body);
});

t.check('cmpVersion ordena numericamente', () => {
  assert.ok(rel.cmpVersion('1.10.0', '1.9.0') > 0);
  assert.ok(rel.cmpVersion('1.0.0', '1.0.1') < 0);
  assert.strictEqual(rel.cmpVersion('2.0.0', '2.0.0'), 0);
});

/* ------------------------------------------ pipeline (release.yml) */

t.section('pipeline (.github/workflows/release.yml):');

const fs = require('fs');
const os = require('os');
const WORKFLOWS = path.join(__dirname, '..', '.github', 'workflows');

/**
 * Lee un fichero de texto del repo con los saltos de linea normalizados a LF.
 * En local el fichero esta en LF y en el runner de Windows el checkout lo deja
 * en CRLF (core.autocrlf): una prueba no puede depender de eso. Ver AUD-10.
 */
function leerTexto(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

function leerWorkflow() {
  return leerTexto(path.join(WORKFLOWS, 'release.yml'));
}

const workflow = leerWorkflow();

/** El bloque de un job (desde `  <job>:` hasta el siguiente job). */
function job(name, texto = workflow) {
  const start = texto.indexOf(`\n  ${name}:`);
  assert.ok(start >= 0, `falta el job ${name}`);
  const rest = texto.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[a-z][\w-]*:\s*\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

/** Lo que AUD-10 exige del pipeline, sobre el texto que se le pase. */
function comprobarVerify(texto) {
  const verify = job('verify', texto);
  const pasos = [
    'run: node scripts/test.js',
    'electron-builder --win dir --publish never',
    'run: node scripts/check-fuses.js dist/win-unpacked/Usagia.exe',
    'Usagia.exe',
  ];
  let desde = 0;
  for (const paso of pasos) {
    const i = verify.indexOf(paso, desde);
    assert.ok(i >= 0, `verify: falta (o va fuera de orden) «${paso}»`);
    desde = i + paso.length;
  }
  assert.match(verify, /USAGIA_SMOKE_FILE/);
  assert.match(verify, /--smoke/);
  assert.match(texto, /release:\n(?:.*\n)*? {4}needs: verify/, 'la release espera a verify');
}

t.check('AUD-02: build-windows firma el manifiesto con el secreto y lo sube con la release', () => {
  const win = job('build-windows');
  const firma = win.indexOf('run: node scripts/sign-manifest.js');
  const subida = win.indexOf('run: node scripts/upload-assets.js');
  assert.ok(firma > 0, 'falta el paso que firma checksums.txt');
  assert.ok(firma < subida, 'se firma ANTES de subir');
  assert.match(win, /UPDATE_SIGNING_KEY: \$\{\{ secrets\.UPDATE_SIGNING_KEY \}\}/);
  assert.match(win, /RELEASE_ASSETS: '[^']*dist\/checksums\.txt dist\/checksums\.txt\.sig/);
});

t.check('AUD-11: cada accion va fijada por SHA completo, ninguna herramienta a @latest y sin credenciales persistidas', () => {
  const dir = WORKFLOWS;
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.yml'))) {
    const text = leerTexto(path.join(dir, name));
    for (const m of text.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) {
      assert.match(m[1], /^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/, `${name}: ${m[1]} no va fijada por SHA`);
    }
    assert.ok(!/@latest\b/.test(text), `${name}: hay algo a @latest`);
    const checkouts = text.split(/\n\s*- uses: /).filter((s) => s.startsWith('actions/checkout@'));
    for (const step of checkouts) {
      assert.match(step.split(/\n\s*- /)[0], /persist-credentials: false/, `${name}: un checkout guarda el token en .git/config`);
    }
  }
});

t.check('AUD-10: verify empaqueta, comprueba los fusibles y ARRANCA el binario empaquetado antes de publicar', () => {
  assert.ok(!workflow.includes('\r'), 'la lectura del workflow tiene que dejar los saltos en LF');
  comprobarVerify(workflow);
});

t.check('AUD-10 tambien con el workflow en CRLF (el checkout de Windows en CI)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usagia-workflow-'));
  try {
    const file = path.join(dir, 'release.yml');
    fs.writeFileSync(file, workflow.replace(/\n/g, '\r\n'), 'utf8');
    assert.match(fs.readFileSync(file, 'utf8'), /\r\n/, 'el fichero de prueba tiene que ir en CRLF');
    comprobarVerify(leerTexto(file));
  } finally {
    t.removeDir(dir);
  }
});

t.finish('OK: la logica de releases pasa');
