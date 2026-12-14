#!/usr/bin/env node
'use strict';

/**
 * Sube los artefactos a la release que YA existe (la creo `scripts/release.js`).
 *
 * POR QUE NO `softprops/action-gh-release`: esa accion, si no encuentra la
 * release del tag, LA CREA con SUS valores por defecto. En la v3.0.5 (su
 * `src/github.ts`, funcion `createRelease`) el `prerelease` y el
 * `target_commitish` que no se ponen son los de la API (`false` y la rama por
 * defecto) y el `draft` sale `true`. No hay ningun input que lo impida
 * (`prerelease`, `draft`, `make_latest`, `fail_on_unmatched_files`... no
 * cambian esa decision): el unico modo de NO crear la release es no usarla.
 *
 * Asi salio la beta.0023 del 2026-12-06: el log de la accion decia
 * "Creating new GitHub release for tag v1.1.0-beta.0023..." y la release
 * quedo con `prerelease:false` y `target_commitish:main`, en vez de con lo
 * que habia puesto `scripts/release.js` (`prerelease:true` y el SHA del
 * commit etiquetado).
 *
 * Este script NO crea releases: si la del tag no existe, falla. Y antes de
 * subir nada comprueba que la release es la que espera `scripts/release.js`:
 * publicada (no borrador), marcada como prerelease si el tag es de beta y
 * apuntando al commit etiquetado. Si algo no cuadra, el job falla en vez de
 * dejar publicada una release con los valores equivocados.
 *
 * Variables de entorno:
 *   GITHUB_TOKEN       token con permiso de escribir releases (obligatorio)
 *   GITHUB_REPOSITORY  "owner/repo" (por defecto, el de la app)
 *   RELEASE_TAG        el tag de la release (la creo `scripts/release.js`)
 *   RELEASE_SHA        el commit etiquetado (opcional: se comprueba)
 *   RELEASE_ASSETS     los patrones de los ficheros, separados por espacios
 *
 * Uso: node scripts/upload-assets.js
 */

const fs = require('node:fs');
const path = require('node:path');

const API = 'https://api.github.com';
const UPLOADS = 'https://uploads.github.com';
const REPO_POR_DEFECTO = 'carcheky/usagia';

/** Cabeceras de la API de GitHub (version y aceptacion). */
function cabeceras(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

/**
 * Lee la release de un tag. Devuelve `null` si no existe (404): aqui NO se
 * crea ninguna, que es justo lo que se quiere evitar.
 */
async function buscarRelease({ fetchImpl, token, repo, tag }) {
  const url = `${API}/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`;
  const res = await fetchImpl(url, { headers: cabeceras(token) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`no se pudo leer la release ${tag}: ${res.status} ${await res.text()}`);
  return JSON.parse(await res.text());
}

/**
 * Comprueba que la release es la que espera `scripts/release.js`.
 *
 * @param {object} release la release devuelta por la API
 * @param {{tag: string, sha?: string}} opciones
 */
function comprobarRelease(release, { tag, sha }) {
  if (release.draft) {
    throw new Error(`la release ${tag} es un borrador: no se publica a medias`);
  }
  // La beta va marcada como prerelease; la estable, no.
  const esBeta = /-beta\./.test(tag);
  if (Boolean(release.prerelease) !== esBeta) {
    throw new Error(
      `la release ${tag} tiene prerelease=${Boolean(release.prerelease)} y deberia ser ${esBeta}`
    );
  }
  // El commit tiene que ser el etiquetado: si apunta a la rama por defecto
  // (main), la release se ha creado con los valores de otra cosa.
  if (sha && release.target_commitish !== sha && release.target_commitish !== tag) {
    throw new Error(
      `la release ${tag} apunta a "${release.target_commitish}" y deberia apuntar a ${sha}`
    );
  }
}

/** Convierte un patron de fichero (`*` y `?`) en una expresion regular. */
function patronARegex(patron) {
  const escapado = patron.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  const rx = escapado.replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
  return new RegExp(`^${rx}$`);
}

/**
 * Los ficheros que casan con los patrones (`dist/*.exe`, `dist/*.blockmap`).
 * Se buscan en el directorio del patron, respecto de la raiz del repo.
 *
 * @param {string[]} patrones
 * @param {string} [cwd]
 * @returns {string[]} rutas relativas, sin repetir
 */
function expandirAssets(patrones, cwd = process.cwd()) {
  const salida = [];
  for (const patron of patrones) {
    const normalizado = String(patron).replace(/\\/g, '/').trim();
    if (!normalizado) continue;
    const corte = normalizado.lastIndexOf('/');
    const dir = corte === -1 ? '' : normalizado.slice(0, corte);
    const nombre = corte === -1 ? normalizado : normalizado.slice(corte + 1);
    const rx = patronARegex(nombre);
    let entradas = [];
    try {
      entradas = fs.readdirSync(path.resolve(cwd, dir), { withFileTypes: true });
    } catch {
      continue; // el directorio no existe: ese patron no casa con nada
    }
    for (const entrada of entradas) {
      if (!entrada.isFile()) continue;
      if (!rx.test(entrada.name)) continue;
      const ruta = dir ? `${dir}/${entrada.name}` : entrada.name;
      if (!salida.includes(ruta)) salida.push(ruta);
    }
  }
  return salida;
}

/**
 * Sube un asset. Si ya habia uno con el mismo nombre (un reintento del job),
 * GitHub responde 422: se borra el viejo y se vuelve a subir.
 */
async function subirAsset({ fetchImpl, token, repo, release, fichero, log }) {
  const nombre = path.basename(fichero);
  const datos = fs.readFileSync(fichero);
  const url = `${UPLOADS}/repos/${repo}/releases/${release.id}/assets?name=${encodeURIComponent(nombre)}`;
  const enviar = () =>
    fetchImpl(url, {
      method: 'POST',
      headers: {
        ...cabeceras(token),
        'Content-Type': 'application/octet-stream',
      },
      body: datos,
    });

  let res = await enviar();
  if (res.status === 422) {
    const viejo = (release.assets || []).find((a) => a.name === nombre);
    if (!viejo) throw new Error(`no se pudo subir ${nombre}: ${res.status} ${await res.text()}`);
    const borrado = await fetchImpl(`${API}/repos/${repo}/releases/assets/${viejo.id}`, {
      method: 'DELETE',
      headers: cabeceras(token),
    });
    if (!borrado.ok) {
      throw new Error(`no se pudo borrar el asset viejo ${nombre}: ${borrado.status}`);
    }
    res = await enviar();
  }
  if (!res.ok) throw new Error(`no se pudo subir ${nombre}: ${res.status} ${await res.text()}`);
  log(`Subido ${nombre} (${datos.length} bytes)`);
}

/**
 * Sube los assets a la release del tag. Falla (y no sube nada) si la release
 * no existe o no es la que espera `scripts/release.js`.
 */
async function subirAssets({
  fetchImpl = fetch,
  token,
  repo = REPO_POR_DEFECTO,
  tag,
  sha = '',
  patrones = [],
  cwd = process.cwd(),
  log = () => {},
}) {
  if (!token) throw new Error('falta GITHUB_TOKEN');
  if (!tag) throw new Error('falta RELEASE_TAG');

  const release = await buscarRelease({ fetchImpl, token, repo, tag });
  if (!release) {
    throw new Error(
      `la release ${tag} no existe: este script solo adjunta assets, no crea releases`
    );
  }
  comprobarRelease(release, { tag, sha });

  const ficheros = expandirAssets(patrones, cwd);
  if (!ficheros.length) {
    throw new Error(`no hay artefactos que subir para los patrones: ${patrones.join(' ')}`);
  }
  // Orden de subida: manifiesto y firma primero, binarios al final. Los
  // clientes dan la release por lista en cuanto ven un `.exe`/`.AppImage`;
  // si el manifiesto aun no esta, descargan sin el y se quedan en error hasta
  // la siguiente busqueda (B-2). `sort` es estable: el resto conserva su orden.
  const prioridad = (f) => (/\.(?:exe|appimage|deb)$/i.test(f) ? 2 : /\.blockmap$/i.test(f) ? 1 : 0);
  ficheros.sort((a, b) => prioridad(a) - prioridad(b));
  for (const fichero of ficheros) {
    await subirAsset({ fetchImpl, token, repo, release, fichero, log });
  }
  return ficheros;
}

async function main() {
  const patrones = String(process.env.RELEASE_ASSETS || '')
    .split(/\s+/)
    .filter(Boolean);
  await subirAssets({
    token: process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '',
    repo: process.env.GITHUB_REPOSITORY || REPO_POR_DEFECTO,
    tag: process.env.RELEASE_TAG || '',
    sha: process.env.RELEASE_SHA || '',
    patrones,
    log: (m) => console.log(`[assets] ${m}`),
  });
}

// Las funciones puras se exportan para scripts/test-upload-assets.js; el
// script solo sube cuando se ejecuta directamente.
module.exports = {
  buscarRelease,
  comprobarRelease,
  expandirAssets,
  patronARegex,
  subirAsset,
  subirAssets,
};

if (require.main === module) {
  main().catch((e) => {
    console.error(`[assets] ${e.message}`);
    process.exit(1);
  });
}
