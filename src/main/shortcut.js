'use strict';

// Atajo global de teclado (S8b) para abrir y cerrar el panel. Sin Electron: el
// `globalShortcut` se recibe por parametro, asi se prueba en Node puro.
// Nota: en Linux (Wayland/GNOME) un atajo global puede no funcionar.

const DEFAULT_ACCELERATOR = 'CommandOrControl+Alt+U';

const MODIFIERS = new Set([
  'command', 'cmd', 'control', 'ctrl', 'commandorcontrol', 'cmdorctrl',
  'alt', 'option', 'altgr', 'shift', 'super', 'meta',
]);

const NAMED_KEYS = new Set([
  'space', 'tab', 'capslock', 'numlock', 'scrolllock', 'backspace', 'delete', 'insert',
  'return', 'enter', 'up', 'down', 'left', 'right', 'home', 'end', 'pageup', 'pagedown',
  'escape', 'esc', 'plus', 'printscreen',
]);

/** ¿Es una tecla final valida? Una letra/cifra/signo, F1-F24, num0-9 o un nombre de la lista. */
function isKey(part) {
  const p = part.toLowerCase();
  return /^[a-z0-9]$/.test(p) || /^[`\-=[\]\\;',./]$/.test(p) || /^f([1-9]|1\d|2[0-4])$/.test(p) ||
    /^num[0-9]$/.test(p) || NAMED_KEYS.has(p);
}

/**
 * Expresion conservadora de acelerador de Electron: uno o mas modificadores y
 * una sola tecla al final, separados por «+».
 * @param {*} accelerator
 * @returns {boolean}
 */
function validate(accelerator) {
  if (typeof accelerator !== 'string') return false;
  const text = accelerator.trim();
  if (!text) return false;
  const parts = text.split('+');
  if (parts.length < 2 || parts.some((p) => p === '' || p !== p.trim())) return false;
  const key = parts[parts.length - 1];
  return parts.slice(0, -1).every((p) => MODIFIERS.has(p.toLowerCase())) && isKey(key);
}

const MESSAGES = {
  registrado: 'Registrado',
  ocupado: 'Ese atajo está ocupado por otra aplicación',
  formato: 'Formato no válido',
  error: 'No se pudo registrar el atajo',
};

/** El texto para la ventana de configuracion (vacio si esta desactivado). */
function message(result) {
  return (result && MESSAGES[result.reason]) || '';
}

// Lo que esta registrado ahora mismo (para soltarlo antes de registrar otro) y
// el ultimo resultado (la ventana lo lee al abrirse).
let current = null;
let last = { ok: true, reason: 'desactivado', message: '' };

function release({ globalShortcut, note } = {}) {
  if (!current) return;
  const acc = current;
  current = null;
  try {
    if (globalShortcut) globalShortcut.unregister(acc);
  } catch (err) {
    if (typeof note === 'function') note(`no se pudo soltar el atajo ${acc}: ${err.message}`);
  }
}

/**
 * Registra (o suelta) el atajo. Nunca lanza ni reintenta: si esta ocupado,
 * devuelve `{ok:false, reason:'ocupado'}` y ya.
 * @returns {{ok: boolean, reason: string, message: string}}
 */
function apply({ globalShortcut, enabled, accelerator, onTrigger, note } = {}) {
  const log = (text) => {
    if (typeof note === 'function') note(text);
  };
  release({ globalShortcut, note });
  const done = (ok, reason) => {
    last = { ok, reason, message: message({ reason }) };
    return { ...last };
  };
  if (!enabled) return done(true, 'desactivado');
  if (!validate(accelerator)) return done(false, 'formato');
  const acc = accelerator.trim();
  try {
    if (!globalShortcut || typeof globalShortcut.register !== 'function') {
      log('atajo global: globalShortcut no disponible');
      return done(false, 'error');
    }
    if (globalShortcut.register(acc, () => {
      try {
        onTrigger();
      } catch (err) {
        log(`atajo global: ${(err && err.message) || err}`);
      }
    }) !== true) {
      return done(false, 'ocupado');
    }
  } catch (err) {
    log(`atajo global ${acc}: ${(err && err.message) || err}`);
    return done(false, 'error');
  }
  current = acc;
  return done(true, 'registrado');
}

/** El ultimo resultado de `apply` (para pintarlo al abrir los ajustes). */
function status() {
  return { ...last };
}

module.exports = { DEFAULT_ACCELERATOR, validate, apply, release, message, status };
