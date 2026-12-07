'use strict';

// Ejecución de scripts de PowerShell.
// Se prefiere PowerShell 7 (pwsh): es el unico que trae AesGcm, necesario para
// descifrar la cache de credenciales de Claude Desktop.

const { execFile } = require('child_process');

const PWSH = process.platform === 'win32' ? ['pwsh.exe', 'pwsh'] : ['pwsh'];
const CANDIDATES = process.platform === 'win32' ? [...PWSH, 'powershell.exe'] : PWSH;

/** Lo que se dice cuando no hay ningun PowerShell que sirva (AUD-13). */
const MISSING = 'no se encontró PowerShell 7 (pwsh): instálalo para leer la sesión de Claude Desktop';

function exec(script, args, exe, timeout) {
  return new Promise((resolve) => {
    execFile(
      exe,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...args],
      { timeout, windowsHide: true, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          resolve({ ok: false, stdout: '', stderr: String(stderr || err.message), missing: err.code === 'ENOENT' });
          return;
        }
        resolve({ ok: true, stdout: String(stdout), stderr: String(stderr || '') });
      }
    );
  });
}

/**
 * Ejecuta un script .ps1 con el primer shell disponible.
 *
 * Un shell que no existe (`ENOENT`) no corta la busqueda: se prueba el
 * siguiente. Antes, el mensaje de Node ("spawn pwsh.exe ENOENT") no casaba con
 * el patron de "no encontrado" y nunca se probaba otro (AUD-13).
 *
 * @param {{pwshOnly?: boolean}} [opts] `pwshOnly`: el script necesita
 *   PowerShell 7 (no tiene sentido caer a Windows PowerShell 5.1)
 * @returns {Promise<{ok:boolean, stdout:string, stderr:string}>}
 */
async function runScript(script, args = [], timeout = 45000, opts = {}) {
  const candidates = opts.pwshOnly ? PWSH : CANDIDATES;
  let last = { ok: false, stdout: '', stderr: MISSING };
  for (const exe of candidates) {
    const result = await exec(script, args, exe, timeout);
    if (result.ok) return result;
    if (result.missing) continue;
    last = result;
    // Si el script existe pero falla, no tiene sentido probar otro shell.
    if (!/no se encuentra|not recognized|not found/i.test(result.stderr)) break;
  }
  const { missing: _missing, ...rest } = last;
  return rest;
}

module.exports = { runScript, MISSING };
