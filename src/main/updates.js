'use strict';

/**
 * Comprobación de actualizaciones. Consulta las releases de GitHub y compara
 * con la versión local para ver si hay una nueva disponible.
 *
 * Canales (betas solo avisan de betas, estables solo de estables):
 *   - `auto` (por defecto): el tipo lo decide la versión INSTALADA. Una beta
 *     solo ve betas (nunca salta a una estable, aunque su número sea mayor);
 *     una estable solo ve estables.
 *   - `stable`: solo estables (`-beta.NNNN` fuera). Es la salida de las betas.
 *   - `beta`: solo betas. Es la entrada a las betas.
 *
 * Además, una versión solo cuenta como "disponible" cuando su release ya trae
 * el binario del sistema que corre la app (ver `releaseHasPlatformAsset`).
 *
 * La comparación sigue semver: 1.0.0 < 1.0.1 < 1.1.0 < 2.0.0.
 * Las betas de la misma base son menores que la estable: 1.0.0-beta.1 < 1.0.0.
 * Entre betas de la misma base, gana el número mayor: beta.9 < beta.10.
 */

// Se usa el mismo `fetch` que los proveedores (http.js): asi las pruebas lo
// pueden simular sin red, como hacen las de los cuatro proveedores.
const { fetchJson } = require('./http');

const REPO = 'carcheky/usagia';
const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases?per_page=100`;
const TIMEOUT_MS = 15000;

// Patrones de versión
const STABLE_RE = /^v?(\d+)\.(\d+)\.(\d+)$/;
const BETA_RE = /^v?(\d+)\.(\d+)\.(\d+)-beta\.(\d+)$/;

// El commit al que apunta una release: un SHA de 40 hex. Las betas antiguas
// (v1.0.0-beta.0001..0010) se publicaron con el nombre de la rama, que no
// identifica qué código llevan.
const SHA_RE = /^[0-9a-f]{40}$/i;

/**
 * Parsea una versión y devuelve sus componentes.
 * @param {string} version - p.ej. "1.0.0", "v1.0.0-beta.5"
 * @returns {{major: number, minor: number, patch: number, beta: number|null, raw: string}|null}
 */
function parseVersion(version) {
  if (!version || typeof version !== 'string') return null;
  const v = version.trim();

  const stable = STABLE_RE.exec(v);
  if (stable) {
    return {
      major: parseInt(stable[1], 10),
      minor: parseInt(stable[2], 10),
      patch: parseInt(stable[3], 10),
      beta: null,
      raw: v,
    };
  }

  const beta = BETA_RE.exec(v);
  if (beta) {
    return {
      major: parseInt(beta[1], 10),
      minor: parseInt(beta[2], 10),
      patch: parseInt(beta[3], 10),
      beta: parseInt(beta[4], 10),
      raw: v,
    };
  }

  return null;
}

/**
 * Compara dos versiones parseadas.
 * @returns {number} negativo si a < b, 0 si iguales, positivo si a > b
 */
function compareVersions(a, b) {
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;

  // Comparar major.minor.patch
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  if (a.patch !== b.patch) return a.patch - b.patch;

  // Misma base: una estable es mayor que cualquier beta de esa base
  if (a.beta === null && b.beta !== null) return 1;
  if (a.beta !== null && b.beta === null) return -1;

  // Ambas son betas de la misma base: gana el número mayor
  if (a.beta !== null && b.beta !== null) return a.beta - b.beta;

  return 0;
}

/**
 * ¿Es `candidate` más nueva que `current`?
 */
function isNewer(candidate, current) {
  return compareVersions(candidate, current) > 0;
}

/**
 * Canal que toca de verdad.
 *
 * `auto` sigue a la versión instalada: quien lleva una beta solo quiere
 * enterarse de las betas nuevas, y quien lleva una estable, de las estables.
 * Para pasar de beta a estable (o al revés) se elige el canal a mano.
 *
 * @param {string} currentVersion - versión instalada
 * @param {'auto'|'stable'|'beta'} channel - canal configurado
 * @returns {'stable'|'beta'}
 */
function effectiveChannel(currentVersion, channel = 'auto') {
  if (channel === 'stable' || channel === 'beta') return channel;
  const v = parseVersion(currentVersion);
  return v && v.beta !== null ? 'beta' : 'stable';
}

/**
 * Filtra las releases según el canal.
 * @param {Array} releases - lista de releases de GitHub
 * @param {'stable'|'beta'} channel
 * @returns {Array} releases filtradas
 */
function filterByChannel(releases, channel) {
  if (!Array.isArray(releases)) return [];
  return releases.filter((r) => {
    if (!r || r.draft) return false;
    const v = parseVersion(r.tag_name);
    if (!v) return false;
    // Cada canal ve solo su tipo: `stable` las estables, `beta` las betas.
    return channel === 'stable' ? v.beta === null : v.beta !== null;
  });
}

/**
 * Encuentra la release más reciente de la lista (ya filtrada por canal).
 * @param {Array} releases
 * @returns {object|null} la release con la versión más alta
 */
function findLatest(releases) {
  if (!releases.length) return null;
  let best = null;
  let bestV = null;
  for (const r of releases) {
    const v = parseVersion(r.tag_name);
    if (!v) continue;
    if (!best || isNewer(v, bestV)) {
      best = r;
      bestV = v;
    }
  }
  return best;
}

/**
 * El SHA del commit de una release, o null si no es fiable.
 *
 * `target_commitish` es un SHA de 40 hex en las releases publicadas por
 * `scripts/release.js`; las más antiguas traían el nombre de la rama, que no
 * identifica el código. Solo un SHA permite comparar «mismo código».
 *
 * @param {object} release
 * @returns {string|null} el SHA en minúsculas, o null
 */
function reliableSha(release) {
  const sha = release && release.target_commitish;
  if (typeof sha !== 'string') return null;
  const trimmed = sha.trim();
  return SHA_RE.test(trimmed) ? trimmed.toLowerCase() : null;
}

/**
 * Versión estable que es «el mismo código» que la beta instalada, o null.
 *
 * Regla: una beta no salta a la estable que lleva su MISMO código (el
 * fast-forward de `beta` a `main` publica la misma carpeta con otro nombre).
 * Solo aplica cuando:
 *   - la instalada es una beta;
 *   - la candidata más alta del canal es una ESTABLE (si hay una beta más
 *     nueva, esa es la que se ofrece);
 *   - la instalada es la ÚLTIMA beta publicada (una beta anterior sí se
 *     actualiza: lo más nuevo es equivalente);
 *   - y el SHA de la estable coincide con el de esa última beta.
 *
 * Sin SHA fiable (nombre de rama, vacío, o la instalada no está en la lista)
 * se devuelve null: ante la duda se ofrece, porque reinstalar lo mismo es
 * inocuo y no ofrecer podría dejar a alguien atascado para siempre.
 *
 * @param {string} currentVersion - versión instalada (sin "v")
 * @param {Array} releases - releases ya filtradas por el canal efectivo
 * @returns {string|null} la versión estable que se salta (p. ej. "1.1.0"), o null
 */
function sameCode(currentVersion, releases) {
  const current = parseVersion(currentVersion);
  if (!current || current.beta === null) return null;

  const list = Array.isArray(releases) ? releases : [];

  const latest = findLatest(list);
  if (!latest) return null;
  const latestV = parseVersion(latest.tag_name);
  if (!latestV || latestV.beta !== null) return null; // la candidata es una beta

  // La última beta publicada (la beta con mayor versión).
  let lastBeta = null;
  let lastBetaV = null;
  for (const r of list) {
    const v = parseVersion(r && r.tag_name);
    if (!v || v.beta === null) continue;
    if (!lastBetaV || isNewer(v, lastBetaV)) {
      lastBeta = r;
      lastBetaV = v;
    }
  }
  if (!lastBeta) return null;

  // Solo salta quien ya va por la última beta: una beta anterior se actualiza.
  if (compareVersions(current, lastBetaV) !== 0) return null;

  const betaSha = reliableSha(lastBeta);
  if (!betaSha) return null; // sin SHA fiable no se puede saber

  if (reliableSha(latest) !== betaSha) return null; // la estable lleva otro código

  return latestV.raw.replace(/^v/, '');
}

/**
 * Consulta las releases publicadas de GitHub.
 * @throws si la petición falla o la respuesta no es una lista
 * @returns {Promise<Array>}
 */
async function fetchReleases() {
  const res = await fetchJson(RELEASES_URL, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'usagia-update-check',
    },
    timeoutMs: TIMEOUT_MS,
  });
  if (!res.ok) {
    throw new Error(`GitHub: ${res.error || `HTTP ${res.status}`}`);
  }
  if (!Array.isArray(res.data)) {
    throw new Error('respuesta de GitHub con formato inesperado');
  }
  return res.data;
}

/**
 * ¿Se puede actualizar la app sola desde dentro?
 *
 * Solo cuando hay un binario instalado que se pueda reemplazar:
 *   - **Windows/NSIS**: sí (el instalador silencioso reemplaza en su sitio).
 *   - **Linux/AppImage**: sí, si estamos corriendo desde un AppImage
 *     (`APPIMAGE`); se baja el nuevo al lado y se relanza.
 *   - **Portable, `.deb`, macOS o el repo en desarrollo**: no. En esos casos
 *     queda el enlace a la release (descarga manual).
 *
 * `PORTABLE_EXECUTABLE_DIR` la pone el target portable de electron-builder:
 * si está, la app se está ejecutando como portable.
 *
 * @param {{platform?: string, packaged?: boolean, env?: object}} ctx
 * @returns {{ok: boolean, reason: string}}
 */
function canAutoUpdate(ctx = {}) {
  const platform = ctx.platform || process.platform;
  const env = ctx.env || process.env;
  if (!ctx.packaged) return { ok: false, reason: 'en desarrollo' };
  if (env.PORTABLE_EXECUTABLE_DIR) return { ok: false, reason: 'es la versión portable' };
  if (platform === 'win32') return { ok: true, reason: 'nsis' };
  if (platform === 'linux') {
    return env.APPIMAGE ? { ok: true, reason: 'appimage' } : { ok: false, reason: 'no es un AppImage' };
  }
  if (platform === 'darwin') return { ok: false, reason: 'macOS no tiene binario publicado' };
  return { ok: false, reason: `plataforma ${platform} sin binario` };
}

/**
 * El fichero que hay que bajarse para actualizar de verdad (no para mirar).
 *
 * Los nombres los pone electron-builder en `package.json` (`artifactName`):
 *   - Windows: `Usagia-Setup-<v>-win-x64.exe` (el portable NO se puede
 *     actualizar en su sitio).
 *   - Linux: `Usagia-<v>-linux-x86_64.AppImage`.
 *
 * @param {object} release - release de GitHub (con `assets`)
 * @param {{platform?: string}} ctx
 * @returns {{name: string, url: string, size: number}|null}
 */
function assetFor(release, ctx = {}) {
  const platform = ctx.platform || process.platform;
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const pick = (test) => {
    const found = assets.find((asset) => test(String(asset.name || '')));
    return found
      ? { name: found.name, url: found.browser_download_url || found.url || '', size: Number(found.size) || 0 }
      : null;
  };
  if (platform === 'win32') {
    return pick((name) => /^(?:win-)?Usagia-Setup-.*\.exe$/i.test(name) && !/\.blockmap$/i.test(name));
  }
  if (platform === 'linux') {
    return pick((name) => /\.AppImage$/i.test(name));
  }
  return null;
}

/**
 * ¿La release ya trae un binario para el sistema que la ejecuta?
 *
 * El pipeline publica la release ANTES de compilar (`release` -> `build-*`),
 * así que durante esos minutos el tag existe sin los adjuntos. Windows
 * publica `.exe` (instalador y portable) y Linux `.AppImage`/`.deb`; macOS no
 * tiene binario publicado, así que ahí nunca hay nada que ofrecer.
 *
 * @param {object} release - release de GitHub (con `assets`)
 * @param {{platform?: string}} ctx
 * @returns {boolean}
 */
function releaseHasPlatformAsset(release, ctx = {}) {
  const platform = ctx.platform || process.platform;
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const names = assets.map((asset) => String(asset?.name || ''));
  if (platform === 'win32') return names.some((name) => /\.exe$/i.test(name));
  if (platform === 'linux') return names.some((name) => /\.(?:AppImage|deb)$/i.test(name));
  return false;
}

/**
 * Porcentaje de descarga, acotado a 0-100 y entero.
 * @param {number} received - bytes descargados
 * @param {number} total - bytes totales (0 si no se sabe)
 * @returns {number}
 */
function downloadPercent(received, total) {
  if (!Number.isFinite(received) || received <= 0) return 0;
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((received / total) * 100)));
}

/**
 * Comprueba si hay una versión nueva disponible.
 * @param {string} currentVersion - versión instalada (sin "v")
 * @param {'auto'|'stable'|'beta'} channel - canal de actualización
 * @param {{platform?: string}} ctx - sistema (por defecto, el actual)
 * @returns {Promise<{available: boolean, latest: object|null, current: object|null, channel: string, pendingBuild: string|null, sameCode: string|null, error: string|null}>}
 */
async function checkForUpdates(currentVersion, channel = 'auto', ctx = {}) {
  const current = parseVersion(currentVersion);
  if (!current) {
    return {
      available: false,
      latest: null,
      current: null,
      channel,
      pendingBuild: null,
      sameCode: null,
      error: 'versión local no válida',
    };
  }

  const effective = effectiveChannel(currentVersion, channel);

  try {
    const releases = await fetchReleases();
    const filtered = filterByChannel(releases, effective);
    const latestRelease = findLatest(filtered);

    if (!latestRelease) {
      return { available: false, latest: null, current, channel: effective, pendingBuild: null, sameCode: null, error: null };
    }

    const latestV = parseVersion(latestRelease.tag_name);
    const newer = isNewer(latestV, current);
    // La release se publica antes de compilar: hasta que el binario del
    // sistema no está adjunto no hay actualización que ofrecer. Avisar antes
    // deja un botón "Actualizar" que solo puede fallar (o, en Linux, que ni
    // siquiera encuentra el instalador).
    const built = releaseHasPlatformAsset(latestRelease, ctx);
    // Una beta no salta a la estable que es su mismo código. En el canal
    // `stable` explícito no hay betas en la lista filtrada, así que esta
    // función no aplica y se ofrece la estable (el usuario la pidió a mano).
    const skipped = sameCode(currentVersion, filtered);
    const available = newer && built && !skipped;

    return {
      available,
      latest: available
        ? {
            version: latestV.raw.replace(/^v/, ''),
            tag: latestRelease.tag_name,
            url: latestRelease.html_url,
            publishedAt: latestRelease.published_at,
            prerelease: latestRelease.prerelease,
            body: latestRelease.body || '',
            // Los ficheros de la release: con ellos se puede bajar e instalar
            // sin pasar por el navegador.
            assets: (latestRelease.assets || []).map((asset) => ({
              name: asset.name,
              size: asset.size,
              url: asset.browser_download_url,
            })),
          }
        : null,
      current,
      channel: effective,
      // Versión publicada cuyo binario para este sistema aún no ha salido:
      // sirve para que el registro y la configuración lo digan con nombre.
      pendingBuild: newer && !built && !skipped ? latestV.raw.replace(/^v/, '') : null,
      // Versión estable que se ha saltado por ser el mismo código: queda en el
      // resultado para que el registro lo diga, pero no se ofrece.
      sameCode: skipped,
      error: null,
    };
  } catch (err) {
    return { available: false, latest: null, current, channel: effective, pendingBuild: null, sameCode: null, error: err.message };
  }
}

/**
 * Formatea una versión para mostrar.
 * @param {string} version
 * @returns {string}
 */
function formatVersion(version) {
  const v = parseVersion(version);
  if (!v) return version || '—';
  if (v.beta !== null) {
    return `${v.major}.${v.minor}.${v.patch}-beta.${v.beta}`;
  }
  return `${v.major}.${v.minor}.${v.patch}`;
}

module.exports = {
  parseVersion,
  compareVersions,
  isNewer,
  effectiveChannel,
  canAutoUpdate,
  assetFor,
  releaseHasPlatformAsset,
  downloadPercent,
  filterByChannel,
  findLatest,
  reliableSha,
  sameCode,
  fetchReleases,
  checkForUpdates,
  formatVersion,
  REPO,
};
