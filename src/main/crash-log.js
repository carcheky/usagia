'use strict';

/**
 * Rastro de las caidas (AUD-07 de docs/auditoria-2026-12-07.md): el renderer
 * de una ventana y lo que decide el watchdog (`watchdog.js`), con el motivo y
 * el numero de intento, para que la app no muera en silencio. El registro va
 * a `<datos>/crash.log`, con tope.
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

/** Anota una linea del watchdog (relanzamientos, recargas, topes). Nunca lanza. */
function note(text) {
  try {
    console.error(`[usagia] watchdog: ${text}`);
    logFile.appendCapped(crashLogPath(), `${JSON.stringify({ timestamp: new Date().toISOString(), watchdog: text })}\n`, {
      maxBytes: 256 * 1024,
    });
  } catch {
    /* un fallo al anotar no puede empeorar la caida */
  }
}

/** Quien decide que hacer con un renderer caido (el watchdog de main.js). */
let goneHandler = null;
function onGone(fn) {
  goneHandler = typeof fn === 'function' ? fn : null;
}

/**
 * Engancha `render-process-gone` de una ventana: lo anota y, si hay watchdog
 * (app instalada), le pasa la decision (recargar la ventana o relanzar).
 */
function watch(win, name) {
  if (!win || !win.webContents || typeof win.webContents.on !== 'function') return;
  win.webContents.on('render-process-gone', (_event, details) => {
    record(name, details || {});
    if (goneHandler) goneHandler(name, details || {}, win);
  });
}

module.exports = { watch, record, note, onGone, crashLogPath };
