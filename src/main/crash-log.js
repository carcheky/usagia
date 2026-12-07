'use strict';

/**
 * Rastro de un renderer caido (AUD-07 de docs/auditoria-2026-12-07.md).
 *
 * La app instalada NO tiene watchdog (`scripts/run.js` solo es el lanzador de
 * `npm start` y no se empaqueta). Relanzar o recargar sola seria una decision
 * de producto que nadie ha tomado: aqui solo se deja constancia, para que no
 * muera en silencio. El registro va a `<datos>/crash.log`, con tope.
 */

const path = require('path');
const config = require('./config');
const logFile = require('./log-file');

function crashLogPath() {
  return path.join(config.userDataDir(), 'crash.log');
}

/** Anota la caida del renderer de la ventana `name`. Nunca lanza. */
function record(name, details = {}) {
  const line = `${JSON.stringify({ timestamp: new Date().toISOString(), ventana: name, motivo: details.reason || '', codigo: details.exitCode ?? null })}\n`;
  try {
    console.error(`[usagia] el renderer de la ventana ${name} se ha caido: ${details.reason || '?'}`);
    logFile.appendCapped(crashLogPath(), line, { maxBytes: 256 * 1024 });
  } catch {
    /* un fallo al anotar no puede empeorar la caida */
  }
}

/** Engancha `render-process-gone` de una ventana: solo anota, no relanza. */
function watch(win, name) {
  if (!win || !win.webContents || typeof win.webContents.on !== 'function') return;
  win.webContents.on('render-process-gone', (_event, details) => record(name, details || {}));
}

module.exports = { watch, record, crashLogPath };
