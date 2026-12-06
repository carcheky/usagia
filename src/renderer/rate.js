'use strict';

// Ritmo de cuota en %/h. Funciones PURAS (sin DOM) para poder probarlas con
// Node: en el renderer se carga como script normal y se expone en
// `window.UsagiaRate`; en Node se importa con require().
//
//   %/h = (pct_ahora - pct_base) * 100 / horas entre las dos lecturas
//
// `pct` va como en las metricas de la tarjeta: fraccion 0..1.

(function (root) {
  // Por debajo de esto, "por hora" seria extrapolar un par de refrescos
  // seguidos: no se publica el ritmo.
  const MIN_RATE_MS = 2 * 60 * 1000;

  /**
   * @param {number} basePct   fraccion 0..1 en la lectura base
   * @param {number} nowPct    fraccion 0..1 ahora
   * @param {number} baseAt    ms epoch de la lectura base
   * @param {number} nowAt     ms epoch de la lectura actual
   * @returns {number|null} %/h, o null si no hay ritmo que ensenar (no hay
   *   subida, la ventana se reinicio, faltan datos o han pasado menos de 2 min)
   */
  function pctPerHour(basePct, nowPct, baseAt, nowAt) {
    if (typeof basePct !== 'number' || typeof nowPct !== 'number') return null;
    if (!Number.isFinite(basePct) || !Number.isFinite(nowPct)) return null;
    const elapsed = Number(nowAt) - Number(baseAt);
    if (!Number.isFinite(elapsed) || elapsed < MIN_RATE_MS) return null;
    const delta = (nowPct - basePct) * 100;
    if (!(delta > 0)) return null;
    return delta / (elapsed / 3600000);
  }

  /** "+10 %/h"; con un decimal por debajo de 10 ("+4.5 %/h"). '' si no se ve. */
  function formatPctPerHour(rate) {
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0.05) return '';
    if (rate < 9.95) return `+${rate.toFixed(1)} %/h`;
    return `+${Math.round(rate)} %/h`;
  }

  const api = { MIN_RATE_MS, pctPerHour, formatPctPerHour };
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  else root.UsagiaRate = api;
})(typeof window !== 'undefined' ? window : globalThis);
