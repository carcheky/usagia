'use strict';

// Avisos de umbral y de reposicion de cuota (S1). Modulo PURO: no conoce
// Electron ni el reloj del sistema; main.js le pasa las cuentas tras cada
// refresco y envia las notificaciones que devuelva.
//
// Reglas:
//  - La PRIMERA lectura de una cuenta solo guarda estado (arrancar con la
//    cuota baja no es una noticia).
//  - Un cambio de estado solo vale tras `confirmReadings` (2) lecturas
//    seguidas iguales: una lectura aislada rara no avisa.
//  - Histeresis: se entra en critico con lo que queda < THRESHOLDS.critical
//    (20 %) y no se sale hasta >= critical + 5 puntos (25 %).
//  - Enfriamiento: el mismo tipo de aviso de la misma cuenta no se repite
//    antes de `cooldownMs` (30 min).
//  - Solo cuentan las lecturas con `status === 'ok'`: providerTone() da
//    «critico» a un error, y un corte de red no es una cuota agotada. Con
//    cualquier otro estado se conserva el ultimo.
//  - Una cuenta que desaparece de la lista se olvida (al volver, o al
//    cambiar de id al guardar —`provider` -> `provider:slug`—, es una
//    primera lectura).
//  - Lo que es «critico» lo decide availability.js (providerTone): la
//    ventana de 5 h agotada con cuota larga no lo es; un saldo bajo, si.
//
// Los umbrales (S7) son los de `options.thresholds` (objeto o funcion que se
// lee en cada lectura: main.js pasa los de config.json) y, sin ellos, los de
// availability.THRESHOLDS: no se copian.

const availability = require('./availability');

const DEFAULTS = {
  cooldownMs: 30 * 60 * 1000,
  confirmReadings: 2,
  // Puntos por encima del umbral critico a partir de los que se «repone».
  hysteresis: 0.05,
};

/** Cuota que queda como texto: «12 %». */
const percent = (left) => `${Math.round(left * 100)} %`;

/**
 * @param {object} [options]
 * @param {() => number} [options.now] reloj (ms)
 * @param {{critical: number, warning: number}|(() => {critical: number, warning: number})} [options.thresholds]
 * @param {number} [options.cooldownMs]
 * @param {number} [options.confirmReadings]
 * @param {boolean|(() => boolean)} [options.enabled] por defecto true
 * @param {boolean|(() => boolean)} [options.warning] avisos amarillos; por defecto false
 */
function createAlerts(options = {}) {
  const now = options.now || Date.now;
  const thresholdsOf = () =>
    availability.resolveThresholds(typeof options.thresholds === 'function' ? options.thresholds() : options.thresholds);
  const cooldownMs = Number.isFinite(options.cooldownMs) ? options.cooldownMs : DEFAULTS.cooldownMs;
  const confirmReadings = Math.max(1, options.confirmReadings || DEFAULTS.confirmReadings);
  const flag = (value, fallback) => () => (typeof value === 'function' ? Boolean(value()) : value === undefined ? fallback : Boolean(value));
  const isEnabled = flag(options.enabled, true);
  const isWarningOn = flag(options.warning, false);
  const hysteresis = Number.isFinite(options.hysteresis) ? options.hysteresis : DEFAULTS.hysteresis;

  // id -> { stable, candidate, count }
  const states = new Map();
  // `${id}|${kind}` -> instante del ultimo aviso
  const lastAt = new Map();

  /** 'ok' | 'warning' | 'critical' de una lectura, o null si no cuenta. */
  function levelOf(result, previous, thresholds) {
    if (!result || result.status !== 'ok') return null;
    const tone = availability.providerTone(result, thresholds);
    const exitAt = thresholds.critical + hysteresis;
    const { left } = availability.providerState(result);
    if (tone === 'critical') return 'critical';
    // Histeresis: recien salido del critico, hasta el 25 % sigue contando.
    if (previous === 'critical' && left !== null && left < exitAt) return 'critical';
    if (tone === 'warning') return 'warning';
    return 'ok';
  }

  function message(kind, label, result, thresholds) {
    const { left } = availability.providerState(result);
    const quota = left === null ? '' : ` (queda ${percent(left)})`;
    if (kind === 'critical') {
      return {
        title: `${label}: cuota a punto de agotarse`,
        body: left === null ? 'El saldo es bajo: conviene recargar.' : `Queda poca cuota${quota}.`,
      };
    }
    if (kind === 'recovered') {
      return { title: `${label}: cuota repuesta`, body: left === null ? 'Ya hay saldo otra vez.' : `Ya hay cuota otra vez${quota}.` };
    }
    const limit = thresholds.warning === 0.5 ? 'la mitad' : `el ${percent(thresholds.warning)}`;
    return { title: `${label}: la cuota baja`, body: `Queda menos de ${limit}${quota}.` };
  }

  /** Que aviso (si alguno) corresponde a pasar de `from` a `to`. */
  function kindFor(from, to) {
    if (to === 'critical') return 'critical';
    if (from === 'critical') return 'recovered';
    if (to === 'warning') return 'warning';
    return null;
  }

  /**
   * @param {Array<{id: string, label: string, result: object}>} entries
   * @returns {Array<{id: string, kind: 'critical'|'recovered'|'warning', title: string, body: string}>}
   */
  function observe(entries) {
    const list = Array.isArray(entries) ? entries : [];
    const present = new Set(list.map((entry) => entry && entry.id));
    for (const id of [...states.keys()]) {
      if (!present.has(id)) {
        states.delete(id);
        for (const key of [...lastAt.keys()]) if (key.startsWith(`${id}|`)) lastAt.delete(key);
      }
    }

    const thresholds = thresholdsOf();
    const out = [];
    for (const entry of list) {
      if (!entry || entry.id === undefined || entry.id === null) continue;
      const prev = states.get(entry.id);
      const level = levelOf(entry.result, prev && prev.stable, thresholds);
      if (level === null) continue;

      if (!prev) {
        states.set(entry.id, { stable: level, candidate: null, count: 0 });
        continue;
      }
      if (level === prev.stable) {
        prev.candidate = null;
        prev.count = 0;
        continue;
      }
      if (level === prev.candidate) prev.count += 1;
      else {
        prev.candidate = level;
        prev.count = 1;
      }
      if (prev.count < confirmReadings) continue;

      const from = prev.stable;
      prev.stable = level;
      prev.candidate = null;
      prev.count = 0;

      const kind = kindFor(from, level);
      if (!kind || !isEnabled() || (kind === 'warning' && !isWarningOn())) continue;
      const key = `${entry.id}|${kind}`;
      const t = now();
      if (lastAt.has(key) && t - lastAt.get(key) < cooldownMs) continue;
      lastAt.set(key, t);
      out.push({ id: entry.id, kind, ...message(kind, entry.label || String(entry.id), entry.result, thresholds) });
    }
    return out;
  }

  return { observe };
}

module.exports = { createAlerts, DEFAULTS };
