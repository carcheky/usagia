'use strict';

// Comprueba los fusibles de Electron de un binario YA EMPAQUETADO, leyendo el
// fichero (no lo ejecuta). Los fusibles van en una "wire" tras un centinela
// fijo: version (1 byte), longitud (1 byte) y un caracter por fusible ('0'
// apagado, '1' encendido). Ver https://www.electronjs.org/docs/latest/tutorial/fuses
//
// Lo usa el job `verify` (AUD-10 de docs/auditoria-2026-12-07.md): si un
// fusible no es el que pide `package.json` (`build.electronFuses`), falla.
//
// Uso: node scripts/check-fuses.js dist/win-unpacked/Usagia.exe

const fs = require('fs');
const path = require('path');

const SENTINEL = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX';

// Orden de la wire V1 (@electron/fuses, FuseV1Options).
const NAMES = [
  'RunAsNode',
  'EnableCookieEncryption',
  'EnableNodeOptionsEnvironmentVariable',
  'EnableNodeCliInspectArguments',
  'EnableEmbeddedAsarIntegrityValidation',
  'OnlyLoadAppFromAsar',
  'LoadBrowserProcessSpecificV8Snapshot',
  'GrantFileProtocolExtraPrivileges',
];

// Fusible -> clave de `build.electronFuses` en package.json.
const CONFIG_KEYS = {
  RunAsNode: 'runAsNode',
  EnableNodeOptionsEnvironmentVariable: 'enableNodeOptionsEnvironmentVariable',
  EnableNodeCliInspectArguments: 'enableNodeCliInspectArguments',
  EnableEmbeddedAsarIntegrityValidation: 'enableEmbeddedAsarIntegrityValidation',
  OnlyLoadAppFromAsar: 'onlyLoadAppFromAsar',
  GrantFileProtocolExtraPrivileges: 'grantFileProtocolExtraPrivileges',
};

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const EXPECTED = Object.fromEntries(
  Object.entries(CONFIG_KEYS).map(([name, key]) => [name, pkg.build.electronFuses[key]])
);

/** Los fusibles de un binario: {Nombre: true|false}. */
function readFuses(buffer) {
  const at = buffer.indexOf(Buffer.from(SENTINEL));
  if (at < 0) throw new Error('no se encuentra el centinela de los fusibles: ¿es un binario de Electron?');
  const start = at + SENTINEL.length;
  const length = buffer[start + 1];
  const wire = buffer.slice(start + 2, start + 2 + length).toString('latin1');
  const out = {};
  [...wire].forEach((c, i) => {
    out[NAMES[i] || `Fusible${i}`] = c === '1';
  });
  return out;
}

/** Diferencias con lo esperado (vacio = todo bien). */
function check(buffer, expected = EXPECTED) {
  const fuses = readFuses(buffer);
  const onOff = (v) => (v ? 'ON' : 'OFF');
  return Object.entries(expected)
    .filter(([name, want]) => fuses[name] !== want)
    .map(([name, want]) => `${name}: esperado ${onOff(want)}, hay ${onOff(fuses[name])}`);
}

module.exports = { SENTINEL, NAMES, CONFIG_KEYS, EXPECTED, readFuses, check };

if (require.main === module) {
  const file = process.argv[2];
  try {
    const buffer = fs.readFileSync(file);
    const fuses = readFuses(buffer);
    for (const [name, value] of Object.entries(fuses)) console.log(`  ${value ? 'ON ' : 'OFF'} ${name}`);
    const problems = check(buffer);
    if (problems.length) {
      console.error(`[check-fuses] ${file}:\n  ${problems.join('\n  ')}`);
      process.exit(1);
    }
    console.log(`[check-fuses] ${file}: los fusibles son los de package.json`);
  } catch (err) {
    console.error(`[check-fuses] ${err.message}`);
    process.exit(1);
  }
}
