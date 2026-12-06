'use strict';

// ¿Esta el panel TAPADO por otra ventana? Electron no lo expone, y el panel
// es transparente, click-through y no enfocable, asi que tampoco vale
// preguntar que ventana hay en un punto. En Windows lo responde
// scripts/panel-covered.ps1 recorriendo el z-order desde arriba hasta el HWND
// del panel (ver la cabecera del script).
//
// Una consulta = un PowerShell que responde y sale (~0,5 s, sobre todo el
// arranque y el Add-Type). Decision del usuario: NADA de un PowerShell vivo
// esperando consultas. Pasado el tope, el proceso se mata: no queda ninguno
// colgado. Si la app sale con una consulta en marcha, el script termina solo
// (no lee stdin ni espera nada).
//
// En macOS/Linux no hay detector: `check` responde `{ covered: null }` y el
// clic se queda en abrir/cerrar.

const childProcess = require('child_process');
const scriptPath = require('./local/script-path');
const { COVER_TIMEOUT_MS } = require('./panel-logic');

const SCRIPT = scriptPath.script('panel-covered.ps1');

function supported() {
  return process.platform === 'win32';
}

/** HWND (Buffer de getNativeWindowHandle) en decimal, o null. */
function hwndOf(handle) {
  if (!handle || typeof handle.length !== 'number') return null;
  if (handle.length >= 8 && typeof handle.readBigUInt64LE === 'function') return handle.readBigUInt64LE(0).toString();
  if (handle.length >= 4) return String(handle.readUInt32LE(0));
  return null;
}

/** La salida del script (una linea JSON) como resultado de `check`. */
function parse(stdout) {
  let data;
  try {
    data = JSON.parse(String(stdout || '').trim());
  } catch {
    return { covered: null, error: 'respuesta ilegible' };
  }
  if (!data || data.ok !== true || typeof data.covered !== 'boolean') {
    return { covered: null, error: (data && data.reason) || 'respuesta ilegible' };
  }
  return { covered: data.covered, by: data.by || '', fraction: data.fraction };
}

/**
 * ¿Tapan otras ventanas el panel? Lanza el script una vez y espera su JSON.
 * @param {Buffer} handle `win.getNativeWindowHandle()`
 * @param {{timeoutMs?: number}} [options] tope (COVER_TIMEOUT_MS); pasado, se mata el proceso
 * @returns {Promise<{covered: boolean|null, by?: string, fraction?: number, error?: string}>}
 *   `covered: null` = no se sabe (otra plataforma, fallo, tope): el clic cierra como siempre.
 */
function check(handle, { timeoutMs = COVER_TIMEOUT_MS } = {}) {
  if (!supported()) return Promise.resolve({ covered: null, error: 'sin detector en esta plataforma' });
  const hwnd = hwndOf(handle);
  if (!hwnd) return Promise.resolve({ covered: null, error: 'sin HWND' });

  return new Promise((resolve) => {
    let done = false;
    let child = null;
    let timer = null;
    const finish = (res) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      resolve(res);
    };
    try {
      child = childProcess.execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-Hwnd', hwnd],
        { windowsHide: true, encoding: 'utf8' },
        (err, stdout) => {
          if (err) finish({ covered: null, error: err.message || String(err) });
          else finish(parse(stdout));
        }
      );
    } catch (err) {
      finish({ covered: null, error: `no arranca: ${err.message}` });
      return;
    }
    // El script no lee nada: con stdin cerrado no hay nada que le haga esperar.
    try {
      if (child && child.stdin) child.stdin.end();
    } catch {
      /* da igual */
    }
    timer = setTimeout(() => {
      try {
        if (child) child.kill();
      } catch {
        /* ya habia salido */
      }
      finish({ covered: null, error: `sin respuesta a tiempo (${timeoutMs} ms)` });
    }, timeoutMs);
  });
}

module.exports = { check, hwndOf, SCRIPT };
