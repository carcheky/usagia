'use strict';

// Lanzador del ejecutable `claude` (Claude Code).
//
// Existe aparte, como `ps.js`, para poder sustituirlo en las pruebas sin
// lanzar ningun proceso real. Solo se usa para pedirle a Claude Code que
// renueve su token (`claude -p "/usage"`): la app no escribe nunca en
// ~/.claude/.credentials.json.

const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Una app de Electron lanzada desde el menu de inicio puede tener un PATH
// distinto al de la terminal.
const TIMEOUT_MS = 30 * 1000;

/** Ruta de la instalacion nativa (~/.local/bin/claude[.exe]). */
function nativePath() {
  return path.join(os.homedir(), '.local', 'bin', process.platform === 'win32' ? 'claude.exe' : 'claude');
}

function exec(file, args, timeout) {
  return new Promise((resolve) => {
    // stdout y stderr se ignoran: el hook `SessionEnd` del usuario puede
    // escribir en stderr y no nos afecta.
    cp.execFile(file, args, { timeout, windowsHide: true, encoding: 'utf8' }, (err) => {
      if (!err) return resolve({ ok: true });
      if (err.code === 'ENOENT') return resolve({ ok: false, reason: 'no-instalado' });
      if (err.killed || err.signal) return resolve({ ok: false, reason: 'tiempo' });
      resolve({ ok: false, reason: 'error' });
    });
  });
}

/**
 * Ejecuta `claude <args>`: primero por el PATH y, si no aparece, la
 * instalacion nativa de ~/.local/bin.
 *
 * @param {string[]} args
 * @param {number} [timeout] milisegundos (30 s por defecto)
 * @returns {Promise<{ok:true}|{ok:false, reason:'no-instalado'|'tiempo'|'error'}>}
 */
async function run(args, timeout = TIMEOUT_MS) {
  const viaPath = await exec('claude', args, timeout);
  if (viaPath.reason !== 'no-instalado') return viaPath;
  const native = nativePath();
  if (!fs.existsSync(native)) return viaPath;
  return exec(native, args, timeout);
}

module.exports = { run, TIMEOUT_MS };
