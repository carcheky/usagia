'use strict';

// "Iniciar con Windows" (S6). La fuente de verdad es el registro del sistema
// (`app.getLoginItemSettings`), no config.json: si el usuario lo quita desde
// "Aplicaciones de inicio" de Windows, la casilla lo refleja. Sin Electron
// (las pruebas de Node puro) todo es "no disponible".
//
// Leer y escribir usan SIEMPRE la misma `path` y `args`: Windows identifica la
// entrada por ellas, y con otras `getLoginItemSettings` no veria lo que se
// registro.

const updates = require('./updates');

/** Argumentos fijos del arranque: nada del usuario, nada que cambie. */
const ARGS = [];

/**
 * Si se puede registrar el arranque y con que ejecutable.
 * Solo Windows y solo la app empaquetada (en desarrollo `process.execPath` es
 * el binario de Electron suelto, y se registraria ese). El portable usa
 * `PORTABLE_EXECUTABLE_FILE`: `process.execPath` apunta a una carpeta temporal.
 */
function target({ app, platform, env }) {
  if (!app || typeof app.setLoginItemSettings !== 'function' || typeof app.getLoginItemSettings !== 'function') {
    return { available: false, reason: 'solo en la app de escritorio' };
  }
  if (platform !== 'win32') return { available: false, reason: 'solo en Windows' };
  if (!app.isPackaged) return { available: false, reason: 'solo en la app instalada (no en desarrollo)' };
  if (updates.isPortable(env || {})) {
    const file = env.PORTABLE_EXECUTABLE_FILE;
    if (!file) return { available: false, reason: 'no se conoce la ruta del portable' };
    return { available: true, path: file, args: ARGS.slice() };
  }
  return { available: true, path: process.execPath, args: ARGS.slice() };
}

/** `{ available, reason, enabled }`: `enabled` es lo que dice el registro. */
function snapshot(ctx) {
  const found = target(ctx);
  if (!found.available) return { available: false, reason: found.reason, enabled: false };
  let enabled = false;
  try {
    enabled = Boolean(ctx.app.getLoginItemSettings({ path: found.path, args: found.args }).openAtLogin);
  } catch {
    enabled = false;
  }
  return { available: true, reason: '', enabled };
}

/** Registra o quita el arranque. Solo escribe si el registro no esta ya asi. */
function apply(ctx, enabled) {
  const found = target(ctx);
  if (!found.available) return { ok: false, changed: false, reason: found.reason };
  const want = Boolean(enabled);
  if (snapshot(ctx).enabled === want) return { ok: true, changed: false };
  try {
    ctx.app.setLoginItemSettings({ openAtLogin: want, path: found.path, args: found.args });
  } catch (err) {
    return { ok: false, changed: false, reason: err?.message || String(err) };
  }
  return { ok: true, changed: true };
}

module.exports = { ARGS, target, snapshot, apply };
