'use strict';

// Exportar el historial (S5): CSV y JSON a partir de las muestras de
// history.js. Funciones puras. Solo salen los campos que el historial ya
// guarda (fecha, id de cuenta, ventana, % usado, y valor/unidad del saldo):
// nunca etiquetas ni correos.

const COLUMNS = ['t_iso', 'id', 'window', 'pct', 'value', 'unit'];

/** Filas ordenadas por fecha (estable) con las claves de salida. */
function normalize(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter((r) => r && Number.isFinite(r.t))
    .slice()
    .sort((a, b) => a.t - b.t)
    .map((r) => {
      const out = { t_iso: new Date(r.t).toISOString(), id: String(r.id), window: String(r.w) };
      if (Number.isFinite(r.pct)) out.pct = r.pct;
      if (Number.isFinite(r.v)) {
        out.value = r.v;
        if (typeof r.u === 'string' && r.u) out.unit = r.u;
      }
      return out;
    });
}

function csvField(value) {
  if (value === undefined || value === null) return '';
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV con cabecera `t_iso,id,window,pct,value,unit` y fin de linea `\n`. */
function toCsv(rows) {
  const lines = normalize(rows).map((r) => COLUMNS.map((c) => csvField(r[c])).join(','));
  return [COLUMNS.join(','), ...lines].join('\n') + '\n';
}

/** Array JSON de objetos (las claves ausentes no se escriben). */
function toJson(rows) {
  return JSON.stringify(normalize(rows), null, 2) + '\n';
}

module.exports = { toCsv, toJson, COLUMNS };
