'use strict';

// Genera `checksums.txt` (SHA-256 de los binarios de la release) y lo firma
// con la clave Ed25519 privada de Usagia (AUD-02 de docs/auditoria-2026-12-07.md).
//
// La privada llega por el secreto `UPDATE_SIGNING_KEY` (PEM PKCS#8). Nunca se
// escribe en disco ni en el log. Sin ella el script FALLA: una release sin
// manifiesto firmado no se instala sola en ninguna app.
//
// Uso (pipeline):
//   UPDATE_SIGNING_KEY=... node scripts/sign-manifest.js <dir> <version> "*.exe *.blockmap"

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const manifest = require('../src/main/update-manifest');

/** Patron con `*` -> expresion regular de nombre de fichero. */
function toRegex(pattern) {
  return new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
}

function run({ dir, version, patterns, privateKeyPem }) {
  if (!privateKeyPem || !String(privateKeyPem).includes('PRIVATE KEY')) {
    throw new Error('falta UPDATE_SIGNING_KEY (la clave privada de firma): no se publica sin manifiesto firmado');
  }
  if (!version) throw new Error('falta la version');
  const regexes = patterns.map(toRegex);
  const names = fs
    .readdirSync(dir)
    .filter((name) => name !== manifest.MANIFEST_NAME && name !== manifest.SIGNATURE_NAME)
    .filter((name) => regexes.some((re) => re.test(name)))
    .sort();
  if (!names.length) throw new Error(`no hay binarios que firmar en ${dir}`);
  const files = names.map((name) => ({
    name,
    sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, name))).digest('hex'),
  }));
  const text = manifest.buildManifest(version, files);
  const signature = manifest.signManifest(text, privateKeyPem);
  const out = { manifest: path.join(dir, manifest.MANIFEST_NAME), signature: path.join(dir, manifest.SIGNATURE_NAME) };
  fs.writeFileSync(out.manifest, text, 'utf8');
  fs.writeFileSync(out.signature, `${signature}\n`, 'utf8');
  return { ...out, files: names };
}

module.exports = { run };

if (require.main === module) {
  try {
    const [dir, version, patterns = '*.exe'] = process.argv.slice(2);
    const result = run({ dir, version, patterns: patterns.split(/\s+/).filter(Boolean), privateKeyPem: process.env.UPDATE_SIGNING_KEY });
    console.log(`manifiesto firmado: ${result.files.join(', ')}`);
  } catch (err) {
    console.error(`[sign-manifest] ${err.message}`);
    process.exit(1);
  }
}
