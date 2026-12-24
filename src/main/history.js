'use strict';

// Historial local de consumo (S3). Modulo SIN Electron: recibe la carpeta de
// datos y un reloj, y main.js le pasa las cuentas tras cada refresco.
//
// Formato: JSONL en `history.jsonl`, una linea por muestra:
//   {t, id, w, pct}      cuota: t = epoch ms, id = instance.id de la cuenta,
//                        w = identificador estable de la ventana (`5h`,
//                        `weekly`...), pct = % USADO (0..100) ya normalizado.
//   {t, id, w:'balance', v, u}   saldo: valor y unidad en campos aparte.
// NUNCA se guarda la etiqueta de la cuenta, un correo ni el texto de reset
// (localizado): solo ids y numeros. Todo queda en el equipo del usuario.
//
// Reglas:
//  - Solo cuentan los resultados con `status === 'ok'`.
//  - Una muestra por cuenta+ventana cuando el valor cambia o han pasado
//    `intervalMs` (10 min) desde la ultima escrita: ~0,5 MB/dia con 12 metricas.
//  - Poda por fecha (`days`, 60 de serie) y tope duro de tamano (`maxBytes`,
//    5 MB): se quita lo mas antiguo. La poda reescribe el fichero con la
//    escritura atomica de config.json (`atomic-write.js`).
//  - Una linea corrupta se ignora al leer y desaparece en la siguiente poda.
//  - Si el disco falla la app NO se cae: se anota UNA vez en crash.log.

const fs = require('fs');
const path = require('path');
const logFile = require('./log-file');
const { writeFileAtomic } = require('./atomic-write');

const FILE_NAME = 'history.jsonl';
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULTS = {
  days: 60,
  maxBytes: 5 * 1024 * 1024,
  intervalMs: 10 * 60 * 1000,
};

/** Una linea ya parseada, o null si no es una muestra valida. */
function parseLine(line) {
  let raw;
  try {
    raw = JSON.parse(line);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!Number.isFinite(raw.t) || typeof raw.id !== 'string' || typeof raw.w !== 'string') return null;
  const sample = { t: raw.t, id: raw.id, w: raw.w };
  if (Number.isFinite(raw.pct)) sample.pct = raw.pct;
  else if (Number.isFinite(raw.v)) {
    sample.v = raw.v;
    if (typeof raw.u === 'string' && raw.u) sample.u = raw.u;
  } else return null;
  return sample;
}

/** `window` -> `kind` -> etiqueta en minusculas: lo que no cambia con la cuenta ni el idioma del reset. */
function windowId(metric) {
  if (typeof metric.window === 'string' && metric.window) return metric.window;
  if (typeof metric.kind === 'string' && metric.kind) return metric.kind;
  return String(metric.label || 'metrica').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'metrica';
}

/**
 * El identificador de ventana de cada metrica, alineado con `metrics`: `null`
 * en las que no se guardan (sin porcentaje ni saldo); un repetido lleva `#2`,
 * `#3`... Es la misma clave que usa `samplesOf`, y la que necesita la grafica
 * de la tarjeta (`spark.js`) para casar metrica y muestras. Funcion pura.
 */
function windowIds(metrics) {
  const used = new Set();
  const unique = (w) => {
    let name = w;
    for (let i = 2; used.has(name); i += 1) name = `${w}#${i}`;
    used.add(name);
    return name;
  };
  return (Array.isArray(metrics) ? metrics : []).map((metric) => {
    if (!metric || typeof metric !== 'object') return null;
    if (typeof metric.pct === 'number' && Number.isFinite(metric.pct)) return unique(windowId(metric));
    if (metric.kind === 'balance' && typeof metric.balance === 'number' && Number.isFinite(metric.balance)) return unique('balance');
    return null;
  });
}

/**
 * Las muestras de una lectura correcta: `{w, pct}` por cada metrica con
 * porcentaje y `{w:'balance', v, u}` para el saldo. Autonomia, tokens y
 * peticiones no se guardan. Funcion pura.
 */
function samplesOf(result) {
  const out = [];
  if (!result || result.status !== 'ok' || !Array.isArray(result.metrics)) return out;
  const ids = windowIds(result.metrics);
  result.metrics.forEach((metric, i) => {
    if (ids[i] === null) return;
    if (typeof metric.pct === 'number' && Number.isFinite(metric.pct)) {
      out.push({ w: ids[i], pct: Math.round(metric.pct * 1000) / 10 });
    } else {
      const sample = { w: ids[i], v: metric.balance };
      const unit = typeof metric.currency === 'string' && metric.currency ? metric.currency : (String(metric.value || '').match(/\b[A-Z]{3}\b/) || [''])[0];
      if (unit) sample.u = unit;
      out.push(sample);
    }
  });
  return out;
}

/**
 * @param {object} options
 * @param {string|(() => string)} options.dir carpeta de datos del usuario
 * @param {() => number} [options.now] reloj (ms)
 * @param {boolean|(() => boolean)} [options.enabled] por defecto true
 * @param {number|(() => number)} [options.days] dias de conservacion (60)
 * @param {number} [options.maxBytes] tope de tamano (5 MB)
 * @param {number} [options.intervalMs] separacion minima si el valor no cambia (10 min)
 * @param {object} [options.fsImpl] `fs` (falso en las pruebas)
 */
function createHistory(options = {}) {
  const fsImpl = options.fsImpl || fs;
  const now = options.now || (() => Date.now());
  const maxBytes = Number.isFinite(options.maxBytes) && options.maxBytes > 0 ? options.maxBytes : DEFAULTS.maxBytes;
  const intervalMs = Number.isFinite(options.intervalMs) && options.intervalMs >= 0 ? options.intervalMs : DEFAULTS.intervalMs;
  const get = (value, fallback) => (typeof value === 'function' ? value() : value === undefined ? fallback : value);
  const dir = () => String(get(options.dir, ''));
  const file = () => path.join(dir(), FILE_NAME);
  const isEnabled = () => get(options.enabled, true) !== false;
  const days = () => {
    const n = Number(get(options.days, DEFAULTS.days));
    return Number.isFinite(n) && n > 0 ? n : DEFAULTS.days;
  };

  // `${id}|${w}` -> { t, v } de la ultima muestra escrita.
  const last = new Map();
  const noted = new Set();

  /** Anota en crash.log (una vez por tipo de fallo) que el historial no pudo con el disco. Nunca lanza. */
  function note(kind, err) {
    if (noted.has(kind)) return;
    noted.add(kind);
    try {
      const msg = `historial: no se pudo ${kind} (${(err && err.message) || err})`;
      console.error(`[usagia] ${msg}`);
      logFile.appendCapped(path.join(dir(), 'crash.log'), JSON.stringify({ timestamp: new Date(now()).toISOString(), history: msg }) + '\n', { maxBytes: 256 * 1024 });
    } catch {
      /* anotar no puede empeorar el fallo */
    }
  }

  function readText() {
    try {
      return fsImpl.readFileSync(file(), 'utf8');
    } catch {
      return '';
    }
  }

  /** Cuantos bytes ocupa el fichero (0 si no existe). */
  function size() {
    try {
      return fsImpl.statSync(file()).size;
    } catch {
      return 0;
    }
  }

  /**
   * Las muestras guardadas, de mas antigua a mas nueva.
   * @param {{sinceMs?: number, id?: string, window?: string}} [filter]
   */
  function read(filter = {}) {
    const { sinceMs, id, window } = filter || {};
    const out = [];
    for (const line of readText().split('\n')) {
      if (!line.trim()) continue;
      const sample = parseLine(line);
      if (!sample) continue;
      if (Number.isFinite(sinceMs) && sample.t < sinceMs) continue;
      if (id !== undefined && sample.id !== id) continue;
      if (window !== undefined && sample.w !== window) continue;
      out.push(sample);
    }
    return out;
  }

  /**
   * Quita lo anterior a `days`, las lineas corruptas y, si aun pasa del tope,
   * lo mas antiguo hasta dejarlo en el 90 % de `maxBytes`. Reescribe solo si
   * hay algo que quitar.
   */
  function prune() {
    try {
      const text = readText();
      if (!text) return { kept: 0, removed: 0 };
      const lines = text.split('\n').filter((l) => l.trim());
      const cutoff = now() - days() * DAY_MS;
      let samples = lines.map(parseLine).filter(Boolean).filter((s) => s.t >= cutoff);
      let rows = samples.map((s) => JSON.stringify(s));
      let bytes = rows.reduce((sum, r) => sum + Buffer.byteLength(r, 'utf8') + 1, 0);
      if (bytes > maxBytes) {
        const target = Math.floor(maxBytes * 0.9);
        let from = 0;
        while (from < rows.length && bytes > target) {
          bytes -= Buffer.byteLength(rows[from], 'utf8') + 1;
          from += 1;
        }
        samples = samples.slice(from);
        rows = rows.slice(from);
      }
      const removed = lines.length - rows.length;
      if (removed === 0) return { kept: rows.length, removed: 0 };
      writeFileAtomic(file(), rows.length ? rows.join('\n') + '\n' : '', fsImpl);
      return { kept: rows.length, removed };
    } catch (err) {
      note('podar', err);
      return { kept: 0, removed: 0 };
    }
  }

  /**
   * Guarda lo que haya cambiado (o toque por tiempo) de las cuentas.
   * @param {Array<{id: string, result: object}>} entries (las demas claves se ignoran)
   * @returns {number} lineas escritas
   */
  function append(entries) {
    try {
      if (!isEnabled()) return 0;
      const t = now();
      const rows = [];
      const pending = new Map();
      for (const entry of Array.isArray(entries) ? entries : []) {
        if (!entry || entry.id === undefined || entry.id === null) continue;
        for (const sample of samplesOf(entry.result)) {
          const key = `${entry.id}|${sample.w}`;
          const value = sample.pct !== undefined ? sample.pct : sample.v;
          const prev = last.get(key);
          if (prev && prev.v === value && t - prev.t < intervalMs) continue;
          rows.push(JSON.stringify({ t, id: String(entry.id), ...sample }));
          pending.set(key, { t, v: value });
        }
      }
      if (!rows.length) return 0;
      fsImpl.mkdirSync(dir(), { recursive: true });
      fsImpl.appendFileSync(file(), rows.join('\n') + '\n', 'utf8');
      for (const [key, state] of pending) last.set(key, state);
      if (size() > maxBytes) prune();
      return rows.length;
    } catch (err) {
      note('guardar', err);
      return 0;
    }
  }

  /** Borra todo el historial (y un .tmp huerfano). @returns {boolean} si ya no queda nada */
  function clear() {
    try {
      fsImpl.rmSync(file(), { force: true });
      fsImpl.rmSync(`${file()}.tmp`, { force: true });
      last.clear();
      return true;
    } catch (err) {
      note('borrar', err);
      return false;
    }
  }

  return { append, read, prune, clear, size };
}

module.exports = { createHistory, samplesOf, windowIds, DEFAULTS, FILE_NAME };
