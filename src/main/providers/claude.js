'use strict';

// Claude (Claude Code / suscripción Max o Pro).
//
// Fuente de verdad: GET https://api.anthropic.com/api/oauth/usage
//   -> five_hour.utilization / seven_day.utilization = % CONSUMIDO (0-100)
//   -> resets_at en ISO-8601
//
// En Windows el token de sesion no esta en ~/.claude/.credentials.json (viene
// vacio): vive cifrado (DPAPI + AES-256-GCM) en la cache de Claude Desktop
// (%APPDATA%\Claude\config.json -> oauth:tokenCacheV2). Se delega en
// scripts/get-claude-usage.ps1, que necesita PowerShell 7.
//
// El endpoint no es publico y la comunidad reporta ~5 peticiones por ventana
// (HTTP 429), asi que la respuesta se cachea. Cuanto dura la cache depende de
// lo que haya pasado:
//
//  - Un acierto: lo que dura el refresco de la app (2 min). Con una cache de
//    10 min para todo, las cifras de Claude se quedaban congeladas hasta cinco
//    refrescos seguidos mientras el pie de la tarjeta decia "hace 30 s": el
//    consumo parecia no actualizarse nunca.
//  - Un fallo (red, token): un minuto. Antes tambien eran 10, asi que un
//    tropiezo pasajero dejaba la fila en el respaldo local diez minutos.
//  - Un 429: los 10 minutos de siempre. Es el caso en el que insistir gasta
//    justo el margen que hay.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { fetchJson, pct100, tone, sortMetrics, formatTokens } = require('../http');
const creds = require('../credentials');
const ps = require('../local/ps');
const claudeCli = require('../local/claude-cli');
const scriptPath = require('../local/script-path');
const { aggregate, claudeProjectsDir } = require('../local/jsonl-tokens');

const USAGE_ENDPOINT = 'https://api.anthropic.com/api/oauth/usage';
const OAUTH_BETA = 'oauth-2025-04-20';
const SCRIPT = scriptPath.script('get-claude-usage.ps1');
// Exito: al ritmo del refresco por defecto (config.refreshSeconds = 120).
const CACHE_MS = 2 * 60 * 1000;
// Fallo que no es un 429: no hace falta esperar diez minutos para reintentar.
const CACHE_FAIL_MS = 60 * 1000;
// 429: no insistir. Es el margen que el endpoint no da.
const CACHE_RATE_LIMIT_MS = 10 * 60 * 1000;

// La cache va por CUENTA: con varias cuentas de Claude, una respuesta de la
// cuenta A no puede servirse para la cuenta B.
const cache = new Map();

/**
 * Clave de cache por cuenta. Se usa el id de la cuenta y NO el token: con
 * una lista de candidatos, el token que acaba funcionando puede cambiar de
 * una consulta a otra, y la respuesta de la cuenta A no puede servirse para
 * la cuenta B.
 */
function cacheKey(ctx) {
  return `claude:${ctx.instance?.id || 'default'}`;
}

/**
 * El endpoint de uso solo acepta tokens OAuth de la sesion (sk-ant-oat…).
 * Una clave API (sk-ant-api…, la habitual en ANTHROPIC_API_KEY) NO sirve:
 * si se enviara, la consulta fallaria y, al contar como credencial "manual",
 * ademas impediria probar la sesion local. Por eso se descarta aqui.
 */
function isOauthToken(value) {
  return /^sk-ant-oat/i.test(String(value || '').trim());
}

// Renovacion del token de Claude Code. Claude Code solo lo renueva cuando se
// usa, y esta app corre dias: si nadie lo usa en toda la noche, el token
// caduca. `claude -p "/usage"` es un comando local (sin turno de modelo, 0
// tokens) que renueva y GUARDA el par nuevo (medido el 2026-12-06, ver
// FINDINGS.md). La app NUNCA escribe en ~/.claude/.credentials.json ni llama
// ella al endpoint OAuth: la rotacion del refresh token es de Claude Code.
//
// El enfriamiento es GLOBAL (el fichero es uno, tenga las cuentas que tenga) y
// cuenta desde el FINAL del intento, tenga exito o no. Y una promesa en vuelo
// compartida hace que dos cuentas pidiendo a la vez lancen un solo proceso.
const RENEW_COOLDOWN_MS = 10 * 60 * 1000;
let renewal = { at: 0, reason: null, inflight: null };

/** Solo para las pruebas: olvida el enfriamiento y el ultimo motivo. */
function resetRenewal() {
  renewal = { at: 0, reason: null, inflight: null };
}

/** Por que no se pudo renovar, en lenguaje llano (sin volcar la salida del comando). */
const RENEW_REASONS = {
  'no-instalado': 'Claude Code no está instalado o no está en el PATH',
  tiempo: 'la renovación no terminó a tiempo (tiempo agotado)',
  error: 'la renovación falló',
  'sin-efecto': 'la sesión de Claude Code ha caducado: inicia sesión con `claude`',
};

async function renewClaudeCodeToken() {
  if (renewal.inflight) return renewal.inflight;
  if (renewal.at && Date.now() - renewal.at < RENEW_COOLDOWN_MS) return undefined;
  const attempt = (async () => {
    let reason = null;
    try {
      const res = await claudeCli.run(['-p', '/usage'], claudeCli.TIMEOUT_MS);
      if (!res.ok) {
        reason = res.reason;
      } else {
        // Salio bien: si el token sigue caducado, no ha servido de nada.
        const after = creds.claudeCodeToken();
        if (!after || isExpired(after.expiresAt)) reason = 'sin-efecto';
      }
    } catch {
      reason = 'error';
    }
    renewal = { at: Date.now(), reason, inflight: null };
  })();
  renewal.inflight = attempt;
  return attempt;
}

/**
 * Candidatos de credencial, en orden de preferencia.
 *
 * Cada uno lleva `kind`:
 *  - manual:  token OAuth pegado por el usuario -> HTTP directo.
 *  - oauth:   token OAuth vigente en claro (Claude Code o el harness DSH)
 *             -> HTTP directo.
 *  - desktop: sin token en claro; en Windows el script descifra la cache de
 *             Claude Desktop (DPAPI + AES-GCM). Los tokens de ahi duran
 *             meses, asi que es el mas duradero de los tres.
 *
 * OJO con los tokens CADUCADOS: si se usan, el endpoint responde 401 y la
 * app cae al respaldo local (transcripciones), que NO es la cuota. Por eso
 * un token con `expiresAt` en el pasado no se usa: se pasa al siguiente.
 *
 * @returns {Promise<Array<object>>} lista de candidatos (puede estar vacia)
 */
async function resolve(ctx) {
  const manual = creds.firstValid([
    creds.fromUserConfig(ctx.config, 'claude', 'apiKey', ctx.instance),
    creds.fromEnv('claude'),
  ]);
  const ignored = manual ? `${manual.source} (${manual.hint})` : null;
  const candidates = [];

  // 1) Token pegado a mano: manda sobre cualquier otra cosa.
  if (manual && isOauthToken(manual.value)) {
    candidates.push({ ...manual, kind: 'manual', ignored });
    return candidates;
  }

  // 2) Tokens OAuth en claro que NO esten caducados. El del harness DSH
  //    ("llm-pi-ai/anthropic") es la misma sesion de Claude Code, pero la
  //    copia que el harness renueva: suele estar mas al dia que el fichero
  //    de ~/.claude.
  //    Si el de Claude Code esta caducado, se le pide a Claude Code que lo
  //    renueve (`claude -p "/usage"`) y se vuelve a leer el fichero.
  let oauth = creds.claudeCodeToken();
  if (oauth && isExpired(oauth.expiresAt)) {
    await renewClaudeCodeToken();
    oauth = creds.claudeCodeToken();
  }
  if (oauth && !isExpired(oauth.expiresAt)) {
    candidates.push({ ...oauth, kind: 'oauth', ignored });
  }
  const dsh = creds.fromDsh('claude');
  if (dsh && !isExpired(dsh.expiresAt)) {
    candidates.push({ ...dsh, kind: 'oauth', ignored });
  }

  // 3) Cache cifrada de Claude Desktop (solo Windows). Es la mas duradera:
  //    sus grants siguen vivos semanas, cuando los tokens de la CLI caducan
  //    en horas.
  if (process.platform === 'win32') {
    candidates.push({ value: '', source: 'Claude Desktop', hint: 'cache cifrada', kind: 'desktop', ignored });
  }
  return candidates;
}

/**
 * Un token con `expiresAt` en el pasado ya no vale: el endpoint responde 401
 * ("OAuth access token has been revoked") y la cuota real desaparece.
 *
 * @param {number|null|undefined} expiresAt milisegundos epoch
 * @returns {boolean} true si el token esta caducado
 */
function isExpired(expiresAt) {
  const ms = Number(expiresAt);
  if (!Number.isFinite(ms) || ms <= 0) return false;
  return ms <= Date.now();
}

/**
 * Carpeta de datos de Claude Desktop, o null si no se encuentra.
 *
 * Instalado como paquete MSIX, Windows redirige su %APPDATA%\Claude a
 * %LOCALAPPDATA%\Packages\Claude_<id>\LocalCache\Roaming\Claude. La carpeta
 * clasica puede existir igualmente sin config.json, asi que se busca el
 * fichero y no la carpeta.
 */
function desktopDir(env = process.env) {
  const roaming = env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const local = env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const packages = path.join(local, 'Packages');
  let msix = [];
  try {
    msix = fs
      .readdirSync(packages)
      .filter((name) => /^Claude_/i.test(name))
      .map((name) => path.join(packages, name, 'LocalCache', 'Roaming', 'Claude'));
  } catch {
    // Sin carpeta Packages: solo queda la instalacion clasica.
  }
  const dirs = [path.join(roaming, 'Claude'), ...msix];
  return dirs.find((dir) => fs.existsSync(path.join(dir, 'config.json'))) || null;
}

/** Argumentos del script segun donde este instalado Claude Desktop. */
function desktopArgs() {
  const dir = desktopDir();
  if (!dir) return [];
  return ['-ConfigPath', path.join(dir, 'config.json'), '-LocalStatePath', path.join(dir, 'Local State')];
}

/**
 * Normaliza la respuesta del endpoint de uso.
 *
 * `utilization` viene en escala 0-100 (100 = limite alcanzado). El panel de
 * Claude usa esa misma escala, asi que no hay que invertir nada: se divide
 * entre 100 y ya.
 */
function parseUsage(data) {
  const metrics = [];
  const notes = [];

  const buckets = [
    ['ventana 5 h', data?.five_hour, '5h'],
    ['semanal', data?.seven_day, 'weekly'],
    ['mensual', data?.seven_day_opus ?? data?.seven_day_sonnet, 'monthly'],
  ];

  for (const [label, raw, window] of buckets) {
    if (!raw || typeof raw !== 'object') continue;
    const consumed = pct100(raw.utilization);
    if (consumed === null) continue;
    const remaining = Math.max(0, 1 - consumed);
    metrics.push({
      label,
      window,
      value: `${Math.round(consumed * 100)}% usado`,
      short: `${Math.round(consumed * 100)}%`,
      remaining: `queda ${Math.round(remaining * 100)}%`,
      pct: consumed,
      tone: tone(remaining),
    });

    if (raw.resets_at) {
      const when = new Date(raw.resets_at);
      if (!Number.isNaN(when.getTime())) {
        // El reinicio va en la propia metrica, en la misma linea que el
        // valor: asi se ve junto a la barra que le corresponde, sin que la
        // tarjeta crezca una linea por ventana (y sin que el texto final
        // se corte con "...").
        metrics[metrics.length - 1].reset = when.toLocaleString('es-ES', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        });
      }
    }
  }

  // El panel de Claude muestra ademas un limite con ambito (por modelo, p. ej.
  // "Fable") en `limits[]`. Si esta activo, es el que aplica de verdad.
  //
  // OJO: este limite es un EXTRA. No es la cuota que se consume al hacer
  // tareas (esa son la ventana de 5 h y la semanal, que van aparte): es un
  // tope que solo afecta a ese modelo. Por eso se enseña en su propia fila,
  // con su barra y su reinicio, pero no cuenta para la media, ni para el
  // color del icono, ni para la cabecera (ver availability.js).
  const scoped = (data?.limits || []).find((l) => l.kind === 'weekly_scoped' && l.is_active);
  if (scoped && typeof scoped.percent === 'number') {
    const consumed = pct100(scoped.percent);
    if (consumed !== null) {
      const remaining = Math.max(0, 1 - consumed);
      const scope = scoped.scope?.model?.display_name;
      const metric = {
        // La etiqueta dice QUE es: un tope, y de que modelo. "semanal Fable"
        // se leia como una ventana mas de la cuota, y no lo es.
        label: scope ? `${scope} (tope semanal)` : 'tope semanal con ámbito',
        fullLabel: scope ? `tope semanal del modelo ${scope}` : 'tope semanal con ámbito',
        window: 'weekly_scoped',
        value: `${Math.round(consumed * 100)}% usado`,
        short: `${Math.round(consumed * 100)}%`,
        remaining: `queda ${Math.round(remaining * 100)}%`,
        pct: consumed,
        tone: tone(remaining),
      };
      // El reinicio viene tambien para este limite: sin el, la fila decia
      // "100 % usado" sin decir hasta cuando.
      if (scoped.resets_at) {
        const when = new Date(scoped.resets_at);
        if (!Number.isNaN(when.getTime())) {
          metric.reset = when.toLocaleString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          });
        }
      }
      metrics.push(metric);

      // Agotado: se avisa en la nota, y se dice que es un extra. Sin esto,
      // un "100 % usado" en una fila parecía que te quedabas sin Claude
      // entero.
      if (remaining <= 0) {
        notes.push(
          `${scope || 'el modelo'}: tope semanal del modelo agotado (extra: no cuenta para la cuota general)`
        );
      }
    }
  }

  // Reparto de la cuota semanal: cuanto de ella es de Claude Code.
  //
  // OJO con los dos porcentajes de cada fila (medido el 2026-12-06):
  //  - `percent` es la parte del CONSUMO semanal (99 % de lo gastado viene de
  //    Claude Code, 1 % de Cowork). No es la cuota: decir "99 % de la cuota"
  //    con la semanal al 50 % contradecia la barra de la misma tarjeta.
  //  - `percent_of_limit` es la parte de la CUOTA (50 %): la suma de las filas
  //    cuadra con `seven_day.utilization`. Es el dato que interesa aqui.
  // Las respuestas antiguas solo traen `percent`; ahi la nota habla del
  // consumo, que es lo que de verdad mide ese campo.
  const cc = (data?.seven_day_breakdown?.rows || []).find((r) => r.key === 'claude_code');
  if (cc && typeof cc.percent === 'number') {
    if (typeof cc.percent_of_limit === 'number') {
      notes.push(`Claude Code consume el ${Math.round(cc.percent_of_limit)}% de la cuota semanal`);
    } else {
      notes.push(`Claude Code es el ${Math.round(cc.percent)}% del consumo semanal`);
    }
  }

  const extra = data?.extra_usage;
  if (extra?.monthly_limit) {
    const usedCredits = extra.used_credits ?? 0;
    const currency = extra.currency || '';
    // Solo se avisa del uso extra cuando HAY algo que avisar: "desactivado"
    // con un limite de 3600 EUR no es informacion, es ruido (y la nota se
    // cortaba con "...").
    if (extra.is_enabled) {
      notes.push(`uso extra: ${usedCredits} de ${extra.monthly_limit} ${currency}`.trim());
    } else if (usedCredits > 0) {
      notes.push(`uso extra: ${usedCredits} de ${extra.monthly_limit} ${currency}`.trim());
    }
  }

  return { metrics: sortMetrics(metrics), notes };
}

/** Primera linea util de un stderr de PowerShell, para el aviso. */
function firstLine(text) {
  const line = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean);
  return line ? line.slice(0, 160) : 'sin detalle';
}

/**
 * Consulta remota de la cuota.
 *
 * Un fallo de AUTENTICACION (401/403) se marca con `authError: true`: es el
 * unico motivo por el que tiene sentido probar el siguiente candidato (un
 * token caducado o revocado). Un 429 o un fallo de red NO se reintentan: el
 * endpoint da pocas peticiones por ventana y probarlo otra vez solo gasta el
 * margen.
 *
 * @returns {Promise<{metrics, notes, source}|{error:string, authError?:boolean}>}
 */
async function remoteUsage(ctx, credential) {
  // El script de PowerShell solo hace falta cuando NO hay un token en claro
  // (caso "desktop": la cache cifrada de Claude Desktop). Con un token OAuth
  // a mano se va por HTTP, que es mas rápido y no depende de PowerShell.
  const useScript = process.platform === 'win32' && credential.kind === 'desktop';
  if (useScript) {
    // Solo PowerShell 7: el script usa AesGcm, que 5.1 no trae (AUD-13).
    const result = await ps.runScript(SCRIPT, ['-Json', ...desktopArgs()], undefined, { pwshOnly: true });
    if (!result.ok) {
      const detail = firstLine(result.stderr);
      // El script avisa con "HTTP 401" cuando el token que ha elegido esta
      // caducado: eso si es un problema de autenticacion. Y con "429" cuando
      // se ha agotado el margen de peticiones del endpoint de uso.
      const authError = /401|unauthorized|revoked/i.test(detail);
      return { error: `sesión de Claude Desktop: ${detail}`, authError, rateLimited: /429/.test(detail) };
    }
    if (!result.stdout.trim()) return { error: 'sesión de Claude Desktop: el script no devolvió nada' };
    let parsed;
    try {
      parsed = parseUsage(JSON.parse(result.stdout));
    } catch (err) {
      return { error: `respuesta ilegible de la sesión: ${err.message}` };
    }
    if (!parsed.metrics.length) return { error: 'la sesión respondió sin cuotas' };
    return { ...parsed, source: 'Claude (sesión)' };
  }

  if (!credential.value) return { error: 'sin token OAuth' };

  const res = await fetchJson(USAGE_ENDPOINT, {
    headers: {
      Authorization: `Bearer ${credential.value}`,
      'anthropic-beta': OAUTH_BETA,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    return {
      error: res.error,
      authError: res.status === 401 || res.status === 403,
      // El 429 es el unico fallo que pide esperar de verdad: es el margen del
      // endpoint, no un tropiezo.
      rateLimited: res.status === 429,
    };
  }

  const parsed = parseUsage(res.data);
  if (!parsed.metrics.length) return { error: 'respuesta sin cuotas' };
  return { ...parsed, source: credential.source };
}

/** Consumo local de las transcripciones de Claude Code (respaldo). */
function localUsage() {
  const day = aggregate(claudeProjectsDir(), Date.now() - 24 * 60 * 60 * 1000);
  if (!day.requests) return null;
  const total = day.input + day.output + day.cacheRead + day.cacheWrite;
  return {
    metrics: [
      {
        label: 'tokens 24 h',
        value: formatTokens(total),
        pct: null,
        tone: 'neutral',
        // Numero en crudo: el renderer anima el contador y mide el ritmo.
        kind: 'tokens',
        count: total,
      },
      { label: 'peticiones', value: String(day.requests), pct: null, tone: 'neutral', count: day.requests },
    ],
    notes: [`leído de ${day.files} transcripciones locales`],
  };
}

// Leer las transcripciones es barato una vez, pero no en cada refresco (son
// cientos de ficheros y la app vive en la bandeja): el dato de tokens se
// recalcula como mucho cada 5 minutos. Es un acumulado de 24 h, así que un
// desfase de minutos no cambia lo que se ve.
const TOKENS_TTL_MS = 5 * 60 * 1000;
let tokensCache = null;

/** Metrica de tokens para la fila "ok" (sin tocar el respaldo de cuota). */
function localTokens() {
  if (tokensCache && Date.now() - tokensCache.at < TOKENS_TTL_MS) return tokensCache.value;
  const local = localUsage();
  const value = local ? local.metrics.find((m) => m.label.startsWith('tokens')) || null : null;
  tokensCache = { at: Date.now(), value };
  return value;
}


async function fetchUsage(ctx) {
  const key = cacheKey(ctx);
  // Una prueba (ctx.noCache) ni lee ni escribe la cache: no sirve el resultado
  // de otra prueba ni gasta el margen de 429 de una cuenta real.
  const hit = ctx.noCache ? null : cache.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) {
    return hit.result;
  }

  const candidates = await resolve(ctx);
  const warnings = [];

  // Se prueban los candidatos EN ORDEN hasta que uno responda. El endpoint
  // es generoso (un 429 por ventana), asi que solo se pasa al siguiente si
  // el anterior fallo de AUTENTICACION: un 429 no se reintenta, porque
  // repetirlo solo gastaria el poco margen que tiene.
  let remote = null;
  let used = null;
  for (const candidate of candidates) {
    const attempt = await remoteUsage(ctx, candidate);
    if (!attempt.error) {
      remote = attempt;
      used = candidate;
      break;
    }
    if (attempt.authError) {
      warnings.push(`${candidate.source}: ${attempt.error}`);
      continue;
    }
    // Otro tipo de fallo (429, red): no se prueba mas, se informa tal cual.
    remote = attempt;
    break;
  }
  if (!remote) remote = { error: 'sin sesión de Claude' };

  if (used?.ignored) {
    warnings.push(`se ignora la clave API de ${used.ignored}: la cuota solo se consulta con un token OAuth`);
  }

  let result;
  if (!remote.error) {
    // La cuota remota no dice cuantos tokens se han gastado. Ese dato se lee
    // de las transcripciones locales de Claude Code y se añade como metrica
    // SIN porcentaje: informa, pero no pondera la cuota ni cambia el color.
    const tokens = localTokens();
    result = {
      status: 'ok',
      summary: remote.metrics.map((m) => `${m.label}: ${m.value}`).join(' · '),
      metrics: tokens ? [...remote.metrics, tokens] : remote.metrics,
      note: [...remote.notes, ...warnings].join(' · '),
      source: remote.source,
    };
  } else {
    // Respaldo: transcripciones locales. NO son la cuota, asi que el estado
    // es "warning" y no "ok": si la fila saliera en verde, alguien leeria
    // "todo correcto" sin saber que la cuota real no se pudo consultar.
    warnings.unshift(`cuota remota no disponible: ${remote.error}`);
    // El motivo de fondo suele ser este, y el error del respaldo no lo dice.
    const cli = creds.claudeCodeToken();
    if (cli && isExpired(cli.expiresAt)) {
      const why = RENEW_REASONS[renewal.reason];
      warnings.unshift(
        why ? `token de Claude Code caducado: ${why}` : 'token de Claude Code caducado: ejecuta `claude` para renovarlo'
      );
    }
    const local = localUsage();
    if (!local) {
      result = { status: 'unconfigured', summary: 'sin cuota', metrics: [], note: warnings.join(' · ') };
    } else {
      result = {
        status: 'warning',
        summary: 'cuota no disponible',
        metrics: local.metrics,
        note: [...local.notes, ...warnings].join(' · '),
        source: 'Claude Code (local)',
      };
    }
  }

  // Cuanto dura lo que acaba de responderse. Un acierto se refresca al ritmo
  // de la app; un 429 se respeta diez minutos; el resto de fallos, uno.
  let ttl = CACHE_MS;
  if (remote.rateLimited) {
    ttl = CACHE_RATE_LIMIT_MS;
  } else if (result.status !== 'ok') {
    ttl = CACHE_FAIL_MS;
  }
  if (!ctx.noCache) cache.set(key, { at: Date.now(), result, ttl });
  return result;
}

module.exports = {
  id: 'claude',
  label: 'Claude',
  color: '#d97757',
  // Expone ventanas de 5 h y semanal (metric.window): el tooltip puede elegir.
  tooltipWindows: true,
  url: 'https://claude.ai/settings/usage',
  credential: {
    label: 'Token OAuth',
    placeholder: 'sk-ant-oat01-…',
    hint: 'Token OAuth (sk-ant-oat…) de otra cuenta de Claude; una clave API sk-ant-api no sirve para la cuota. Vacío = se usa la sesión de Claude Desktop.',
  },
  resolve,
  fetchUsage,
  // Expuestos para las pruebas (funciones puras).
  parseUsage,
  isOauthToken,
  isExpired,
  desktopDir,
  resetRenewal,
};
