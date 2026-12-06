'use strict';

/**
 * Trazas del panel (abrir y cerrar con clic, chincheta, arrastre, posicion
 * guardada o recolocada, ancla del icono) para diagnosticar lo que hace el
 * panel en la maquina del usuario.
 *
 * - Con el modo debug (`debug` en la configuracion) se anade una linea JSON a
 *   debug.log: `{"timestamp":..., "panel":"<evento>", ...detalles}`.
 * - Con `--verbose` se escribe tambien por consola.
 *
 * Sin Electron: las dependencias se inyectan (probado en scripts/test-local.js).
 *
 * @param {object} deps
 * @param {() => boolean} deps.isDebug modo debug activo
 * @param {() => boolean} deps.isVerbose se arranco con --verbose
 * @param {() => string} deps.logPath ruta de debug.log
 * @param {(file: string, text: string) => void} deps.append anade texto al fichero
 * @param {(line: string) => void} [deps.log] salida de consola
 * @param {() => number} [deps.now] reloj
 * @returns {(event: string, details?: object) => void}
 */
function createPanelTrace({ isDebug, isVerbose, logPath, append, log = console.log, now = Date.now }) {
  return function trace(event, details = {}) {
    try {
      const verbose = Boolean(isVerbose());
      const debug = Boolean(isDebug());
      if (!verbose && !debug) return;
      // El evento y la hora van al final: un detalle no puede pisarlos.
      const entry = { ...details, timestamp: new Date(now()).toISOString(), panel: String(event) };
      if (verbose) log(`[usagia] panel ${entry.panel} ${JSON.stringify(details)}`);
      if (debug) append(logPath(), JSON.stringify(entry) + '\n');
    } catch {
      // Una traza nunca debe romper el sondeo del puntero.
    }
  };
}

module.exports = { createPanelTrace };
