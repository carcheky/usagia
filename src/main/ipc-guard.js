'use strict';

/**
 * Defensa en profundidad de las ventanas y del IPC (AUD-14 de
 * docs/auditoria-2026-12-07.md).
 *
 *  - Cada canal IPC solo atiende a paginas servidas por la propia app
 *    (`app://bundle/...`): se mira `event.senderFrame.url` con `new URL()`,
 *    no con `startsWith`. `settings:get` devuelve claves: nadie mas debe poder
 *    pedirlas.
 *  - Las ventanas no navegan a ningun sitio ni abren ventanas nuevas: los
 *    enlaces externos van por IPC a `shell.openExternal`, que solo acepta
 *    http(s).
 */

const APP_PROTOCOL = 'app:';
const APP_HOST = 'bundle';

/** ¿Viene el evento de una pagina de la app? */
function isTrusted(event) {
  const url = event && event.senderFrame && event.senderFrame.url;
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === APP_PROTOCOL && parsed.host === APP_HOST;
  } catch {
    return false;
  }
}

function refuse(channel, event) {
  const from = event && event.senderFrame ? event.senderFrame.url : '(sin origen)';
  console.error(`[usagia] IPC ${channel} rechazado: no viene de la app (${from})`);
}

/** `ipcMain.on` que ignora a los emisores ajenos. */
function on(ipcMain, channel, fn) {
  ipcMain.on(channel, (event, ...args) => {
    if (!isTrusted(event)) return refuse(channel, event);
    return fn(event, ...args);
  });
}

/** `ipcMain.handle` que responde `{ok:false}` a los emisores ajenos. */
function handle(ipcMain, channel, fn) {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isTrusted(event)) {
      refuse(channel, event);
      return { ok: false, error: 'origen no permitido' };
    }
    return fn(event, ...args);
  });
}

/** La ventana no navega a ningun sitio ni abre ventanas nuevas. */
function lockDown(win) {
  const contents = win && win.webContents;
  if (!contents) return;
  if (typeof contents.on === 'function') contents.on('will-navigate', (event) => event.preventDefault());
  if (typeof contents.setWindowOpenHandler === 'function') contents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

module.exports = { isTrusted, on, handle, lockDown };
