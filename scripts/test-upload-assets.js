'use strict';

// Pruebas de `scripts/upload-assets.js`: el paso del pipeline que adjunta los
// artefactos a la release que YA existe.
//
// Lo que se fija aqui es justo lo que rompio el 2026-12-06: la release se
// creo con los valores por defecto de la herramienta que subia los assets
// (prerelease:false y target_commitish:main) en vez de con los que puso
// `scripts/release.js` (prerelease:true y el SHA etiquetado). Este script no
// crea releases: si la del tag no existe, falla.
//
// Node PURO: lo lanza scripts/test.js (npm test). Sin red: el `fetch` esta
// simulado.

const path = require('path');
const t = require('./test-lib');

const root = path.join(__dirname, '..');
const assets = require(path.join(root, 'scripts', 'upload-assets.js'));
const { assert } = t;

/* ------------------------------------------------------------- respuesta */

/** Una respuesta de la API, como la que devuelve el `fetch` de verdad. */
function respuesta(status, body) {
  const texto = typeof body === 'string' ? body : JSON.stringify(body ?? null);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => texto,
  };
}

/** La release que publica `scripts/release.js` (prerelease y SHA). */
function releaseBuena(extra = {}) {
  return {
    id: 42,
    tag_name: 'v1.1.0-beta.0023',
    draft: false,
    prerelease: true,
    target_commitish: 'a'.repeat(40),
    assets: [],
    ...extra,
  };
}

const TAG = 'v1.1.0-beta.0023';
const SHA = 'a'.repeat(40);

/* --------------------------------------------------------------- pruebas */

t.section('subir assets a la release que ya existe:');

t.check('si la release del tag no existe, falla y NO sube nada', async () => {
  const llamadas = [];
  const fetchImpl = async (url, options) => {
    llamadas.push({ url, options });
    return respuesta(404, { message: 'Not Found' });
  };
  await assert.rejects(
    () => assets.subirAssets({ fetchImpl, token: 't', repo: 'o/r', tag: TAG, sha: SHA, patrones: ['*.exe'] }),
    /no existe/
  );
  // Lo unico que se ha pedido es la release: ni una subida.
  assert.strictEqual(llamadas.length, 1);
  assert.ok(llamadas[0].url.includes('/releases/tags/'));
});

t.check('una release en borrador no vale: no se sube nada', async () => {
  const fetchImpl = async () => respuesta(200, releaseBuena({ draft: true }));
  await assert.rejects(
    () => assets.subirAssets({ fetchImpl, token: 't', repo: 'o/r', tag: TAG, sha: SHA, patrones: ['*.exe'] }),
    /borrador/
  );
});

t.check('la beta tiene que estar marcada como prerelease', async () => {
  const fetchImpl = async () => respuesta(200, releaseBuena({ prerelease: false }));
  await assert.rejects(
    () => assets.subirAssets({ fetchImpl, token: 't', repo: 'o/r', tag: TAG, sha: SHA, patrones: ['*.exe'] }),
    /prerelease/
  );
});

t.check('una release estable no puede ser prerelease', async () => {
  const fetchImpl = async () => respuesta(200, releaseBuena({ tag_name: 'v1.1.0', prerelease: true }));
  await assert.rejects(
    () =>
      assets.subirAssets({
        fetchImpl,
        token: 't',
        repo: 'o/r',
        tag: 'v1.1.0',
        sha: SHA,
        patrones: ['*.exe'],
      }),
    /prerelease/
  );
});

t.check('la release tiene que apuntar al commit etiquetado (no a la rama por defecto)', async () => {
  // Asi quedo la beta.0023 del 2026-12-06: target_commitish:main.
  const fetchImpl = async () => respuesta(200, releaseBuena({ target_commitish: 'main' }));
  await assert.rejects(
    () => assets.subirAssets({ fetchImpl, token: 't', repo: 'o/r', tag: TAG, sha: SHA, patrones: ['*.exe'] }),
    /apunta a "main"/
  );
});

t.check('si el commit no se sabe, no se comprueba el target', async () => {
  const fetchImpl = async (url) => {
    if (url.includes('/releases/tags/')) return respuesta(200, releaseBuena({ target_commitish: 'main' }));
    return respuesta(201, { id: 1 });
  };
  const ficheros = await assets.subirAssets({
    fetchImpl,
    token: 't',
    repo: 'o/r',
    tag: TAG,
    sha: '',
    patrones: ['scripts/test-upload-assets.js'],
    cwd: root,
  });
  assert.deepStrictEqual(ficheros, ['scripts/test-upload-assets.js']);
});

t.check('sube los assets que casan con los patrones', async () => {
  const subidas = [];
  const fetchImpl = async (url, options) => {
    if (url.includes('/releases/tags/')) return respuesta(200, releaseBuena());
    subidas.push({ url, options });
    return respuesta(201, { id: 1 });
  };
  const ficheros = await assets.subirAssets({
    fetchImpl,
    token: 't',
    repo: 'o/r',
    tag: TAG,
    sha: SHA,
    patrones: ['scripts/test-upload-assets.js', 'no-existe-*.txt'],
    cwd: root,
  });
  assert.deepStrictEqual(ficheros, ['scripts/test-upload-assets.js']);
  assert.strictEqual(subidas.length, 1);
  assert.ok(subidas[0].url.includes('/releases/42/assets?name=test-upload-assets.js'));
  assert.strictEqual(subidas[0].options.method, 'POST');
  assert.ok(subidas[0].options.headers.Authorization.startsWith('Bearer '));
});

t.check('B-2: el manifiesto y su firma se suben ANTES que el binario', async () => {
  const fs = require('fs');
  const os = require('os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usagia-orden-'));
  const antes = process.cwd();
  process.chdir(dir); // subirAsset lee las rutas relativas respecto del cwd del proceso
  try {
    for (const n of ['Setup.exe', 'Setup.exe.blockmap', 'checksums.txt', 'checksums.txt.sig']) {
      fs.writeFileSync(path.join(dir, n), 'x');
    }
    const subidas = [];
    const fetchImpl = async (url) => {
      if (url.includes('/releases/tags/')) return respuesta(200, releaseBuena());
      subidas.push(decodeURIComponent(url.split('name=')[1]));
      return respuesta(201, { id: 1 });
    };
    await assets.subirAssets({
      fetchImpl,
      token: 't',
      repo: 'o/r',
      tag: TAG,
      sha: SHA,
      // El mismo orden que release.yml: .exe primero.
      patrones: ['*.exe', '*.blockmap', 'checksums.txt', 'checksums.txt.sig'],
      cwd: dir,
    });
    const exe = subidas.indexOf('Setup.exe');
    assert.ok(subidas.indexOf('checksums.txt') < exe, subidas.join(', '));
    assert.ok(subidas.indexOf('checksums.txt.sig') < exe, subidas.join(', '));
    assert.strictEqual(exe, subidas.length - 1, 'el binario es lo ultimo: cuando aparece, el manifiesto ya esta');
  } finally {
    process.chdir(antes);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
t.check('sin artefactos que subir, falla (no se publica una release vacia)', async () => {
  const fetchImpl = async () => respuesta(200, releaseBuena());
  await assert.rejects(
    () =>
      assets.subirAssets({
        fetchImpl,
        token: 't',
        repo: 'o/r',
        tag: TAG,
        sha: SHA,
        patrones: ['no-existe-*.exe'],
        cwd: root,
      }),
    /no hay artefactos/
  );
});

t.check('si el asset ya estaba, borra el viejo y lo vuelve a subir', async () => {
  const llamadas = [];
  let subidas = 0;
  const fetchImpl = async (url, options) => {
    llamadas.push({ url, method: options.method });
    if (url.includes('/releases/tags/')) {
      return respuesta(200, releaseBuena({ assets: [{ id: 7, name: 'test-upload-assets.js' }] }));
    }
    if (options.method === 'DELETE') return respuesta(204, '');
    subidas += 1;
    return subidas === 1 ? respuesta(422, { message: 'already_exists' }) : respuesta(201, { id: 8 });
  };
  const ficheros = await assets.subirAssets({
    fetchImpl,
    token: 't',
    repo: 'o/r',
    tag: TAG,
    sha: SHA,
    patrones: ['scripts/test-upload-assets.js'],
    cwd: root,
  });
  assert.deepStrictEqual(ficheros, ['scripts/test-upload-assets.js']);
  assert.ok(llamadas.some((c) => c.method === 'DELETE' && c.url.includes('/releases/assets/7')));
  assert.strictEqual(subidas, 2, 'la segunda vez si se sube');
});

t.check('los patrones se expanden con * y ?', () => {
  assert.strictEqual(assets.patronARegex('*.exe').test('app.exe'), true);
  assert.strictEqual(assets.patronARegex('*.exe').test('app.blockmap'), false);
  assert.strictEqual(assets.patronARegex('app-?.exe').test('app-1.exe'), true);
  assert.strictEqual(assets.patronARegex('app-?.exe').test('app-12.exe'), false);
});

t.check('sin token o sin tag, falla con un mensaje claro', async () => {
  const fetchImpl = async () => respuesta(200, releaseBuena());
  await assert.rejects(
    () => assets.subirAssets({ fetchImpl, token: '', repo: 'o/r', tag: TAG, patrones: ['*.exe'] }),
    /falta GITHUB_TOKEN/
  );
  await assert.rejects(
    () => assets.subirAssets({ fetchImpl, token: 't', repo: 'o/r', tag: '', patrones: ['*.exe'] }),
    /falta RELEASE_TAG/
  );
});

t.finish('OK: subir assets a la release');
