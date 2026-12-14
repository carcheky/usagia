'use strict';

// Pruebas del módulo de actualizaciones (src/main/updates.js).
// Node PURO: lo lanza scripts/test.js (npm test).

const path = require('path');
const fs = require('fs');
const t = require('./test-lib');

const home = t.fakeHome('usagia-updates');

const updates = require(path.join(__dirname, '..', 'src', 'main', 'updates'));
const { assert } = t;

/* --------------------------------------------------------- parseVersion */

t.section('parseVersion:');

t.check('parsea versiones estables con y sin v', () => {
  const v1 = updates.parseVersion('1.2.3');
  assert.deepStrictEqual({ major: v1.major, minor: v1.minor, patch: v1.patch, beta: v1.beta }, { major: 1, minor: 2, patch: 3, beta: null });

  const v2 = updates.parseVersion('v10.20.30');
  assert.deepStrictEqual({ major: v2.major, minor: v2.minor, patch: v2.patch, beta: v2.beta }, { major: 10, minor: 20, patch: 30, beta: null });
});

t.check('parsea versiones beta con y sin v', () => {
  const v1 = updates.parseVersion('1.0.0-beta.5');
  assert.deepStrictEqual({ major: v1.major, minor: v1.minor, patch: v1.patch, beta: v1.beta }, { major: 1, minor: 0, patch: 0, beta: 5 });

  const v2 = updates.parseVersion('v2.1.3-beta.0012');
  assert.deepStrictEqual({ major: v2.major, minor: v2.minor, patch: v2.patch, beta: v2.beta }, { major: 2, minor: 1, patch: 3, beta: 12 });
});

t.check('devuelve null para versiones inválidas', () => {
  assert.strictEqual(updates.parseVersion(null), null);
  assert.strictEqual(updates.parseVersion(''), null);
  assert.strictEqual(updates.parseVersion('abc'), null);
  assert.strictEqual(updates.parseVersion('1.2'), null);
  assert.strictEqual(updates.parseVersion('1.2.3.4'), null);
  assert.strictEqual(updates.parseVersion('1.0.0-alpha.1'), null);
});

/* ------------------------------------------------------- compareVersions */

t.section('compareVersions:');

t.check('compara major.minor.patch correctamente', () => {
  const v100 = updates.parseVersion('1.0.0');
  const v101 = updates.parseVersion('1.0.1');
  const v110 = updates.parseVersion('1.1.0');
  const v200 = updates.parseVersion('2.0.0');

  assert.ok(updates.compareVersions(v100, v101) < 0, '1.0.0 < 1.0.1');
  assert.ok(updates.compareVersions(v101, v110) < 0, '1.0.1 < 1.1.0');
  assert.ok(updates.compareVersions(v110, v200) < 0, '1.1.0 < 2.0.0');
  assert.ok(updates.compareVersions(v200, v100) > 0, '2.0.0 > 1.0.0');
  assert.strictEqual(updates.compareVersions(v100, v100), 0, '1.0.0 == 1.0.0');
});

t.check('una estable es mayor que cualquier beta de la misma base', () => {
  const stable = updates.parseVersion('1.0.0');
  const beta1 = updates.parseVersion('1.0.0-beta.1');
  const beta99 = updates.parseVersion('1.0.0-beta.99');

  assert.ok(updates.compareVersions(stable, beta1) > 0, '1.0.0 > 1.0.0-beta.1');
  assert.ok(updates.compareVersions(stable, beta99) > 0, '1.0.0 > 1.0.0-beta.99');
  assert.ok(updates.compareVersions(beta1, stable) < 0, '1.0.0-beta.1 < 1.0.0');
});

t.check('entre betas de la misma base, gana el número mayor', () => {
  const beta1 = updates.parseVersion('1.0.0-beta.1');
  const beta5 = updates.parseVersion('1.0.0-beta.5');
  const beta10 = updates.parseVersion('1.0.0-beta.10');

  assert.ok(updates.compareVersions(beta1, beta5) < 0, 'beta.1 < beta.5');
  assert.ok(updates.compareVersions(beta5, beta10) < 0, 'beta.5 < beta.10');
  assert.ok(updates.compareVersions(beta10, beta1) > 0, 'beta.10 > beta.1');
});

t.check('una beta de una base mayor supera a una estable de base menor', () => {
  const stable100 = updates.parseVersion('1.0.0');
  const beta101 = updates.parseVersion('1.0.1-beta.1');

  assert.ok(updates.compareVersions(beta101, stable100) > 0, '1.0.1-beta.1 > 1.0.0');
});

/* ------------------------------------------------------------ isNewer */

t.section('isNewer:');

t.check('detecta correctamente si una versión es más nueva', () => {
  const v100 = updates.parseVersion('1.0.0');
  const v101 = updates.parseVersion('1.0.1');

  assert.strictEqual(updates.isNewer(v101, v100), true, '1.0.1 es más nueva que 1.0.0');
  assert.strictEqual(updates.isNewer(v100, v101), false, '1.0.0 NO es más nueva que 1.0.1');
  assert.strictEqual(updates.isNewer(v100, v100), false, '1.0.0 NO es más nueva que 1.0.0');
});

/* ------------------------------------------------------ effectiveChannel */

t.section('effectiveChannel (canal automático):');

t.check('en automático, una beta sigue el canal beta y una estable el estable', () => {
  assert.strictEqual(updates.effectiveChannel('1.0.0-beta.0010', 'auto'), 'beta');
  assert.strictEqual(updates.effectiveChannel('1.0.0', 'auto'), 'stable');
  assert.strictEqual(updates.effectiveChannel('0.0.0', 'auto'), 'stable', 'en desarrollo no hay beta');
  assert.strictEqual(updates.effectiveChannel('cualquiera', 'auto'), 'stable');
});

t.check('un canal explícito manda sobre la versión instalada', () => {
  assert.strictEqual(updates.effectiveChannel('1.0.0-beta.0010', 'stable'), 'stable');
  assert.strictEqual(updates.effectiveChannel('1.0.0', 'beta'), 'beta');
});

/* ------------------------------------------------------- filterByChannel */

t.section('filterByChannel:');

const mockReleases = [
  { tag_name: 'v1.0.0', draft: false, prerelease: false },
  { tag_name: 'v1.0.1-beta.1', draft: false, prerelease: true },
  { tag_name: 'v1.0.1-beta.2', draft: false, prerelease: true },
  { tag_name: 'v1.0.1', draft: false, prerelease: false },
  { tag_name: 'v1.1.0-beta.1', draft: false, prerelease: true },
  { tag_name: 'v2.0.0', draft: true, prerelease: false }, // borrador, no cuenta
  { tag_name: 'invalid', draft: false, prerelease: false }, // versión inválida
];

t.check('canal stable solo incluye versiones estables (sin betas ni borradores)', () => {
  const filtered = updates.filterByChannel(mockReleases, 'stable');
  const tags = filtered.map((r) => r.tag_name);
  assert.deepStrictEqual(tags, ['v1.0.0', 'v1.0.1']);
});

t.check('canal beta solo incluye betas (ni estables ni borradores)', () => {
  const filtered = updates.filterByChannel(mockReleases, 'beta');
  const tags = filtered.map((r) => r.tag_name);
  assert.deepStrictEqual(tags, ['v1.0.1-beta.1', 'v1.0.1-beta.2', 'v1.1.0-beta.1']);
});

/* ---------------------------------------------------------- findLatest */

t.section('findLatest:');

t.check('encuentra la versión más alta de una lista', () => {
  const stableOnly = updates.filterByChannel(mockReleases, 'stable');
  const latestStable = updates.findLatest(stableOnly);
  assert.strictEqual(latestStable.tag_name, 'v1.0.1');

  const withBetas = updates.filterByChannel(mockReleases, 'beta');
  const latestBeta = updates.findLatest(withBetas);
  // 1.1.0-beta.1 es mayor que 1.0.1 (aunque una sea beta)
  assert.strictEqual(latestBeta.tag_name, 'v1.1.0-beta.1');
});

t.check('devuelve null para lista vacía', () => {
  assert.strictEqual(updates.findLatest([]), null);
});

/* ------------------------------------------------------- formatVersion */

t.section('formatVersion:');

t.check('formatea versiones correctamente', () => {
  assert.strictEqual(updates.formatVersion('1.0.0'), '1.0.0');
  assert.strictEqual(updates.formatVersion('v1.0.0'), '1.0.0');
  assert.strictEqual(updates.formatVersion('1.0.0-beta.5'), '1.0.0-beta.5');
  assert.strictEqual(updates.formatVersion('v2.1.3-beta.0012'), '2.1.3-beta.12');
  assert.strictEqual(updates.formatVersion('invalid'), 'invalid');
  assert.strictEqual(updates.formatVersion(null), '—');
});

/* ---------------------------------------------------- checkForUpdates */

t.section('checkForUpdates (con fetch simulado):');

t.check('detecta actualización disponible en canal stable', async () => {
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.0', draft: false, prerelease: false, html_url: 'https://example.com/1.0.0', published_at: '2026-01-01' },
      {
        tag_name: 'v1.0.1',
        draft: false,
        prerelease: false,
        html_url: 'https://example.com/1.0.1',
        published_at: '2026-01-02',
        assets: [{ name: 'Usagia-Setup-1.0.1-win-x64.exe', size: 100, browser_download_url: 'https://x/setup' }],
      },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.0', 'stable', { platform: 'win32' });
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.latest.version, '1.0.1');
  assert.strictEqual(result.latest.url, 'https://example.com/1.0.1');
  assert.strictEqual(result.error, null);
});

t.check('no hay actualización si ya tenemos la última', async () => {
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.1', draft: false, prerelease: false, html_url: 'https://example.com/1.0.1' },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.1', 'stable');
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.latest, null);
});

t.check('detecta beta disponible en canal beta', async () => {
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.0', draft: false, prerelease: false },
      {
        tag_name: 'v1.0.1-beta.2',
        draft: false,
        prerelease: true,
        html_url: 'https://example.com/beta2',
        assets: [{ name: 'Usagia-Setup-1.0.1-beta.2-win-x64.exe', size: 100, browser_download_url: 'https://x/setup' }],
      },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.0', 'beta', { platform: 'win32' });
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.latest.version, '1.0.1-beta.2');
});

t.check('ignora betas en canal stable', async () => {
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.0', draft: false, prerelease: false },
      { tag_name: 'v1.0.1-beta.1', draft: false, prerelease: true },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.0', 'stable');
  assert.strictEqual(result.available, false, 'no debe detectar la beta en canal stable');
});

t.check('maneja errores de red', async () => {
  t.mockFetch(() => {
    throw new Error('network error');
  });

  const result = await updates.checkForUpdates('1.0.0', 'stable');
  assert.strictEqual(result.available, false);
  assert.ok(result.error.includes('network error'), result.error);
});

t.check('maneja versión local inválida', async () => {
  t.forbidFetch();
  const result = await updates.checkForUpdates('invalid', 'stable');
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.error, 'versión local no válida');
});

t.check('en automático, una beta instalada ve las betas nuevas', async () => {
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.0-beta.0010', draft: false, prerelease: true },
      {
        tag_name: 'v1.0.0-beta.0011',
        draft: false,
        prerelease: true,
        html_url: 'https://example.com/beta11',
        assets: [{ name: 'Usagia-Setup-1.0.0-beta.0011-win-x64.exe', size: 100, browser_download_url: 'https://x/setup' }],
      },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.0-beta.0010', 'auto', { platform: 'win32' });
  assert.strictEqual(result.channel, 'beta');
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.latest.version, '1.0.0-beta.0011');
});

t.check('en automático, una estable instalada NO ve las betas', async () => {
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.0', draft: false, prerelease: false },
      { tag_name: 'v1.0.1-beta.1', draft: false, prerelease: true },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.0', 'auto');
  assert.strictEqual(result.channel, 'stable');
  assert.strictEqual(result.available, false);
});

t.check('no avisa mientras la release aún no trae binario para este sistema', async () => {
  // La release se crea en el pipeline ANTES de compilar: durante esos minutos
  // el tag ya existe pero el instalador del sistema no está adjunto. Avisar
  // ahí deja un botón "Actualizar" que solo puede fallar.
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.0', draft: false, prerelease: false },
      { tag_name: 'v1.0.1', draft: false, prerelease: false, html_url: 'https://x/1.0.1', assets: [] },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.0', 'stable', { platform: 'win32' });
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.latest, null);
  assert.strictEqual(result.pendingBuild, '1.0.1');
});

t.check('tampoco avisa si el binario ya adjunto es de otro sistema', async () => {
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.0', draft: false, prerelease: false },
      {
        tag_name: 'v1.0.1',
        draft: false,
        prerelease: false,
        assets: [
          { name: 'Usagia-1.0.1-linux-x86_64.AppImage', size: 1, browser_download_url: 'https://x/a' },
          { name: 'usagia_1.0.1_amd64.deb', size: 1, browser_download_url: 'https://x/d' },
        ],
      },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.0', 'stable', { platform: 'win32' });
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.pendingBuild, '1.0.1');
});

t.check('en Linux el .deb ya cuenta como binario del sistema', async () => {
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.0', draft: false, prerelease: false },
      {
        tag_name: 'v1.0.1',
        draft: false,
        prerelease: false,
        html_url: 'https://x/1.0.1',
        assets: [{ name: 'usagia_1.0.1_amd64.deb', size: 1, browser_download_url: 'https://x/d' }],
      },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.0', 'stable', { platform: 'linux' });
  assert.strictEqual(result.available, true, 'la release tiene binario para Linux');
  assert.strictEqual(result.pendingBuild, null);
});

t.check('en macOS no hay binario publicado: nunca se avisa', async () => {
  t.mockFetch(() => ({
    body: [
      { tag_name: 'v1.0.0', draft: false, prerelease: false },
      {
        tag_name: 'v1.0.1',
        draft: false,
        prerelease: false,
        assets: [{ name: 'Usagia-Setup-1.0.1-win-x64.exe', size: 1, browser_download_url: 'https://x/e' }],
      },
    ],
  }));

  const result = await updates.checkForUpdates('1.0.0', 'stable', { platform: 'darwin' });
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.pendingBuild, '1.0.1');
});

/* --------------------------------------------- releaseHasPlatformAsset */

/* ------------------------------ canal automatico: el tipo lo decide la instalada */

t.section('checkForUpdates: betas solo avisan de betas, estables solo de estables:');

const win = (version) => [{ name: `Usagia-Setup-${version}-win-x64.exe`, size: 100, browser_download_url: `https://x/${version}` }];
/** Release como la devuelve GET /releases (solo los campos que se usan). */
const rel = (version) => ({
  tag_name: `v${version}`,
  draft: false,
  prerelease: /-beta\./.test(version),
  html_url: `https://example.com/${version}`,
  assets: win(version),
});
const WIN = { platform: 'win32' };

t.check('auto: beta instalada + estable mas nueva y SIN betas nuevas -> NO se ofrece (aunque 1.1.0 > 1.1.0-beta.0030)', async () => {
  t.mockFetch(() => ({ body: [rel('1.1.0'), rel('1.1.0-beta.0030'), rel('1.1.0-beta.0029')] }));
  const result = await updates.checkForUpdates('1.1.0-beta.0030', 'auto', WIN);
  assert.strictEqual(result.channel, 'beta');
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.latest, null);
  assert.strictEqual(result.pendingBuild, null);
});

t.check('auto: beta instalada + beta nueva -> se ofrece la beta (aunque haya una estable mayor)', async () => {
  t.mockFetch(() => ({ body: [rel('1.1.0'), rel('1.1.0-beta.0031'), rel('1.1.0-beta.0030')] }));
  const result = await updates.checkForUpdates('1.1.0-beta.0030', 'auto', WIN);
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.latest.version, '1.1.0-beta.0031');
});

t.check('auto: beta anterior tampoco salta a la estable: va a la ultima beta', async () => {
  t.mockFetch(() => ({ body: [rel('1.1.0'), rel('1.1.0-beta.0030'), rel('1.1.0-beta.0029')] }));
  const result = await updates.checkForUpdates('1.1.0-beta.0029', 'auto', WIN);
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.latest.version, '1.1.0-beta.0030');
});

t.check('auto: estable instalada + beta mas nueva -> NO se ofrece', async () => {
  t.mockFetch(() => ({ body: [rel('1.2.0-beta.0001'), rel('1.1.0')] }));
  const result = await updates.checkForUpdates('1.1.0', 'auto', WIN);
  assert.strictEqual(result.channel, 'stable');
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.latest, null);
});

t.check('auto: estable instalada + estable nueva -> se ofrece', async () => {
  t.mockFetch(() => ({ body: [rel('1.1.1'), rel('1.2.0-beta.0001'), rel('1.1.0')] }));
  const result = await updates.checkForUpdates('1.1.0', 'auto', WIN);
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.latest.version, '1.1.1');
});

t.check('stable explicito con beta instalada + estable -> se ofrece (es la salida de las betas)', async () => {
  t.mockFetch(() => ({ body: [rel('1.1.0'), rel('1.1.0-beta.0030')] }));
  const result = await updates.checkForUpdates('1.1.0-beta.0030', 'stable', WIN);
  assert.strictEqual(result.channel, 'stable');
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.latest.version, '1.1.0');
});

t.check('beta explicito con estable instalada + beta mas nueva -> se ofrece (es la entrada a las betas)', async () => {
  t.mockFetch(() => ({ body: [rel('1.2.0-beta.0001'), rel('1.1.0')] }));
  const result = await updates.checkForUpdates('1.1.0', 'beta', WIN);
  assert.strictEqual(result.channel, 'beta');
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.latest.version, '1.2.0-beta.0001');
});

t.check('beta explicito con estable instalada + solo estable mas nueva -> NO se ofrece (beta es solo betas)', async () => {
  t.mockFetch(() => ({ body: [rel('1.1.1'), rel('1.1.0')] }));
  const result = await updates.checkForUpdates('1.1.0', 'beta', WIN);
  assert.strictEqual(result.available, false);
});

t.check('429 o error de red: sin actualizacion y con el error', async () => {
  t.mockFetch(() => ({ status: 429, body: { message: 'API rate limit exceeded' } }));
  const limitado = await updates.checkForUpdates('1.1.0-beta.0030', 'auto', WIN);
  assert.strictEqual(limitado.available, false);
  assert.ok(limitado.error.includes('rate limit'), limitado.error);

  t.mockFetch(() => {
    throw new Error('network down');
  });
  const caido = await updates.checkForUpdates('1.1.0-beta.0030', 'auto', WIN);
  assert.strictEqual(caido.available, false);
  assert.ok(caido.error.includes('network down'), caido.error);
});


/* ------------------------------------- cambiar de canal: la ultima del canal */

t.section('checkChannelSwitch (cambiar de canal instala la ultima de ese canal, aunque sea una bajada):');

t.check('a stable con la beta 1.2.0-beta.0003 instalada -> ofrece la estable 1.1.0 (BAJADA)', async () => {
  t.mockFetch(() => ({ body: [rel('1.2.0-beta.0003'), rel('1.1.0'), rel('1.0.0')] }));
  const result = await updates.checkChannelSwitch('1.2.0-beta.0003', 'stable', WIN);
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.downgrade, true);
  assert.strictEqual(result.latest.version, '1.1.0');
  assert.strictEqual(result.channel, 'stable');
  assert.ok(result.latest.assets.length > 0, 'trae los ficheros para bajar');
});

t.check('a beta con la estable 1.1.0 instalada -> ofrece la ultima beta (subida, sin bajada)', async () => {
  t.mockFetch(() => ({ body: [rel('1.2.0-beta.0003'), rel('1.2.0-beta.0002'), rel('1.1.0')] }));
  const result = await updates.checkChannelSwitch('1.1.0', 'beta', WIN);
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.downgrade, false);
  assert.strictEqual(result.latest.version, '1.2.0-beta.0003');
});

t.check('a beta con una beta MAS NUEVA instalada que la ultima publicada -> tambien es una bajada', async () => {
  t.mockFetch(() => ({ body: [rel('1.2.0-beta.0003')] }));
  const result = await updates.checkChannelSwitch('1.2.0-beta.0005', 'beta', WIN);
  assert.strictEqual(result.available, true);
  assert.strictEqual(result.downgrade, true);
});

t.check('si la ultima del canal ya es la instalada -> nada que ofrecer (idempotente)', async () => {
  t.mockFetch(() => ({ body: [rel('1.1.0'), rel('1.0.0')] }));
  const result = await updates.checkChannelSwitch('1.1.0', 'stable', WIN);
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.latest, null);
  assert.strictEqual(result.upToDate, true);
  assert.strictEqual(result.noBinary, false);
  assert.strictEqual(result.error, null);
});

t.check('elige la ultima release CON binario del sistema (la recien creada sin adjuntos no vale)', async () => {
  const sinBinario = { ...rel('1.1.1'), assets: [] };
  t.mockFetch(() => ({ body: [sinBinario, rel('1.1.0')] }));
  const result = await updates.checkChannelSwitch('1.2.0-beta.0003', 'stable', WIN);
  assert.strictEqual(result.latest.version, '1.1.0');
});

t.check('canal sin ninguna release con binario -> noBinary, sin error', async () => {
  t.mockFetch(() => ({ body: [{ ...rel('1.1.0'), assets: [] }, rel('1.2.0-beta.0003')] }));
  const result = await updates.checkChannelSwitch('1.2.0-beta.0003', 'stable', WIN);
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.noBinary, true);
  assert.strictEqual(result.error, null);
  t.mockFetch(() => ({ body: [rel('1.1.0')] }));
  const vacio = await updates.checkChannelSwitch('1.1.0', 'beta', WIN);
  assert.strictEqual(vacio.noBinary, true, 'un canal sin releases tampoco es un error');
  assert.strictEqual(vacio.error, null);
});

t.check('a auto no se busca nada (sigue la regla del mismo tipo)', async () => {
  t.forbidFetch();
  const result = await updates.checkChannelSwitch('1.2.0-beta.0003', 'auto', WIN);
  assert.strictEqual(result.available, false);
  assert.strictEqual(result.error, null);
});

t.check('429, red caida y version local invalida: sin oferta y con el error', async () => {
  t.mockFetch(() => ({ status: 429, body: { message: 'API rate limit exceeded' } }));
  const limitado = await updates.checkChannelSwitch('1.2.0-beta.0003', 'stable', WIN);
  assert.strictEqual(limitado.available, false);
  assert.ok(limitado.error.includes('rate limit'), limitado.error);
  t.mockFetch(() => {
    throw new Error('network down');
  });
  const caido = await updates.checkChannelSwitch('1.2.0-beta.0003', 'stable', WIN);
  assert.ok(caido.error.includes('network down'), caido.error);
  t.forbidFetch();
  const mala = await updates.checkChannelSwitch('invalid', 'stable', WIN);
  assert.strictEqual(mala.error, 'versión local no válida');
});
t.section('releaseHasPlatformAsset (¿ya salió el binario del sistema?):');

t.check('reconoce los binarios de cada sistema', () => {
  const r = { assets: [
    { name: 'Usagia-portable-1.0.1-win-x64.exe' },
    { name: 'Usagia-Setup-1.0.1-win-x64.exe.blockmap' },
    { name: 'Usagia-Setup-1.0.1-win-x64.exe' },
    { name: 'Usagia-1.0.1-linux-x86_64.AppImage' },
    { name: 'usagia_1.0.1_amd64.deb' },
  ] };
  assert.strictEqual(updates.releaseHasPlatformAsset(r, { platform: 'win32' }), true);
  assert.strictEqual(updates.releaseHasPlatformAsset(r, { platform: 'linux' }), true);
});

t.check('un blockmap suelto no es un binario', () => {
  const r = { assets: [{ name: 'Usagia-Setup-1.0.1-win-x64.exe.blockmap' }] };
  assert.strictEqual(updates.releaseHasPlatformAsset(r, { platform: 'win32' }), false);
});

t.check('sin assets (release recién creada) no hay binario', () => {
  assert.strictEqual(updates.releaseHasPlatformAsset({ assets: [] }, { platform: 'win32' }), false);
  assert.strictEqual(updates.releaseHasPlatformAsset({}, { platform: 'linux' }), false);
  assert.strictEqual(updates.releaseHasPlatformAsset(null, { platform: 'win32' }), false);
});

/* ------------------------------------------------------- canAutoUpdate */

t.section('canAutoUpdate (¿puede instalarse sola?):');

t.check('en desarrollo no, y la portable tampoco', () => {
  assert.strictEqual(updates.canAutoUpdate({ platform: 'win32', packaged: false }).ok, false);
  // PORTABLE_EXECUTABLE_DIR la pone el target portable: el .exe se descomprime
  // en una carpeta distinta en cada arranque y no hay nada que reemplazar.
  const portable = updates.canAutoUpdate({
    platform: 'win32',
    packaged: true,
    env: { PORTABLE_EXECUTABLE_DIR: 'C:\\Temp\\abc' },
  });
  assert.strictEqual(portable.ok, false);
  assert.ok(portable.reason.includes('portable'));
});

t.check('Windows con el instalador NSIS: sí', () => {
  const r = updates.canAutoUpdate({ platform: 'win32', packaged: true, env: {} });
  assert.deepStrictEqual(r, { ok: true, reason: 'nsis' });
});

t.check('Linux solo si corre como AppImage; macOS nunca', () => {
  assert.strictEqual(updates.canAutoUpdate({ platform: 'linux', packaged: true, env: {} }).ok, false);
  // Un .deb no se puede reemplazar en caliente: sin APPIMAGE, no.
  assert.strictEqual(
    updates.canAutoUpdate({ platform: 'linux', packaged: true, env: { APPIMAGE: '/home/x/Usagia.AppImage' } }).ok,
    true
  );
  assert.strictEqual(updates.canAutoUpdate({ platform: 'darwin', packaged: true, env: {} }).ok, false);
});

/* ------------------------------------------------------------ assetFor */

t.section('assetFor (qué fichero se baja):');

const assets = [
  { name: 'Usagia-portable-1.1.0-beta.0003-win-x64.exe', size: 90, browser_download_url: 'https://x/portable' },
  { name: 'Usagia-Setup-1.1.0-beta.0003-win-x64.exe', size: 100, browser_download_url: 'https://x/setup' },
  { name: 'Usagia-Setup-1.1.0-beta.0003-win-x64.exe.blockmap', size: 1, browser_download_url: 'https://x/blockmap' },
  { name: 'Usagia-1.1.0-beta.0003-linux-x86_64.AppImage', size: 110, browser_download_url: 'https://x/AppImage' },
  { name: 'usagia_1.1.0-beta.0003_amd64.deb', size: 120, browser_download_url: 'https://x/deb' },
];

t.check('en Windows baja el instalador NSIS, nunca el portable ni el blockmap', () => {
  const asset = updates.assetFor({ assets }, { platform: 'win32' });
  assert.strictEqual(asset.name, 'Usagia-Setup-1.1.0-beta.0003-win-x64.exe');
  assert.strictEqual(asset.url, 'https://x/setup');
  assert.strictEqual(asset.size, 100);
});

t.check('en Windows acepta también el formato con prefijo win-', () => {
  const winAssets = [
    { name: 'win-Usagia-portable-1.1.0-beta.0013-x64.exe', size: 90, browser_download_url: 'https://x/portable' },
    { name: 'win-Usagia-Setup-1.1.0-beta.0013-x64.exe', size: 100, browser_download_url: 'https://x/setup' },
    { name: 'win-Usagia-Setup-1.1.0-beta.0013-x64.exe.blockmap', size: 1, browser_download_url: 'https://x/blockmap' },
  ];
  const asset = updates.assetFor({ assets: winAssets }, { platform: 'win32' });
  assert.strictEqual(asset.name, 'win-Usagia-Setup-1.1.0-beta.0013-x64.exe');
  assert.strictEqual(asset.url, 'https://x/setup');
});

t.check('en Linux baja el AppImage (no el .deb)', () => {
  const asset = updates.assetFor({ assets }, { platform: 'linux' });
  assert.strictEqual(asset.name, 'Usagia-1.1.0-beta.0003-linux-x86_64.AppImage');
});

t.check('sin binario para esa plataforma devuelve null (queda descarga manual)', () => {
  assert.strictEqual(updates.assetFor({ assets }, { platform: 'darwin' }), null);
  assert.strictEqual(updates.assetFor({ assets: [] }, { platform: 'win32' }), null);
  assert.strictEqual(updates.assetFor({}, { platform: 'win32' }), null);
});

/* ------------------------------------------------------ downloadPercent */

t.section('downloadPercent:');

t.check('porcentaje entero y acotado', () => {
  assert.strictEqual(updates.downloadPercent(0, 100), 0);
  assert.strictEqual(updates.downloadPercent(50, 100), 50);
  assert.strictEqual(updates.downloadPercent(100, 100), 100);
  assert.strictEqual(updates.downloadPercent(120, 100), 100, 'no pasa de 100');
  assert.strictEqual(updates.downloadPercent(10, 0), 0, 'sin total no hay porcentaje');
  assert.strictEqual(updates.downloadPercent(NaN, 100), 0);
});

/* ------------------------------------------------------ installScript */

t.section('installScript (instalador silencioso de Windows):');

t.check('el instalador no compara versiones: una BAJADA se instala igual que una subida', () => {
  const sube = updateInstall.installScript({ installer: 'C:\\u\\Setup-1.2.0.exe', exe: 'C:\\app\\Usagia.exe', version: '1.2.0' });
  const baja = updateInstall.installScript({ installer: 'C:\\u\\Setup-1.1.0.exe', exe: 'C:\\app\\Usagia.exe', version: '1.1.0' });
  assert.strictEqual(baja.replace(/1\.1\.0/g, 'X'), sube.replace(/1\.2\.0/g, 'X'), 'mismo guion salvo el nombre del instalador');
  assert.ok(baja.includes('start /wait "" "C:\\u\\Setup-1.1.0.exe" /S --updated'), 'silencioso, sin parametro de version');
  assert.ok(!/\b(?:downgrade|version|ver)\b/i.test(baja.replace(/Setup-1\.1\.0/g, '')), 'sin comprobaciones de version');
});

const updateInstall = require(path.join(__dirname, '..', 'src', 'main', 'update-install'));

t.check('el .cmd espera a que muera la app, instala en silencio y la vuelve a abrir', () => {
  const script = updateInstall.installScript({
    installer: 'C:\\Temp\\Usagia-Setup-1.1.0-beta.0003-win-x64.exe',
    exe: 'C:\\Users\\x\\AppData\\Local\\Programs\\Usagia\\Usagia.exe',
    relaunch: true,
    log: 'C:\\Temp\\update.log',
  });
  const lines = script.split('\r\n').filter(Boolean);
  assert.strictEqual(lines[0], '@echo off');
  assert.ok(
    lines.some((l) => l.startsWith('ping -n') && l.includes('127.0.0.1')),
    'primero una espera: la app aun se esta cerrando'
  );
  const install = lines.find((l) => l.includes('start /wait'));
  assert.ok(install.includes('Usagia-Setup-1.1.0-beta.0003-win-x64.exe'), install);
  assert.ok(install.includes('/S'), 'instalacion silenciosa');
  assert.ok(!install.includes('timeout'), 'timeout falla sin consola de entrada');
  const relaunch = lines.find((l) => l.includes('Programs\\Usagia\\Usagia.exe'));
  assert.ok(relaunch.startsWith('start ""'), 'vuelve a abrir la app');
  assert.ok(script.includes('update.log'), 'deja rastro para poder depurar');
});

t.check('al instalar al salir no se relanza (el usuario esta cerrando la app)', () => {
  const script = updateInstall.installScript({
    installer: 'C:\\Temp\\Usagia-Setup.exe',
    exe: 'C:\\Programs\\Usagia\\Usagia.exe',
    relaunch: false,
  });
  assert.ok(!script.includes('C:\\Programs\\Usagia\\Usagia.exe'));
  assert.ok(script.includes('start /wait'));
});

t.check('si el instalador falla: deja marcador, rastro y vuelve a abrir la app', () => {
  const script = updateInstall.installScript({
    installer: 'C:\\Temp\\Usagia-Setup.exe',
    exe: 'C:\\Programs\\Usagia\\Usagia.exe',
    relaunch: true,
    log: 'C:\\Temp\\update.log',
    version: '1.1.1-beta.0001',
    failMarker: 'C:\\Temp\\failed-1.1.1-beta.0001',
  });
  assert.ok(script.includes('if errorlevel 1 goto fallo'), 'hay que mirar el resultado del instalador');
  assert.ok(script.includes(':fallo'));
  assert.ok(script.includes('failed-1.1.1-beta.0001'), 'el marcador evita reintentos en bucle');
  assert.ok(script.includes('1.1.1-beta.0001'), 'el marcador guarda la version');
  // La ultima linea del caso de fallo vuelve a abrir la app: nadie se queda sin bandeja.
  const fallo = script.split(':fallo')[1];
  assert.ok(fallo.includes('C:\\Programs\\Usagia\\Usagia.exe'), fallo);
  assert.ok(fallo.trim().endsWith('exit /b 1'));
});

t.check('B-7: el .cmd se borra a si mismo en la salida correcta y en la de fallo', () => {
  const script = updateInstall.installScript({
    installer: 'C:\\Temp\\Usagia-Setup.exe',
    exe: 'C:\\Programs\\Usagia\\Usagia.exe',
    relaunch: true,
    failMarker: 'C:\\Temp\\failed-1.2.0',
  });
  const salidas = script.split('\r\n').filter((l) => /exit \/b/.test(l));
  assert.strictEqual(salidas.length, 2);
  for (const l of salidas) {
    // En la MISMA linea que el exit: cmd ya la tiene leida y no busca mas lineas en un fichero borrado.
    assert.ok(l.includes('del "%~f0"'), `la salida no borra el script: ${l}`);
  }
  assert.ok(salidas[0].endsWith('exit /b 0') && salidas[1].endsWith('exit /b 1'), 'conserva los codigos de salida');
});
t.check('el VBScript que oculta el .cmd compila: comillas dobladas, no \\" (regresion 800A0401)', () => {
  const cmdFile = 'C:\\Users\\Jose Núñez (pc)\\AppData\\Local\\Temp\\usagia-update-1.cmd';
  let vbs;
  updateInstall.runDetached(cmdFile, [], (_exe, args) => {
    vbs = args[0];
    return { unref() {} };
  });
  const raw = fs.readFileSync(vbs);
  // wscript solo entiende ANSI o UTF-16 con BOM: en UTF-8 las tildes se rompen.
  assert.deepStrictEqual([raw[0], raw[1]], [0xff, 0xfe], 'UTF-16LE con BOM');
  const line = raw.toString('utf16le').slice(1).trim();
  // Un literal de VBScript: dentro solo caben comillas dobladas ("").
  const literal = /^CreateObject\("WScript\.Shell"\)\.Run "((?:[^"]|"")*)", 0, False$/.exec(line);
  assert.ok(literal, line);
  const command = literal[1].replace(/""/g, '"');
  assert.ok(command.endsWith(` /d /s /c ""${cmdFile}""`), command);
  assert.ok(!command.includes('\\\\'), 'las barras no se escapan');
});

t.check('el marcador de fallo se puede consultar por version', () => {
  const dir = path.join(home, 'datos-app2');
  assert.strictEqual(updateInstall.hasFailed(dir, '1.1.1-beta.0001'), false);
  t.writeFile(updateInstall.failMarkerPath(dir, '1.1.1-beta.0001'), '1.1.1-beta.0001');
  assert.strictEqual(updateInstall.hasFailed(dir, '1.1.1-beta.0001'), true);
  assert.strictEqual(updateInstall.hasFailed(dir, '1.1.1-beta.0002'), false, 'otra version se intenta');
  // Un nombre raro no se escapa de la carpeta.
  assert.strictEqual(path.dirname(updateInstall.failMarkerPath(dir, '../..\\evil')), updateInstall.updaterDir(dir));
});

t.check('B-8: el marcador de fallo caduca a las 24 h y la version se reintenta', () => {
  const dir = path.join(home, 'datos-app-caduca');
  const marker = updateInstall.failMarkerPath(dir, '1.2.0');
  t.writeFile(marker, '1.2.0');
  const mtime = fs.statSync(marker).mtimeMs;
  const HORA = 3600 * 1000;
  assert.strictEqual(updateInstall.hasFailed(dir, '1.2.0', { now: mtime + 23 * HORA }), true, 'a las 23 h sigue vigente');
  assert.strictEqual(updateInstall.hasFailed(dir, '1.2.0', { now: mtime + 25 * HORA }), false, 'a las 25 h caduca');
});
t.check('B-1: installAppImage copia y borra la descarga si renameSync da EXDEV', () => {
  const dir = updateInstall.updaterDir(path.join(home, 'datos-appimage'));
  const downloaded = path.join(dir, 'Usagia.AppImage');
  const current = path.join(home, 'otro-fs', 'Usagia.AppImage');
  const calls = [];
  const fsImpl = {
    chmodSync: (f, m) => calls.push(`chmod ${path.basename(f)} ${m.toString(8)}`),
    renameSync: (from) => {
      if (from !== downloaded) return calls.push('rename-final');
      const e = new Error('EXDEV: cross-device link not permitted');
      e.code = 'EXDEV';
      throw e;
    },
    copyFileSync: (a, b) => calls.push(`copy ${path.basename(a)}->${b === `${current}.new` ? 'nuevo' : b}`),
    unlinkSync: (f) => calls.push(`unlink ${path.basename(f)}`),
  };
  const r = updateInstall.installAppImage({ downloaded, current, fsImpl, updaterRoot: dir });
  assert.strictEqual(r.ok, true);
  assert.ok(calls.some((c) => c.startsWith('copy Usagia.AppImage')), calls.join(' | '));
  assert.ok(calls.includes('unlink Usagia.AppImage'), 'se borra la descarga original');
  // Fuera de la carpeta del actualizador (o vacia) no se borra nada.
  const fuera = [];
  const fsFuera = { ...fsImpl, unlinkSync: (f) => fuera.push(f) };
  updateInstall.installAppImage({ downloaded: path.join(home, 'ajeno', 'x.AppImage'), current, fsImpl: fsFuera, updaterRoot: dir });
  assert.deepStrictEqual(fuera, [], 'no borra ficheros ajenos a la carpeta de actualizacion');
});

t.check('B-1: un error distinto de EXDEV se propaga', () => {
  const fsImpl = {
    chmodSync() {},
    renameSync() {
      const e = new Error('EACCES');
      e.code = 'EACCES';
      throw e;
    },
  };
  assert.throws(() => updateInstall.installAppImage({ downloaded: 'a', current: 'b', fsImpl }), /EACCES/);
});
t.check('las rutas de descarga no se pueden escapar de la carpeta del actualizador', () => {
  const dir = updateInstall.updaterDir('C:\\datos');
  assert.strictEqual(dir, path.join('C:\\datos', 'updater'));
  // En POSIX `\` es un caracter normal, no un separador: se comprueba con el
  // separador de la plataforma para que la suite valga tambien fuera de
  // Windows (el job `verify` corre en Windows; esto es para el que la lance
  // en Linux/WSL).
  if (process.platform !== 'win32') {
    assert.strictEqual(
      updateInstall.downloadPath('C:\\datos', '../../evil.exe'),
      path.join(dir, 'evil.exe'),
      'solo el nombre del fichero'
    );
    return;
  }
  assert.strictEqual(
    updateInstall.downloadPath('C:\\datos', '..\\..\\evil.exe'),
    path.join(dir, 'evil.exe'),
    'solo el nombre del fichero'
  );
});

t.check('el registro del actualizador se escribe, se recorta y nunca lanza', () => {
  const dir = path.join(home, 'datos-app');
  assert.strictEqual(updateInstall.appendLog(dir, 'primera linea'), true);
  assert.strictEqual(updateInstall.appendLog(dir, 'segunda linea'), true);
  const file = updateInstall.logPath(dir);
  const texto = fs.readFileSync(file, 'utf8');
  assert.ok(texto.includes('primera linea') && texto.includes('segunda linea'));
  assert.ok(/^\[\d{4}-\d{2}-\d{2}T/.test(texto.split('\n')[0]), 'cada linea lleva la fecha');

  // Un log que ya es enorme se vacía en vez de crecer sin límite.
  t.writeFile(file, 'x'.repeat(1000));
  updateInstall.appendLog(dir, 'despues del recorte', { maxBytes: 100 });
  const recortado = fs.readFileSync(file, 'utf8');
  assert.ok(recortado.includes('despues del recorte'));
  assert.ok(recortado.length < 500, `no deberia quedar el relleno: ${recortado.length}`);

  // Si el disco falla, se devuelve false y no se propaga el error.
  const roto = { mkdirSync() { throw new Error('sin disco'); } };
  assert.strictEqual(updateInstall.appendLog(dir, 'x', { fsImpl: roto }), false);
});

/* ------------------------------------------------------- download (fake) */

t.section('download (con net y disco simulados):');

const { EventEmitter } = require('events');

/** Un `net` de mentira que devuelve una respuesta con los trozos dados. */
function fakeNet(chunks, { status = 200, total } = {}) {
  return {
    request() {
      const req = new EventEmitter();
      req.end = () => {
        const response = new EventEmitter();
        response.statusCode = status;
        response.headers = { 'content-length': String(total === undefined ? chunks.join('').length : total) };
        response.pause = () => {};
        response.resume = () => {};
        setImmediate(() => {
          req.emit('response', response);
          setImmediate(() => {
            for (const chunk of chunks) response.emit('data', Buffer.from(chunk));
            response.emit('end');
          });
        });
      };
      return req;
    },
  };
}

const fakeFs = (_dir) => {
  const writes = [];
  const state = { destroyed: false, errored: false };
  return {
    writes,
    state,
    mkdirSync() {},
    createWriteStream() {
      const stream = new EventEmitter();
      stream.write = (chunk) => {
        writes.push(chunk.toString());
        return true;
      };
      stream.end = (cb) => {
        if (cb) setImmediate(cb);
      };
      stream.destroy = () => {
        state.destroyed = true;
      };
      return stream;
    },
    existsSync: () => true,
    renameSync: (from, to) => writes.push(`RENAME ${path.basename(from)}->${path.basename(to)}`),
    unlinkSync: () => writes.push('UNLINK'),
  };
};

t.check('descarga felizmente: escribe los trozos, avisa del progreso y renombra el .part', async () => {
  const fsImpl = fakeFs();
  const progreso = [];
  const result = await updateInstall.download(
    'https://ejemplo/x.exe',
    path.join(home, 'updater', 'x.exe'),
    {
      net: fakeNet(['hola', ' mundo']),
      fsImpl,
      expectedSize: 10,
      onProgress: (info) => progreso.push(info.percent),
    }
  );
  assert.strictEqual(result.bytes, 10);
  assert.deepStrictEqual(fsImpl.writes.slice(0, 2), ['hola', ' mundo']);
  assert.ok(fsImpl.writes.includes('RENAME x.exe.part->x.exe'));
  assert.deepStrictEqual(progreso, [40, 100], '5 y 10 de 10 bytes');
});

t.check('un fallo AL CREAR el fichero rechaza en vez de quedarse colgado (bug de la prueba real)', async () => {
  const stream = new EventEmitter();
  stream.write = () => true;
  stream.end = () => {};
  stream.destroy = () => {};
  const fsImpl = {
    mkdirSync() {},
    createWriteStream() {
      // Como un disco lleno o un permiso denegado: el error llega por evento.
      setImmediate(() => stream.emit('error', new Error('EPERM: sin permiso')));
      return stream;
    },
    unlinkSync() {},
    existsSync: () => false,
    renameSync() {
      throw new Error('no deberia llegar al rename');
    },
  };
  await assert.rejects(
    () => updateInstall.download('https://ejemplo/x.exe', path.join(home, 'u', 'x.exe'), { net: fakeNet(['a']), fsImpl }),
    /sin permiso/
  );
});

t.check('una descarga incompleta se rechaza (el tamaño de GitHub manda)', async () => {
  const fsImpl = fakeFs();
  await assert.rejects(
    () =>
      updateInstall.download('https://ejemplo/x.exe', path.join(home, 'u', 'y.exe'), {
        net: fakeNet(['tres'], { total: 10 }),
        fsImpl,
        expectedSize: 10,
      }),
    /incompleta/
  );
});

t.check('un HTTP que no es 200 se rechaza sin escribir nada', async () => {
  const fsImpl = fakeFs();
  await assert.rejects(
    () =>
      updateInstall.download('https://ejemplo/x.exe', path.join(home, 'u', 'z.exe'), {
        net: fakeNet([], { status: 404 }),
        fsImpl,
      }),
    /HTTP 404/
  );
});

/** Relojes de mentira: guardan el temporizador pendiente para dispararlo a mano. */
function fakeTimers() {
  const timers = { pending: null, cleared: 0 };
  timers.setTimeout = (fn, ms) => {
    timers.pending = { fn, ms };
    return timers.pending;
  };
  timers.clearTimeout = (handle) => {
    timers.cleared++;
    if (timers.pending === handle) timers.pending = null;
  };
  return timers;
}

t.check('M-4: una descarga que se cuelga sin error ni fin se aborta por inactividad', async () => {
  const fsImpl = fakeFs();
  const timers = fakeTimers();
  let aborted = false;
  // Un `net` que acepta la peticion y no vuelve a decir nada: ni respuesta, ni error, ni fin.
  const netColgado = {
    request() {
      const req = new EventEmitter();
      req.end = () => {};
      req.abort = () => {
        aborted = true;
      };
      return req;
    },
  };
  const promesa = updateInstall.download('https://ejemplo/x.exe', path.join(home, 'u', 'colgada.exe'), {
    net: netColgado,
    fsImpl,
    timers,
    idleTimeoutMs: 60000,
  });
  assert.ok(timers.pending, 'hay un temporizador de inactividad armado');
  assert.strictEqual(timers.pending.ms, 60000);
  timers.pending.fn(); // pasan los 60 s sin un solo byte
  await assert.rejects(() => promesa, /sin recibir datos/);
  assert.ok(aborted, 'se aborta la peticion');
  assert.ok(fsImpl.writes.includes('UNLINK'), 'se borra el .part');
});

t.check('M-4: cada trozo recibido rearma el temporizador y al terminar se limpia', async () => {
  const fsImpl = fakeFs();
  const timers = fakeTimers();
  await updateInstall.download('https://ejemplo/x.exe', path.join(home, 'u', 'viva.exe'), {
    net: fakeNet(['hola', ' mundo']),
    fsImpl,
    timers,
  });
  assert.strictEqual(timers.pending, null, 'no queda ningun temporizador vivo');
  assert.ok(timers.cleared >= 3, `se rearmo con cada evento (${timers.cleared})`);
});
/* ------------------------------------- integridad del binario (AUD-02) */

t.section('integridad del instalador (AUD-02 de docs/auditoria-2026-12-07.md):');

const nodeCrypto = require('crypto');
const sha = (text) => nodeCrypto.createHash('sha256').update(text).digest('hex');

t.check('assetFor y describeRelease conservan el SHA-256 que publica GitHub (`digest`)', () => {
  const release = {
    tag_name: 'v1.1.0-beta.0003',
    assets: [{ name: 'Usagia-Setup-1.1.0-beta.0003-win-x64.exe', size: 10, browser_download_url: 'https://x/s', digest: `sha256:${'a'.repeat(64)}` }],
  };
  assert.strictEqual(updates.assetFor(release, { platform: 'win32' }).sha256, 'a'.repeat(64));
  const described = updates.describeRelease(release);
  assert.strictEqual(updates.assetFor(described, { platform: 'win32' }).sha256, 'a'.repeat(64), 'la info que guarda main.js tambien');
  assert.strictEqual(updates.assetFor({ assets: [{ ...release.assets[0], digest: undefined }] }, { platform: 'win32' }).sha256, '');
});

t.check('una descarga cuyo SHA-256 no cuadra se rechaza y no deja el fichero', async () => {
  const fsImpl = fakeFs();
  await assert.rejects(
    () =>
      updateInstall.download('https://ejemplo/x.exe', path.join(home, 'u', 'h.exe'), {
        net: fakeNet(['hola', ' mundo']),
        fsImpl,
        expectedSha256: sha('otra cosa'),
      }),
    /SHA-256/
  );
  assert.ok(!fsImpl.writes.some((w) => w.startsWith('RENAME')), 'no se renombra el .part');
  assert.ok(fsImpl.writes.includes('UNLINK'), 'se borra el .part');
});

t.check('una descarga con el SHA-256 correcto se acepta', async () => {
  const fsImpl = fakeFs();
  const result = await updateInstall.download('https://ejemplo/x.exe', path.join(home, 'u', 'k.exe'), {
    net: fakeNet(['hola', ' mundo']),
    fsImpl,
    expectedSha256: sha('hola mundo').toUpperCase(),
  });
  assert.strictEqual(result.sha256, sha('hola mundo'));
});

t.check('hashFile calcula el SHA-256 de un binario ya bajado (se re-verifica antes de darlo por listo)', async () => {
  const file = path.join(home, 'ya-bajado.exe');
  fs.writeFileSync(file, 'hola mundo');
  assert.strictEqual(await updateInstall.hashFile(file), sha('hola mundo'));
});

t.check('firma: sin editor esperado se acepta un binario sin firmar; una firma rota nunca', () => {
  const v = updateInstall.signatureVerdict;
  assert.strictEqual(v({ status: 'NotSigned' }, null).ok, true, 'hoy no hay certificado (pendiente)');
  assert.strictEqual(v({ status: 'Valid', subject: 'CN=Quien sea' }, null).ok, true);
  assert.strictEqual(v({ status: 'HashMismatch' }, null).ok, false, 'firma presente pero rota');
  assert.strictEqual(v({ status: 'NotTrusted' }, null).ok, false);
  assert.strictEqual(v({ status: 'NotSigned' }, 'Usagia').ok, false, 'con editor esperado, sin firma no');
  assert.strictEqual(v({ status: 'Valid', subject: 'CN=Otro' }, 'Usagia').ok, false, 'editor distinto');
  assert.strictEqual(v({ status: 'Valid', subject: 'CN=Usagia, O=Usagia' }, 'Usagia').ok, true);
  assert.strictEqual(v(null, null).ok, false, 'si no se pudo comprobar, no se instala');
});

t.check('readSignature: la ruta va por el entorno, sin PSModulePath, y un estado vacio es «no se pudo comprobar»', async () => {
  const calls = [];
  const fake = (out) => (file, args, options, cb) => {
    calls.push({ file, args, options });
    setImmediate(() => cb(null, out));
  };
  const process_ = process.env.PSModulePath;
  process.env.PSModulePath = 'C:\\ps7\\Modules';
  try {
    const ok = await updateInstall.readSignature('C:\\ruta con espacios\\x.exe', fake('{"status":"NotSigned","subject":""}'));
    assert.deepStrictEqual(ok, { status: 'NotSigned', subject: '' });
    assert.strictEqual(calls[0].options.env.USAGIA_SIG_FILE, 'C:\\ruta con espacios\\x.exe');
    assert.ok(!calls[0].args.join(' ').includes('ruta con espacios'), 'la ruta no va en el texto del comando');
    assert.ok(!('PSModulePath' in calls[0].options.env), 'PowerShell 5.1 no hereda los modulos de la 7');
    assert.strictEqual(await updateInstall.readSignature('x.exe', fake('{"status":"","subject":""}')), null);
    assert.strictEqual(await updateInstall.readSignature('x.exe', fake('basura')), null);
  } finally {
    if (process_ === undefined) delete process.env.PSModulePath;
    else process.env.PSModulePath = process_;
  }
});

/* ------------------- manifiesto firmado con clave fijada (AUD-02, capa 2) */

t.section('manifiesto firmado con la clave Ed25519 fijada en la app (AUD-02):');

// Clave de PRUEBA, generada en cada ejecucion: la privada de verdad no esta en el repo.
const prueba = nodeCrypto.generateKeyPairSync('ed25519');
const otra = nodeCrypto.generateKeyPairSync('ed25519');
const pemPub = (k) => k.publicKey.export({ type: 'spki', format: 'pem' });
const pemPriv = (k) => k.privateKey.export({ type: 'pkcs8', format: 'pem' });
const INSTALADOR = 'Usagia-Setup-1.2.0-win-x64.exe';
const HASH = sha('instalador de verdad');

function manifiesto(version = '1.2.0', files = [{ name: INSTALADOR, sha256: HASH }]) {
  const m = require(path.join(__dirname, '..', 'src', 'main', 'update-manifest'));
  return m.buildManifest(version, files);
}

t.check('firma valida, version y hash que cuadran -> se acepta y da el SHA-256 del instalador', () => {
  const m = require(path.join(__dirname, '..', 'src', 'main', 'update-manifest'));
  const text = manifiesto();
  const signature = m.signManifest(text, pemPriv(prueba));
  const r = m.verifyManifest({ text, signature, version: '1.2.0', assetName: INSTALADOR }, { publicKeys: [pemPub(prueba)] });
  assert.deepStrictEqual(r, { ok: true, sha256: HASH, reason: 'manifiesto firmado y valido' });
});

t.check('sin firma, firma basura, firma de otra clave, texto tocado, otra version u otro fichero -> NO', () => {
  const m = require(path.join(__dirname, '..', 'src', 'main', 'update-manifest'));
  const text = manifiesto();
  const keys = { publicKeys: [pemPub(prueba)] };
  const base = { text, version: '1.2.0', assetName: INSTALADOR };
  const casos = [
    [{ ...base, signature: '' }, /sin firma/],
    [{ ...base, signature: 'no-es-una-firma' }, /firma no valida/],
    [{ ...base, signature: m.signManifest(text, pemPriv(otra)) }, /firma no valida/],
    [{ ...base, text: text.replace(HASH, sha('manipulado')), signature: m.signManifest(text, pemPriv(prueba)) }, /firma no valida/],
    [{ ...base, version: '1.3.0', signature: m.signManifest(text, pemPriv(prueba)) }, /version/],
    [{ ...base, assetName: 'Otro.exe', signature: m.signManifest(text, pemPriv(prueba)) }, /no lista/],
    [{ ...base, text: '', signature: m.signManifest(text, pemPriv(prueba)) }, /sin manifiesto/],
  ];
  for (const [input, motivo] of casos) {
    const r = m.verifyManifest(input, keys);
    assert.strictEqual(r.ok, false, JSON.stringify(input).slice(0, 80));
    assert.match(r.reason, motivo);
  }
});

t.check('la clave por defecto es la FIJADA en src/main/update-key.js y no se cambia en caliente', () => {
  const key = require(path.join(__dirname, '..', 'src', 'main', 'update-key'));
  const m = require(path.join(__dirname, '..', 'src', 'main', 'update-manifest'));
  // La huella de la clave publica commiteada (la privada la custodia el usuario).
  const huellas = key.PUBLIC_KEYS.map((k) =>
    nodeCrypto.createHash('sha256').update(nodeCrypto.createPublicKey(k.pem).export({ type: 'spki', format: 'der' })).digest('hex')
  );
  assert.ok(huellas.includes('7761566bd3cd386153b2395655d03f8397b7ea3171586a64ed45ca02aa80a10b'), huellas.join(','));
  assert.deepStrictEqual(huellas, key.PUBLIC_KEYS.map((k) => k.fingerprint), 'la huella anotada es la de la clave');
  assert.ok(Object.isFrozen(key.PUBLIC_KEYS) && key.PUBLIC_KEYS.every(Object.isFrozen));
  // Intentos de cambiarla desde fuera: variable de entorno, mutar el modulo.
  process.env.USAGIA_UPDATE_PUBLIC_KEY = pemPub(prueba);
  try {
    key.PUBLIC_KEYS.push({ pem: pemPub(prueba) });
  } catch {
    /* congelada */
  }
  const text = manifiesto();
  const r = m.verifyManifest({ text, signature: m.signManifest(text, pemPriv(prueba)), version: '1.2.0', assetName: INSTALADOR });
  delete process.env.USAGIA_UPDATE_PUBLIC_KEY;
  assert.strictEqual(r.ok, false, 'un manifiesto firmado con otra clave no vale con la clave por defecto');
});

t.check('scripts/sign-manifest.js: genera checksums.txt y su .sig, y la app los verifica (ida y vuelta)', () => {
  const sign = require(path.join(__dirname, 'sign-manifest'));
  const m = require(path.join(__dirname, '..', 'src', 'main', 'update-manifest'));
  const dir = fs.mkdtempSync(path.join(home, 'dist-'));
  fs.writeFileSync(path.join(dir, INSTALADOR), 'instalador de verdad');
  const out = sign.run({ dir, version: '1.2.0', patterns: ['*.exe'], privateKeyPem: pemPriv(prueba) });
  const text = fs.readFileSync(out.manifest, 'utf8');
  const signature = fs.readFileSync(out.signature, 'utf8');
  const r = m.verifyManifest({ text, signature, version: '1.2.0', assetName: INSTALADOR }, { publicKeys: [pemPub(prueba)] });
  assert.strictEqual(r.ok, true, r.reason);
  assert.strictEqual(r.sha256, HASH);
  assert.throws(() => sign.run({ dir, version: '1.2.0', patterns: ['*.exe'], privateKeyPem: '' }), /UPDATE_SIGNING_KEY/);
});

t.finish('OK: las actualizaciones pasan', () => {
  t.restoreFetch();
  t.removeDir(home);
});
