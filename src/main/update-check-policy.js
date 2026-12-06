'use strict';

// ¿Hay que comprobar actualizaciones ahora mismo, al mostrarse el panel? Solo
// en modo debug, y como mucho una vez por minuto: la API de GitHub limita las
// peticiones (60/h sin autenticar) y el ratón entra y sale del icono sin parar.
// Regla pura para poder probarla sin Electron (scripts/test-local.js).

/** Enfriamiento entre comprobaciones disparadas por el panel: 1 minuto. */
const INTERVALO_MINIMO_MS = 60 * 1000;

/**
 * @param {object} p
 * @param {boolean} p.debug ajuste `debug`
 * @param {boolean} p.updateCheck ajuste `updateCheck`
 * @param {number} p.ultimoChequeoMs epoch del último intento (0 = nunca)
 * @param {number} [p.ahoraMs] epoch actual
 * @param {number} [p.intervaloMinimoMs] enfriamiento
 * @returns {boolean}
 */
function debeComprobarActualizaciones({
  debug,
  updateCheck,
  ultimoChequeoMs,
  ahoraMs = Date.now(),
  intervaloMinimoMs = INTERVALO_MINIMO_MS,
} = {}) {
  if (!debug || !updateCheck) return false;
  const ultimo = Number(ultimoChequeoMs);
  if (!Number.isFinite(ultimo) || ultimo <= 0) return true;
  return ahoraMs - ultimo >= intervaloMinimoMs;
}

module.exports = { INTERVALO_MINIMO_MS, debeComprobarActualizaciones };