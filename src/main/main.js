'use strict';

const fs = require('fs');
const path = require('path');
const { app, Tray, Menu, screen, nativeImage, ipcMain, shell, protocol, clipboard, dialog, globalShortcut } = require('electron');

const config = require('./config');
const logFile = require('./log-file');
const crashLog = require('./crash-log');
const report = require('./report');
const watchdog = require('./watchdog');
// IPC solo de paginas de la app (AUD-14).
const guard = require('./ipc-guard');
const card = require('./card');
const cardState = require('./card-state');
const hover = require('./hover');
const covered = require('./covered');
const panelLogic = require('./panel-logic');
const { createPanelTrace } = require('./panel-trace');
const instances = require('./instances');
const settings = require('./settings');
const availability = require('./availability');
const { createAlerts } = require('./alerts');
const { createHistory, windowIds } = require('./history');
const { sparkMap } = require('./spark');
const freshness = require('./freshness');
const tooltip = require('./tooltip');
const updates = require('./updates');
const updateCheckPolicy = require('./update-check-policy');
// Instalacion de la actualizacion (descarga, instalador y relanzado): la
// parte con efectos, aparte de la decision de `updates.js`.
const install = require('./update-install');
// Manifiesto firmado con la clave Ed25519 fijada en la app (AUD-02).
const manifest = require('./update-manifest');
// La cabecera de la fila y la linea del menu: funciones puras, probadas en
// scripts/test-local.js.
const { shortSummary, primarySummary, fullSummary } = require('./summary');
const historyExport = require('./export');
const shortcutModule = require('./shortcut');
const { byId } = require('./providers');

const MARKER = 'Usagia';
const ASSETS = path.join(__dirname, '..', '..', 'assets');
// Presupuesto del tooltip del sistema (ver src/main/tooltip.js).
const TOOLTIP_MAX = tooltip.TOOLTIP_MAX;

// La vista previa de la configuracion trabaja sobre una carpeta de datos
// temporal: al pulsar "Guardar" no debe tocar la configuracion de verdad.
const PREVIEW_CONFIG_DIR =
  process.argv.includes('--settings')
    ? path.join(require('os').tmpdir(), 'usagia-preview-settings')
    : null;
if (PREVIEW_CONFIG_DIR) {
  app.setPath('userData', PREVIEW_CONFIG_DIR);
}

// En un entorno sin GPU utilizable (el sandbox de DSH, un contenedor, un RDP
// sin aceleracion) Chromium mata la app al arrancar: "GPU process isn't
// usable. Goodbye.". Las vistas previas se lanzan con la GPU dentro del
// proceso (--in-process-gpu, lo pone el script de npm) para que funcionen en
// cualquier sitio; la app de bandeja no se toca, porque ahi si se quiere el
// proceso de GPU aparte.
if (process.argv.includes('--preview') || process.argv.includes('--settings') || process.argv.includes('--smoke')) {
  app.commandLine.appendSwitch('disable-gpu');
}

let tray = null;
let anchorRect = null;
let state = { results: {}, updatedAt: 0, refreshing: false, updateInfo: null };
// El canal del estado de la tarjeta: decide si el estado se manda ahora o se
// queda pendiente hasta que la tarjeta se muestre (src/main/card-state.js).
const canal = cardState.createCardState((payload) => card.send('state', payload));
let refreshTimer = null;
// Cuando toca el siguiente tic de `refreshTimer` y cada cuanto: la cabecera
// del panel cuenta atras hasta ahi.
let nextRefreshAt = 0;
let refreshEverySeconds = 0;
let anchorTimer = null;
let pollTimer = null;
let updateCheckTimer = null;
let lastPanelUpdateCheckAt = 0;

/**
 * En modo debug, comprueba actualizaciones cada vez que se muestra el panel
 * (con enfriamiento). No se espera: el panel sale al instante. La hora se
 * anota al lanzarla, para que un fallo de red tampoco provoque ráfagas.
 */
function checkUpdatesOnPanelShown() {
  const cfg = config.load();
  const now = Date.now();
  if (!updateCheckPolicy.debeComprobarActualizaciones({
    debug: cfg.debug,
    updateCheck: cfg.updateCheck,
    ultimoChequeoMs: lastPanelUpdateCheckAt,
    ahoraMs: now,
  })) return;
  lastPanelUpdateCheckAt = now;
  checkForUpdates().catch((e) => console.log(`[usagia] comprobación al mostrar el panel: ${e.message}`));
}
let lastPointerLog = 0;

/* ------------------------------------------------------------------ datos */

// Cuentas activas (una o varias por proveedor) con su ultimo resultado, EN EL
// ORDEN de Configuracion (el del array `accounts`): es la unica fuente del
// orden de la tarjeta, del tooltip y del menu. Se recorre `instances.list()`,
// nunca `state.results` (cuyo orden es el de llegada de las respuestas).
function orderedResults() {
  return instances
    .list()
    .filter((instance) => instance.enabled)
    .map((instance) => {
      const provider = byId(instance.provider);
      return { instance, provider, result: state.results[instance.id] || null };
    })
    .filter((entry) => entry.provider);
}

/**
 * Trazas del panel (abrir y cerrar con clic, chincheta, arrastre, posicion,
 * ancla): en debug.log con el modo
 * debug, y por consola con --verbose (ver panel-trace.js).
 */
const panelTrace = createPanelTrace({
  isDebug: () => config.load().debug,
  isVerbose: () => process.argv.includes('--verbose'),
  logPath: () => path.join(config.userDataDir(), 'debug.log'),
  // Con tope y rotacion (AUD-06): la app vive meses en la bandeja.
  append: (file, text) => logFile.appendCapped(file, text),
});

/**
 * Escribe los resultados en debug.log si el modo debug esta activo.
 * El archivo esta en la carpeta de datos de la app y se puede enviar
 * para diagnosticar problemas.
 */
function writeDebugLog(results) {
  try {
    if (!config.load().debug) return;
    const logPath = path.join(config.userDataDir(), 'debug.log');
    const entry = {
      timestamp: new Date().toISOString(),
      results,
    };
    // Append: cada refresco anade una linea JSON (con tope y rotacion, AUD-06).
    logFile.appendCapped(logPath, JSON.stringify(entry) + '\n');
  } catch (err) {
    console.error('[usagia] no se pudo escribir debug.log:', err?.message || err);
  }
}

async function collect() {
  const cfg = config.load();
  const results = {};
  await Promise.all(
    instances
      .list()
      .filter((instance) => instance.enabled)
      .map(async (instance) => {
        const provider = byId(instance.provider);
        if (!provider) return;
        try {
          results[instance.id] = await provider.fetchUsage({ config: cfg, instance });
        } catch (err) {
          results[instance.id] = {
            status: 'error',
            summary: 'error',
            metrics: [],
            error: err?.message || String(err),
          };
        }
      })
  );
  return results;
}

let refreshInFlight = null;
let refreshQueued = false;

async function refresh() {
  // Un refresco en curso se reutiliza: dos collect() a la vez solo duplican
  // peticiones, y el que terminaba primero ponia refreshing=false con el
  // otro aun en marcha.
  // Si algo (guardar la configuracion) pide otro mientras tanto, se anota: ese
  // refresco leyo la config vieja, asi que se repite al terminar.
  if (refreshInFlight) {
    refreshQueued = true;
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    state.refreshing = true;
    broadcast();
    try {
      state.results = await collect();
      state.updatedAt = Date.now();
      state.failed = false;
      writeDebugLog(state.results);
      recordHistory();
      notifyQuota();
    } catch (err) {
      state.failed = true;
      console.error('[usagia] fallo el refresco:', err?.message || err);
    } finally {
      // Pase lo que pase, el estado no se queda "refrescando" para siempre
      // (eso bloqueaba todos los refrescos periodicos posteriores).
      state.refreshing = false;
      refreshInFlight = null;
    }
    updateTrayIcon();
    updateTooltip();
    broadcast();
    if (refreshQueued) {
      refreshQueued = false;
      return refresh();
    }
  })();
  return refreshInFlight;
}

/**
 * Tras suspender o desbloquear (S9): un refresco ~5 s despues (la red tarda en
 * volver). Un solo temporizador pendiente por evento (`resume` y
 * `unlock-screen` suelen llegar juntos). Si ya hay un refresco en marcha no se
 * pide otro (`refresh()` lo encolaria y lo repetiria). Si falla, la fila queda
 * en error y el siguiente tic normal la recupera: sin reintentos propios.
 */
const POWER_REFRESH_DELAY_MS = 5000;
let powerRefreshTimer = null;

function refreshAfterPower() {
  if (powerRefreshTimer) return;
  powerRefreshTimer = setTimeout(() => {
    powerRefreshTimer = null;
    if (!refreshInFlight) refresh();
  }, POWER_REFRESH_DELAY_MS);
}

/**
 * Si los datos de la tarjeta tienen más de 30 segundos, se vuelven a pedir.
 *
 * Se llama al ABRIRLA (hover, clic que la fija, activación de la app), no en
 * cada vuelta del sondeo del ratón. La regla vive en `freshness.js` para
 * poder probarla sin Electron.
 */
function refreshIfStale() {
  if (freshness.isStale(state.updatedAt)) refresh();
}

/**
 * Tono del icono de la bandeja: la salud GLOBAL de la cuota.
 *
 * No es "la peor de todas": una sola ventana de un solo proveedor al 100 %
 * (p. ej. la de 5 h de Claude, que se repone en un rato) no debe poner el
 * icono en rojo, que se lee como "no queda uso de nada". El criterio esta
 * en `availability.js`.
 */
function globalTone() {
  const results = orderedResults()
    .map(({ result }) => result)
    .filter(Boolean);
  return availability.computeAvailability(results, config.load().thresholds).tone;
}

/* ---------------------------------------------------------- actualizaciones */

/**
 * Obtiene la versión actual de la app.
 * En desarrollo es "0.0.0"; en producción es la que inyecta electron-builder.
 */
function currentVersion() {
  try {
    return app.getVersion() || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/**
 * Estado de la instalación de la actualización:
 *
 *   idle        -> no hay nada que instalar
 *   available   -> hay versión nueva (aún sin bajar)
 *   downloading -> bajando; `percent` avanza
 *   ready       -> bajada y lista: se instala al pulsar o al salir
 *   installing  -> lanzado el instalador; la app se va
 *   error       -> algo falló; queda el enlace a la release
 */
let updateState = { phase: 'idle', version: '', percent: 0, error: '' };
let downloadInFlight = null;
let installStarted = false;
let lastProgressBroadcast = 0;

/** Deja rastro de lo que hace el actualizador (la app no tiene consola). */
function updateLog(message) {
  install.appendLog(app.getPath('userData'), message);
}

/** ¿Se puede instalar sola? (NSIS en Windows, AppImage en Linux) */
function autoUpdateSupport() {
  return updates.canAutoUpdate({ platform: process.platform, packaged: app.isPackaged, env: process.env });
}

/** Última versión de la que ya se avisó, para no repetir el aviso cada 6 h. */
let notifiedVersion = null;

/**
 * Comprueba si hay una versión nueva y actualiza el estado (el aviso del
 * panel, la fase y la zona de la ventana de ajustes). Si hay una y se puede
 * instalar sola, empieza la descarga (si está activada la descarga sola).
 *
 * `updateCheck` apagado SOLO apaga la búsqueda automática: la manual
 * («Buscar actualizaciones» del menú, «Buscar ahora» de los ajustes) funciona
 * igual, y apagarlo no borra el aviso ni lo ya descargado.
 *
 * @param {object} [opts]
 * @param {boolean} [opts.manual] la pide el usuario
 * @param {string} [opts.channel] canal a usar (el del desplegable de ajustes);
 *   por defecto el guardado
 * @returns {Promise<object|null>} el resultado de `updates.checkForUpdates`,
 *   o null si no se busco
 */
async function checkForUpdates({ manual = false, channel } = {}) {
  const cfg = config.load();
  if (!cfg.updateCheck && !manual) return null;
  const effectiveChannel = ['auto', 'stable', 'beta'].includes(channel) ? channel : cfg.updateChannel;

  // Un re-chequeo (cambio de canal, guardar ajustes) no puede pisar lo que ya
  // está en marcha: si se está bajando o ya está lista, se respeta la fase.
  const busy = ['downloading', 'ready', 'installing'].includes(updateState.phase);
  const before = { ...updateState, info: state.updateInfo };
  if (updateState.phase === 'idle') {
    updateState = { phase: 'available', version: '', percent: 0, error: '' };
  }

  let result = null;
  try {
    result = await updates.checkForUpdates(currentVersion(), effectiveChannel);
    if (result.available && result.latest) {
      state.updateInfo = result.latest;
      // Si esta versión ya falló al instalarse, no se reintenta en bucle: se
      // avisa (con el registro del actualizador) y queda el enlace a la
      // release para bajarla a mano.
      if (install.hasFailed(app.getPath('userData'), result.latest.version)) {
        updateState = {
          phase: 'error',
          version: result.latest.version,
          percent: 0,
          error: 'ya falló al instalarse (mira updater\\update.log)',
        };
        updateLog(`la instalación de ${result.latest.version} falló antes; no se reintenta sola`);
        console.log(`[usagia] la instalación de ${result.latest.version} falló antes; no se reintenta sola`);
        broadcast();
        return result;
      }
      if (!busy) updateState = { phase: 'available', version: result.latest.version, percent: 0, error: '' };
      console.log(`[usagia] nueva versión disponible: ${result.latest.version}`);
      updateLog(`hay actualización: ${currentVersion()} -> ${result.latest.version} (canal ${result.channel})`);
      notifyUpdate(result.latest);
      broadcast();
      // Desatendido: si se puede instalar sola, se baja ya y queda lista
      // para instalarse al salir (o al pulsar el aviso).
      if (cfg.updateAutoDownload && autoUpdateSupport().ok) startDownload();
      return result;
    }
    if (result.error) {
      // No se pudo preguntar: lo que se sabia sigue valiendo.
      restoreUpdateState(before);
      console.log(`[usagia] error al buscar actualizaciones: ${result.error}`);
      updateLog(`no se pudo comprobar: ${result.error}`);
    } else if (!busy && !(state.updateInfo && state.updateInfo.channel === effectiveChannel)) {
      // (La oferta de un cambio de canal, p. ej. una bajada, sigue en pie
      // mientras el canal elegido sea ese: la busqueda normal no la borra.)
      // Al cambiar de canal o tras actualizar, el aviso viejo ya no vale. Lo
      // que se esta bajando o ya esta bajado se respeta.
      state.updateInfo = null;
      updateState = { phase: 'idle', version: '', percent: 0, error: '' };
    }
  } catch (err) {
    restoreUpdateState(before);
    console.log(`[usagia] error al buscar actualizaciones: ${err.message}`);
    updateLog(`no se pudo comprobar: ${err.message}`);
  }
  broadcast();
  return result;
}

/** Marcas de la actualizacion en curso (bajada por cambio de canal) que la ventana ensena. */
function updateFlags() {
  const info = state.updateInfo;
  return info && info.channel ? { downgrade: info.downgrade === true, channel: info.channel } : {};
}

/**
 * Cambiar de canal en Configuracion: busca la ULTIMA version de ese canal
 * (aunque sea mas antigua que la instalada: es una bajada deliberada), la
 * descarga y la deja lista. No instala sola: la ventana pregunta con
 * "Instalar ahora", y si se cierra la app se instala segun `updateInstallOnQuit`.
 *
 * @param {'stable'|'beta'} channel
 * @returns {Promise<object>} el resultado de `updates.checkChannelSwitch`
 */
async function switchUpdateChannel(channel) {
  const result = await updates.checkChannelSwitch(currentVersion(), channel, { platform: process.platform });
  // Lo que ya se esta instalando o bajando no se pisa.
  if (updateState.phase === 'installing' || downloadInFlight) return result;
  if (result.error) {
    updateLog(`no se pudo cambiar de canal a ${channel}: ${result.error}`);
    return result;
  }
  if (!result.available) {
    // Nada que ofrecer en este canal: el aviso viejo (de otro canal) ya no vale.
    state.updateInfo = null;
    updateState = { phase: 'idle', version: '', percent: 0, error: '' };
    updateLog(`canal ${channel}: ${result.noBinary ? 'ninguna release con instalador para este sistema' : 'ya tienes la ultima'}`);
    broadcast();
    return result;
  }
  // Solo se OFRECE una version que se pueda instalar de forma segura: su
  // manifiesto firmado tiene que validar con la clave fijada (AUD-02). Si no
  // (p. ej. la estable 1.0.0, anterior a los manifiestos), no se ofrece ni se
  // baja nada, y la ventana dice por que (fallo real del 2026-12-07).
  const verdict = await verifyOffer(result.latest, channel);
  if (!verdict.ok) {
    state.updateInfo = null;
    updateState = { phase: 'idle', version: '', percent: 0, error: '' };
    updateLog(`canal ${channel}: ${verdict.reason}`);
    broadcast();
    return { ...result, available: false, latest: null, unverifiable: true, version: result.latest.version, reason: verdict.reason };
  }
  state.updateInfo = { ...result.latest, downgrade: result.downgrade, channel };
  updateState = { phase: 'available', version: result.latest.version, percent: 0, error: '', downgrade: result.downgrade, channel };
  updateLog(`canal ${channel}: ${result.downgrade ? 'bajada' : 'subida'} ${currentVersion()} -> ${result.latest.version}`);
  broadcast();
  if (autoUpdateSupport().ok) startDownload();
  return result;
}

/**
 * ¿Se puede ofrecer esta version? Baja (solo) su manifiesto firmado y lo
 * valida con la clave fijada, antes de ofrecer ni bajar el instalador.
 * @returns {Promise<{ok: boolean, reason: string}>}
 */
async function verifyOffer(latest, channel) {
  const tipo = channel === 'beta' ? 'beta' : 'estable';
  const asset = updates.assetFor(latest, { platform: process.platform });
  const signed = await manifest.fetchAndVerify(latest, asset ? asset.name : '');
  if (signed.ok) return { ok: true, reason: signed.reason };
  if (/sin manifiesto/.test(signed.reason)) {
    return {
      ok: false,
      reason: `la ${tipo} publicada (${latest.version}) no lleva manifiesto firmado: no se puede instalar de forma segura; hace falta una ${tipo} firmada`,
    };
  }
  return { ok: false, reason: `la ${tipo} publicada (${latest.version}) no se puede verificar (${signed.reason}): no se instala` };
}

/** Vuelve al estado de la actualizacion de antes de una busqueda fallida. */
function restoreUpdateState(before) {
  const { info, ...phase } = before;
  state.updateInfo = info || null;
  updateState = phase;
  // «Disponible» sin version que lo respalde no es un estado real.
  if (!state.updateInfo && updateState.phase === 'available') {
    updateState = { phase: 'idle', version: '', percent: 0, error: '' };
  }
}

/**
 * Baja el binario de la versión nueva a la carpeta del actualizador.
 *
 * Si el fichero ya está descargado y coincide el tamaño, no se vuelve a
 * bajar: se marca listo. Así un reinicio a mitad de la instalación no
 * gasta 100 MB de más.
 */
function startDownload() {
  if (downloadInFlight) return downloadInFlight;
  const support = autoUpdateSupport();
  if (!support.ok || !state.updateInfo) return Promise.resolve(null);

  const asset = updates.assetFor(state.updateInfo, { platform: process.platform });
  if (!asset || !asset.url) {
    updateState = {
      phase: 'error',
      version: state.updateInfo.version,
      percent: 0,
      error: 'la release no trae el instalador para este sistema',
    };
    broadcast();
    return Promise.resolve(null);
  }

  const dest = install.downloadPath(app.getPath('userData'), asset.name);
  const version = state.updateInfo.version;
  const info = state.updateInfo;
  // El SHA-256 que manda es el del manifiesto FIRMADO con la clave fijada en
  // la app (AUD-02): sin manifiesto, con una firma que no es de Usagia, de
  // otra version o sin el instalador en la lista, no se baja ni se instala.
  let expected = '';

  /** Lo bajado solo queda «listo» si su SHA-256 cuadra y su firma no lo impide. */
  const verify = async (file, sha256) => {
    if (!expected || sha256 !== expected) throw new Error('el SHA-256 del instalador no cuadra con el del manifiesto firmado: no se instala');
    if (process.platform === 'win32') {
      const verdict = install.signatureVerdict(await install.readSignature(file));
      updateLog(`firma de ${asset.name}: ${verdict.reason}`);
      if (!verdict.ok) throw new Error(`no se instala: ${verdict.reason}`);
    }
  };

  downloadInFlight = (async () => {
    const signed = await manifest.fetchAndVerify(info, asset.name);
    updateLog(`manifiesto de ${version}: ${signed.reason}`);
    if (!signed.ok) throw new Error(`no se instala: ${signed.reason}`);
    expected = signed.sha256;
    // El `digest` de GitHub, si lo hay, tiene que decir lo mismo.
    if (asset.sha256 && asset.sha256 !== expected) {
      throw new Error('el SHA-256 de GitHub no coincide con el del manifiesto firmado: no se instala');
    }

    // Ya bajado en un intento anterior: se vuelve a comprobar antes de usarlo.
    let reused = null;
    try {
      const stat = fs.statSync(dest);
      if (asset.size > 0 && stat.size === asset.size && (await install.hashFile(dest)) === expected) {
        reused = { file: dest, bytes: stat.size, sha256: expected };
      }
    } catch {
      /* no estaba: se baja */
    }
    if (reused) return reused;

    updateState = { phase: 'downloading', version, percent: 0, error: '', ...updateFlags() };
    broadcast();
    console.log(`[usagia] bajando ${asset.name} (${Math.round(asset.size / 1048576)} MB)`);
    updateLog(`bajando ${asset.name} (${asset.size} bytes) desde ${asset.url}`);
    return install.download(asset.url, dest, {
      expectedSize: asset.size,
      expectedSha256: expected,
      onProgress: ({ percent }) => {
        updateState.percent = percent;
        // Sin esto son cientos de mensajes IPC por segundo.
        const now = Date.now();
        if (now - lastProgressBroadcast > 400 || percent >= 100) {
          lastProgressBroadcast = now;
          broadcast();
        }
      },
    });
  })()
    .then(async (result) => {
      try {
        await verify(result.file, result.sha256);
      } catch (err) {
        try {
          fs.unlinkSync(result.file);
        } catch {
          /* puede no existir */
        }
        throw err;
      }
      return result;
    })
    .then((result) => {
      updateState = { phase: 'ready', version, percent: 100, error: '', ...updateFlags() };
      console.log(`[usagia] actualización descargada: ${result.file}`);
      updateLog(`descargada: ${result.file} (${result.bytes} bytes)`);
      broadcast();
      return result;
    })
    .catch((err) => {
      console.log(`[usagia] no se pudo descargar la actualización: ${err.message}`);
      updateLog(`fallo al descargar: ${err.message}`);
      updateState = {
        phase: 'error',
        version: state.updateInfo?.version || '',
        percent: 0,
        error: err.message,
      };
      broadcast();
      return null;
    })
    .finally(() => {
      downloadInFlight = null;
    });

  return downloadInFlight;
}

/**
 * Instala la actualización descargada y sale de la app.
 *
 * `relaunch` = true cuando la pide el usuario (el instalador vuelve a abrir
 * la app); en la instalación al salir no se relanza, que para eso se cierra.
 */
function installUpdate({ relaunch: relaunchAfter = true } = {}) {
  if (installStarted) return false;
  if (updateState.phase !== 'ready' || !state.updateInfo) return false;

  const asset = updates.assetFor(state.updateInfo, { platform: process.platform });
  if (!asset) return false;
  const file = install.downloadPath(app.getPath('userData'), asset.name);
  const log = path.join(app.getPath('userData'), 'updater', 'update.log');

  installStarted = true;
  updateState = { ...updateState, phase: 'installing' };
  broadcast();
  console.log(`[usagia] instalando ${asset.name} (relanzar=${relaunchAfter})`);
  updateLog(`instalando ${asset.name} (relanzar=${relaunchAfter})`);

  try {
    if (process.platform === 'win32') {
      install.installWindows({
        installer: file,
        exe: process.execPath,
        relaunch: relaunchAfter,
        log,
        version: state.updateInfo.version,
        userDataDir: app.getPath('userData'),
      });
    } else if (process.platform === 'linux') {
      const image = process.env.APPIMAGE || process.execPath;
      install.installAppImage({ downloaded: file, current: image });
      if (relaunchAfter) install.relaunch(image);
    } else {
      installStarted = false;
      return false;
    }
  } catch (err) {
    installStarted = false;
    updateState = { ...updateState, phase: 'error', error: err.message };
    broadcast();
    console.log(`[usagia] no se pudo instalar la actualización: ${err.message}`);
    updateLog(`fallo al instalar: ${err.message}`);
    return false;
  }

  // El instalador ya está lanzado y espera a que muramos: se cierra ya.
  setTimeout(() => app.quit(), 250);
  return true;
}

/**
 * Notificación nativa de nueva versión disponible.
 *
 * Solo en la app empaquetada (en desarrollo la version es "0.0.0" y saldria
 * un aviso en cada arranque) y una sola vez por version (si no, el aviso se
 * repite en cada comprobacion de cada 6 h).
 */
function notifyUpdate(info) {
  if (!info || notifiedVersion === info.version) return;
  if (!app.isPackaged) return;
  if (process.platform !== 'win32' && process.platform !== 'darwin') return;
  try {
    const { Notification } = require('electron');
    if (!Notification.isSupported()) return;
    notifiedVersion = info.version;
    const auto = autoUpdateSupport().ok;
    const notification = new Notification({
      title: 'Nueva versión de Usagia',
      body: auto
        ? `La versión ${info.version} se está descargando; se instalará al salir (o desde el aviso de la tarjeta).`
        : `La versión ${info.version} está disponible. Haz clic para descargarla.`,
      silent: true,
    });
    notification.on('click', () => {
      if (auto) return;
      if (info.url) shell.openExternal(info.url);
    });
    notification.show();
  } catch (err) {
    console.log('[usagia] no se pudo mostrar el aviso de actualización:', err.message);
  }
}

// Avisos de cuota (S1): el estado vive en memoria, en main (el renderer no
// recibe nada con el panel oculto). Los ajustes se leen en cada lectura.
const quotaAlerts = createAlerts({
  enabled: () => config.load().alerts.enabled,
  warning: () => config.load().alerts.warning,
  // Los umbrales de color (S7), leidos en cada lectura.
  thresholds: () => config.load().thresholds,
});

// Historial local de consumo (S3): history.jsonl en la carpeta de datos. El
// estado (ultima muestra por cuenta+ventana) vive aqui, en main; los ajustes
// se leen en cada llamada.
const usageHistory = createHistory({
  dir: () => config.userDataDir(),
  enabled: () => config.load().history.enabled,
  days: () => config.load().history.days,
});

/** Guarda lo que haya cambiado tras un refresco. Recorre orderedResults(); un fallo no tumba el refresco. */
function recordHistory() {
  sparkCache = null;
  // Las vistas previas no escriben en el historial de verdad.
  if (isPreviewMode()) return;
  try {
    usageHistory.append(orderedResults().map(({ instance, result }) => ({ id: instance.id, result })));
  } catch (err) {
    console.log(`[usagia] no se pudo guardar el historial: ${err.message}`);
  }
}

// Grafica de 24 h de la tarjeta (S3b): las series salen del historial y se
// calculan UNA vez por refresco (no en cada broadcast, que son varios por
// segundo con el panel abierto). Se invalida al escribir o borrar historial.
const SPARK_HOURS = 24;
let sparkCache = null;

/** `Map` clave `${id}|${ventana}` -> serie, o null si no toca mostrar grafica (historial o `spark` apagados). */
function sparkSeriesMap() {
  const settings = config.load().history;
  if (!settings.enabled || !settings.spark) return null;
  if (sparkCache) return sparkCache;
  try {
    const t = Date.now();
    sparkCache = sparkMap(usageHistory.read({ sinceMs: t - SPARK_HOURS * 3600000 }), { now: t, hours: SPARK_HOURS });
  } catch (err) {
    console.log(`[usagia] no se pudo leer el historial para la grafica: ${err.message}`);
    sparkCache = new Map();
  }
  return sparkCache;
}

/** Las metricas del resultado, y a las que tienen serie se les anade `spark` (copia: no se toca el resultado). */
function withSparks(id, result, sparks) {
  const metrics = result?.metrics || [];
  if (!sparks || !sparks.size || result?.status !== 'ok') return metrics;
  const ids = windowIds(metrics);
  return metrics.map((metric, i) => {
    const series = ids[i] === null ? undefined : sparks.get(`${id}|${ids[i]}`);
    return series ? { ...metric, spark: series } : metric;
  });
}

const HISTORY_PRUNE_EVERY_MS = 24 * 60 * 60 * 1000;
let historyPruneTimer = null;

/** Poda al arrancar y una vez al dia (la app vive meses en la bandeja). */
function scheduleHistoryPrune() {
  if (historyPruneTimer) clearInterval(historyPruneTimer);
  usageHistory.prune();
  historyPruneTimer = setInterval(() => usageHistory.prune(), HISTORY_PRUNE_EVERY_MS);
}

/**
 * Notificación nativa de cuota a punto de agotarse / repuesta.
 *
 * Como notifyUpdate: solo en la app empaquetada y en Windows/macOS (en
 * desarrollo, `!app.isPackaged`, no hay avisos: cada arranque de pruebas
 * dispararia notificaciones reales). Se llama tras cada refresco y recorre
 * orderedResults() (el orden de Configuracion), nunca state.results. Un fallo
 * aqui no puede tumbar el refresco.
 */
function notifyQuota() {
  try {
    const entries = orderedResults().map(({ instance, result }) => ({
      id: instance.id,
      label: instance.label,
      result,
    }));
    // Se observa SIEMPRE (aunque no se pueda mostrar): el estado no debe
    // quedarse atras y avisar de golpe al activarse.
    const found = quotaAlerts.observe(entries);
    if (!found.length || !app.isPackaged) return;
    if (process.platform !== 'win32' && process.platform !== 'darwin') return;
    const { Notification } = require('electron');
    if (!Notification.isSupported()) return;
    for (const alert of found) {
      const notification = new Notification({ title: alert.title, body: alert.body, silent: alert.kind !== 'critical' });
      notification.show();
    }
  } catch (err) {
    console.log('[usagia] no se pudo mostrar el aviso de cuota:', err.message);
  }
}

/**
 * Programa la comprobación periódica de actualizaciones.
 * Se comprueba una vez al arrancar (con un pequeño retraso, para no bloquear)
 * y luego cada 6 horas.
 */
let updateCheckStart = null;

function scheduleUpdateCheck() {
  if (updateCheckTimer) clearInterval(updateCheckTimer);
  if (updateCheckStart) clearTimeout(updateCheckStart);
  updateCheckTimer = null;
  updateCheckStart = null;

  const cfg = config.load();
  if (!cfg.updateCheck) return;

  updateCheckStart = setTimeout(() => {
    updateCheckStart = null;
    checkForUpdates();
  }, 5000);

  const SIX_HOURS = 6 * 60 * 60 * 1000;
  updateCheckTimer = setInterval(() => checkForUpdates(), SIX_HOURS);
}

/* ------------------------------------------------------------------ bandeja */

function iconFor(tone) {
  if (process.platform === 'darwin') {
    const template = nativeImage.createFromPath(path.join(ASSETS, 'trayTemplate.png'));
    template.setTemplateImage(true);
    return template;
  }
  const names = {
    ok: 'tray-ok.png',
    warning: 'tray-warn.png',
    critical: 'tray-crit.png',
    neutral: 'tray-idle.png',
  };
  const image = nativeImage.createFromPath(path.join(ASSETS, names[tone] || names.neutral));
  return image;
}

function updateTrayIcon() {
  if (!tray) return;
  tray.setImage(iconFor(globalTone()));
}

// B-5: el watchdog se rindio con un renderer caido; el panel puede estar en blanco.
// Mientras dura, el tooltip y el menu lo dicen. Se limpia al volver a cargar el panel.
let panelBroken = false;
const PANEL_BROKEN_TEXT = 'Usagia no puede mostrar el panel (se cay\u00f3 varias veces). Rein\u00edciala desde el men\u00fa.';

function setPanelBroken(value) {
  if (panelBroken === value) return;
  panelBroken = value;
  updateTooltip();
}

function updateTooltip() {
  if (!tray) return;
  // El tooltip lleva una linea por cuenta, EN EL ORDEN de Configuracion, y
  // se recorta al presupuesto de Windows sin partir lineas a medias (ver
  // src/main/tooltip.js).
  const text = tooltip.buildTooltip(
    orderedResults().map(({ instance, result }) => ({
      label: instance.label,
      result,
      // Que ventana (5 h, semanal, ambas) ensena el tooltip de esta cuenta.
      // Solo el tooltip: la tarjeta y el menu no lo usan.
      tooltipWindow: instance.tooltipWindow,
    })),
    MARKER,
    TOOLTIP_MAX,
    panelBroken ? PANEL_BROKEN_TEXT : ''
  );

  // Con la tarjeta a la vista el tooltip nativo va VACIO: Windows lo pinta
  // encima de la tarjeta y le tapa sus botones (spec "Tooltip nativo y
  // panel"). Al cerrarse vuelve con los datos actuales.
  const visible = tooltip.visibleText(text, card.isVisible() && !panelBroken);
  tray.setToolTip(visible);
  if (process.argv.includes('--verbose')) {
    console.log(`[usagia] tooltip (${visible.length} car.): ${JSON.stringify(visible)}`);
  }
}

/** Copia al portapapeles el informe de errores (redactado entero; nunca la configuracion). */
function copyErrorReport() {
  const dir = config.userDataDir();
  const logs = {};
  for (const name of ['crash.log', 'debug.log', path.join('updater', 'update.log')]) {
    try {
      logs[name.replace(/\\/g, '/')] = fs.readFileSync(path.join(dir, name), 'utf8');
    } catch {
      logs[name.replace(/\\/g, '/')] = '';
    }
  }
  const text = report.buildReport({
    version: currentVersion(),
    versions: process.versions,
    platform: process.platform,
    logs,
    accounts: orderedResults().map(({ instance, result }) => ({
      label: instance.label,
      provider: instance.provider,
      status: result?.status || 'pending',
      error: result?.error || '',
      note: result?.note || '',
    })),
  });
  clipboard.writeText(text);
}

/** Copia al portapapeles el resumen de cuotas (etiquetas enmascaradas, texto redactado). */
function copySummary() {
  clipboard.writeText(fullSummary(orderedResults()));
}

/**
 * Guarda el historial en CSV o JSON (segun la extension elegida). Cancelar no
 * hace nada; un fallo de escritura se anota sin romper la app.
 */
async function exportHistory() {
  const rows = usageHistory.read();
  if (!rows.length) return;
  const stamp = new Date().toISOString().slice(0, 10);
  const { canceled, filePath } = (await dialog.showSaveDialog({
    title: 'Exportar historial',
    defaultPath: `usagia-historial-${stamp}.csv`,
    filters: [{ name: 'CSV', extensions: ['csv'] }, { name: 'JSON', extensions: ['json'] }],
  })) || {};
  if (canceled || !filePath) return;
  try {
    const text = path.extname(filePath).toLowerCase() === '.json' ? historyExport.toJson(rows) : historyExport.toCsv(rows);
    fs.writeFileSync(filePath, text, 'utf8');
  } catch (err) {
    console.error(`[usagia] no se pudo exportar el historial: ${err.message}`);
    crashLog.note(`exportar historial: ${err.message}`);
  }
}

function buildMenu() {
  const items = [];
  for (const { instance, provider, result } of orderedResults()) {
    items.push({
      label: `${instance.label}: ${shortSummary(result)}`,
      click: provider.url ? () => shell.openExternal(provider.url) : undefined,
    });
  }
  items.push({ type: 'separator' });
  items.push({
    label: 'Refrescar ahora',
    click: () => refresh(),
  });
  items.push({
    // Manual: funciona aunque la búsqueda automática esté apagada.
    label: 'Buscar actualizaciones',
    click: () => checkForUpdates({ manual: true }),
  });
  items.push({
    // Olvida la posición a la que se arrastró el panel y lo vuelve al icono.
    label: 'Colocar junto al icono',
    click: () => placeNextToIcon(),
  });
  items.push({
    label: 'Configuración…',
    click: () => settings.open(),
  });
  items.push({
    label: 'Abrir archivo de configuración',
    click: () => shell.openPath(config.configPath()),
  });
  items.push({
    label: 'Copiar informe de errores',
    click: () => guard.safely('copiar informe', () => copyErrorReport()),
  });
  items.push({
    label: 'Copiar resumen',
    click: () => guard.safely('copiar resumen', () => copySummary()),
  });
  // Sin historial (vacio o desactivado) no hay nada que guardar: la entrada
  // se ve apagada en vez de abrir un dialogo para un fichero vacio.
  const hasHistory = usageHistory.read().length > 0;
  items.push({
    label: hasHistory ? 'Exportar historial…' : 'Exportar historial (sin datos)',
    enabled: hasHistory,
    click: () => guard.safely('exportar historial', () => exportHistory()),
  });

  // Mostrar la versión actual y, si hay actualización, lo que toca hacer:
  // instalarla (ya descargada), descargarla, o abrir la release si este
  // binario no se puede actualizar solo (portable, .deb…).
  items.push({ type: 'separator' });
  const version = currentVersion();
  if (updateState.phase === 'ready') {
    items.push({
      label: `Reiniciar e instalar ${updateState.version}`,
      click: () => installUpdate({ relaunch: true }),
    });
  } else if (updateState.phase === 'downloading') {
    items.push({ label: `Descargando ${updateState.version}… ${updateState.percent} %`, enabled: false });
  } else if (updateState.phase === 'installing') {
    items.push({ label: `Instalando ${updateState.version}…`, enabled: false });
  } else if (state.updateInfo) {
    const auto = autoUpdateSupport().ok;
    items.push({
      label: auto
        ? `Actualizar a ${state.updateInfo.version}`
        : `Descargar ${state.updateInfo.version} (este binario no se actualiza solo)`,
      // Disponible pero sin bajar: la descarga empieza ahora (queda lista para
      // «Reiniciar e instalar»). Si no se actualiza solo, se abre la release.
      click: () => (auto ? startDownload() : shell.openExternal(state.updateInfo.url)),
    });
  }
  items.push({ label: `Versión ${version}`, enabled: false });

  items.push({ type: 'separator' });
  if (panelBroken) {
    items.push({
      label: 'Reiniciar Usagia',
      click: () => {
        app.relaunch();
        app.quit();
      },
    });
  }
  items.push({ label: 'Salir', click: () => app.quit() });
  return Menu.buildFromTemplate(items);
}

/** «Colocar junto al icono»: borra la posición guardada y vuelve al ancla. */
function placeNextToIcon() {
  try {
    config.save({ panelPosition: null });
  } catch (err) {
    console.log(`[usagia] no se pudo borrar la posicion del panel: ${err.message}`);
  }
  card.resetPosition();
  panelTrace('colocar-junto-al-icono', { ancla: currentAnchor() });
}

/* ------------------------------------------------------------------- hover */

let warnedHidden = false;
// Desde cuando esta el raton fuera del icono y del panel (ocultado
// automatico sin chincheta), o null si no cuenta.
let autoHideSince = null;
let lastAnchorTrace = '';
let anchorFallback = false;

function currentAnchor() {
  return anchorRect || (anchorFallback ? hover.taskbarFallbackRect() : null);
}

async function refreshAnchor() {
  // Con el panel a la vista el tooltip va vacio, y el icono se localiza por el
  // texto del tooltip: buscarlo ahora lo daria por "oculto" y perderia el
  // ancla buena. Se conserva la ultima; al abrir (panel aun oculto) se busca.
  if (card.isVisible()) return;
  const { rect, hidden } = await hover.getTrayAnchor(tray, MARKER);
  if (JSON.stringify({ rect, hidden }) !== lastAnchorTrace) {
    lastAnchorTrace = JSON.stringify({ rect, hidden });
    panelTrace('ancla', { rect, oculto: hidden });
  }
  if (hidden) {
    // El icono esta en "iconos ocultos": no hay zona fiable de hover, asi que
    // solo queda el tooltip nativo del sistema.
    anchorRect = null;
    anchorFallback = false;
  } else if (rect) {
    anchorRect = rect;
    anchorFallback = false;
  } else {
    // No se pudo localizar el icono: se usa una aproximacion.
    anchorRect = null;
    anchorFallback = true;
  }
  card.setAnchor(anchorRect);
  if (process.argv.includes('--verbose')) {
    console.log(`[usagia] ancla=${JSON.stringify(anchorRect)} oculto=${hidden}`);
  }
  if (hidden && !warnedHidden) {
    warnedHidden = true;
    console.log(
      '[usagia] aviso: el icono está en "iconos ocultos" de Windows. Arrástralo a la zona visible de la bandeja: el uso sale en el tooltip al pasar el ratón y, con un clic, el panel se abre junto al icono.'
    );
    notifyHiddenIcon();
  }
}

/** Aviso nativo: en Windows 11 los iconos nuevos caen en "iconos ocultos". */
function notifyHiddenIcon() {
  if (process.platform !== 'win32') return;
  try {
    const { Notification } = require('electron');
    if (!Notification.isSupported()) return;
    const notification = new Notification({
      title: 'Usagia ya está en la bandeja',
      body: 'Windows lo ha dejado en "iconos ocultos". Arrástralo a la zona visible de la bandeja: al pasar el ratón verás el uso en el tooltip, y con un clic se abre el panel junto al icono.',
      silent: true,
    });
    notification.on('click', () => shell.openExternal('https://learn.microsoft.com/windows/taskbar/tray-icon'));
    notification.show();
  } catch (err) {
    console.log('[usagia] no se pudo mostrar el aviso:', err.message);
  }
}

/**
 * Sondeo del puntero (cada 150 ms): anota si el raton esta encima de la
 * tarjeta (ya no hay click-through: es una ventana normal), deja los datos al dia cuando
 * el raton entra en el icono (para el tooltip) y, SIN chincheta, oculta el
 * panel a los 10 s sin el raton encima (panelLogic.autoOcultar). No lo abre
 * nunca: eso solo lo hace un clic en el icono.
 */
function handlePointer() {
  const point = screen.getCursorScreenPoint();
  const rect = currentAnchor();
  const overIcon = hover.inside(point, rect, 6);
  const overCard = card.isVisible() && hover.inside(point, card.bounds(), 2);

  // Solo anota si el puntero esta encima (y caduca un arrastre colgado): la
  // tarjeta ya no es click-through (card.setInteractive).
  card.setInteractive(overCard);

  if (process.argv.includes('--verbose') && Date.now() - lastPointerLog > 1000) {
    lastPointerLog = Date.now();
    console.log(
      `[usagia] puntero ${JSON.stringify(point)} icono=${overIcon} tarjeta=${overCard} visible=${card.isVisible()}`
    );
  }

  // El hover NO abre el panel (solo se ve el tooltip nativo, que sale solo):
  // lo unico que se hace es dejar los datos al dia para que su texto sea
  // correcto cuando el raton entra en el icono.
  if (overIcon && !card.isVisible()) refreshIfStale();

  // Ocultado automatico sin chincheta: 10 s con el raton fuera del icono y
  // del panel (y sin arrastrarlo). Fijar lo cancela al momento (pinned) y
  // desfijar lo rearma desde cero en el siguiente sondeo.
  const step = panelLogic.autoOcultar({
    visible: card.isVisible(),
    pinned: Boolean(config.load().pinned),
    dragging: card.isDragging(),
    overIcon,
    overCard,
    awaySince: autoHideSince,
    now: Date.now(),
  });
  if (step.awaySince !== null && autoHideSince === null) {
    panelTrace('autocierre-armado', { ms: panelLogic.AUTO_HIDE_MS, puntero: point });
  } else if (step.awaySince === null && autoHideSince !== null && card.isVisible()) {
    panelTrace('autocierre-cancelado', {
      motivo: config.load().pinned ? 'chincheta' : card.isDragging() ? 'arrastre' : 'raton-encima',
    });
  }
  autoHideSince = step.awaySince;
  if (step.ocultar) {
    autoHideSince = null;
    panelTrace('cerrado-por-inactividad', { ms: panelLogic.AUTO_HIDE_MS });
    card.hide();
  }
}

/* ------------------------------------------------------------------ tarjeta */

/**
 * Tope de altura de la tarjeta: **toda la pantalla menos la barra de
 * tareas**.
 *
 * El `workArea` de Electron es exactamente eso (la pantalla menos la barra
 * de tareas), asi que el tope es su alto. Antes era un tope fijo (640 px)
 * que no significaba nada: hacia aparecer una barra de scroll por 3 o 4
 * pixeles, que es una chapuza.
 *
 * @returns {number} pixeles
 */
function cardMaxHeight() {
  const display = anchorRect
    ? screen.getDisplayMatching({
        x: anchorRect.x,
        y: anchorRect.y,
        width: anchorRect.width,
        height: anchorRect.height,
      })
    : screen.getPrimaryDisplay();
  return display.workArea.height;
}

/**
 * Manda el estado a la tarjeta. Con la tarjeta oculta NO se manda: los datos
 * nuevos (refresco en segundo plano, ajustes...) solo se ven cuando el
 * usuario la despliega (hover o clic), que siempre llama a `broadcast()` justo
 * despues de `card.show()`. Asi la tarjeta no cambia por detras y la animacion
 * de barras y contadores se ve al abrirla. `force` salta la guarda (carga
 * inicial del renderer).
 *
 * Lo que si se guarda es el estado: al mostrarse la tarjeta, le llega el
 * ultimo (ver `card-state.js`). Antes se perdia, y en el modo `--preview` eso
 * hacia que la captura saliera con "actualizando..." en vez de los datos.
 */
function broadcast(force = false) {
  const sparks = sparkSeriesMap();
  // Umbrales de color del punto de cada cuenta (S7): los de config.json.
  const thresholds = config.load().thresholds;
  const payload = {
    updatedAt: state.updatedAt,
    refreshing: state.refreshing,
    refreshFailed: Boolean(state.failed),
    // El siguiente tic del temporizador (un refresco a mano no lo mueve).
    nextRefreshAt,
    refreshEverySeconds,
    // Sin chincheta el panel se oculta solo a los N s: lo dice el pie.
    autoHideSeconds: Math.round(panelLogic.AUTO_HIDE_MS / 1000),
    // Refresco rapido (doble clic en ↻): el boton se marca y su tooltip dice
    // el intervalo.
    fastRefresh: Boolean(config.load().fastRefresh),
    fastRefreshSeconds: config.load().fastRefreshSeconds,
    // Chincheta: siempre encima y sin ocultarse solo (persistente).
    pinned: Boolean(config.load().pinned),
    // Vista compacta (S10): una fila por cuenta, sin una barra por ventana.
    compact: Boolean(config.load().compact),
    // El tope de la tarjeta: lo aplica el renderer como max-height, para
    // que la tarjeta CREZCA sola hasta ese limite (y solo entonces
    // aparezca el scroll).
    maxHeight: cardMaxHeight(),
    // Información de actualización disponible y en qué punto está.
    updateInfo: state.updateInfo,
    updateState,
    autoUpdate: autoUpdateSupport(),
    currentVersion: currentVersion(),
    providers: orderedResults().map(({ instance, provider, result }) => ({
      id: instance.id,
      label: instance.label,
      provider: provider.id,
      color: provider.color,
      // Página de uso del proveedor: la tarjeta enlaza ahí desde su nombre.
      url: provider.url || '',
      status: result?.status || 'pending',
      summary: result?.summary || '',
      headline: result?.headline || '',
      primary: primarySummary(result),
      // El punto refleja la CUOTA de ese proveedor, no el estado de la
      // consulta: una ventana larga agotada tiene que salir en rojo, y una
      // de 5 h (que se repone en un rato) en amarillo.
      tone: result?.status === 'ok' ? availability.providerTone(result, thresholds) : 'neutral',
      metrics: withSparks(instance.id, result, sparks),
      note: result?.note || '',
      error: result?.error || '',
      source: result?.source || '',
    })),
  };
  canal.offer(payload, { visible: card.isVisible(), force });
}

/* -------------------------------------------------------------------- init */

/**
 * ¿Esta el panel tapado por otra ventana? (covered.js; en Windows,
 * panel-covered.ps1, un proceso por consulta). Nunca falla: un error o pasar
 * de COVER_TIMEOUT_MS da `covered: null`, y el clic hace lo de siempre
 * (cerrar). El tope de covered.js mata el PowerShell; este es el cinturon por
 * si el detector no respondiera nunca.
 * @returns {Promise<{covered: boolean|null, by?: string, error?: string}>}
 */
function detectCovered() {
  return new Promise((resolve) => {
    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(res);
    };
    const timer = setTimeout(
      () => finish({ covered: null, error: `sin respuesta a tiempo (${panelLogic.COVER_TIMEOUT_MS} ms)` }),
      panelLogic.COVER_TIMEOUT_MS
    );
    let pending;
    try {
      pending = Promise.resolve(covered.check(card.nativeHandle(), { timeoutMs: panelLogic.COVER_TIMEOUT_MS }));
    } catch (err) {
      pending = Promise.reject(err);
    }
    pending.then(
      (res) => finish(res && typeof res === 'object' ? res : { covered: null, error: 'respuesta vacia' }),
      (err) => finish({ covered: null, error: (err && err.message) || String(err) })
    );
  });
}

/** Hace lo que toca con un clic en el icono (panelLogic.accionAlClicar) y lo traza. */
function clickAction({ covered: tapado, por, ms, error }) {
  const accion = panelLogic.accionAlClicar({
    visible: card.isVisible(),
    pinned: Boolean(config.load().pinned),
    covered: tapado,
  });
  panelTrace('clic-icono', { accion, covered: tapado, por, ms, ...(error ? { error } : {}) });
  if (accion === 'cerrar') {
    console.log('[usagia] panel cerrado con clic');
    panelTrace('cerrado-con-clic');
    card.hide();
    return;
  }
  if (accion === 'subir') {
    console.log(`[usagia] panel tapado (${por}): subido con clic`);
    // Vuelve a estar a la vista: el ocultado a los 10 s cuenta desde ahora.
    autoHideSince = null;
    card.raise();
    return;
  }
  console.log('[usagia] panel abierto con clic');
  panelTrace('abierto-con-clic', { pinned: Boolean(config.load().pinned), ancla: currentAnchor() });
  refreshAnchor().finally(() => {
    card.show();
    broadcast();
    refreshIfStale();
    checkUpdatesOnPanelShown();
  });
}

let lastClickAt = 0;
// Consulta de «tapado» en marcha: un clic que llega mientras tanto no
// cuenta (si no, podria cerrar el panel que la consulta va a subir).
let evaluating = false;

/**
 * Lo que hace un clic en el icono de la bandeja y tambien el atajo global
 * (S8b): una sola secuencia para abrir/cerrar/subir el panel.
 */
function onIconClick() {
  // Un doble clic genera dos eventos: se ignora el segundo para que la
  // tarjeta no se fije y se suelte a la vez.
  const now = Date.now();
  if (now - lastClickAt < 400) return;
  lastClickAt = now;
  if (evaluating) {
    panelTrace('clic-icono-ignorado', { motivo: 'consultando si esta tapado' });
    return;
  }

  // Clic: abre o cierra el panel; si esta abierto pero otra ventana lo ha
  // tapado (con chincheta, solo una «siempre encima» puede), lo sube al
  // frente. A la vista, cierra tambien un panel fijado: es la forma
  // explicita de quitarlo sin desfijarlo. La consulta lanza un PowerShell
  // por clic (~0,5 s) que sale solo: no se deja ninguno vivo.
  if (!panelLogic.debeConsultarTapado({ visible: card.isVisible() })) {
    clickAction({ covered: null, por: '', ms: 0 });
    return;
  }
  evaluating = true;
  const started = Date.now();
  detectCovered().then((res) => {
    evaluating = false;
    clickAction({ covered: res.covered, por: res.by || '', ms: Date.now() - started, error: res.error });
  });
}

/**
 * Registra (o suelta) el atajo global segun la configuracion. Nunca lanza:
 * devuelve el resultado para que los ajustes lo enseñen.
 */
function applyShortcut() {
  const cfg = config.load().shortcut;
  return shortcutModule.apply({
    globalShortcut,
    enabled: cfg.enabled,
    accelerator: cfg.accelerator,
    onTrigger: () => guard.safely('atajo global', onIconClick),
    note: (text) => crashLog.note(text),
  });
}

function createTray() {
  tray = new Tray(iconFor('neutral'));
  tray.on('click', () => guard.safely('clic en la bandeja', onIconClick));
  tray.on('right-click', () => guard.safely('menu de la bandeja', () => tray.popUpContextMenu(buildMenu())));
  updateTooltip();
}

function createCard() {
  card.create(path.join(__dirname, '..', 'preload', 'preload.js'));
  // Estado guardado: la chincheta (siempre encima o no) y la posicion que dejo
  // el usuario (o junto al icono).
  const cfg = config.load();
  card.setPinned(cfg.pinned);
  card.setSavedPosition(cfg.panelPosition);
  card.onTrace(panelTrace);
  card.onLoaded(() => setPanelBroken(false));
  // Un arrastre deja el panel en otro sitio: se guarda para reabrirlo ahi
  // (tambien tras reiniciar), con chincheta o sin ella.
  card.onMoved((pos) => {
    try {
      config.save({ panelPosition: pos });
      panelTrace('posicion-guardada', pos);
    } catch (err) {
      console.log(`[usagia] no se pudo guardar la posicion del panel: ${err.message}`);
    }
  });
  // Al mostrarse la tarjeta, le llega el estado que se quedo pendiente: con
  // la tarjeta oculta no se repinta (3d6369b), pero al abrirla tiene que
  // ensenar los datos, no quedarse con los de antes.
  card.onVisibilityChange(() => {
    if (card.isVisible()) canal.shown();
    // Y el tooltip nativo se vacia con la tarjeta abierta (Windows lo pinta
    // encima y tapa sus botones) y vuelve al cerrarse.
    updateTooltip();
  });
}

/**
 * (Re)programa el refresco periodico con el intervalo de la configuracion:
 * `fastRefreshSeconds` con el refresco rapido activo (doble clic en ↻) y
 * `refreshSeconds` si no. Se llama al arrancar, al guardar la configuracion
 * y al alternar el refresco rapido: los cambios se notan sin reiniciar.
 */
function scheduleRefresh() {
  if (refreshTimer) clearInterval(refreshTimer);
  const cfg = config.load();
  // Con techo (AUD-05): por encima de 2^31-1 ms, setInterval usaria 1 ms.
  const seconds = Math.min(
    config.MAX_REFRESH_SECONDS,
    cfg.fastRefresh
      ? Math.max(config.MIN_FAST_REFRESH_SECONDS, Number(cfg.fastRefreshSeconds) || config.DEFAULTS.fastRefreshSeconds)
      : Math.max(30, Number(cfg.refreshSeconds) || config.DEFAULTS.refreshSeconds)
  );
  refreshEverySeconds = seconds;
  nextRefreshAt = Date.now() + seconds * 1000;
  refreshTimer = setInterval(() => {
    nextRefreshAt = Date.now() + seconds * 1000;
    refresh();
  }, seconds * 1000);
  if (process.argv.includes('--verbose')) {
    console.log(`[usagia] refresco cada ${seconds} s${cfg.fastRefresh ? ' (rapido)' : ''}`);
  }
}

/**
 * Doble clic en ↻: alterna el refresco rapido, lo guarda (sobrevive a un
 * reinicio, como la chincheta) y reprograma el temporizador. No refresca por
 * si mismo: el siguiente refresco llega al cumplirse el intervalo nuevo.
 */
function toggleFastRefresh() {
  const next = !config.load().fastRefresh;
  try {
    config.save({ fastRefresh: next });
  } catch (err) {
    console.log(`[usagia] no se pudo guardar el refresco rapido: ${err.message}`);
    return;
  }
  scheduleRefresh();
  panelTrace('refresco-rapido', { activo: next, segundos: config.load().fastRefreshSeconds });
  broadcast();
}

/**
 * Cambia la disposicion de pantallas -> el icono de bandeja puede haberse
 * movido y el factor de escala con el que se convierten los pixeles fisicos
 * a DIP tambien. Se invalida la cache del ancla y se busca el icono otra vez
 * (la cache dura 60 s, asi que sin esto el ancla quedaria obsoleta).
 */
function watchDisplayChanges() {
  const onChange = () => {
    hover.invalidate();
    refreshAnchor();
    // Un panel abierto en un monitor que ya no esta (o fuera tras cambiar la
    // resolucion) vuelve dentro de la pantalla visible.
    if (card.isVisible()) {
      card.relocate();
      panelTrace('posicion-recolocada', card.bounds() || {});
    }
  };
  screen.on('display-metrics-changed', onChange);
  screen.on('display-added', onChange);
  screen.on('display-removed', onChange);
}

function startTimers() {
  scheduleHistoryPrune();
  scheduleRefresh();
  scheduleUpdateCheck();
  anchorTimer = setInterval(() => refreshAnchor(), 10000);
  pollTimer = setInterval(handlePointer, 150);
  watchDisplayChanges();
  watchPower();
}

/** Suspender y desbloquear (S9): ver `refreshAfterPower`. `powerMonitor` solo existe con la app lista. */
function watchPower() {
  const monitor = require('electron').powerMonitor;
  if (!monitor || typeof monitor.on !== 'function') return;
  monitor.on('resume', refreshAfterPower);
  monitor.on('unlock-screen', refreshAfterPower);
}

function singleInstance() {
  if (!app.requestSingleInstanceLock()) {
    // Sin este mensaje, un segundo arranque se cierra con codigo 0 y sin
    // explicar nada: parece que la app no hace nada.
    console.log('[usagia] ya hay otra instancia en marcha; se cierra esta.');
    app.quit();
    return false;
  }
  return true;
}

/**
 * Las vistas previas no exigen instancia unica: pintan su propia ventana y
 * se cierran solas, asi que pueden convivir con la app en marcha (si no, al
 * abrir la app instalada el preview moria en silencio y sin captura).
 */
function isPreviewMode() {
  return process.argv.includes('--preview') || process.argv.includes('--settings');
}

app.on('window-all-closed', () => {
  // App de bandeja: la ventana de la tarjeta no debe cerrar la app.
});

/**
 * Dónde se guardan las capturas de las vistas previas. En la app empaquetada
 * no se puede escribir dentro del asar, así que van a la carpeta temporal.
 */
function previewPath(name) {
  const dir = app.isPackaged ? app.getPath('temp') : path.join(__dirname, '..', '..');
  return path.join(dir, name);
}

// Protocolo propio para servir el renderer: permite una CSP estricta
// (file:// no permite 'self' en la CSP).
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  },
]);

// Tipos MIME de los ficheros del renderer.
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

function registerAppProtocol() {
  const root = path.join(__dirname, '..', 'renderer');
  protocol.handle('app', async (request) => {
    const { pathname } = new URL(request.url);
    const relative =
      pathname === '/' ? 'card.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
    const target = path.join(root, relative);
    // La comprobacion exige el separador: `target.startsWith(root)` aceptaria
    // una ruta hermana tipo ".../renderer-otro/x", porque el prefijo de texto
    // coincide sin ser un directorio hijo. Solo vale root en si o algo
    // colgando de root + path.sep (y asi un ".." que se escape tampoco pasa).
    if (target !== root && !target.startsWith(root + path.sep)) {
      return new Response('no permitido', { status: 403 });
    }

    // OJO: se lee con fs y NO con net.fetch. net.fetch va por el servicio de
    // red de Chromium, que NO entiende el empaquetado asar: en la app
    // instalada el renderer esta dentro de app.asar y la pagina se quedaria
    // EN BLANCO (ni la tarjeta ni la ventana de configuracion se verian).
    // fs si lo entiende, porque Electron parchea el modulo para el asar.
    try {
      const data = await fs.promises.readFile(target);
      const type = MIME_TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream';
      return new Response(data, { headers: { 'content-type': type } });
    } catch (err) {
      console.error(`[usagia] no se pudo servir ${relative}: ${err.message}`);
      return new Response(`no se pudo leer ${relative}`, { status: 404 });
    }
  });
}

app.whenReady().then(async () => {
  // Humo del binario empaquetado (job `verify`, AUD-10): demuestra que la app
  // arranca con sus fusibles (con la integridad del asar, si el hash
  // incrustado no cuadrara, Electron no llegaria aqui) y que lee un fichero
  // del asar. Ni bandeja, ni ventanas, ni watchdog; sale con 0.
  if (process.argv.includes('--smoke')) {
    let report;
    try {
      const html = await fs.promises.readFile(path.join(__dirname, '..', 'renderer', 'card.html'));
      report = { ok: true, version: currentVersion(), rendererBytes: html.length, asar: __dirname.includes('app.asar') };
    } catch (err) {
      report = { ok: false, error: err.message };
    }
    console.log(`[usagia] humo: ${JSON.stringify(report)}`);
    if (process.env.USAGIA_SMOKE_FILE) fs.writeFileSync(process.env.USAGIA_SMOKE_FILE, JSON.stringify(report), 'utf8');
    app.exit(report.ok ? 0 : 1);
    return;
  }

  // Las claves guardadas se descifran ANTES de leer nada, con la API
  // asincrona de safeStorage (la sincrona desaparece en Electron 46). Un fallo
  // aqui no tumba el arranque: esas claves salen como no legibles.
  try {
    await config.encryptLegacyPlaintext();
  } catch (err) {
    console.error('[usagia] no se pudieron cifrar las claves heredadas:', err?.message || err);
  }
  try {
    await config.unlock();
  } catch (err) {
    console.error('[usagia] no se pudieron descifrar las claves guardadas:', err?.message || err);
  }

  // Modo prueba: consulta los proveedores y vuelca el resultado por stdout.
  // No exige instancia unica: se puede probar con la app en marcha.
  if (process.argv.includes('--probe')) {
    const results = await collect();
    for (const [id, result] of Object.entries(results)) {
      console.log(`\n=== ${id} ===`);
      console.log(JSON.stringify(result, null, 2));
    }
    app.exit(0);
    return;
  }

  if (!isPreviewMode() && !singleInstance()) return;

  if (process.platform === 'darwin' && app.dock) app.dock.hide();

  registerAppProtocol();

  guard.on(ipcMain, 'card:size', (_event, size) => {
    card.resize(size, cardMaxHeight());
    if (process.argv.includes('--verbose') && size?.gear) {
      const bounds = card.bounds();
      if (!bounds) return;
      const display = screen.getDisplayMatching(bounds);
      const dip = {
        x: Math.round(bounds.x + size.gear.x),
        y: Math.round(bounds.y + size.gear.y),
      };
      // En Windows, Electron sabe convertir; si no, la cuenta de panel-logic.
      const physical =
        typeof screen.dipToScreenPoint === 'function' && process.platform === 'win32'
          ? screen.dipToScreenPoint(dip)
          : panelLogic.dipToPhysical(dip, display);
      console.log(
        `[usagia] boton de configuracion en DIP ${JSON.stringify(dip)} fisico ${JSON.stringify(physical)}`
      );
    }
  });
  guard.on(ipcMain, 'card:refresh', () => refresh());
  // Doble clic en ↻: refresco rapido si/no.
  guard.on(ipcMain, 'card:fast-refresh', () => toggleFastRefresh());
  guard.on(ipcMain, 'card:open', (_event, url) => {
    if (url && /^https?:\/\//.test(url)) shell.openExternal(url);
  });
  guard.on(ipcMain, 'card:settings', () => settings.open());
  // «Releases»: el renderer NO manda la URL (solo avisa del clic); el main
  // abre la fija y la valida por si alguien cambia la constante.
  guard.on(ipcMain, 'card:releases', () => {
    if (panelLogic.isReleasesUrl(panelLogic.RELEASES_URL)) shell.openExternal(panelLogic.RELEASES_URL);
  });
  // «Fijar»: alterna, guarda en la configuracion y lo aplica a la ventana. El
  // valor lo decide el main (el renderer solo pide el cambio).
  guard.on(ipcMain, 'card:pin', () => {
    const next = !panelLogic.normalizePinned(config.load().pinned);
    try {
      config.save({ pinned: next });
    } catch (err) {
      console.log(`[usagia] no se pudo guardar «fijar»: ${err.message}`);
      return;
    }
    card.setPinned(next);
    panelTrace('fijar', { pinned: next });
    broadcast();
  });
  // Arrastre del panel desde cualquier punto (posiciones de pantalla en DIP).
  guard.on(ipcMain, 'card:drag-start', (_event, point) => {
    card.startDrag(point);
    panelTrace('arrastre-inicio', { arrastrando: card.isDragging() });
  });
  guard.on(ipcMain, 'card:drag-move', (_event, point) => card.moveDrag(point));
  guard.on(ipcMain, 'card:drag-end', () => {
    card.endDrag();
    panelTrace('arrastre-fin');
  });
  guard.on(ipcMain, 'card:ready', () => broadcast(true));
  // Boton del aviso de la tarjeta: si ya esta bajada, instala; si no, baja.
  guard.on(ipcMain, 'card:update', () => {
    if (updateState.phase === 'ready') {
      installUpdate({ relaunch: true });
      return;
    }
    if (updateState.phase === 'downloading' || updateState.phase === 'installing') return;
    startDownload();
  });

  // La ventana de configuracion avisa cuando guarda: los datos se vuelven a
  // pedir y la tarjeta se repinta.
  settings.register({
    onSaved: () => {
      // Solo si la app esta en modo normal: en las vistas previas no hay timer.
      if (refreshTimer) {
        scheduleRefresh();
        // Cambiar de canal o volver a activar la busqueda debe notarse ya.
        scheduleUpdateCheck();
      }
      // El orden de las cuentas (y el resto de lo guardado) se aplica YA, con
      // los datos que hay: el tooltip y la tarjeta se rehacen sin esperar al
      // refresco (que puede tardar, o ya estar en marcha y no repintar).
      updateTooltip();
      // Los umbrales de color (S7) se aplican ya, sin esperar al refresco.
      updateTrayIcon();
      broadcast();
      refresh();
    },
    // "Instalar ahora" de la ventana de configuración.
    applyUpdate: () => {
      if (updateState.phase === 'ready') return installUpdate({ relaunch: true });
      startDownload();
      return true;
    },
    // El estado de la actualización, para que la ventana de configuración
    // solo enseñe el botón de instalar si hay algo listo (spec
    // "ajustes-actualizaciones").
    updateState: () => ({ ...updateState }),
    // «Buscar ahora» de la ventana: la busqueda de siempre, manual y con el
    // canal del desplegable.
    checkUpdates: (channel) => checkForUpdates({ manual: true, channel }),
    // Cambiar de canal al guardar: baja la ultima de ese canal.
    switchChannel: (channel) => switchUpdateChannel(channel),
    // Historial de consumo: tamano y «Borrar historial».
    historySize: () => usageHistory.size(),
    applyShortcut,
    historyClear: () => {
      sparkCache = null;
      return usageHistory.clear();
    },
  });

  // Modo vista previa: abre la tarjeta con datos reales, fija en pantalla.
  if (process.argv.includes('--preview')) {
    createCard();
    await refresh();
    const display = screen.getPrimaryDisplay();
    const area = display.workArea;
    // La tarjeta se muestra con `card.showAt()` (y no con `showInactive()` a
    // pelo): asi avisa del cambio de visibilidad y el proceso principal le
    // manda el estado, que con la tarjeta oculta se quedaba pendiente (el
    // primer refresco se pide antes de mostrarla). Sin eso, la captura salia
    // con "actualizando..." en vez de los datos.
    card.showAt({ x: area.x + area.width - 420, y: area.y + 40, width: 380, height: 240 });
    card.get().setFocusable(true);
    card.get().focus();
    card.get().moveTop();

    // Captura del contenido para poder revisarlo desde fuera.
    setTimeout(async () => {
      try {
        // Diagnostico: si la tarjeta necesita scroll, o cual es el tope
        // aplicado (la pantalla menos la barra de tareas), y que pie ensena
        // ("hace 3 s" = tiene datos; "actualizando..." = todavia no).
        const info = await card.get().webContents.executeJavaScript(`
          (() => {
            const c = document.querySelector('.card');
            const pie = document.getElementById('updated');
            if (!c) return { error: 'sin .card' };
            return {
              alto: c.scrollHeight,
              visible: c.clientHeight,
              maxHeight: c.style.maxHeight || '(sin tope)',
              scroll: c.scrollHeight > c.clientHeight,
              pie: pie ? pie.textContent : '(sin pie)',
            };
          })()
        `);
        console.log(`[usagia] tarjeta: ${JSON.stringify(info)}`);
        const image = await card.get().webContents.capturePage();
        const file = previewPath('preview-card.png');
        fs.writeFileSync(file, image.toPNG());
        console.log(`[usagia] captura: ${file}`);
      } catch (err) {
        console.log(`[usagia] captura falló: ${err.message}`);
      }
      app.exit(0);
    }, 2500);
    return;
  }

  // Modo vista previa de la configuracion: abre la ventana y hace una captura
  // para poder revisarlo desde fuera.
  if (process.argv.includes('--settings')) {
    const win = settings.open();
    win.once('ready-to-show', () => win.show());
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Comprobacion de que el boton "Probar" llega al proceso principal.
    try {
      const answer = await win.webContents.executeJavaScript(
        `(async () => {
           const botones = [...document.querySelectorAll('button')].filter((b) => b.textContent === 'Probar');
           if (!botones.length) return 'sin botones Probar';
           botones[0].click();
           await new Promise((r) => setTimeout(r, 6000));
           const nota = document.querySelector('.acc-note');
           return nota ? nota.textContent : 'sin nota';
         })()`
      );
      console.log(`[usagia] boton Probar -> ${answer}`);
    } catch (err) {
      console.log(`[usagia] el boton Probar fallo: ${err.message}`);
    }

    // Comprobacion de que "Guardar" escribe la configuracion.
    try {
      const answer = await win.webContents.executeJavaScript(
        `(async () => {
           const guardar = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Guardar');
           if (!guardar) return 'sin boton Guardar';
           guardar.click();
           await new Promise((r) => setTimeout(r, 1500));
           const estado = document.getElementById('status');
           return estado ? estado.textContent : 'sin estado';
         })()`
      );
      console.log(`[usagia] boton Guardar -> ${answer} (${config.configPath()})`);
    } catch (err) {
      console.log(`[usagia] el boton Guardar fallo: ${err.message}`);
    }

    try {
      const image = await win.webContents.capturePage();
      const file = previewPath('preview-settings.png');
      fs.writeFileSync(file, image.toPNG());
      console.log(`[usagia] captura: ${file}`);
    } catch (err) {
      console.log(`[usagia] captura falló: ${err.message}`);
    }
    // La carpeta de datos temporal no se deja tirada.
    try {
      fs.rmSync(PREVIEW_CONFIG_DIR, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    } catch {
      /* da igual */
    }
    app.exit(0);
    return;
  }

  // Watchdog de la app instalada (solo en modo normal y tras la instancia
  // unica: una segunda instancia que se cierra no toca nada). Ver watchdog.js.
  // Un fallo aqui dejaria el proceso vivo, invisible y con el bloqueo de
  // instancia unica (volver a abrir no hace nada): se anota y se sale.
  try {
    startWatchdog();
    createCard();
    createTray();
    startTimers();
    applyShortcut();
  } catch (err) {
    crashLog.note(`el arranque fallo: ${(err && err.stack) || err}`);
    app.exit(1);
    return;
  }

  await refresh();
  await refreshAnchor();
});

/* ---------------------------------------------------------------- watchdog */

let watchdogRuntime = null;
const PROCESS_HANDLERS = Symbol.for('usagia.watchdog.process');

/** Quita los manejadores de proceso del watchdog (al recargar main.js y al rendirse). */
function removeProcessHandlers() {
  const previous = process[PROCESS_HANDLERS];
  if (!previous) return;
  process.removeListener('uncaughtException', previous.fatal);
  process.removeListener('unhandledRejection', previous.rejection);
  process[PROCESS_HANDLERS] = null;
}

/**
 * Arranca el watchdog (AUD-07, decision del usuario): relanza la app si el
 * proceso principal falla o muere de golpe, recarga una ventana si se cae su
 * renderer, con tope de intentos, y lo anota todo en crash.log. Solo en la app
 * empaquetada: en desarrollo lo hace scripts/run.js.
 */
function startWatchdog() {
  watchdogRuntime = watchdog.createRuntime({
    userDataDir: app.getPath('userData'),
    execPath: process.execPath,
    pid: process.pid,
    argv: process.argv,
    platform: process.platform,
    packaged: app.isPackaged,
    log: (text) => crashLog.note(text),
    spawnGuardian: (env) => watchdog.spawnGuardianProcess(env, { dir: app.getPath('userData') }),
    relaunch: (args) => app.relaunch({ args }),
    exit: (code) => app.exit(code),
    dropHandlers: removeProcessHandlers,
    onUnrecoverable: () => setPanelBroken(true),
  });
  const { armed, relaunched } = watchdogRuntime.start();
  if (!app.isPackaged) return;
  console.log(`[usagia] watchdog: guardian ${armed ? 'armado' : 'sin armar'}${relaunched ? ' (arranque tras una caida)' : ''}`);
  crashLog.onGone((name, details, win) => watchdogRuntime.onRendererGone(name, details, win));
  // Un solo par de manejadores por proceso (si se vuelve a cargar main.js, se cambian).
  removeProcessHandlers();
  const handlers = {
    fatal: (err) => watchdogRuntime.onFatal(err),
    rejection: (reason) => watchdogRuntime.onRejection(reason),
  };
  process.on('uncaughtException', handlers.fatal);
  process.on('unhandledRejection', handlers.rejection);
  process[PROCESS_HANDLERS] = handlers;
}

// Cerrar a proposito (incluida la instalacion de una actualizacion) o el fin
// de sesion de Windows: no es una caida, el guardian no relanza nada.
app.on('before-quit', () => watchdogRuntime && watchdogRuntime.onQuit());
app.on('session-end', () => watchdogRuntime && watchdogRuntime.onQuit());
// GPU y demas procesos hijos: Chromium los rearranca solo; aqui solo se anota.
app.on('child-process-gone', (_event, details) => {
  if (watchdogRuntime && details && details.reason !== 'clean-exit') {
    crashLog.note(`proceso ${details.type || '?'} caido (${details.reason || '?'}): lo rearranca Chromium`);
  }
});

app.on('activate', () => {
  if (card.get() && !card.isVisible()) {
    card.show();
    broadcast();
    refreshIfStale();
    checkUpdatesOnPanelShown();
  }
});

/**
 * Instalación al salir: si la actualización está descargada y el usuario no
 * ha pulsado nada, se instala sola al cerrar la app (sin volver a abrirla,
 * que para eso la está cerrando). Es la parte que hace que no haya que
 * acordarse de nada.
 */
app.on('before-quit', () => {
  if (installStarted) return;
  if (!config.load().updateInstallOnQuit) return;
  if (updateState.phase !== 'ready') return;
  installUpdate({ relaunch: false });
});

app.on('will-quit', () => {
  shortcutModule.release({ globalShortcut, note: (text) => crashLog.note(text) });
  clearInterval(refreshTimer);
  clearInterval(anchorTimer);
  clearInterval(pollTimer);
  clearInterval(updateCheckTimer);
  if (updateCheckStart) clearTimeout(updateCheckStart);
});
