'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('./crypto');
const { writeFileAtomic } = require('./atomic-write');
const shortcutModule = require('./shortcut');

const DEFAULTS = {
  // Cada cuánto se refrescan los datos en segundo plano (segundos).
  refreshSeconds: 120,
  // Refresco rapido: doble clic en ↻ lo alterna. Activado, se refresca cada
  // `fastRefreshSeconds` en vez de cada `refreshSeconds`. Se guarda, como la
  // chincheta, para que el boton salga marcado al arrancar.
  fastRefresh: false,
  fastRefreshSeconds: 30,
  // Chincheta del panel: true = siempre encima (alwaysOnTop) y no se oculta
  // solo (solo lo cierra un clic en el icono); false = se oculta solo a los
  // 10 s sin el raton encima (panelLogic.AUTO_HIDE_MS, sin ajuste). El raton
  // no tiene ajustes: hover = tooltip del sistema
  // (`hoverMode`, `showOnHover` y `hoverCloseDelayMs` desaparecen, ver
  // normalize()).
  pinned: false,
  // Donde dejo el usuario el panel al arrastrarlo ({x, y} en DIP), o null =
  // junto al icono. Se respeta al reabrir y al reiniciar (ajustado a una
  // pantalla que exista); «Colocar junto al icono» lo borra.
  panelPosition: null,
  // Ajustes de una sola vez ya aplicados (ver migrate()).
  migrations: {},
  // Modo debug: guarda las respuestas de los proveedores en debug.log.
  debug: false,
  // Buscar actualizaciones automáticamente.
  updateCheck: true,
  // Canal de actualización: 'auto' (sigue a la versión instalada), 'stable'
  // (solo estables) o 'beta' (incluye las betas). Por defecto 'auto': la app
  // todavía no ha publicado ninguna estable, y con 'stable' fijo la
  // comprobación no encontraría nunca nada.
  updateChannel: 'auto',
  // Bajar la actualización en cuanto se sepa que hay una (sin preguntar).
  updateAutoDownload: true,
  // Instalarla sola al cerrar la app, sin que el usuario haga nada.
  updateInstallOnQuit: true,
  // Avisos de cuota (S1, src/main/alerts.js): notificacion nativa al entrar en
  // critico y al reponerse. `warning` anade el aviso en amarillo (apagado).
  alerts: { enabled: true, warning: false },
  // Historial local de consumo (S3, src/main/history.js): se guarda en
  // history.jsonl dentro de esta carpeta de datos y no sale del equipo.
  // `days`: dias que se conservan (7..365).
  // `spark`: grafica de las ultimas 24 h en la tarjeta (solo con `enabled`).
  history: { enabled: true, days: 60, spark: true },
  // Atajo global de teclado para abrir/cerrar el panel (S8b, src/main/shortcut.js).
  // Apagado de serie: puede chocar con otros programas.
  shortcut: { enabled: false, accelerator: 'CommandOrControl+Alt+U' },
  // Umbrales de color del icono y del punto de cada cuenta (S7), como fraccion
  // de cuota RESTANTE: amarillo por debajo de `warning`, rojo por debajo de
  // `critical`. No son los de la barra de cada ventana (http.tone, 10/30 %).
  thresholds: { warning: 0.5, critical: 0.2 },
  // Vista compacta del panel (S10): una fila por cuenta, sin una barra por ventana.
  compact: false,
  // Cuentas configuradas por el usuario. Cada cuenta es una instancia de un
  // proveedor y puede haber VARIAS del mismo proveedor (una por cuenta).
  // Lista vacía = autodetección: una cuenta por proveedor.
  accounts: [],
  // Obsoleto, se mantiene por compatibilidad con configuraciones anteriores:
  // activación por proveedor: {} = usar el valor por defecto del proveedor.
  providers: {},
  // Obsoleto, se mantiene por compatibilidad: credenciales globales escritas
  // a mano (siguen siendo la última fuente antes de las variables de entorno).
  credentials: {},
};

// Claves de configuraciones antiguas que ya no existen: se descartan al leer
// (y desaparecen del fichero en el siguiente guardado).
// `hoverCloseDelayMs` era el cierre diferido del panel, que ya no existe.
const OBSOLETE_KEYS = ['hoverMode', 'showOnHover', 'hoverCloseDelayMs'];

/**
 * Suelo del refresco rapido: 15 s. Claude no es el limite (su respuesta se
 * cachea 2 min por cuenta, y 10 min tras un 429: ver providers/claude.js), y
 * Minimax, DeepSeek y Antigravity no tienen limites documentados en
 * FINDINGS.md. Lo que cuesta es cada refresco en si: lanza PowerShell para
 * credenciales y respaldos locales (~0,5-1,5 s de CPU cada uno) y puede tardar
 * varios segundos; por debajo de 15 s los refrescos irian casi pegados.
 */
const MIN_FAST_REFRESH_SECONDS = 15;

/**
 * Tope de los intervalos de refresco: 1 dia. `setInterval` no admite mas de
 * 2^31-1 ms (~24,8 dias): por encima avisa y usa 1 ms, y la app refrescaba
 * sin parar (AUD-05 de docs/auditoria-2026-12-07.md).
 */
const MAX_REFRESH_SECONDS = 24 * 60 * 60;

/** Un intervalo valido (o el de serie) recortado a [min, MAX_REFRESH_SECONDS]. */
function clampSeconds(value, min, fallback) {
  const n = Number(value);
  if (value === null || value === '' || !Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(MAX_REFRESH_SECONDS, Math.max(min, Math.round(n)));
}

let cache = null;

/**
 * Carpeta de datos de la app.
 *
 * Fuera de Electron (por ejemplo en el script de consulta `scripts/probe.js`,
 * que corre en CI sin display) no hay `app.getPath`, asi que se calcula con la
 * convencion de cada sistema. Esto permite consultar las cuotas en Node puro,
 * sin arrancar la GUI.
 */
function userDataDir() {
  try {
    // En Node plano, `require('electron')` devuelve la RUTA del binario (un
    // string), no el modulo: por eso se comprueba antes de usar `app`.
    const electron = require('electron');
    const app = electron && electron.app;
    if (app && typeof app.getPath === 'function') {
      return app.getPath('userData');
    }
  } catch {
    /* no estamos en Electron */
  }

  if (process.platform === 'win32') {
    const base = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(base, 'Usagia');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Usagia');
  }
  const base = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(base, 'Usagia');
}

function configPath() {
  return path.join(userDataDir(), 'config.json');
}

// Ultimo texto ilegible ya anotado: readFile se llama en cada guardado y no
// debe repetir la misma linea en crash.log.
let lastUnreadableNoted = null;

/** Anota en crash.log que config.json no se pudo leer. Nunca lanza. */
function noteUnreadable(text) {
  if (text === lastUnreadableNoted) return;
  lastUnreadableNoted = text;
  try {
    const line = JSON.stringify({ timestamp: new Date().toISOString(), config: 'config.json ilegible: se arranca con los valores por defecto' });
    console.error('[usagia] config.json ilegible: se arranca con los valores por defecto');
    require('./log-file').appendCapped(path.join(userDataDir(), 'crash.log'), line + '\n', { maxBytes: 256 * 1024 });
  } catch {
    /* anotar no puede empeorar la lectura */
  }
}

function readFile() {
  let text = '';
  try {
    text = fs.readFileSync(configPath(), 'utf8');
  } catch {
    return {};
  }
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object') return parsed;
    if (text.trim()) noteUnreadable(text);
    return {};
  } catch {
    if (text.trim()) noteUnreadable(text);
    return {};
  }
}

/**
 * Descifra las credenciales de las cuentas.
 * Las cifradas que no se puedan descifrar (Node puro, otro usuario) se marcan
 * con `_encrypted: true` para que la cascada las salte pero la UI sepa que hay
 * algo guardado.
 */
function decryptAccounts(accounts) {
  if (!Array.isArray(accounts)) return accounts;
  return accounts.map((acc) => {
    if (!acc || !acc.credentials || typeof acc.credentials !== 'object') return acc;
    const creds = {};
    let anyEncrypted = false;
    for (const [key, value] of Object.entries(acc.credentials)) {
      if (crypto.isEncrypted(value)) {
        const plain = crypto.decrypt(value);
        if (plain === null) {
          // No se pudo descifrar: marcar pero no incluir el valor.
          anyEncrypted = true;
        } else {
          creds[key] = plain;
        }
      } else {
        creds[key] = value;
      }
    }
    return { ...acc, credentials: creds, _encrypted: anyEncrypted || undefined };
  });
}

/**
 * Cifra las credenciales de las cuentas antes de guardar.
 * Las que ya están cifradas se dejan tal cual.
 */
function encryptAccounts(accounts) {
  if (!Array.isArray(accounts)) return accounts;
  return accounts.map((acc) => {
    if (!acc || !acc.credentials || typeof acc.credentials !== 'object') return acc;
    const creds = {};
    for (const [key, value] of Object.entries(acc.credentials)) {
      if (typeof value === 'string' && value.trim() && !crypto.isEncrypted(value)) {
        creds[key] = crypto.encrypt(value);
      } else {
        creds[key] = value;
      }
    }
    // Limpiar el marcador _encrypted al guardar.
    const { _encrypted, ...rest } = acc;
    return { ...rest, credentials: creds };
  });
}

/**
 * Cifra con la API asincrona de safeStorage las credenciales en claro de las
 * cuentas (la sincrona desaparece en Electron 46). Lo ya cifrado se deja.
 * @throws dentro de Electron si el cifrado no está disponible: la clave no
 *   se guarda en claro.
 */
async function encryptAccountsAsync(accounts) {
  if (!Array.isArray(accounts)) return accounts;
  const out = [];
  for (const acc of accounts) {
    if (!acc || !acc.credentials || typeof acc.credentials !== 'object') {
      out.push(acc);
      continue;
    }
    const creds = {};
    for (const [key, value] of Object.entries(acc.credentials)) {
      creds[key] =
        typeof value === 'string' && value.trim() && !crypto.isEncrypted(value) ? await crypto.encryptAsync(value) : value;
    }
    out.push({ ...acc, credentials: creds });
  }
  return out;
}

// Aviso de "no se pudo cifrar" ya anotado en esta ejecucion (una sola vez).
const legacyNoted = new Set();

/** Anota en crash.log (una vez) por que no se cifraron las claves heredadas. Nunca lleva valores. */
function noteLegacy(reason, kind = 'cifrar') {
  if (legacyNoted.has(kind)) return;
  legacyNoted.add(kind);
  try {
    const msg = `claves en texto plano sin cifrar: ${reason}`;
    console.error(`[usagia] ${msg}`);
    require('./log-file').appendCapped(
      path.join(userDataDir(), 'crash.log'),
      JSON.stringify({ timestamp: new Date().toISOString(), config: msg }) + '\n',
      { maxBytes: 256 * 1024 },
    );
  } catch {
    /* anotar no puede empeorar el arranque */
  }
}

/**
 * Cifra al arrancar las credenciales en claro que dejo la v1.0.0 (save() solo
 * cifra las cuentas que entran en el cambio, asi que las demas seguian en
 * claro). Idempotente: sin claves en claro no hace nada.
 *
 * Antes de escribir deja `config.pre-cifrado-<fecha>.json` junto a config.json;
 * la borra al comprobar que lo escrito descifra igual (`dropCopyIfVerified`).
 * Si el cifrado no esta disponible (Electron sin safeStorage; en Node puro
 * encrypt devuelve el texto igual) no toca nada y lo anota una vez: la clave
 * nunca se pierde ni se borra. Nunca registra el valor de una credencial.
 * @returns {Promise<number>} claves cifradas (0 = nada que hacer o no se pudo).
 */
async function encryptLegacyPlaintext(now = new Date()) {
  const file = configPath();
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return 0;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 0;
  const isPlain = (v) => typeof v === 'string' && v.trim() && !crypto.isEncrypted(v);
  const encryptMap = async (map) => {
    const out = {};
    let n = 0;
    for (const [key, value] of Object.entries(map)) {
      if (isPlain(value)) {
        const cipher = await crypto.encryptAsync(value);
        if (!crypto.isEncrypted(cipher)) throw new Error('el cifrado del sistema no esta disponible');
        out[key] = cipher;
        n += 1;
      } else {
        out[key] = value;
      }
    }
    return { out, n };
  };
  const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v);
  let total = 0;
  const next = { ...raw };
  try {
    if (Array.isArray(raw.accounts)) {
      next.accounts = [];
      for (const acc of raw.accounts) {
        if (acc && isMap(acc.credentials)) {
          const { out, n } = await encryptMap(acc.credentials);
          total += n;
          next.accounts.push({ ...acc, credentials: out });
        } else {
          next.accounts.push(acc);
        }
      }
    }
    if (isMap(raw.credentials)) {
      const { out, n } = await encryptMap(raw.credentials);
      total += n;
      next.credentials = out;
    }
  } catch (err) {
    noteLegacy(`${err.message}; se dejan como estan`);
    return 0;
  }
  if (total === 0) return 0;
  let copyPath = null;
  try {
    let copy = path.join(path.dirname(file), `config.pre-cifrado-${stamp(now)}.json`);
    for (let n = 2; fs.existsSync(copy); n += 1) {
      copy = path.join(path.dirname(file), `config.pre-cifrado-${stamp(now)}-${n}.json`);
    }
    fs.copyFileSync(file, copy);
    write(next);
    copyPath = copy;
  } catch (err) {
    // Sin copia o sin escritura, el fichero original queda intacto.
    noteLegacy(`no se pudo migrar (${err.message})`);
    return 0;
  }
  cache = null;
  await dropCopyIfVerified(file, copyPath, raw);
  return total;
}

/**
 * Lee el config.json recien escrito, lo descifra y comprueba que cada
 * credencial coincide con la original en claro. Solo entonces borra copy
 * (la que creo esta misma migracion, dentro de la carpeta de datos). Si algo
 * no coincide o no se puede descifrar, la conserva y lo anota una vez, sin valores.
 */
async function dropCopyIfVerified(file, copy, original) {
  try {
    if (!copy || path.dirname(copy) !== path.dirname(file) || !path.basename(copy).startsWith('config.pre-cifrado-')) return;
    crypto.forget(); // que descifre de verdad, no de lo recordado al cifrar
    const written = JSON.parse(fs.readFileSync(file, 'utf8'));
    const pairs = [];
    const collect = (a, b) => {
      for (const [key, value] of Object.entries(a || {})) pairs.push([value, b && b[key]]);
    };
    (original.accounts || []).forEach((acc, i) => collect(acc && acc.credentials, written.accounts && written.accounts[i] && written.accounts[i].credentials));
    collect(original.credentials, written.credentials);
    for (const [plain, stored] of pairs) {
      if (typeof plain !== 'string' || !plain.trim() || crypto.isEncrypted(plain)) continue;
      const back = await crypto.decryptAsync(stored);
      if (back !== plain) throw new Error('lo escrito no descifra igual que el original');
    }
    fs.unlinkSync(copy);
  } catch (err) {
    noteLegacy(`no se pudo comprobar el descifrado; se conserva la copia en claro (${err.message})`, 'comprobar');
  }
}
/** Las cuentas tal como estan en disco (sin descifrar). */
function rawAccounts() {
  const file = readFile();
  return Array.isArray(file.accounts) ? file.accounts.filter((a) => a && typeof a === 'object') : [];
}

/**
 * Descifra de antemano (API asincrona) las credenciales guardadas, para que
 * `load()`, que es sincrono, las lea. Se llama al arrancar la app.
 */
async function unlock() {
  const file = readFile();
  const values = [];
  for (const acc of Array.isArray(file.accounts) ? file.accounts : []) {
    for (const value of Object.values((acc && acc.credentials) || {})) {
      if (crypto.isEncrypted(value)) values.push(value);
    }
  }
  await crypto.prime(values);
  cache = null;
}

/**
 * Migraciones de una sola vez sobre el fichero leído. Ahora mismo no queda
 * ninguna: `hoverCloseDelay6s` (el cierre diferido) y `hoverModeFromShowOnHover`
 * ya no existen, porque sus claves se descartan en `normalize()`. Los
 * indicadores que queden en un fichero viejo son inofensivos y se conservan.
 */
function migrate(file) {
  const done = file.migrations && typeof file.migrations === 'object' ? { ...file.migrations } : {};
  return { ...file, migrations: done };
}

/** `fastRefreshSeconds`: entero >= MIN_FAST_REFRESH_SECONDS; lo que no es un numero positivo, 30. */
function normalizeFastSeconds(value) {
  return clampSeconds(value, MIN_FAST_REFRESH_SECONDS, DEFAULTS.fastRefreshSeconds);
}

/** `panelPosition` valido: {x, y} finitos (redondeados), o null. */
function normalizePosition(value) {
  if (!value || typeof value !== 'object') return null;
  const x = Number(value.x);
  const y = Number(value.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: Math.round(x), y: Math.round(y) };
}

/** Dias minimo y maximo que se conserva el historial. */
const MIN_HISTORY_DAYS = 7;
const MAX_HISTORY_DAYS = 365;

/**
 * `history` valido: `enabled` solo booleano (si no, true) y `days` entero entre
 * 7 y 365 (lo que no es un numero positivo, 60). Siempre un objeto nuevo:
 * nadie debe poder tocar DEFAULTS a traves de la configuracion.
 */
function normalizeHistory(value) {
  const h = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const days = Number(h.days);
  return {
    enabled: typeof h.enabled === 'boolean' ? h.enabled : DEFAULTS.history.enabled,
    spark: typeof h.spark === 'boolean' ? h.spark : DEFAULTS.history.spark,
    days:
      h.days === null || h.days === '' || !Number.isFinite(days) || days <= 0
        ? DEFAULTS.history.days
        : Math.min(MAX_HISTORY_DAYS, Math.max(MIN_HISTORY_DAYS, Math.round(days))),
  };
}

/** `shortcut` valido: `enabled` solo booleano (si no, false); un acelerador no valido vuelve al de serie. */
function normalizeShortcut(value) {
  const s = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    enabled: s.enabled === true,
    accelerator: shortcutModule.validate(s.accelerator) ? s.accelerator.trim() : DEFAULTS.shortcut.accelerator,
  };
}

/** Limites de un umbral de color y separacion minima entre el rojo y el amarillo. */
const MIN_THRESHOLD = 0.05;
const MAX_THRESHOLD = 0.95;
const MIN_THRESHOLD_GAP = 0.05;

/**
 * `thresholds` validos (S7): numeros entre 0,05 y 0,95 con `critical` al menos
 * 0,05 por debajo de `warning`. Cada valor invalido (o ausente) toma el de
 * serie; si el par resultante rompe el invariante, valen los dos de serie.
 * Siempre un objeto nuevo: nadie debe poder tocar DEFAULTS.
 */
function normalizeThresholds(value) {
  const t = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const valid = (n) => typeof n === 'number' && Number.isFinite(n) && n >= MIN_THRESHOLD && n <= MAX_THRESHOLD;
  const warning = valid(t.warning) ? t.warning : DEFAULTS.thresholds.warning;
  const critical = valid(t.critical) ? t.critical : DEFAULTS.thresholds.critical;
  // Tolerancia: 0,30 - 0,25 da 0,04999… en coma flotante.
  if (warning - critical < MIN_THRESHOLD_GAP - 1e-9) return { ...DEFAULTS.thresholds };
  return { warning, critical };
}

/** Rellena los huecos y normaliza los tipos del archivo de configuración. */
function normalize(file, decrypt = true) {
  file = migrate(file);
  const base = { ...DEFAULTS, ...file };
  // Solo se copian objetos planos: `{ ...'x' }` da `{ 0: 'x' }` y
  // `{ ...[1] }` da `{ 0: 1 }`, que no son mapas por proveedor.
  const plain = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? { ...value } : {});
  base.providers = plain(file.providers);
  base.credentials = plain(file.credentials);
  let accounts = Array.isArray(file.accounts)
    ? file.accounts.filter((a) => a && typeof a === 'object').map((a) => ({ ...a }))
    : [];
  // Descifrar las credenciales al leer (a menos que estemos preparando para
  // guardar, donde decrypt=false para no descifrar y volver a cifrar).
  if (decrypt) accounts = decryptAccounts(accounts);
  base.accounts = accounts;
  // Normalizar los ajustes de actualizaciones.
  if (typeof base.updateCheck !== 'boolean') base.updateCheck = DEFAULTS.updateCheck;
  if (typeof base.updateAutoDownload !== 'boolean') {
    base.updateAutoDownload = DEFAULTS.updateAutoDownload;
  }
  if (typeof base.updateInstallOnQuit !== 'boolean') {
    base.updateInstallOnQuit = DEFAULTS.updateInstallOnQuit;
  }
  // `pinned` solo vale si es true; cualquier otra cosa es false.
  base.pinned = base.pinned === true;
  base.panelPosition = normalizePosition(base.panelPosition);
  base.fastRefresh = base.fastRefresh === true;
  base.fastRefreshSeconds = normalizeFastSeconds(base.fastRefreshSeconds);
  // Solo el techo: lo que no es un numero lo resuelve main.js con el de serie.
  const refresh = Number(base.refreshSeconds);
  if (Number.isFinite(refresh) && refresh > MAX_REFRESH_SECONDS) base.refreshSeconds = MAX_REFRESH_SECONDS;
  // Ajustes del raton eliminados: se borran de la configuracion en memoria
  // (y del archivo en el siguiente guardado) para que nadie los lea.
  for (const key of OBSOLETE_KEYS) delete base[key];
  // Avisos de cuota: un config sin la clave (o con basura) toma los de serie.
  // Se copia: nadie debe poder tocar DEFAULTS a traves de la configuracion.
  const alerts = file.alerts && typeof file.alerts === 'object' && !Array.isArray(file.alerts) ? file.alerts : {};
  base.alerts = {
    enabled: typeof alerts.enabled === 'boolean' ? alerts.enabled : DEFAULTS.alerts.enabled,
    warning: typeof alerts.warning === 'boolean' ? alerts.warning : DEFAULTS.alerts.warning,
  };
  base.history = normalizeHistory(file.history);
  base.shortcut = normalizeShortcut(file.shortcut);
  base.thresholds = normalizeThresholds(file.thresholds);
  // `compact` solo vale si es true; cualquier otra cosa es false.
  base.compact = file.compact === true;
  const UPDATE_CHANNELS = ['auto', 'stable', 'beta'];
  if (!UPDATE_CHANNELS.includes(base.updateChannel)) base.updateChannel = DEFAULTS.updateChannel;
  return base;
}

function load() {
  if (!cache) cache = normalize(readFile());
  return cache;
}

/** Sello de fecha local `AAAAMMDD-HHMMSS` para el nombre de la copia. */
function stamp(date) {
  const p = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-` +
    `${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`
  );
}

/**
 * Si el config.json que hay en disco NO se puede leer (JSON cortado a media
 * escritura, o algo que no es un objeto), lo copia a
 * `config.ilegible-<fecha>.json` antes de que se escriba encima.
 *
 * Por que: al leerlo, la app arranca con los valores por defecto (no puede
 * hacer otra cosa) y el siguiente guardado lo pisa. En v1.0.0 eso solo
 * pasaba al pulsar "Guardar" en la configuracion; ahora guardan tambien la
 * chincheta y el arrastre del panel, asi que un fichero roto se perdia (con
 * las cuentas y sus credenciales) al primer gesto, sin aviso. Con la copia, lo
 * que hubiera se puede recuperar a mano.
 *
 * Un fichero vacio o inexistente no tiene nada que perder: no se copia.
 * @returns {string|null} ruta de la copia, o null si no hacia falta.
 */
function preserveUnreadable(file, now = new Date()) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  if (!text.trim()) return null;
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return null;
  } catch {
    /* ilegible: se copia */
  }
  let copy = path.join(path.dirname(file), `config.ilegible-${stamp(now)}.json`);
  for (let n = 2; fs.existsSync(copy); n += 1) {
    copy = path.join(path.dirname(file), `config.ilegible-${stamp(now)}-${n}.json`);
  }
  try {
    fs.copyFileSync(file, copy);
    console.error(`[usagia] config.json ilegible: copia en ${copy} antes de escribir encima`);
    return copy;
  } catch (err) {
    // Sin copia no se escribe encima: lo que hubiera se perderia.
    throw new Error(`config.json ilegible y no se pudo copiar (${err.message})`);
  }
}

/**
 * Escribe la configuración en disco y actualiza la caché.
 * @throws si no se puede escribir: la caché NO se toca, para que la app no
 *   siga con una configuración que no existe en disco.
 */
function write(next) {
  const file = configPath();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    preserveUnreadable(file);
    // Atomico: se escribe aparte y se renombra (mismo volumen). Un corte a
    // mitad deja el config.json anterior intacto, nunca uno truncado.
    writeFileAtomic(file, JSON.stringify(next, null, 2));
  } catch (err) {
    console.error('[usagia] no se pudo guardar la configuración:', err.message);
    throw new Error(`no se pudo guardar ${file}: ${err.message}`);
  }
  cache = next;
}

/**
 * Aplica un parche y lo persiste.
 * @throws si el disco falla (antes se devolvía la config "guardada" igual y
 *   la ventana decía "Guardado" aunque no se hubiera escrito nada).
 */
function save(patch) {
  // Cifrar las credenciales del parche ANTES de mezclar con la config actual.
  const patchWithEncrypted = patch && patch.accounts
    ? { ...patch, accounts: encryptAccounts(patch.accounts) }
    : patch;
  // normalize(decrypt=false) para no descifrar lo que ya viene cifrado.
  const toWrite = normalize({ ...migrate(readFile()), ...(patchWithEncrypted || {}) }, /* decrypt */ false);
  write(toWrite);
  // Invalidar la caché para que la siguiente lectura descifre de nuevo.
  cache = null;
  return load();
}

/** Vacía la caché: la siguiente lectura vuelve al archivo. */
function invalidate() {
  cache = null;
}

function isProviderEnabled(id, fallback = true) {
  const entry = load().providers[id];
  if (!entry || typeof entry.enabled !== 'boolean') return fallback;
  return entry.enabled;
}

module.exports = {
  load,
  save,
  write,
  invalidate,
  unlock,
  encryptLegacyPlaintext,
  encryptAccountsAsync,
  rawAccounts,
  isProviderEnabled,
  configPath,
  userDataDir,
  isEncryptionAvailable: crypto.isAvailable,
  DEFAULTS,
  OBSOLETE_KEYS,
  MIN_FAST_REFRESH_SECONDS,
  MAX_REFRESH_SECONDS,
  normalizeHistory,
  normalizeShortcut,
  normalizeThresholds,
};
