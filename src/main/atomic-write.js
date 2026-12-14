'use strict';

const fs = require('fs');

/**
 * Escritura atomica: se escribe `<file>.tmp` y se renombra encima (mismo
 * volumen). Un corte a mitad deja el fichero anterior intacto, nunca uno
 * truncado. Si algo falla, el `.tmp` se limpia y el error sube.
 *
 * Lo usan `config.js` (config.json) y `history.js` (poda de history.jsonl).
 *
 * @param {string} file
 * @param {string} text
 * @param {object} [fsImpl] `fs` (o uno falso en las pruebas)
 */
function writeFileAtomic(file, text, fsImpl = fs) {
  const tmp = `${file}.tmp`;
  try {
    fsImpl.writeFileSync(tmp, text, 'utf8');
    fsImpl.renameSync(tmp, file);
  } catch (err) {
    try {
      fsImpl.rmSync(tmp, { force: true });
    } catch {
      /* sin .tmp que limpiar */
    }
    throw err;
  }
}

module.exports = { writeFileAtomic };
