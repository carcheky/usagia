'use strict';

// Moonshot / Kimi (plataforma de API) — saldo de la cuenta prepagada.
//
//   GET https://api.moonshot.ai/v1/users/me/balance   (Authorization: Bearer <MOONSHOT_API_KEY>)
//
// Devuelve `data.available_balance` (USD, efectivo + cupones), `cash_balance`
// (puede ser negativo: deuda) y `voucher_balance`. No hay tope contra el que
// medir el saldo, asi que NO hay porcentaje: es un saldo, como el de DeepSeek.
// Las claves de platform.kimi.ai y platform.kimi.com son independientes.

const { fetchJson, scrub } = require('../http');
const creds = require('../credentials');

const ENDPOINT = 'https://api.moonshot.ai/v1/users/me/balance';

async function resolve(ctx) {
  return creds.firstValid([
    creds.fromUserConfig(ctx.config, 'moonshot', 'apiKey', ctx.instance),
    creds.fromEnv('moonshot'),
  ]);
}

function num(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function money(value) {
  const n = num(value);
  if (n === null) return null;
  return `${n < 0 ? '-' : ''}$${Math.abs(n).toFixed(2)}`;
}

function fail(error) {
  return { status: 'error', summary: 'error', metrics: [], error };
}

async function fetchUsage(ctx) {
  const credential = await resolve(ctx);
  if (!credential) return { status: 'unconfigured', summary: 'sin credencial', metrics: [] };

  const res = await fetchJson(ENDPOINT, {
    headers: { Authorization: `Bearer ${credential.value}`, Accept: 'application/json' },
  });
  if (!res.ok) {
    const text = scrub(res.error, credential.value);
    if (res.status === 401) {
      return fail(`clave rechazada (401): ${text}. Debe ser de platform.kimi.ai (api.moonshot.ai)`);
    }
    return fail(text);
  }

  const body = res.data;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('respuesta inesperada de Moonshot');
  if ((body.code !== undefined && body.code !== 0) || body.status === false) {
    return fail(`Moonshot respondió con error (code ${body.code ?? '?'}${body.scode ? `, ${body.scode}` : ''})`);
  }
  const available = num(body.data?.available_balance);
  if (available === null) return fail('respuesta de Moonshot sin saldo');

  const exhausted = available <= 0;
  const value = money(available);
  const metrics = [
    {
      label: 'saldo',
      value,
      short: value,
      remaining: null,
      // Sin tope no hay porcentaje: null no es 0.
      pct: null,
      tone: exhausted ? 'critical' : 'ok',
      kind: 'balance',
      balance: available,
    },
  ];
  const cash = money(body.data?.cash_balance);
  if (cash) metrics.push({ label: 'efectivo', value: cash, pct: null, tone: 'neutral' });
  const voucher = money(body.data?.voucher_balance);
  if (voucher) metrics.push({ label: 'cupones', value: voucher, pct: null, tone: 'neutral' });

  return {
    status: 'ok',
    summary: metrics.map((m) => `${m.label}: ${m.value}`).join(' · '),
    metrics,
    headline: value,
    note: exhausted ? 'saldo agotado' : '',
    source: credential.source,
  };
}

module.exports = {
  id: 'moonshot',
  label: 'Moonshot (Kimi)',
  color: '#3b82f6',
  // No se autodetecta: solo existe si el usuario anade una cuenta con su clave.
  optIn: true,
  url: 'https://platform.kimi.ai/',
  keysUrl: 'https://platform.kimi.ai/console/api-keys',
  credential: {
    label: 'Clave API',
    placeholder: 'sk-…',
    hint: 'Clave de platform.kimi.ai (la de platform.kimi.com no sirve). También sirve MOONSHOT_API_KEY.',
  },
  resolve,
  fetchUsage,
};
