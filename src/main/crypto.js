'use strict';

// Cifrado de credenciales con safeStorage de Electron.
//
// - Electron: usa DPAPI en Windows, Keychain en macOS, kwallet/gnome-keyring en
//   Linux. El cifrado es por usuario del sistema: lo que cifra un usuario no lo
//   puede descifrar otro.
// - Node puro (scripts/probe.js, el pipeline de CI, las pruebas): no hay
//   safeStorage ni almacen del sistema. Ahi las claves se quedan como estan y
//   las cifradas no se pueden leer (la cascada las salta).
//
// Dentro de la app (Electron) una clave **nunca** se guarda en claro: si el
// cifrado no esta disponible, `encrypt*` lanza y quien guarda se lo dice al
// usuario (README: «nunca en texto plano»). Antes se devolvia el texto tal
// cual, en silencio (AUD-01 de docs/auditoria-2026-12-07.md).
//
// API de safeStorage: la sincrona (`encryptString`/`decryptString`) esta
// obsoleta y Electron 46 la elimina. Se usa la asincrona siempre que exista,
// y la sincrona solo como respaldo. Como `config.load()` es sincrono, lo que
// se descifra o se cifra con la asincrona se recuerda en memoria (`known`):
// `config.unlock()` lo rellena al arrancar y `encryptAsync()` al guardar.
//
// El formato de texto cifrado es "enc:v1:<base64>". Un texto que no empieza
// con "enc:v1:" se trata como texto plano (configuraciones anteriores).

const PREFIX = 'enc:v1:';

/** Texto cifrado -> texto en claro, de lo ya descifrado o cifrado en esta sesion. */
const known = new Map();

function electronModule() {
  try {
    const electron = require('electron');
    // En Node puro `require('electron')` devuelve la RUTA del binario (texto).
    return electron && typeof electron === 'object' ? electron : null;
  } catch {
    return null;
  }
}

/** ¿Corre dentro de la app (Electron) y no en Node puro? */
function inElectron() {
  const electron = electronModule();
  return Boolean(electron && electron.app && typeof electron.app.getPath === 'function');
}

function rawSafeStorage() {
  const electron = electronModule();
  return (electron && electron.safeStorage) || null;
}

/**
 * safeStorage con la API SINCRONA disponible, o null (Node puro, Linux sin
 * keyring, app no lista, Electron 46+).
 */
function safeStorage() {
  try {
    const ss = rawSafeStorage();
    if (!ss || typeof ss.isEncryptionAvailable !== 'function') return null;
    if (typeof ss.encryptString !== 'function' || typeof ss.decryptString !== 'function') return null;
    if (!ss.isEncryptionAvailable()) return null;
    return ss;
  } catch {
    return null;
  }
}

/** safeStorage con la API ASINCRONA disponible, o null. */
async function asyncSafeStorage() {
  try {
    const ss = rawSafeStorage();
    if (!ss || typeof ss.isAsyncEncryptionAvailable !== 'function') return null;
    if (typeof ss.encryptStringAsync !== 'function' || typeof ss.decryptStringAsync !== 'function') return null;
    return (await ss.isAsyncEncryptionAvailable()) ? ss : null;
  } catch {
    return null;
  }
}

function unavailable() {
  return new Error('el cifrado del sistema no está disponible: la clave no se guarda en texto plano');
}

/** Indica si el cifrado SINCRONO está disponible. */
function isAvailable() {
  return safeStorage() !== null;
}

function remember(cipher, plain) {
  known.set(cipher, plain);
  return cipher;
}

/**
 * Cifra una cadena (sincrono).
 * @returns {string} "enc:v1:..."; en Node puro, el texto tal cual.
 * @throws dentro de Electron si no se puede cifrar (nunca devuelve el texto en claro).
 */
function encrypt(text) {
  if (!text || typeof text !== 'string') return text;
  for (const [cipher, plain] of known) if (plain === text) return cipher;
  const ss = safeStorage();
  if (!ss) {
    if (!inElectron()) return text;
    throw unavailable();
  }
  try {
    return remember(PREFIX + ss.encryptString(text).toString('base64'), text);
  } catch {
    throw unavailable();
  }
}

/**
 * Cifra una cadena con la API asincrona (o la sincrona si es la unica).
 * @returns {Promise<string>}
 * @throws dentro de Electron si no se puede cifrar.
 */
async function encryptAsync(text) {
  if (!text || typeof text !== 'string') return text;
  const ss = await asyncSafeStorage();
  if (!ss) return encrypt(text);
  try {
    const buffer = await ss.encryptStringAsync(text);
    return remember(PREFIX + Buffer.from(buffer).toString('base64'), text);
  } catch {
    throw unavailable();
  }
}

/**
 * Descifra una cadena (sincrono): primero lo ya conocido en esta sesion,
 * luego la API sincrona.
 * @returns {string|null} el texto, o null si no se pudo descifrar. Un texto
 *   sin prefijo se devuelve tal cual.
 */
function decrypt(text) {
  if (!text || typeof text !== 'string') return text;
  if (!text.startsWith(PREFIX)) return text;
  if (known.has(text)) return known.get(text);
  const ss = safeStorage();
  if (!ss) return null;
  try {
    const plain = ss.decryptString(Buffer.from(text.slice(PREFIX.length), 'base64'));
    known.set(text, plain);
    return plain;
  } catch {
    // Cifrado inválido o de otro usuario.
    return null;
  }
}

/** Descifra con la API asincrona (o la sincrona). @returns {Promise<string|null>} */
async function decryptAsync(text) {
  if (!text || typeof text !== 'string') return text;
  if (!text.startsWith(PREFIX)) return text;
  if (known.has(text)) return known.get(text);
  const ss = await asyncSafeStorage();
  if (!ss) return decrypt(text);
  try {
    const { result } = await ss.decryptStringAsync(Buffer.from(text.slice(PREFIX.length), 'base64'));
    // `shouldReEncrypt` no hace falta tratarlo aqui: cada «Guardar» vuelve a
    // cifrar las claves con la clave vigente del sistema.
    known.set(text, result);
    return result;
  } catch {
    return null;
  }
}

/** Descifra de antemano una lista de valores (lo usa `config.unlock()`). */
async function prime(values) {
  for (const value of values) await decryptAsync(value);
}

/** Olvida lo descifrado en memoria (pruebas). */
function forget() {
  known.clear();
}

/**
 * Indica si un texto está cifrado (tiene el prefijo).
 */
function isEncrypted(text) {
  return typeof text === 'string' && text.startsWith(PREFIX);
}

module.exports = {
  isAvailable,
  inElectron,
  encrypt,
  encryptAsync,
  decrypt,
  decryptAsync,
  prime,
  forget,
  isEncrypted,
};
