'use strict';

// OpenRouter — limite de credito y gasto de UNA clave de API.
//
//   GET https://openrouter.ai/api/v1/key   (Authorization: Bearer <clave normal>)
//
// Sirve la clave normal (sk-or-v1-...). NO se usa /api/v1/credits: exige una
// clave de gestion. Sin limite en la clave (`limit: null`) no hay denominador:
// no se inventa un porcentaje y solo se ensena el gasto, como el saldo de
// DeepSeek. Semantica y ejemplo en FINDINGS.md.

const { fetchJson, scrub, tone, fmtPercent } = require('../http');
const creds = require('../credentials');

const ENDPOINT = 'https://openrouter.ai/api/v1/key';

// `limit_reset` / `reset_interval` de la API -> ventana de la app.
const WINDOWS = { daily: 'daily', weekly: 'weekly', monthly: 'monthly' };

async function resolve(ctx) {
  return creds.firstValid([
    creds.fromUserConfig(ctx.config, 'openrouter', 'apiKey', ctx.instance),
    creds.fromEnv('openrouter'),
  ]);
}

function num(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function money(value) {
  const n = num(value);
  if (n === null) return null;
  return `${n < 0 ? '-' : ''}$${Math.abs(n).toFixed(2)}`;
}

/** Mensaje de error legible y SIN la clave. */
function errorText(res, key) {
  const text = scrub(res.error, key);
  if (res.status === 401 || res.status === 403) return `clave rechazada (${res.status}): ${text}`;
  return text;
}

/**
 * Limite de la clave: el propio (`limit`) o, si no tiene, el presupuesto que
 * ya la bloquea (`effective_budget`). Devuelve null si no hay tope conocido.
 */
function limitOf(data) {
  const limit = num(data.limit);
  const remaining = num(data.limit_remaining);
  if (limit !== null && limit > 0 && remaining !== null) {
    return { limit, remaining, window: WINDOWS[data.limit_reset] };
  }
  const budget = data.effective_budget;
  if (budget && typeof budget === 'object') {
    const cap = num(budget.limit_usd);
    const left = num(budget.remaining_usd);
    if (cap !== null && cap > 0 && left !== null) {
      return { limit: cap, remaining: left, window: WINDOWS[budget.reset_interval] };
    }
  }
  return null;
}

async function fetchUsage(ctx) {
  const credential = await resolve(ctx);
  if (!credential) return { status: 'unconfigured', summary: 'sin credencial', metrics: [] };

  const res = await fetchJson(ENDPOINT, {
    headers: { Authorization: `Bearer ${credential.value}`, Accept: 'application/json' },
  });
  if (!res.ok) {
    return { status: 'error', summary: 'error', metrics: [], error: errorText(res, credential.value) };
  }
  const data = res.data?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data) || num(data.usage) === null) {
    return { status: 'error', summary: 'sin datos', metrics: [], error: 'respuesta inesperada de OpenRouter' };
  }

  const metrics = [];
  let headline = '';

  const cap = limitOf(data);
  if (cap) {
    // La API da importes en USD (no porcentajes): la barra es lo CONSUMIDO del
    // limite, calculado, no deducido de una escala.
    const pct = Math.max(0, Math.min(1, 1 - cap.remaining / cap.limit));
    const metric = {
      label: 'límite',
      value: `${money(cap.remaining)} de ${money(cap.limit)}`,
      short: fmtPercent(pct),
      remaining: null,
      pct,
      tone: tone(1 - pct),
      kind: 'limit',
    };
    if (cap.window) metric.window = cap.window;
    metrics.push(metric);
    headline = metric.value;
  }

  const spend = [
    ['gasto hoy', data.usage_daily],
    ['gasto mes', data.usage_monthly],
    ['gasto total', data.usage],
  ];
  for (const [label, raw] of spend) {
    const value = money(raw);
    if (value) metrics.push({ label, value, pct: null, tone: 'neutral' });
  }
  if (!headline) headline = `${money(data.usage_monthly) ?? money(data.usage)} este mes`;

  return {
    status: 'ok',
    summary: metrics.map((m) => `${m.label}: ${m.value}`).join(' · '),
    metrics,
    headline,
    note: data.is_free_tier === true ? 'nivel gratuito (sin créditos comprados)' : '',
    source: credential.source,
  };
}

module.exports = {
  id: 'openrouter',
  label: 'OpenRouter',
  color: '#6467f2',
  // No se autodetecta: solo existe si el usuario anade una cuenta con su clave.
  optIn: true,
  url: 'https://openrouter.ai/activity',
  keysUrl: 'https://openrouter.ai/settings/keys',
  credential: {
    label: 'Clave API',
    placeholder: 'sk-or-v1-…',
    hint: 'Clave normal de OpenRouter (no hace falta una de gestión). También sirve OPENROUTER_API_KEY.',
  },
  resolve,
  fetchUsage,
  limitOf,
};
