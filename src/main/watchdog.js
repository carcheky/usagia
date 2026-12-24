'use strict';

/**
 * Watchdog de la app INSTALADA (decision del usuario, AUD-07 de
 * docs/auditoria-2026-12-07.md). En desarrollo manda `scripts/run.js`.
 *
 * Que hace, segun lo que pase:
 *
 *  - Se cae el renderer del panel o de la configuracion: se RECARGA esa
 *    ventana (`webContents.reload()` arranca un renderer nuevo en la misma
 *    ventana, con su posicion, su chincheta y sus manejadores). Relanzar toda
 *    la app por eso seria tirar el proceso principal, que esta sano. Tras
 *    MAX_RECREATES recargas de esa ventana en WINDOW_MS, se relanza todo.
 *  - Excepcion sin capturar en el proceso principal: su estado ya no es de
 *    fiar, asi que se relanza (`app.relaunch` + salida con 1).
 *  - El proceso principal muere de golpe (fallo nativo, lo matan): desde
 *    dentro no se puede hacer nada, asi que un GUARDIAN (PowerShell oculto)
 *    espera a que muera y, si su marcador `watchdog.running` sigue ahi (no
 *    hubo cierre ordenado), lo relanza con `--relanzada`.
 *  - Promesa rechazada sin capturar: solo se anota (el proceso sigue sano y
 *    relanzar por eso podria entrar en bucle).
 *  - Cierre a proposito (`before-quit`, incluida la instalacion de una
 *    actualizacion) o fin de sesion de Windows: se quita el marcador y no se
 *    relanza nada.
 *
 * Tope: MAX_RELAUNCHES relanzamientos en WINDOW_MS, contados en
 * `watchdog.json` (en la carpeta de datos), porque el relanzamiento reinicia
 * el proceso y la cuenta tiene que sobrevivirle. Con el tope alcanzado ya no
 * se arma el guardian y un fallo no relanza: sin bucles. Arrancar la app a
 * mano (sin `--relanzada`) es empezar de cero.
 *
 * Todo deja rastro en `crash.log` con el motivo y el numero de intento.
 */

const fs = require('fs');
const path = require('path');

const MAX_RELAUNCHES = 3;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_RECREATES = 3;
const RELAUNCH_FLAG = '--relanzada';

function emptyState() {
  return { relaunches: [] };
}

const recent = (list, now) => (Array.isArray(list) ? list : []).filter((t) => Number.isFinite(t) && now - t < WINDOW_MS);

/** Relanzar o rendirse, segun los relanzamientos recientes. */
function relaunchOrGiveUp(state, now, extra = {}) {
  const count = recent(state && state.relaunches, now).length;
  return count < MAX_RELAUNCHES
    ? { action: 'relaunch', attempt: count + 1, max: MAX_RELAUNCHES, ...extra }
    : { action: 'give-up', attempt: count, max: MAX_RELAUNCHES, ...extra };
}

/**
 * Decision PURA: que hacer ante un evento.
 *
 * @param {{kind: 'quit'|'session-end'|'main-fatal'|'renderer-gone'|'rejection', reason?: string,
 *          state: {relaunches: number[]}, recreations?: number[], now: number}} input
 * @returns {{action: 'clean'|'ignore'|'log'|'reload'|'relaunch'|'give-up', attempt?: number, max?: number, escalated?: boolean}}
 */
function decide({ kind, reason, state, recreations = [], now }) {
  if (kind === 'quit' || kind === 'session-end') return { action: 'clean' };
  if (kind === 'rejection') return { action: 'log' };
  if (kind === 'renderer-gone') {
    if (reason === 'clean-exit') return { action: 'ignore' };
    const done = recent(recreations, now).length;
    if (done < MAX_RECREATES) return { action: 'reload', attempt: done + 1, max: MAX_RECREATES };
    return relaunchOrGiveUp(state, now, { escalated: true });
  }
  return relaunchOrGiveUp(state, now);
}

/** ¿Se arma el guardian? Solo si aun queda margen de relanzamientos. */
function shouldArm(state, now) {
  return recent(state && state.relaunches, now).length < MAX_RELAUNCHES;
}

function readState(file, fsImpl = fs) {
  try {
    const parsed = JSON.parse(fsImpl.readFileSync(file, 'utf8'));
    return { relaunches: Array.isArray(parsed.relaunches) ? parsed.relaunches.filter(Number.isFinite) : [] };
  } catch {
    return emptyState();
  }
}

function writeState(file, state, fsImpl = fs) {
  fsImpl.mkdirSync(path.dirname(file), { recursive: true });
  fsImpl.writeFileSync(file, JSON.stringify({ relaunches: state.relaunches || [] }), 'utf8');
}

/**
 * Script del guardian (PowerShell). Todo llega por el entorno: nada de rutas
 * dentro del texto. Espera a que muera el proceso vigilado; si su marcador
 * sigue ahi y es SUYO (el pid), no hubo cierre ordenado y relanza.
 */
function guardianScript() {
  return [
    "$ErrorActionPreference = 'SilentlyContinue'",
    '$p = Get-Process -Id ([int]$env:USAGIA_WD_PID)',
    'if ($p) { $p.WaitForExit() }',
    'Start-Sleep -Seconds 2',
    'if ((Test-Path -LiteralPath $env:USAGIA_WD_MARKER) -and ((Get-Content -LiteralPath $env:USAGIA_WD_MARKER -Raw).Trim() -eq $env:USAGIA_WD_PID)) {',
    // Los argumentos originales (--verbose...) viajan como JSON en el entorno,
    // nunca dentro del texto; Start-Process no cita, asi que cada uno va entre comillas.
    '  $a = @()',
    '  if ($env:USAGIA_WD_ARGS) { $a = @(ConvertFrom-Json $env:USAGIA_WD_ARGS) }',
    `  $a += '${RELAUNCH_FLAG}'`,
    '  $q = @($a | ForEach-Object { \'"\' + ([string]$_ -replace \'"\', \'\\"\') + \'"\' })',
    '  Start-Process -FilePath $env:USAGIA_WD_EXE -ArgumentList $q',
    '}',
  ].join('\n');
}

/**
 * Lanza el guardian oculto del todo y suelto: `wscript` con un VBScript que
 * ejecuta PowerShell con la ventana 0 (como el instalador de las
 * actualizaciones: `windowsHide` no basta para una consola). El script va en
 * `-EncodedCommand` (UTF-16LE en base64): nada que escapar. Las rutas van en
 * el entorno, que el guardian hereda de wscript.
 */
function spawnGuardianProcess(env, { dir, spawnImpl = require('child_process').spawn } = {}) {
  const encoded = Buffer.from(guardianScript(), 'utf16le').toString('base64');
  const command = `powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand ${encoded}`;
  const vbs = path.join(dir, 'watchdog-guardian.vbs');
  fs.mkdirSync(dir, { recursive: true });
  // wscript no lee UTF-8: UTF-16LE con BOM.
  fs.writeFileSync(vbs, `﻿CreateObject("WScript.Shell").Run "${command}", 0, False\r\n`, 'utf16le');
  const child = spawnImpl('wscript.exe', [vbs], { detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, ...env } });
  if (child && typeof child.unref === 'function') child.unref();
  return child;
}

/**
 * El watchdog en marcha, con todas sus dependencias inyectadas (las pruebas
 * le pasan falsos). main.js lo crea con las de Electron.
 */
function createRuntime(deps) {
  const { userDataDir, execPath, pid, argv = [], platform, packaged, now = Date.now, log, spawnGuardian, relaunch, exit, dropHandlers, onUnrecoverable, fsImpl = fs } = deps;
  const stateFile = path.join(userDataDir, 'watchdog.json');
  const marker = path.join(userDataDir, 'watchdog.running');
  const recreations = new Map();
  let ownsMarker = false;
  let active = false;

  const removeMarker = () => {
    if (!ownsMarker) return;
    ownsMarker = false;
    try {
      fsImpl.unlinkSync(marker);
    } catch {
      /* ya no estaba */
    }
  };

  const args = () => argv.slice(1).filter((a) => a !== RELAUNCH_FLAG).concat(RELAUNCH_FLAG);

  function doRelaunch(why, decision) {
    if (decision.action === 'give-up') {
      log(`${why} -> tope de ${decision.max} relanzamientos en 15 min alcanzado: no se relanza`);
      return false;
    }
    log(`${why} -> relanzando (intento ${decision.attempt}/${decision.max})`);
    removeMarker();
    relaunch(args());
    exit(1);
    return true;
  }

  return {
    /** Al arrancar en modo normal (tras la instancia unica). */
    start() {
      if (!packaged) return { armed: false, relaunched: false };
      active = true;
      const t = now();
      const relaunched = argv.includes(RELAUNCH_FLAG);
      let state = readState(stateFile, fsImpl);
      if (!relaunched && fsImpl.existsSync(marker)) {
        log('la sesion anterior termino sin cerrarse (y no se relanzo)');
      }
      if (relaunched) {
        state = { relaunches: [...recent(state.relaunches, t), t] };
        log(`relanzada tras una caida (intento ${state.relaunches.length}/${MAX_RELAUNCHES})`);
      } else {
        state = emptyState();
      }
      try {
        writeState(stateFile, state, fsImpl);
        fsImpl.writeFileSync(marker, String(pid), 'utf8');
        ownsMarker = true;
      } catch (err) {
        // Un fallo de disco no debe tirar el arranque: sin marcador el guardian no sirve.
        log(`no se pudo escribir el estado del watchdog (${(err && err.message) || err}): guardian sin armar`);
        return { armed: false, relaunched };
      }
      let armed = false;
      if (platform === 'win32') {
        if (shouldArm(state, t)) {
          spawnGuardian({ USAGIA_WD_PID: String(pid), USAGIA_WD_MARKER: marker, USAGIA_WD_EXE: execPath, USAGIA_WD_ARGS: JSON.stringify(args().filter((a) => a !== RELAUNCH_FLAG)) });
          armed = true;
        } else {
          log(`tope de ${MAX_RELAUNCHES} relanzamientos en 15 min alcanzado: si vuelve a caer, no se relanza`);
        }
      }
      return { armed, relaunched };
    },

    /** Excepcion sin capturar en el proceso principal. */
    onFatal(err) {
      if (!active) return false;
      const why = `el proceso principal fallo: ${(err && err.message) || err}`;
      const done = doRelaunch(why, decide({ kind: 'main-fatal', state: readState(stateFile, fsImpl), now: now() }));
      if (!done) {
        // Sin margen para relanzar y con el estado ya no fiable: se sale en vez de seguir vivo.
        removeMarker();
        if (typeof dropHandlers === 'function') dropHandlers();
        exit(1);
      }
      return done;
    },

    /** Promesa rechazada sin capturar: solo se anota. */
    onRejection(reason) {
      if (!active) return;
      log(`promesa rechazada sin capturar: ${(reason && reason.message) || reason} (no se relanza)`);
    },

    /** Se cayo el renderer de una ventana (`render-process-gone`). */
    onRendererGone(name, details = {}, win) {
      if (!active) return 'ignore';
      const t = now();
      const list = recent(recreations.get(name), t);
      const decision = decide({ kind: 'renderer-gone', reason: details.reason, state: readState(stateFile, fsImpl), recreations: list, now: t });
      const why = `ventana ${name}: renderer caido (${details.reason || '?'}, codigo ${details.exitCode ?? '?'})`;
      if (decision.action === 'ignore') return 'ignore';
      if (decision.action === 'reload') {
        recreations.set(name, [...list, t]);
        log(`${why} -> recarga (intento ${decision.attempt}/${decision.max})`);
        if (win && !(typeof win.isDestroyed === 'function' && win.isDestroyed())) win.webContents.reload();
        return 'reload';
      }
      doRelaunch(why, decision);
      // B-5: sin recargas ni relanzamientos, la ventana queda en blanco y la app viva: que se vea.
      if (decision.action === 'give-up' && typeof onUnrecoverable === 'function') onUnrecoverable(name);
      return decision.action;
    },

    /** Cierre a proposito o fin de sesion: nada de relanzar. */
    onQuit() {
      removeMarker();
    },
  };
}

module.exports = {
  MAX_RELAUNCHES,
  WINDOW_MS,
  MAX_RECREATES,
  RELAUNCH_FLAG,
  emptyState,
  decide,
  shouldArm,
  readState,
  writeState,
  guardianScript,
  spawnGuardianProcess,
  createRuntime,
};
