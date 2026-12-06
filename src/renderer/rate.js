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

  // Relleno minimo con el que arranca la animacion de una barra (fraccion
  // 0..1). Por debajo, la barra parece vacia: el relleno de un 2 % son 1,7 px
  // sobre una pista casi transparente.
  const MIN_START_PCT = 0.1;

  /**
   * Donde arranca el relleno de una barra que se anima de `fromPct` a `toPct`.
   * Si venia casi vacia, arranca en un tramo visible (nunca por encima del
   * destino) para que la barra no parezca desaparecer mientras se llena.
   * @returns {number} fraccion 0..1
   */
  function startPct(fromPct, toPct) {
    if (typeof toPct !== 'number' || !Number.isFinite(toPct)) return 0;
    if (typeof fromPct !== 'number' || !Number.isFinite(fromPct)) return toPct;
    if (fromPct >= MIN_START_PCT || fromPct >= toPct) return fromPct;
    return Math.min(toPct, MIN_START_PCT);
  }

  const api = { MIN_RATE_MS, MIN_START_PCT, pctPerHour, formatPctPerHour, startPct };
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  else root.UsagiaRate = api;
})(typeof window !== 'undefined' ? window : globalThis);
