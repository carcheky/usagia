'use strict';

// ¿Los datos de la tarjeta son viejos? Al abrirla (ratón o clic) se refresca
// si el último refresco tiene más de un minuto. Es una regla pura para poder
// probarla sin Electron (scripts/test-local.js).

/** Umbral: un minuto. "Más de un minuto" es `>`, no `>=`. */
const STALE_MS = 60 * 1000;

/**
 * @param {number} updatedAt milisegundos epoch del último refresco (0 = nunca)
 * @param {number} [now] milisegundos epoch actuales
 * @param {number} [maxAgeMs] umbral, por si algún día hace falta otro
 * @returns {boolean} true si toca volver a consultar los proveedores
 */
function isStale(updatedAt, now = Date.now(), maxAgeMs = STALE_MS) {
  const at = Number(updatedAt);
  // Sin datos (0, null, NaN) siempre toca refrescar. La tarjeta recién
  // arrancada puede abrirse antes que el primer collect().
  if (!Number.isFinite(at) || at <= 0) return true;
  return now - at > maxAgeMs;
}

module.exports = { STALE_MS, isStale };
