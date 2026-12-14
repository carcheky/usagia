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

// En Windows, npm i -g @anthropic-ai/claude-code instala claude.cmd, y
// execFile (sin shell) solo prueba .exe/.com: daba ENOENT y la app decia
// "no instalado". Se busca el .cmd en el PATH y se lanza con cmd.exe.
const SAFE_ARG = /^[\w\-./:=]+$/;

/** Ruta del primer claude.cmd del PATH (solo Windows), o null. */
function findCmdShim() {
  if (process.platform !== 'win32') return null;
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir.replace(/^"|"$/g, ''), 'claude.cmd');
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * Lanza un .cmd con cmd.exe. Los argumentos son literales de la app, pero se
 * rechaza cualquier cosa que cmd.exe pudiera interpretar (& | < > ^ % " espacios).
 */
function execCmd(cmdPath, args, timeout) {
  if (!args.every((a) => SAFE_ARG.test(String(a))) || /["%^&|<>]/.test(cmdPath)) {
    return Promise.resolve({ ok: false, reason: 'error' });
  }
  const line = `"${cmdPath}" ${args.join(' ')}`;
  return new Promise((resolve) => {
    cp.execFile(
      process.env.ComSpec || 'cmd.exe',
      ['/d', '/s', '/c', `"${line}"`],
      { timeout, windowsHide: true, windowsVerbatimArguments: true, encoding: 'utf8' },
      (err) => {
        if (!err) return resolve({ ok: true });
        if (err.code === 'ENOENT') return resolve({ ok: false, reason: 'no-instalado' });
        if (err.killed || err.signal) return resolve({ ok: false, reason: 'tiempo' });
        resolve({ ok: false, reason: 'error' });
      }
    );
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
  if (fs.existsSync(native)) return exec(native, args, timeout);
  const cmd = findCmdShim();
  if (cmd) return execCmd(cmd, args, timeout);
  return viaPath;
}

module.exports = { run, TIMEOUT_MS };
