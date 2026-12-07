'use strict';

/**
 * Claves PUBLICAS Ed25519 con las que se firman las actualizaciones (AUD-02 de
 * docs/auditoria-2026-12-07.md). Van fijadas en el binario: la app instalada
 * solo acepta un `checksums.txt` firmado con la privada de una de estas
 * claves. Quien solo controle el repo o el token de GitHub NO puede producir
 * un manifiesto valido.
 *
 * La PRIVADA no esta en el repo: es el secreto `UPDATE_SIGNING_KEY` de GitHub
 * Actions (ver docs/releases.md). Si se pierde, la app instalada no aceptara
 * ninguna actualizacion firmada con otra: habra que reinstalar a mano.
 *
 * Rotacion: se anade la clave nueva a esta lista y se publica una version
 * firmada todavia con la vieja; cuando esa version este instalada, se firma
 * con la nueva y en la siguiente se quita la vieja.
 *
 * Nada de esto se lee de la configuracion ni del entorno: no se cambia en
 * caliente.
 */
const PUBLIC_KEYS = Object.freeze([
  Object.freeze({
    // Generada el 2026-12-07 con `crypto.generateKeyPairSync('ed25519')`.
    pem: '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAp9/+PNseNpJ+AjHX+lMnyvr25mT65fR09qYXxBL2Odc=\n-----END PUBLIC KEY-----\n',
    // SHA-256 de la clave en DER (SPKI).
    fingerprint: '7761566bd3cd386153b2395655d03f8397b7ea3171586a64ed45ca02aa80a10b',
    since: '2026-12-07',
  }),
]);

module.exports = { PUBLIC_KEYS };
