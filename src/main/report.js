'use strict';

/**
 * Informe de errores para pegar en una incidencia (S11).
 *
 * Modulo puro (sin Electron ni disco). Nunca recibe la configuracion ni las
 * credenciales: solo version, plataforma, colas de los registros y, por
 * cuenta, etiqueta, proveedor, estado y el ultimo error/nota. Aun asi
 * `redact` se aplica al informe ENTERO: `fetchJson` devuelve
 * `data.error.message` tal cual lo manda el servidor y los registros pueden
 * llevar cualquier cosa.
 */

const MARK = '[redactado]';
const TAIL_LINES = 40;

// Orden: lo especifico antes que lo general. Cada regla deja el texto de alrededor.
const RULES = [
  // Cabeceras: se redacta el valor (con su esquema, si lo lleva).
  [/\b(x-dsh-auth-token|authorization)(["']?\s*[:=]\s*)(?:(?:basic|bearer|token)\s+)?[^\s"',;]+/gi, `$1$2${MARK}`],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, `Bearer ${MARK}`],
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, MARK],
  [/\benc:v1:[A-Za-z0-9+/=_-]+/g, MARK],
  [/\bsk-(?:ant-(?:oat|api)\d*-|cp-)?[A-Za-z0-9_-]{8,}/g, MARK],
  [/\bya29\.[A-Za-z0-9._-]+/g, MARK],
  [/\bgh[opsur]_[A-Za-z0-9_]{10,}/g, MARK],
  // Rutas con el nombre de usuario.
  [/([A-Za-z]:[\\/]Users[\\/])[^\\/\s"']+/gi, '$1<usuario>'],
  [/(\/(?:home|Users)\/)[^/\s"']+/g, '$1<usuario>'],
];

/** Quita credenciales y el nombre de usuario de cualquier texto. */
function redact(text) {
  if (text === undefined || text === null) return '';
  let out = String(text);
  for (const [re, to] of RULES) out = out.replace(re, to);
  return out;
}

/** a***@dominio si la etiqueta parece un correo. */
function maskLabel(label) {
  const s = String(label ?? '');
  return s.replace(/([^\s@])[^\s@]*@([^\s@]+\.[^\s@]+)/g, '$1***@$2');
}

/** Ultimas `n` lineas de un texto. */
function tailLines(text, n = TAIL_LINES) {
  const lines = String(text || '').replace(/\r\n/g, '\n').replace(/\n+$/, '').split('\n');
  return lines.slice(-n).join('\n');
}

/**
 * @param {{version?: string, versions?: object, platform?: string,
 *   logs?: Record<string,string|null>, accounts?: Array<{label?: string,
 *   provider?: string, status?: string, error?: string, note?: string}>}} [data]
 * @returns {string} informe ya redactado.
 */
function buildReport(data = {}) {
  const d = data || {};
  const out = [];
  out.push('# Informe de Usagia', '');
  out.push(`Version: ${d.version || 'desconocida'}`);
  out.push(`Plataforma: ${d.platform || 'desconocida'}`);
  const versions = d.versions && typeof d.versions === 'object' ? d.versions : {};
  for (const key of Object.keys(versions)) out.push(`${key}: ${versions[key]}`);
  out.push('', '## Cuentas', '');
  const accounts = Array.isArray(d.accounts) ? d.accounts : [];
  if (!accounts.length) out.push('(ninguna)');
  for (const a of accounts) {
    const parts = [`- ${maskLabel(a.label) || '(sin nombre)'} [${a.provider || '?'}] ${a.status || 'pending'}`];
    if (a.error) parts.push(`error: ${maskLabel(a.error)}`);
    if (a.note) parts.push(`nota: ${maskLabel(a.note)}`);
    out.push(parts.join(' | '));
  }
  const logs = d.logs && typeof d.logs === 'object' ? d.logs : {};
  for (const name of Object.keys(logs)) {
    out.push('', `## ${name} (ultimas ${TAIL_LINES} lineas)`, '');
    const tail = tailLines(logs[name], TAIL_LINES);
    out.push(tail.trim() ? tail : '(no existe o esta vacio)');
  }
  return redact(out.join('\n') + '\n');
}

module.exports = { redact, buildReport, tailLines, maskLabel, MARK, TAIL_LINES };