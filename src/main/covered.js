'use strict';

// ¿Esta el panel TAPADO por otra ventana? Electron no lo expone, y el panel
// es transparente, click-through y no enfocable, asi que tampoco vale
// preguntar que ventana hay en un punto. En Windows lo responde
// scripts/panel-covered.ps1 recorriendo el z-order desde arriba hasta el HWND
// del panel (ver la cabecera del script).
//
// Arrancar PowerShell y compilar su Add-Type cuesta ~0,5 s, demasiado para
// esperarlo en cada clic. Por eso el script corre como SERVIDOR (-Serve): se
// arranca al abrir el panel (`warm`), responde cada consulta en milisegundos
// y se para un rato despues de cerrarlo (`release`). Si se cierra la app, su
// stdin se cierra y el script sale solo.
//
// En macOS/Linux no hay detector: `check` responde `{ covered: null }` y el
// clic se queda en abrir/cerrar.

const { spawn } = require('child_process');
const scriptPath = require('./local/script-path');

const SCRIPT = scriptPath.script('panel-covered.ps1');

/** Tras cerrar el panel, el servidor se para a los IDLE_MS (por si se reabre enseguida). */
const IDLE_MS = 60000;

let proc = null;
let buffer = '';
let ready = null; // promesa que se resuelve con la linea {"ready":true}
let markReady = null;
let pending = []; // resolvers en orden de llegada (FIFO, una linea por consulta)
let idleTimer = null;

function supported() {
  return process.platform === 'win32';
}

function failAll(reason) {
  const list = pending;
  pending = [];
  for (const resolve of list) resolve({ ok: false, reason });
  if (markReady) markReady(false);
}

function onLine(line) {
  let data;
  try {
    data = JSON.parse(line);
  } catch {
    return;
  }
  if (data && data.ready === true) {
    if (markReady) markReady(true);
    markReady = null;
    return;
  }
  const resolve = pending.shift();
  if (resolve) resolve(data);
}

function start() {
  if (proc) return;
  buffer = '';
  ready = new Promise((resolve) => {
    markReady = resolve;
  });
  try {
    proc = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-Serve'],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }
    );
  } catch (err) {
    proc = null;
    failAll(`no arranca: ${err.message}`);
    return;
  }
  const child = proc;
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    let index = buffer.indexOf('\n');
    while (index >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (line) onLine(line);
      index = buffer.indexOf('\n');
    }
  });
  const gone = (reason) => {
    if (proc !== child) return;
    proc = null;
    failAll(reason);
  };
  child.on('error', (err) => gone(`error: ${err.message}`));
  child.on('exit', (code) => gone(`salio (${code})`));
  child.stdin.on('error', () => gone('stdin cerrado'));
}

/** Arranca el servidor (al abrir el panel), para que el primer clic ya no espere. */
function warm() {
  if (!supported()) return;
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  start();
}

/** El panel se ha cerrado: el servidor se para si no se reabre en IDLE_MS. */
function release() {
  if (!proc || idleTimer) return;
  idleTimer = setTimeout(() => {
    idleTimer = null;
    stop();
  }, IDLE_MS);
  if (idleTimer && typeof idleTimer.unref === 'function') idleTimer.unref();
}

/** Para el servidor ya (al salir de la app). */
function stop() {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  const child = proc;
  proc = null;
  failAll('parado');
  if (child) {
    try {
      child.stdin.end();
      child.kill();
    } catch {
      /* ya estaba muerto */
    }
  }
}

/** HWND (Buffer de getNativeWindowHandle) en decimal, o null. */
function hwndOf(handle) {
  if (!handle || typeof handle.length !== 'number') return null;
  if (handle.length >= 8 && typeof handle.readBigUInt64LE === 'function') return handle.readBigUInt64LE(0).toString();
  if (handle.length >= 4) return String(handle.readUInt32LE(0));
  return null;
}

/**
 * ¿Tapan otras ventanas el panel?
 * @param {Buffer} handle `win.getNativeWindowHandle()`
 * @returns {Promise<{covered: boolean|null, by?: string, fraction?: number, error?: string}>}
 *   `covered: null` = no se sabe (otra plataforma, fallo): el clic hace lo de siempre.
 */
async function check(handle) {
  if (!supported()) return { covered: null, error: 'sin detector en esta plataforma' };
  const hwnd = hwndOf(handle);
  if (!hwnd) return { covered: null, error: 'sin HWND' };
  start();
  if (!proc) return { covered: null, error: 'sin PowerShell' };
  const ok = await ready;
  if (!ok || !proc) return { covered: null, error: 'el detector no arranco' };
  const answer = new Promise((resolve) => pending.push(resolve));
  try {
    proc.stdin.write(`${hwnd}\n`);
  } catch (err) {
    return { covered: null, error: `no se pudo preguntar: ${err.message}` };
  }
  const data = await answer;
  if (!data || data.ok !== true || typeof data.covered !== 'boolean') {
    return { covered: null, error: (data && data.reason) || 'respuesta ilegible' };
  }
  return { covered: data.covered, by: data.by || '', fraction: data.fraction };
}

module.exports = { check, warm, release, stop, hwndOf, IDLE_MS, SCRIPT };
