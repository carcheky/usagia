'use strict';

/**
 * Instalación real de una actualización: bajarse el binario, instalarlo en su
 * sitio y volver a abrir la app. Es la parte con efectos (red, disco,
 * procesos), separada de la decisión (mirar si hay algo nuevo), que está en
 * `updates.js` y se prueba en Node puro.
 *
 * Por qué no `electron-updater`: su constructor exige una versión semver
 * ESTRICTA, y las betas del proyecto llevan cuatro dígitos
 * (`1.1.0-beta.0002`), que semver declara inválidas: `semver.gt()` lanza
 * "Invalid Version". Aquí la comparación la hace `updates.compareVersions`,
 * que entiende ese formato a propósito (ver scripts/test-updates.js).
 *
 * Estrategia por plataforma:
 *   - **Windows (NSIS)**: se lanza el instalador en silencio (`/S
 *     --updated`), esperando a que termine, y luego se abre la app. El
 *     instalador es por usuario (`%LOCALAPPDATA%\Programs\Usagia`), así que no
 *     pide UAC.
 *   - **Linux (AppImage)**: el binario nuevo se baja al lado del actual y se
 *     reemplaza; luego se relanza.
 *   - Portable, `.deb` y macOS: no se instala nada (el enlace a la release
 *     sigue estando a mano).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFile } = require('child_process');
const nodeCrypto = require('crypto');

/**
 * Editor (firmante Authenticode) que tiene que firmar el instalador. Hoy es
 * `null`: los binarios NO se firman (decision de coste, ver
 * docs/migracion-estable.md y AUD-02 en docs/auditoria-2026-12-07.md). El dia
 * que haya certificado, se pone aqui su nombre y un instalador sin firmar o
 * de otro editor deja de instalarse.
 */
const EXPECTED_PUBLISHER = null;

/** Carpeta de descargas del actualizador (dentro de los datos de la app). */
function updaterDir(userDataDir) {
  return path.join(userDataDir, 'updater');
}

/** Ruta del registro del actualizador (lo comparten la app y el .cmd). */
function logPath(userDataDir) {
  return path.join(updaterDir(userDataDir), 'update.log');
}

/**
 * Anota una línea en el registro del actualizador.
 *
 * La app corre sin consola (bandeja), así que si una actualización falla en la
 * máquina del usuario no habría forma de saber por qué: esto es lo que queda.
 * Se recorta solo si crece mucho, y **nunca** lanza: un fallo al escribir el
 * log no puede tumbar una actualización.
 *
 * @param {string} userDataDir
 * @param {string} message
 * @param {{fsImpl?: object, maxBytes?: number, now?: Date}} opts
 * @returns {boolean} si se pudo escribir
 */
function appendLog(userDataDir, message, opts = {}) {
  const { fsImpl = fs, maxBytes = 256 * 1024, now = new Date() } = opts;
  try {
    const dir = updaterDir(userDataDir);
    const file = logPath(userDataDir);
    fsImpl.mkdirSync(dir, { recursive: true });
    // Recorte: si el log ya es grande, se empieza de cero en vez de crecer
    // sin límite (son pocas líneas, pero la app vive meses en la bandeja).
    try {
      if (fsImpl.statSync(file).size > maxBytes) fsImpl.writeFileSync(file, '', 'utf8');
    } catch {
      /* no existía */
    }
    const line = `[${now.toISOString()}] ${message}\n`;
    fsImpl.appendFileSync(file, line, 'utf8');
    return true;
  } catch {
    return false;
  }
}

/** Ruta donde se baja un asset concreto. */
function downloadPath(userDataDir, assetName) {
  // Solo el nombre: un asset no puede venir con separadores de ruta.
  return path.join(updaterDir(userDataDir), path.basename(String(assetName || 'update.bin')));
}

/**
 * Script `.cmd` que instala en silencio y (si toca) vuelve a abrir la app.
 *
 * Se genera un fichero en vez de encadenar comandos en la línea de `spawn`
 * porque las rutas de Windows llevan espacios (`Program Files`, nombres de
 * usuario) y así no hay que escapar nada por tres capas.
 *
 * El `ping` es un "espera N s": al lanzar el instalador la app aún se está
 * cerrando, y si el `.exe` sigue abierto el instalador NSIS **aborta con
 * código 2** y no instala nada (comprobado: pasa con el instalador de
 * cualquier versión). (`timeout` no vale: falla cuando no hay consola.)
 *
 * Si el instalador falla, se deja un marcador `failed-<version>` y se vuelve
 * a abrir la app: sin eso, el usuario se queda sin app, sin saber qué pasó y
 * con la misma actualización pendiente para siempre.
 *
 * @param {{installer: string, exe?: string, relaunch?: boolean, log?: string, sleepSeconds?: number,
 *          version?: string, failMarker?: string}} opts
 * @returns {string} contenido del .cmd
 */
function installScript(opts) {
  const { installer, exe, relaunch = true, log, sleepSeconds = 3, version, failMarker } = opts || {};
  const lines = ['@echo off'];
  if (log) lines.push(`echo [%DATE% %TIME%] empieza la instalacion>>"${log}"`);
  if (sleepSeconds > 0) lines.push(`ping -n ${Math.floor(sleepSeconds) + 1} 127.0.0.1 >nul`);
  // `start /wait` es lo que hace que el script espere al instalador NSIS.
  lines.push(`start /wait "" "${installer}" /S --updated`);
  lines.push('if errorlevel 1 goto fallo');
  if (log) lines.push(`echo [%DATE% %TIME%] instalado>>"${log}"`);
  if (relaunch && exe) lines.push(`start "" "${exe}"`);
  lines.push('del "%~f0" >nul 2>&1 & exit /b 0');
  lines.push(':fallo');
  if (log) lines.push(`echo [%DATE% %TIME%] el instalador FALLO (errorlevel %ERRORLEVEL%)>>"${log}"`);
  if (failMarker) lines.push(`echo ${version || 'desconocida'}>"${failMarker}"`);
  // Si la instalación la pidió el usuario, la app tiene que volver aunque el
  // instalador falle: si no, se queda sin bandeja y sin saber por qué. Si era
  // la instalación al salir, no se relanza (el usuario está cerrando).
  if (relaunch && exe) lines.push(`start "" "${exe}"`);
  lines.push('del "%~f0" >nul 2>&1 & exit /b 1');
  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Marcador de "esta versión no se pudo instalar", para no reintentarla en
 * bucle en cada arranque (queda el enlace a la release, a mano).
 */
function failMarkerPath(userDataDir, version) {
  return path.join(updaterDir(userDataDir), `failed-${String(version || 'desconocida').replace(/[^\w.-]/g, '_')}`);
}

/** ¿Falló ya la instalación de esta versión? */
const FAIL_MARKER_TTL_MS = 24 * 60 * 60 * 1000; // cuanto vive el marcador antes de otro intento
function hasFailed(userDataDir, version, opts = {}) {
  const { fsImpl = fs, now = Date.now(), maxAgeMs = FAIL_MARKER_TTL_MS } = opts;
  try {
    const marker = failMarkerPath(userDataDir, version);
    if (!fsImpl.existsSync(marker)) return false;
    // Un fallo suelto (p. ej. la carrera con el .exe aun abierto, codigo 2) no
    // puede vetar la version para siempre: el marcador caduca y se reintenta
    // como mucho una vez cada TTL, asi que tampoco hay bucle.
    const age = now - fsImpl.statSync(marker).mtimeMs;
    return !(age > maxAgeMs);
  } catch {
    return false;
  }
}

/** Escribe el `.cmd` en la carpeta temporal y devuelve su ruta. */
function writeInstallScript(content, name = 'usagia-update.cmd') {
  const file = path.join(os.tmpdir(), name);
  fs.writeFileSync(file, content, 'utf8');
  return file;
}

/**
 * Lanza un `.cmd` suelto (sin esperar ni capturar salida) para que siga
 * viviendo después de que la app se cierre.
 *
 * Se usa `wscript` con un VBScript mínimo para ejecutar el CMD **sin
 * ventana visible**: `windowsHide: true` de Node no oculta la ventana
 * de un proceso CMD que a su vez hace `ping` (el ping abre su propia
 * consola). El VBScript con `vbHide` la oculta de verdad.
 */
function runDetached(file, _args = [], spawnImpl = spawn) {
  // VBScript que lanza el CMD oculto.
  const vbs = path.join(os.tmpdir(), 'usagia-update-hidden.vbs');
  // `/s` + comillas dobles por fuera: cmd quita solo ese par y la ruta queda
  // entrecomillada aunque lleve paréntesis o `&`.
  const cmdLine = `"${process.env.ComSpec || 'cmd.exe'}" /d /s /c ""${file}""`;
  // En VBScript una comilla se escapa doblándola (`""`), no con `\"`. Y
  // wscript no lee UTF-8: UTF-16LE con BOM para las rutas con tildes.
  const source = `CreateObject("WScript.Shell").Run "${cmdLine.replace(/"/g, '""')}", 0, False\r\n`;
  fs.writeFileSync(vbs, `﻿${source}`, 'utf16le');

  const child = spawnImpl('wscript.exe', [vbs], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  if (child && typeof child.unref === 'function') child.unref();
  return child;
}

/**
 * Descarga un fichero con el `net` de Electron (sigue las redirecciones de
 * GitHub y usa la pila de red de Chromium, con su proxy y sus certificados).
 *
 * @param {string} url
 * @param {string} dest
 * @param {{onProgress?: (info: {received: number, total: number, percent: number}) => void, expectedSize?: number, net?: object, fsImpl?: object}} opts
 * @returns {Promise<{file: string, bytes: number}>}
 */
function download(url, dest, opts = {}) {
  const { onProgress, expectedSize = 0, fsImpl = fs, idleTimeoutMs = 60000, timers = { setTimeout, clearTimeout } } = opts;
  // SHA-256 que publica GitHub para el asset (AUD-02). Si se da y no cuadra,
  // la descarga se rechaza y el .part se borra: no se instala nada.
  const expectedSha256 = String(opts.expectedSha256 || '').toLowerCase();
  const hash = nodeCrypto.createHash('sha256');
  // Se pide a Electron en el momento: este modulo tambien se carga en las
  // pruebas de Node puro (donde `electron` es solo una ruta).
  const electronNet = opts.net || require('electron').net;

  return new Promise((resolve, reject) => {
    fsImpl.mkdirSync(path.dirname(dest), { recursive: true });
    const partial = `${dest}.part`;
    const out = fsImpl.createWriteStream(partial);
    let received = 0;
    let total = expectedSize > 0 ? expectedSize : 0;
    let settled = false;
    let request = null;
    let idle = null;

    // Temporizador de inactividad: si la conexion se cuelga sin `error` ni
    // `end`, la promesa no terminaria nunca y el actualizador quedaria bloqueado
    // hasta reiniciar la app (M-4). Cada evento de red lo rearma.
    const clearIdle = () => {
      if (idle) timers.clearTimeout(idle);
      idle = null;
    };
    const armIdle = () => {
      clearIdle();
      if (settled || !(idleTimeoutMs > 0)) return;
      idle = timers.setTimeout(() => {
        idle = null;
        try {
          if (request && typeof request.abort === 'function') request.abort();
        } catch {
          /* ya estaba cerrada */
        }
        fail(new Error('la descarga se estanco: sin recibir datos durante ' + Math.round(idleTimeoutMs / 1000) + ' s'));
      }, idleTimeoutMs);
      if (idle && typeof idle.unref === 'function') idle.unref();
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      clearIdle();
      try {
        out.destroy();
      } catch {
        /* puede no haber llegado a abrirse */
      }
      try {
        fsImpl.unlinkSync(partial);
      } catch {
        /* puede no existir */
      }
      reject(err instanceof Error ? err : new Error(String(err)));
    };

    // Sin esto, un disco lleno o un permiso denegado dejaba la promesa colgada
    // para siempre (y el fichero a medias sin que nadie se enterara): lo cazó
    // la prueba contra un instalador de verdad, no la suite.
    out.on('error', fail);

    request = electronNet.request({ url, redirect: 'follow' });
    request.on('error', fail);
    request.on('response', (response) => {
      armIdle();
      const status = Number(response.statusCode) || 0;
      if (status !== 200) {
        fail(new Error(`la descarga respondio HTTP ${status}`));
        return;
      }
      if (!total) total = Number(response.headers['content-length']) || 0;

      response.on('data', (chunk) => {
        armIdle();
        received += chunk.length;
        hash.update(chunk);
        // Contrapresión: si el disco no da abasto, se para de leer hasta que
        // el stream drene. Con 100 MB en memoria también funcionaría, pero no
        // hay razón para gastarlos.
        if (out.write(chunk) === false && typeof response.pause === 'function') {
          response.pause();
          out.once('drain', () => response.resume());
        }
        if (typeof onProgress === 'function') {
          onProgress({ received, total, percent: require('./updates').downloadPercent(received, total) });
        }
      });
      response.on('error', fail);
      response.on('end', () => {
        clearIdle();
        out.end(() => {
          if (settled) return;
          // Integridad barata: el tamaño que anuncia GitHub tiene que cuadrar.
          if (total > 0 && received !== total) {
            fail(new Error(`la descarga quedo incompleta (${received} de ${total} bytes)`));
            return;
          }
          const sha256 = hash.digest('hex');
          if (expectedSha256 && sha256 !== expectedSha256) {
            fail(new Error('el SHA-256 de la descarga no cuadra con el que publica la release: no se instala'));
            return;
          }
          let existe = true;
          try {
            existe = typeof fsImpl.existsSync !== 'function' ? true : fsImpl.existsSync(partial);
          } catch {
            existe = false;
          }
          if (!existe) {
            fail(new Error('la descarga no llego a escribir el fichero'));
            return;
          }
          try {
            fsImpl.renameSync(partial, dest);
          } catch (err) {
            fail(err);
            return;
          }
          settled = true;
          clearIdle();
          resolve({ file: dest, bytes: received, sha256 });
        });
      });
    });
    armIdle();
    request.end();
  });
}

/** SHA-256 (hex) de un fichero ya en disco, leyendo por trozos. */
function hashFile(file, fsImpl = fs) {
  return new Promise((resolve, reject) => {
    const hash = nodeCrypto.createHash('sha256');
    const stream = fsImpl.createReadStream(file);
    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

/**
 * ¿Se puede instalar un binario con esta firma Authenticode?
 *
 *  - Firma presente pero no valida (`HashMismatch`, `NotTrusted`...): nunca.
 *  - Con editor esperado: solo `Valid` y con ese editor en el sujeto.
 *  - Sin editor esperado (hoy): `Valid` o `NotSigned`.
 *  - No se pudo comprobar (`null`): no.
 *
 * @param {{status: string, subject?: string}|null} sig
 * @param {string|null} expectedPublisher
 * @returns {{ok: boolean, reason: string}}
 */
function signatureVerdict(sig, expectedPublisher = EXPECTED_PUBLISHER) {
  if (!sig || typeof sig.status !== 'string') return { ok: false, reason: 'no se pudo comprobar la firma' };
  if (sig.status === 'Valid') {
    if (expectedPublisher && !String(sig.subject || '').includes(expectedPublisher)) {
      return { ok: false, reason: `firmado por otro editor (${sig.subject || 'desconocido'})` };
    }
    return { ok: true, reason: 'firma valida' };
  }
  if (sig.status === 'NotSigned') {
    return expectedPublisher
      ? { ok: false, reason: 'el instalador no esta firmado' }
      : { ok: true, reason: 'sin firmar (aun no hay certificado)' };
  }
  return { ok: false, reason: `firma no valida (${sig.status})` };
}

/**
 * Lee la firma Authenticode de un fichero con `Get-AuthenticodeSignature`.
 * La ruta va en una variable de entorno, nunca dentro del texto del comando
 * (con `-Command`, PowerShell pega los argumentos sueltos al script).
 * @returns {Promise<{status: string, subject: string}|null>} null si no se pudo leer
 */
function readSignature(file, execFileImpl = execFile) {
  const script =
    '$s = Get-AuthenticodeSignature -LiteralPath $env:USAGIA_SIG_FILE; ' +
    '[pscustomobject]@{ status = [string]$s.Status; subject = [string]$s.SignerCertificate.Subject } | ConvertTo-Json -Compress';
  // Sin `PSModulePath`: si la app se lanzo desde PowerShell 7, Windows
  // PowerShell 5.1 heredaria sus rutas de modulos y no cargaria
  // `Microsoft.PowerShell.Security` (medido el 2026-12-07).
  const env = { ...process.env, USAGIA_SIG_FILE: file };
  delete env.PSModulePath;
  return new Promise((resolve) => {
    execFileImpl(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: 20000, windowsHide: true, encoding: 'utf8', env },
      (err, stdout) => {
        if (err) return resolve(null);
        try {
          const parsed = JSON.parse(String(stdout).trim());
          // Sin estado no se sabe nada: «no se pudo comprobar».
          if (!parsed.status) return resolve(null);
          resolve({ status: String(parsed.status), subject: String(parsed.subject || '') });
        } catch {
          resolve(null);
        }
      }
    );
  });
}

/**
 * Instala la actualización en Windows: escribe el `.cmd` y lo lanza suelto.
 * @returns {{script: string, cmd: string}}
 */
function installWindows(opts) {
  const { installer, exe, relaunch = true, log, sleepSeconds = 3, version, userDataDir } = opts || {};
  const failMarker = userDataDir ? failMarkerPath(userDataDir, version) : undefined;
  const script = installScript({ installer, exe, relaunch, log, sleepSeconds, version, failMarker });
  const cmd = writeInstallScript(script, `usagia-update-${Date.now()}.cmd`);
  runDetached(cmd);
  return { script, cmd, failMarker };
}

/**
 * Instala la actualización en Linux: reemplaza el AppImage en su sitio.
 * @returns {{ok: boolean, file: string}}
 */
function installAppImage(opts) {
  const { downloaded, current, fsImpl = fs } = opts || {};
  const updaterRoot = opts && opts.updaterRoot ? opts.updaterRoot : path.dirname(String(downloaded || ''));
  fsImpl.chmodSync(downloaded, 0o755);
  try {
    fsImpl.renameSync(downloaded, current);
  } catch (err) {
    if (!err || err.code !== 'EXDEV') throw err;
    // La carpeta de datos y el AppImage estan en sistemas de ficheros
    // distintos: `rename` no puede cruzarlos. Se copia al lado del destino
    // (mismo sistema de ficheros) y se renombra, que es atomico.
    const staging = `${current}.new`;
    fsImpl.copyFileSync(downloaded, staging);
    fsImpl.chmodSync(staging, 0o755);
    fsImpl.renameSync(staging, current);
    // Solo se borra la descarga, y solo si esta dentro de la carpeta del actualizador.
    const inside = downloaded && updaterRoot && path.resolve(path.dirname(downloaded)) === path.resolve(updaterRoot);
    if (inside) fsImpl.unlinkSync(downloaded);
  }
  return { ok: true, file: current };
}
/** Relanza la app (un binario nuevo) sin esperar a que termine. */
function relaunch(exePath, args = []) {
  const child = spawn(exePath, args, { detached: true, stdio: 'ignore', windowsHide: true });
  if (child && typeof child.unref === 'function') child.unref();
  return child;
}

module.exports = {
  updaterDir,
  logPath,
  appendLog,
  downloadPath,
  failMarkerPath,
  hasFailed,
  installScript,
  writeInstallScript,
  runDetached,
  download,
  hashFile,
  signatureVerdict,
  readSignature,
  EXPECTED_PUBLISHER,
  installWindows,
  installAppImage,
  relaunch,
};
