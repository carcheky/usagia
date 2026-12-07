'use strict';

/**
 * Manifiesto firmado de una release (AUD-02 de docs/auditoria-2026-12-07.md).
 *
 * Junto al instalador se publican `checksums.txt` y `checksums.txt.sig`:
 *
 *   # usagia-manifest v1
 *   # version: 1.2.0
 *   <sha256>  Usagia-Setup-1.2.0-win-x64.exe
 *
 * y la firma Ed25519 (base64) de esos bytes exactos. La app solo instala si la
 * firma es de una clave fijada en `update-key.js`, la version es la que se
 * va a instalar (nada de reutilizar un manifiesto viejo) y el instalador
 * aparece en la lista; el SHA-256 que manda es el del manifiesto.
 *
 * Coste cero: Node trae Ed25519 (`crypto.sign`/`crypto.verify`).
 */

const nodeCrypto = require('crypto');
const { PUBLIC_KEYS } = require('./update-key');

const MANIFEST_NAME = 'checksums.txt';
const SIGNATURE_NAME = 'checksums.txt.sig';
const HEADER = '# usagia-manifest v1';

// Las claves se convierten UNA vez, al cargar el modulo, de la lista fijada.
const PINNED = PUBLIC_KEYS.map((k) => nodeCrypto.createPublicKey(k.pem));

/** Texto del manifiesto para una version y sus ficheros `{name, sha256}`. */
function buildManifest(version, files) {
  const lines = [HEADER, `# version: ${version}`];
  for (const f of files) lines.push(`${String(f.sha256).toLowerCase()}  ${f.name}`);
  return `${lines.join('\n')}\n`;
}

/** Firma Ed25519 (base64) del manifiesto. Solo la usa el pipeline. */
function signManifest(text, privateKeyPem) {
  const key = nodeCrypto.createPrivateKey(privateKeyPem);
  return nodeCrypto.sign(null, Buffer.from(text, 'utf8'), key).toString('base64');
}

function parse(text) {
  const lines = String(text).split(/\r?\n/);
  let version = null;
  const files = new Map();
  for (const line of lines) {
    const v = /^# version: (\S+)$/.exec(line);
    if (v) version = v[1];
    const f = /^([a-f0-9]{64}) {2}(.+)$/.exec(line);
    if (f) files.set(f[2], f[1]);
  }
  return { header: lines[0] === HEADER, version, files };
}

/**
 * Verifica el manifiesto de la version que se va a instalar.
 *
 * @param {{text: string, signature: string, version: string, assetName: string}} input
 * @param {{publicKeys?: Array<string|object>}} [opts] solo para las pruebas; la
 *   app usa siempre las claves fijadas
 * @returns {{ok: boolean, sha256?: string, reason: string}}
 */
function verifyManifest(input, opts = {}) {
  const { text, signature, version, assetName } = input || {};
  if (!text) return { ok: false, reason: 'la release no trae el manifiesto firmado (sin manifiesto)' };
  if (!signature || !String(signature).trim()) return { ok: false, reason: 'el manifiesto viene sin firma' };
  const toKey = (k) => (k && typeof k === 'object' && k.type === 'public' ? k : nodeCrypto.createPublicKey(k));
  const keys = opts.publicKeys ? opts.publicKeys.map(toKey) : PINNED;
  let valid = false;
  try {
    const sig = Buffer.from(String(signature).trim(), 'base64');
    valid = sig.length === 64 && keys.some((key) => nodeCrypto.verify(null, Buffer.from(text, 'utf8'), key, sig));
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, reason: 'firma no valida: el manifiesto no esta firmado con la clave de Usagia' };
  const parsed = parse(text);
  if (!parsed.header) return { ok: false, reason: 'manifiesto con un formato desconocido' };
  if (parsed.version !== version) {
    return { ok: false, reason: `el manifiesto es de la version ${parsed.version || '?'}, no de la ${version}` };
  }
  const sha256 = parsed.files.get(assetName);
  if (!sha256) return { ok: false, reason: `el manifiesto no lista ${assetName}` };
  return { ok: true, sha256, reason: 'manifiesto firmado y valido' };
}

/**
 * Baja un fichero de texto pequeño de la release (el manifiesto o su firma),
 * con tiempo y tamaño acotados.
 */
async function fetchText(url, { timeoutMs = 15000, maxBytes = 64 * 1024 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: controller.signal, headers: { 'User-Agent': 'usagia-update-check' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (text.length > maxBytes) throw new Error('demasiado grande');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Baja y verifica el manifiesto firmado de la release `info` para el
 * instalador `assetName`. Llama a `verifyManifest` del propio modulo (las
 * pruebas de main.js lo sustituyen para aceptar su clave de prueba).
 * @returns {Promise<{ok: boolean, sha256?: string, reason: string}>}
 */
async function fetchAndVerify(info, assetName) {
  const find = (name) => (Array.isArray(info?.assets) ? info.assets : []).find((a) => a && a.name === name);
  const manifestAsset = find(MANIFEST_NAME);
  const signatureAsset = find(SIGNATURE_NAME);
  let text = '';
  let signature = '';
  try {
    if (manifestAsset?.url) text = await fetchText(manifestAsset.url);
    if (signatureAsset?.url) signature = await fetchText(signatureAsset.url);
  } catch (err) {
    return { ok: false, reason: `no se pudo bajar el manifiesto firmado (${err.message})` };
  }
  return module.exports.verifyManifest({ text, signature, version: info?.version, assetName });
}

module.exports = { MANIFEST_NAME, SIGNATURE_NAME, buildManifest, signManifest, verifyManifest, fetchText, fetchAndVerify };
