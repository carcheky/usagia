'use strict';

// Serie de la grafica de consumo de la tarjeta (S3b). Funciones PURAS, sin
// Electron ni disco: reciben las muestras que devuelve `history.read()`
// ({t, id, w, pct}) y las reducen a pocos puntos 0-100.
//
// Se agrupa por CAJON de tiempo (`hours / maxPoints`, 30 min con los valores
// por defecto) y de cada cajon se queda el ultimo valor; con menos de 3
// puntos no hay serie (una linea de dos puntos no dice nada).

const MIN_POINTS = 3;
const DEFAULT_HOURS = 24;
const DEFAULT_MAX_POINTS = 48;
const HOUR_MS = 60 * 60 * 1000;

function positive(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * @param {Array<{t: number, pct?: number}>} rows muestras de UNA cuenta y ventana
 * @param {{now: number, hours?: number, maxPoints?: number}} options
 * @returns {number[]|null} porcentajes USADOS 0-100 de mas antiguo a mas nuevo
 */
function sparkSeries(rows, options = {}) {
  if (!Array.isArray(rows)) return null;
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const hours = positive(options.hours, DEFAULT_HOURS);
  const maxPoints = Math.floor(positive(options.maxPoints, DEFAULT_MAX_POINTS));
  const span = hours * HOUR_MS;
  const start = now - span;
  const width = span / maxPoints;

  const valid = rows.filter(
    (r) => r && typeof r.t === 'number' && typeof r.pct === 'number' && Number.isFinite(r.t) && Number.isFinite(r.pct) && r.t >= start && r.t <= now
  );
  valid.sort((a, b) => a.t - b.t);

  const buckets = new Map();
  for (const r of valid) {
    const index = Math.min(maxPoints - 1, Math.floor((r.t - start) / width));
    buckets.set(index, Math.min(100, Math.max(0, r.pct)));
  }
  if (buckets.size < MIN_POINTS) return null;
  return [...buckets.keys()].sort((a, b) => a - b).map((k) => buckets.get(k));
}

/**
 * Las series de todas las cuentas y ventanas de una lectura del historial.
 * @returns {Map<string, number[]>} clave `${id}|${w}` (la del historial)
 */
function sparkMap(rows, options = {}) {
  const groups = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r.pct !== 'number') continue;
    const key = `${r.id}|${r.w}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const out = new Map();
  for (const [key, list] of groups) {
    const series = sparkSeries(list, options);
    if (series) out.set(key, series);
  }
  return out;
}

module.exports = { sparkSeries, sparkMap, MIN_POINTS };
