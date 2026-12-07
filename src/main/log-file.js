'use strict';

/**
 * Anadir a un registro con tope (AUD-06 de docs/auditoria-2026-12-07.md).
 *
 * `debug.log` recibia una linea JSON por refresco y por traza del panel, sin
 * limite: la app vive meses en la bandeja. Al pasar del tope, el fichero se
 * renombra a `<fichero>.1` (pisando la copia anterior) y se empieza otro: como
 * mucho quedan dos ficheros, y lo ultimo sigue a mano para diagnosticar.
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_MAX_BYTES = 1024 * 1024;

/**
 * @param {string} file
 * @param {string} text
 * @param {{maxBytes?: number, fsImpl?: object}} [opts]
 */
function appendCapped(file, text, { maxBytes = DEFAULT_MAX_BYTES, fsImpl = fs } = {}) {
  fsImpl.mkdirSync(path.dirname(file), { recursive: true });
  let size = 0;
  try {
    size = fsImpl.statSync(file).size;
  } catch {
    /* no existia */
  }
  if (size > 0 && size + Buffer.byteLength(text, 'utf8') > maxBytes) {
    fsImpl.renameSync(file, `${file}.1`);
  }
  fsImpl.appendFileSync(file, text, 'utf8');
}

module.exports = { appendCapped, DEFAULT_MAX_BYTES };
