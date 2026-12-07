'use strict';

// Comprobaciones del PAQUETE (lo que se acaba publicando).
//
// LECCION: los scripts de PowerShell que la app ejecuta en tiempo de
// ejecucion (find-tray-icon.ps1, cred-read.ps1, get-claude-usage.ps1) TIENEN
// que ir en el paquete y TIENEN que estar desempaquetados. Sin eso, en la app
// instalada:
//   - la tarjeta NUNCA salia al pasar el raton (sin find-tray-icon.ps1 no se
//     localiza el icono de la bandeja),
//   - Antigravity decia "sin credencial" (sin cred-read.ps1),
//   - Claude solo enseñaba las transcripciones locales (sin
//     get-claude-usage.ps1).
// Y el exe portable de la beta.2 seguia pareciendo funcionar: por eso esto
// se comprueba automaticamente en el job `verify` del pipeline.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const repo = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
const build = pkg.build || {};

let failures = 0;

function check(name, fn) {
  try {
    fn();
    console.log(`  OK   ${name}`);
  } catch (err) {
    failures += 1;
    console.log(`  FALLO ${name}: ${err.message}`);
  }
}

console.log('paquete:');

// 1) Los scripts de PowerShell tienen que viajar en el paquete.
check('los scripts se incluyen en el paquete', () => {
  const files = build.files || [];
  assert.ok(
    files.some((pattern) => pattern.replace(/\\/g, '/').startsWith('scripts/')),
    `build.files no incluye la carpeta scripts/: ${JSON.stringify(files)}`
  );
});

// 2) Y tienen que estar DESEMPAQUETADOS: dentro de app.asar son un archivo
//    virtual y PowerShell no puede ejecutarlos.
check('los scripts se desempaquetan del asar', () => {
  const unpack = build.asarUnpack || [];
  assert.ok(
    unpack.some((pattern) => pattern.replace(/\\/g, '/').startsWith('scripts/')),
    `build.asarUnpack no incluye la carpeta scripts/: ${JSON.stringify(unpack)}`
  );
});

// 2-bis) En el instalador solo viajan los scripts que la app EJECUTA (los
// .ps1). Los guiones de prueba y de publicacion no hacen falta ahi y solo
// engordan el paquete.
check('el instalador no lleva los guiones de prueba', () => {
  const files = (build.files || []).map((p) => p.replace(/\\/g, '/'));
  const bringsAll = files.some((p) => p === 'scripts/**/*' || p === 'scripts/*');
  assert.ok(!bringsAll, `build.files incluye todos los scripts: ${JSON.stringify(files)}`);
});

// 3) Todo script que el codigo ejecuta tiene que existir de verdad.
check('los scripts que ejecuta el codigo existen', () => {
  const src = path.join(repo, 'src');
  const referenced = new Set();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) {
        const code = fs.readFileSync(full, 'utf8');
        const re = /script\(\s*'([^']+)'\s*\)/g;
        let m = re.exec(code);
        while (m) {
          referenced.add(m[1]);
          m = re.exec(code);
        }
      }
    }
  };
  walk(src);
  assert.ok(referenced.size > 0, 'no se ha encontrado ningun script referenciado');
  for (const name of referenced) {
    const file = path.join(repo, 'scripts', name);
    assert.ok(fs.existsSync(file), `falta scripts/${name}`);
  }
  console.log(`       (${referenced.size} scripts referenciados)`);
});

// 3-bis) El detector de «panel tapado» (clic en el icono): si no viaja
// desempaquetado, el clic nunca sube un panel tapado (cae siempre a cerrar).
check('panel-covered.ps1 viaja en el paquete y desempaquetado', () => {
  const name = 'scripts/panel-covered.ps1';
  assert.ok(fs.existsSync(path.join(repo, name)), `falta ${name}`);
  const code = fs.readFileSync(path.join(repo, 'src', 'main', 'covered.js'), 'utf8');
  assert.ok(/script\(\s*'panel-covered\.ps1'\s*\)/.test(code), 'covered.js no lo ejecuta con script-path');
  const glob = (pattern) =>
    new RegExp(`^${pattern.replace(/\\/g, '/').replace(/[.+^${}()|[\]]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*')}$`);
  const matches = (list) => (list || []).some((pattern) => glob(pattern).test(name));
  assert.ok(matches(build.files), `build.files no lo incluye: ${JSON.stringify(build.files)}`);
  assert.ok(matches(build.asarUnpack), `build.asarUnpack no lo desempaqueta: ${JSON.stringify(build.asarUnpack)}`);
});

// 4) El renderer (tarjeta y configuracion) tiene que estar en el paquete.
check('el renderer se incluye en el paquete', () => {
  const files = build.files || [];
  assert.ok(
    files.some((pattern) => pattern.replace(/\\/g, '/').startsWith('src/')),
    `build.files no incluye src/: ${JSON.stringify(files)}`
  );
  for (const name of ['card.html', 'card.css', 'card.js', 'settings.html', 'settings.css', 'settings.js']) {
    assert.ok(fs.existsSync(path.join(repo, 'src', 'renderer', name)), `falta src/renderer/${name}`);
  }
});

// 5) El nombre del instalador de Windows tiene que ser compatible con el actualizador.
check('el instalador NSIS tiene un nombre compatible con el actualizador de versiones previas', () => {
  const nsisName = (build.nsis && build.nsis.artifactName) || '';
  assert.ok(
    nsisName.includes('${productName}-Setup') && nsisName.includes('${os}'),
    `nsis.artifactName debe conservar el formato compatible: ${nsisName}`
  );
});

// AUD-12: solo viajan los .ps1 que el codigo ejecuta de verdad (los que se
// piden con scriptPath.script('...')). Los demas son herramientas de
// desarrollo; uno de ellos lee credenciales y no pinta nada en el instalador.
check('el paquete lleva exactamente los .ps1 que usa src/ (ni uno mas)', () => {
  const src = path.join(repo, 'src');
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const used = new Set();
  for (const file of walk(src).filter((f) => f.endsWith('.js'))) {
    for (const m of fs.readFileSync(file, 'utf8').matchAll(/script\('([\w.-]+\.ps1)'\)/g)) used.add(`scripts/${m[1]}`);
  }
  const all = fs.readdirSync(path.join(repo, 'scripts')).filter((n) => n.endsWith('.ps1')).map((n) => `scripts/${n}`);
  const matches = (patterns, file) =>
    patterns.some((p) => new RegExp(`^${p.replace(/\\/g, '/').replace(/[.+^${}()|[\]]/g, '\\$&').replace(/\*/g, '[^/]*')}$`).test(file));
  const shipped = all.filter((f) => matches(build.files || [], f)).sort();
  const unpacked = all.filter((f) => matches(build.asarUnpack || [], f)).sort();
  assert.deepStrictEqual(shipped, [...used].sort(), 'build.files');
  assert.deepStrictEqual(unpacked, [...used].sort(), 'build.asarUnpack');
});

console.log('fusibles de Electron (AUD-10 de docs/auditoria-2026-12-07.md):');

// La app no usa `fork` ni `utilityProcess` ni `file://` (sirve el renderer
// por app://), asi que estos se pueden apagar sin romper nada. La integridad
// del asar queda pendiente: sin arrancar el binario no se puede comprobar
// que siga abriendo (ver el informe).
check('los fusibles peligrosos van apagados y la app solo carga desde app.asar', () => {
  assert.deepStrictEqual(
    {
      runAsNode: build.electronFuses?.runAsNode,
      enableNodeOptionsEnvironmentVariable: build.electronFuses?.enableNodeOptionsEnvironmentVariable,
      enableNodeCliInspectArguments: build.electronFuses?.enableNodeCliInspectArguments,
      onlyLoadAppFromAsar: build.electronFuses?.onlyLoadAppFromAsar,
      grantFileProtocolExtraPrivileges: build.electronFuses?.grantFileProtocolExtraPrivileges,
    },
    {
      runAsNode: false,
      enableNodeOptionsEnvironmentVariable: false,
      enableNodeCliInspectArguments: false,
      onlyLoadAppFromAsar: true,
      grantFileProtocolExtraPrivileges: false,
    }
  );
});

check('ningun codigo de la app depende de RunAsNode (fork/utilityProcess/ELECTRON_RUN_AS_NODE)', () => {
  const src = path.join(repo, 'src');
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const file of walk(src).filter((f) => f.endsWith('.js'))) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(!/\.fork\(|utilityProcess|ELECTRON_RUN_AS_NODE|loadFile\(|['"`]file:\/\//.test(text), path.relative(repo, file));
  }
});

check('AUD-10: la integridad del asar embebida va activada (el humo de CI comprueba que arranca)', () => {
  assert.strictEqual(build.electronFuses?.enableEmbeddedAsarIntegrityValidation, true);
});

check('check-fuses.js lee el centinela y falla si un fusible no es el esperado', () => {
  const fuses = require(path.join(__dirname, 'check-fuses'));
  // Un binario de mentira: basura, centinela, version 1, 8 fusibles.
  const wire = (s) => Buffer.concat([Buffer.from('basura'), Buffer.from(fuses.SENTINEL), Buffer.from([1, s.length]), Buffer.from(s)]);
  const bueno = wire('00001100');
  assert.deepStrictEqual(fuses.readFuses(bueno).RunAsNode, false);
  assert.deepStrictEqual(fuses.readFuses(bueno).EnableEmbeddedAsarIntegrityValidation, true);
  assert.deepStrictEqual(fuses.check(bueno, fuses.EXPECTED), []);
  assert.deepStrictEqual(fuses.check(wire('00001000'), fuses.EXPECTED), ['OnlyLoadAppFromAsar: esperado ON, hay OFF']);
  assert.deepStrictEqual(fuses.check(wire('10001100'), fuses.EXPECTED), ['RunAsNode: esperado OFF, hay ON']);
  assert.throws(() => fuses.readFuses(Buffer.from('sin centinela')), /centinela/);
  // Lo que se espera es lo que pide package.json.
  for (const [name, key] of Object.entries(fuses.CONFIG_KEYS)) {
    assert.strictEqual(fuses.EXPECTED[name], build.electronFuses[key], name);
  }
});

console.log('dependencias (AUD-09 de docs/auditoria-2026-12-07.md):');

/** [mayor, menor, parche] de una version x.y.z. */
const triple = (v) => String(v).replace(/^[^\d]*/, '').split('.').map((n) => parseInt(n, 10));
const atLeast = (v, min) => {
  const a = triple(v);
  const b = triple(min);
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] > b[i];
  return true;
};

// Electron solo parchea el ultimo *minor* de cada rama: la 45.3.x se quedo sin
// los backports de Chromium y V8 de la 45.6.1 (2026-12-03). Subir este suelo
// cuando salga otro parche.
check('Electron no se queda por debajo del ultimo parche conocido de la rama 45 (45.6.1)', () => {
  const lock = JSON.parse(fs.readFileSync(path.join(repo, 'package-lock.json'), 'utf8'));
  const installed = lock.packages['node_modules/electron'].version;
  assert.ok(atLeast(installed, '45.6.1'), `package-lock.json fija Electron ${installed}`);
  assert.ok(atLeast(pkg.devDependencies.electron, '45.6.1'), `package.json pide ${pkg.devDependencies.electron}`);
});

check('Dependabot propone los parches de npm y de las acciones, contra beta', () => {
  const file = path.join(repo, '.github', 'dependabot.yml');
  assert.ok(fs.existsSync(file), 'falta .github/dependabot.yml');
  const text = fs.readFileSync(file, 'utf8');
  for (const eco of ['npm', 'github-actions']) assert.match(text, new RegExp(`package-ecosystem: "?${eco}"?`));
  assert.ok((text.match(/target-branch: "?beta"?/g) || []).length >= 2, 'los PR van a beta, nunca a main');
});

console.log(failures ? `\nFALLO: ${failures} comprobacion(es) fallida(s)` : '\nOK: el paquete esta bien');
process.exit(failures ? 1 : 0);
