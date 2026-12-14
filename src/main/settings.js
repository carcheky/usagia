'use strict';

// Ventana de configuración: cuentas (una o varias por proveedor) y ajustes
// generales. Es una ventana normal, con su propio preload y su propio canal
// IPC: el renderer solo puede pedir lo que se expone en `settings-preload.js`.

const path = require('path');
const { BrowserWindow, ipcMain, shell } = require('electron');

const config = require('./config');
const crypto = require('./crypto');
const crashLog = require('./crash-log');
// IPC solo de paginas de la app; la ventana no navega ni abre otras (AUD-14).
const guard = require('./ipc-guard');
const instances = require('./instances');
const autostart = require('./autostart');
const shortcut = require('./shortcut');
const updates = require('./updates');
const { byId } = require('./providers');

let win = null;
let onSaved = () => {};

/** Las fases que puede tener la actualizacion (ver src/main/main.js). */
const UPDATE_PHASES = ['idle', 'available', 'downloading', 'ready', 'installing', 'error'];

/**
 * De donde lee la ventana el estado de la actualizacion. Lo pone
 * `register({ updateState })` con el getter del proceso principal.
 */
let updateStateHook = null;

/**
 * El estado de la actualizacion que ve la ventana, saneado: una fase que no
 * exista vuelve a `idle` y el porcentaje se recorta a 0..100.
 *
 * @param {object} state {phase, version, percent, error}
 */
function updatePayload(state) {
  const s = state && typeof state === 'object' ? state : {};
  const percent = Number(s.percent);
  return {
    phase: UPDATE_PHASES.includes(s.phase) ? s.phase : 'idle',
    version: typeof s.version === 'string' ? s.version : '',
    percent: Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0,
    error: typeof s.error === 'string' ? s.error : '',
    // Bajada de versión por cambio de canal: la ventana lo dice claro.
    downgrade: s.downgrade === true,
    channel: s.channel === 'stable' || s.channel === 'beta' ? s.channel : '',
  };
}

/**
 * De donde lee la ventana de configuracion el estado de la actualizacion.
 *
 * Lo pone `register({ updateState })` (el proceso principal pasa su getter).
 * Se exporta para poder probarlo sin Electron.
 */
function setUpdateStateHook(fn) {
  updateStateHook = typeof fn === 'function' ? fn : null;
}

/**
 * Del historial de consumo (S3) la ventana solo necesita saber cuanto ocupa y
 * poder borrarlo. Lo pone `register({ historySize, historyClear })` con los del
 * proceso principal (que es quien lleva el estado del historial).
 */
let historyHooks = { size: () => 0, clear: () => false };

/** Se exporta para probarlo sin Electron. `null` deja los ganchos de serie. */
function setHistoryHooks(hooks) {
  historyHooks = {
    size: hooks && typeof hooks.size === 'function' ? hooks.size : () => 0,
    clear: hooks && typeof hooks.clear === 'function' ? hooks.clear : () => false,
  };
}

function preloadPath() {
  return path.join(__dirname, '..', 'preload', 'settings-preload.js');
}

/** Abre la ventana (o la trae al frente si ya estaba). */
function open() {
  if (win && !win.isDestroyed()) {
    win.show();
    win.focus();
    return win;
  }

  win = new BrowserWindow({
    width: 780,
    height: 660,
    minWidth: 640,
    minHeight: 480,
    title: 'Usagia · Configuración',
    backgroundColor: '#14161b',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: preloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      // El preload solo usa contextBridge e ipcRenderer: con sandbox:true el
      // renderer no tiene acceso al sistema de ficheros.
      sandbox: true,
    },
  });

  if (typeof win.removeMenu === 'function') win.removeMenu();
  // Renderer caido: se anota en crash.log, sin recargar ni relanzar (AUD-07).
  crashLog.watch(win, 'configuracion');
  guard.lockDown(win);
  win.loadURL('app://bundle/settings.html');
  win.once('ready-to-show', () => {
    win.show();
    console.log('[usagia] ventana de configuracion abierta');
  });
  win.on('closed', () => {
    win = null;
  });
  return win;
}

function get() {
  return win;
}

/**
 * El `app` de Electron, o null cuando el módulo se carga en Node puro (las
 * pruebas: `require('electron')` devuelve la ruta del binario, no el módulo).
 */
function electronApp() {
  try {
    const electron = require('electron');
    const candidate = electron && electron.app;
    return candidate && typeof candidate.getVersion === 'function' ? candidate : null;
  } catch {
    return null;
  }
}

/** Lo que `autostart` necesita del entorno (se lee al momento: las pruebas cambian la plataforma). */
function startupContext(appRef) {
  return { app: appRef, platform: process.platform, env: process.env };
}

/** Datos que necesita el renderer para pintar el formulario. */
function snapshot() {
  const cfg = config.load();
  const appRef = electronApp();
  const currentVersion = (appRef && appRef.getVersion()) || '0.0.0';
  // Iniciar con Windows: lo dice el registro del sistema, no config.json (S6).
  const startup = autostart.snapshot(startupContext(appRef));
  return {
    catalog: instances.catalog(),
    accounts: instances.list().map((acc) =>
      acc.credentialUnreadable
        ? { ...acc, notice: UNREADABLE_NOTICE }
        : acc
    ),
    general: {
      refreshSeconds: cfg.refreshSeconds,
      fastRefreshSeconds: cfg.fastRefreshSeconds,
      debug: cfg.debug,
      updateCheck: cfg.updateCheck,
      updateChannel: cfg.updateChannel,
      updateAutoDownload: cfg.updateAutoDownload,
      updateInstallOnQuit: cfg.updateInstallOnQuit,
      alerts: { ...cfg.alerts },
      launchAtLogin: startup.enabled,
      history: { ...cfg.history },
      shortcut: { ...cfg.shortcut },
      thresholds: { ...cfg.thresholds },
      compact: cfg.compact,
    },
    // Resultado del ultimo registro del atajo global (la ventana lo pinta al abrirse).
    shortcutStatus: shortcut.status(),
    startup: { available: startup.available, reason: startup.reason },
    // Lo que ocupa history.jsonl (el boton «Borrar historial» lo deja a 0).
    historyBytes: Number(historyHooks.size()) || 0,
    currentVersion,
    // La ventana necesita saber si este binario se puede actualizar solo.
    autoUpdate: updates.canAutoUpdate({
      platform: process.platform,
      packaged: Boolean(appRef && appRef.isPackaged),
      env: process.env,
    }),
    // Y en qué punto está la actualización: sin esto, el botón de instalar
    // saldría siempre, incluso sin nada que instalar.
    update: updatePayload(updateStateHook ? updateStateHook() : null),
    configPath: config.configPath(),
  };
}

/** Aviso de la cuenta cuya clave guardada no se puede descifrar aqui (AUD-04). */
const UNREADABLE_NOTICE =
  'Hay una clave guardada que este equipo no puede descifrar (se cifró en otro equipo o con otro usuario). ' +
  'Pega una nueva; si dejas el campo vacío, se conserva la guardada.';

/**
 * Las cuentas que llegan sin clave conservan la clave cifrada de disco que no
 * se pudo descifrar: la ventana nunca la tuvo, asi que un campo vacio no
 * significa «borrarla» (AUD-04). Una clave nueva la sustituye.
 */
function keepUnreadable(accounts) {
  const stored = new Map(config.rawAccounts().map((acc) => [acc.id, acc]));
  return accounts.map((acc) => {
    if (acc.credentials && acc.credentials.apiKey) return acc;
    const cipher = stored.get(acc.id)?.credentials?.apiKey;
    if (!crypto.isEncrypted(cipher) || crypto.decrypt(cipher) !== null) return acc;
    return { ...acc, credentials: { ...acc.credentials, apiKey: cipher } };
  });
}

/** Normaliza lo que llega del renderer antes de tocar el archivo. */
function sanitizeAccounts(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const used = new Set();
  const accounts = list
    .map((entry) => instances.normalizeAccount(entry, used))
    .filter(Boolean);
  // Los ids tienen que ser unicos: son la clave de los resultados y de las
  // caches por cuenta (ver instances.uniqueIds).
  return instances.uniqueIds(accounts);
}

/** Un numero positivo de verdad, o null (vacio, 0, negativo, texto). */
function positiveNumber(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Ajustes generales que llegan del renderer, saneados (solo lo valido entra en el parche). */
function generalPatch(raw) {
  const general = raw || {};
  const patch = {};
  // Un campo vacio NO cambia nada: ni 0 ni un valor por defecto silencioso.
  // (`Number('')` es 0, que es como llegaba un campo vacio antes.)
  const refresh = positiveNumber(general.refreshSeconds);
  // Techo de 1 dia (config.MAX_REFRESH_SECONDS): mas alla, setInterval se
  // desborda y refresca cada milisegundo (AUD-05).
  const max = config.MAX_REFRESH_SECONDS;
  if (refresh !== null) patch.refreshSeconds = Math.min(max, Math.max(30, Math.round(refresh)));
  // Refresco rapido (doble clic en ↻): mismo criterio, con su propio suelo.
  // El estado (activo o no) no pasa por aqui: lo alterna el doble clic.
  const fast = positiveNumber(general.fastRefreshSeconds);
  if (fast !== null) patch.fastRefreshSeconds = Math.min(max, Math.max(config.MIN_FAST_REFRESH_SECONDS, Math.round(fast)));
  // OJO: `showOnHover`, `hoverMode` y `hoverCloseDelayMs` ya no existen (el
  // raton no tiene ajustes y el ocultado automatico sin chincheta tiene un
  // retraso fijo, panelLogic.AUTO_HIDE_MS). Si alguien los manda, se
  // ignoran. `pinned` y `panelPosition` tampoco pasan por aqui: los
  // cambian la chincheta y el arrastre del panel.
  if (typeof general.debug === 'boolean') {
    patch.debug = general.debug;
  }
  if (typeof general.updateCheck === 'boolean') {
    patch.updateCheck = general.updateCheck;
  }
  if (['auto', 'stable', 'beta'].includes(general.updateChannel)) {
    patch.updateChannel = general.updateChannel;
  }
  if (typeof general.updateAutoDownload === 'boolean') {
    patch.updateAutoDownload = general.updateAutoDownload;
  }
  if (typeof general.updateInstallOnQuit === 'boolean') {
    patch.updateInstallOnQuit = general.updateInstallOnQuit;
  }
  // Avisos de cuota: solo booleanos; lo que falte o no lo sea conserva lo guardado.
  if (general.alerts && typeof general.alerts === 'object' && !Array.isArray(general.alerts)) {
    const current = config.load().alerts;
    patch.alerts = {
      enabled: typeof general.alerts.enabled === 'boolean' ? general.alerts.enabled : current.enabled,
      warning: typeof general.alerts.warning === 'boolean' ? general.alerts.warning : current.warning,
    };
  }
  // Historial de consumo: casilla booleana y dias (7..365); lo que falte o no
  // valga conserva lo guardado.
  if (general.history && typeof general.history === 'object' && !Array.isArray(general.history)) {
    const current = config.load().history;
    const days = positiveNumber(general.history.days);
    patch.history = config.normalizeHistory({
      enabled: typeof general.history.enabled === 'boolean' ? general.history.enabled : current.enabled,
      days: days !== null ? days : current.days,
      spark: typeof general.history.spark === 'boolean' ? general.history.spark : current.spark,
    });
  }
  // Atajo global: un acelerador no valido no se guarda (se conserva el que habia);
  // «Formato no valido» se lo dice `settings:save` a la ventana.
  if (general.shortcut && typeof general.shortcut === 'object' && !Array.isArray(general.shortcut)) {
    const current = config.load().shortcut;
    patch.shortcut = {
      enabled: typeof general.shortcut.enabled === 'boolean' ? general.shortcut.enabled : current.enabled,
      accelerator: shortcut.validate(general.shortcut.accelerator) ? general.shortcut.accelerator.trim() : current.accelerator,
    };
  }
  // Umbrales de color (S7): solo un par valido entra (rango e invariante
  // critical < warning); si no, se conserva lo guardado. La ventana ya avisa.
  const thr = general.thresholds;
  if (thr && typeof thr === 'object' && !Array.isArray(thr)) {
    const normalized = config.normalizeThresholds(thr);
    if (normalized.warning === thr.warning && normalized.critical === thr.critical) patch.thresholds = normalized;
  }
  // Vista compacta (S10): solo booleanos.
  if (typeof general.compact === 'boolean') patch.compact = general.compact;
  return patch;
}

/** Prueba una credencial sin guardarla. */
async function test(payload) {
  const provider = byId(payload?.provider);
  if (!provider) {
    return { status: 'error', error: 'proveedor desconocido', summary: '' };
  }

  const instance = {
    id: 'test',
    provider: provider.id,
    label: payload?.label || provider.label,
    enabled: true,
    credentials: instances.normalizeAccount(
      { provider: provider.id, label: payload?.label || provider.label, credentials: payload?.credentials },
      new Set()
    )?.credentials || {},
  };

  try {
    const result = await provider.fetchUsage({ config: config.load(), instance, noCache: true });
    return {
      status: result.status || 'error',
      summary: result.summary || '',
      error: result.error || '',
      note: result.note || '',
      source: result.source || '',
    };
  } catch (err) {
    return { status: 'error', summary: '', error: err?.message || String(err), note: '', source: '' };
  }
}

/**
 * Registra los handlers IPC. Se llama una vez al arrancar la app.
 * `hooks` puede traer `onSaved` (configuración guardada) y `applyUpdate`
 * (instalar la actualización ahora, con su relanzado).
 */
function register(hooks = {}) {
  onSaved = typeof hooks.onSaved === 'function' ? hooks.onSaved : () => {};
  const applyUpdate = typeof hooks.applyUpdate === 'function' ? hooks.applyUpdate : () => false;
  // La busqueda del proceso principal (manual, con canal). Sin ella (pruebas
  // sin proceso principal) se pregunta directamente.
  const checkUpdates = typeof hooks.checkUpdates === 'function' ? hooks.checkUpdates : null;
  // El estado de la actualizacion (lo lleva el proceso principal).
  setUpdateStateHook(hooks.updateState);
  setHistoryHooks({ size: hooks.historySize, clear: hooks.historyClear });
  // Registrar el atajo global (lo hace el proceso principal, que tiene globalShortcut).
  const applyShortcut = typeof hooks.applyShortcut === 'function' ? hooks.applyShortcut : null;
  // Cambiar de canal: descarga la ultima version de ese canal (proceso principal).
  const switchChannel = typeof hooks.switchChannel === 'function' ? hooks.switchChannel : null;

  guard.handle(ipcMain, 'settings:get', () => snapshot());

  guard.handle(ipcMain, 'settings:save', async (_event, payload) => {
    const accounts = keepUnreadable(sanitizeAccounts(payload?.accounts));
    const patch = { accounts, ...generalPatch(payload?.general) };
    const previousChannel = config.load().updateChannel;
    // Iniciar con Windows va al registro del sistema, no a config.json. Solo se
    // toca si llega un booleano (no en cada guardado) y si se puede.
    if (typeof payload?.general?.launchAtLogin === 'boolean') {
      const done = autostart.apply(startupContext(electronApp()), payload.general.launchAtLogin);
      if (!done.ok && done.reason && !/^solo en/.test(done.reason)) {
        console.error('[usagia] no se pudo cambiar el inicio con Windows:', done.reason);
      }
    }
    try {
      // Las claves se cifran con la API asincrona de safeStorage (la sincrona
      // desaparece en Electron 46). Si el cifrado no esta disponible, NO se
      // guarda nada en claro: la ventana recibe el error (AUD-01).
      patch.accounts = await config.encryptAccountsAsync(accounts);
      config.save(patch);
    } catch (err) {
      // El disco o el cifrado han fallado: se le dice al usuario, no "Guardado".
      return { ok: false, error: err.message, accounts };
    }
    onSaved();
    const result = { ok: true, accounts };
    // Atajo global: se aplica ya y la ventana recibe el estado real del registro.
    if (payload?.general?.shortcut && typeof payload.general.shortcut === 'object') {
      const typed = payload.general.shortcut.accelerator;
      const badFormat = typed !== undefined && !shortcut.validate(typed);
      const applied = (applyShortcut && applyShortcut()) || shortcut.status();
      const final = badFormat ? { ok: false, reason: 'formato' } : applied;
      result.shortcut = { ok: final.ok, reason: final.reason, message: shortcut.message(final) };
    }
    // Solo si el canal CAMBIA de verdad (no en cada guardado) y es uno
    // explicito: `auto` no instala nada, sigue la regla del mismo tipo.
    const channel = patch.updateChannel;
    if (switchChannel && channel && channel !== previousChannel && (channel === 'stable' || channel === 'beta')) {
      try {
        result.channelSwitch = await switchChannel(channel);
      } catch (err) {
        // Un fallo al buscar no puede deshacer lo guardado.
        result.channelSwitch = { available: false, channel, error: err.message };
      }
    }
    return result;
  });

  guard.handle(ipcMain, 'settings:test', (_event, payload) => test(payload));

  guard.handle(ipcMain, 'settings:reveal', () => {
    const file = config.configPath();
    shell.showItemInFolder(file);
    return { ok: true, path: file };
  });

  // Abrir la web del proveedor: el "Obtener token" y el "Página del
  // proveedor" de cada cuenta. Solo http(s): el renderer no elige otra cosa.
  guard.handle(ipcMain, 'settings:open', (_event, url) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
      return { ok: false, error: 'url no válida' };
    }
    shell.openExternal(url);
    return { ok: true };
  });

  guard.on(ipcMain, 'settings:close', () => {
    if (win && !win.isDestroyed()) win.close();
  });

  // «Buscar ahora»: pasa por la busqueda del proceso principal (asi cambian
  // el aviso del panel, la fase y la zona de esta ventana) con el canal que
  // haya en el desplegable, aunque aun no se haya guardado. Es manual:
  // funciona con la busqueda automatica apagada.
  guard.handle(ipcMain, 'settings:checkUpdates', async (_event, channel) => {
    const wanted = ['auto', 'stable', 'beta'].includes(channel) ? channel : undefined;
    if (checkUpdates) return (await checkUpdates(wanted)) || { available: false };
    const cfg = config.load();
    const appRef = electronApp();
    const currentVersion = (appRef && appRef.getVersion()) || '0.0.0';
    return updates.checkForUpdates(currentVersion, wanted || cfg.updateChannel);
  });

  // «Borrar historial»: la confirmacion ya la pidio la ventana.
  guard.handle(ipcMain, 'settings:clearHistory', () => {
    const ok = historyHooks.clear() === true;
    return ok ? { ok: true, bytes: Number(historyHooks.size()) || 0 } : { ok: false, error: 'no se pudo borrar el historial' };
  });

  // Instalar la actualización ya, desde la ventana de configuración.
  guard.handle(ipcMain, 'settings:applyUpdate', () => ({ ok: Boolean(applyUpdate()) }));
}

module.exports = {
  open,
  get,
  register,
  snapshot,
  test,
  sanitizeAccounts,
  generalPatch,
  updatePayload,
  setUpdateStateHook,
  setHistoryHooks,
};
