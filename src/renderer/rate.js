'use strict';

// Ritmo de cuota en %/h (y el formato de la cuenta atras). Funciones PURAS (sin DOM) para poder probarlas con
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

  // Destaque de un dato que se anima: primero DESTELLA (el numero sigue en su
  // valor viejo y la barra quieta) para llevar los ojos al sitio, y solo
  // despues empieza a moverse. La animacion dura el doble que antes (1,8 s).
  const FLASH_MS = 700;
  const ANIM_MS = 3600;

  /**
   * Cuando destella, cuando arranca y cuanto dura la animacion de un dato.
   * @param {{changed?: boolean, reducedMotion?: boolean}} opts
   * @returns {{flash: boolean, animate: boolean, flashMs: number, startMs: number, durationMs: number, totalMs: number}}
   *   `startMs` es el retraso hasta que arranca el movimiento; `totalMs` es
   *   cuando se quita toda marca. Sin cambio, o con movimiento reducido, no
   *   hay destello ni animacion (el valor final se pinta directo).
   */
  function animationPlan(opts) {
    const changed = Boolean(opts && opts.changed);
    const reduced = Boolean(opts && opts.reducedMotion);
    if (!changed || reduced) {
      return { flash: false, animate: false, flashMs: 0, startMs: 0, durationMs: 0, totalMs: 0 };
    }
    return {
      flash: true,
      animate: true,
      flashMs: FLASH_MS,
      startMs: FLASH_MS,
      durationMs: ANIM_MS,
      totalMs: FLASH_MS + ANIM_MS,
    };
  }

  /**
   * Cuenta atras de la cabecera: "en 25 s", "en 1 min 05 s" (segundos con dos
   * cifras tras los minutos, para que el ancho no baile). Redondea hacia
   * arriba y nunca baja de 0. '' si no hay un numero.
   * @param {number} ms lo que falta
   */
  function formatCountdown(ms) {
    if (!Number.isFinite(ms)) return '';
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    if (seconds < 60) return `en ${seconds} s`;
    return `en ${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s`;
  }

  const api = {
    formatCountdown,
    MIN_RATE_MS,
    MIN_START_PCT,
    FLASH_MS,
    ANIM_MS,
    pctPerHour,
    formatPctPerHour,
    startPct,
    animationPlan,
  };
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  else root.UsagiaRate = api;
})(typeof window !== 'undefined' ? window : globalThis);
