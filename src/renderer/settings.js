'use strict';

// Ventana de configuración: una fila por cuenta. Se admiten varias cuentas
// del mismo proveedor; cada una tiene su nombre, su credencial y su interruptor.

const accountsEl = document.getElementById('accounts');
const emptyEl = document.getElementById('empty');
const statusEl = document.getElementById('status');
const refreshEl = document.getElementById('refresh');
const fastRefreshEl = document.getElementById('fastRefresh');
const debugEl = document.getElementById('debug');
const updateCheckEl = document.getElementById('updateCheck');
const updateAutoDownloadEl = document.getElementById('updateAutoDownload');
const updateInstallOnQuitEl = document.getElementById('updateInstallOnQuit');
const updateChannelEl = document.getElementById('updateChannel');
const alertsEnabledEl = document.getElementById('alertsEnabled');
const alertsWarningEl = document.getElementById('alertsWarning');
const thresholdWarningEl = document.getElementById('thresholdWarning');
const thresholdCriticalEl = document.getElementById('thresholdCritical');
const thresholdsResetEl = document.getElementById('thresholdsReset');
const compactEl = document.getElementById('compact');
const launchAtLoginEl = document.getElementById('launchAtLogin');
const launchAtLoginHintEl = document.getElementById('launchAtLoginHint');
const historyEnabledEl = document.getElementById('historyEnabled');
const historySparkEl = document.getElementById('historySpark');
const historyDaysEl = document.getElementById('historyDays');
const historySizeEl = document.getElementById('historySize');
const historyClearEl = document.getElementById('historyClear');
const historyConfirmEl = document.getElementById('historyClearConfirm');
const historyCancelEl = document.getElementById('historyClearCancel');
const shortcutEnabledEl = document.getElementById('shortcutEnabled');
const shortcutAcceleratorEl = document.getElementById('shortcutAccelerator');
const shortcutStatusEl = document.getElementById('shortcutStatus');
const SHORTCUT_DEFAULT = 'CommandOrControl+Alt+U';
const checkNowEl = document.getElementById('checkNow');
const applyUpdateEl = document.getElementById('applyUpdate');
const updateStatusEl = document.getElementById('updateStatus');
const versionInfoEl = document.getElementById('versionInfo');

// Los valores de `tooltipWindow` (los mismos que tooltip.js; el renderer no puede require).
const TOOLTIP_MODES = ['auto', '5h', 'weekly', 'both'];

const state = {
  catalog: [],
  accounts: [],
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function providerMeta(id) {
  return state.catalog.find((c) => c.id === id) || null;
}

function setStatus(text, kind = '') {
  statusEl.textContent = text || '';
  statusEl.className = `status ${kind}`.trim();
}

/* ------------------------------------------------------------ historial */

/** «Ocupa 1,5 KB» / «Sin datos guardados todavía». */
function textoTamanoHistorial(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return 'Sin datos guardados todavía.';
  if (n < 1024) return `Ocupa ${Math.round(n)} B.`;
  if (n < 1024 * 1024) return `Ocupa ${(n / 1024).toFixed(1).replace('.', ',')} KB.`;
  return `Ocupa ${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB.`;
}

/** Muestra el boton de borrar o su confirmacion (nunca los dos). */
function pedirConfirmacionHistorial(confirmando) {
  historyClearEl.hidden = confirmando;
  historyConfirmEl.hidden = !confirmando;
  historyCancelEl.hidden = !confirmando;
}

historyClearEl.addEventListener('click', () => pedirConfirmacionHistorial(true));
historyCancelEl.addEventListener('click', () => pedirConfirmacionHistorial(false));
historyConfirmEl.addEventListener('click', async () => {
  historyConfirmEl.disabled = true;
  try {
    const result = await window.usagiaSettings.clearHistory();
    if (result && result.ok) {
      historySizeEl.textContent = textoTamanoHistorial(result.bytes);
      setStatus('Historial borrado', 'ok');
      setTimeout(() => setStatus(''), 2500);
    } else {
      setStatus((result && result.error) || 'No se pudo borrar el historial', 'error');
    }
  } catch (err) {
    setStatus(err?.message || String(err), 'error');
  } finally {
    historyConfirmEl.disabled = false;
    pedirConfirmacionHistorial(false);
  }
});

/* --------------------------------------------- colores del icono (S7) */

// Los de serie y los limites (los mismos que config.js: el renderer no puede require).
const DEFAULT_THRESHOLDS = { warning: 50, critical: 20 };
const MIN_THRESHOLD_PCT = 5;
const MAX_THRESHOLD_PCT = 95;
const MIN_THRESHOLD_GAP_PCT = 5;

/** Un valor de campo como numero, o null si esta vacio o no es un numero. */
function pctOrNull(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Valida el par de umbrales (en %). Devuelve `{ok: true, value}` con fracciones
 * (0-1) o `{ok: false, error}` con el mensaje para el usuario.
 */
function validateThresholds(warningValue, criticalValue) {
  const warning = pctOrNull(warningValue);
  const critical = pctOrNull(criticalValue);
  if (warning === null || critical === null) {
    return { ok: false, error: 'Escribe un número en los dos umbrales de color (no pueden quedar vacíos).' };
  }
  const inRange = (n) => n >= MIN_THRESHOLD_PCT && n <= MAX_THRESHOLD_PCT;
  if (!inRange(warning) || !inRange(critical)) {
    return { ok: false, error: `Los umbrales de color van entre ${MIN_THRESHOLD_PCT} y ${MAX_THRESHOLD_PCT} %.` };
  }
  if (critical >= warning) {
    return { ok: false, error: 'El umbral rojo tiene que ser menor que el amarillo.' };
  }
  if (warning - critical < MIN_THRESHOLD_GAP_PCT - 1e-9) {
    return { ok: false, error: `Tiene que haber al menos ${MIN_THRESHOLD_GAP_PCT} puntos entre el rojo y el amarillo.` };
  }
  return { ok: true, value: { warning: warning / 100, critical: critical / 100 } };
}

/** Pinta el par de umbrales (fracciones) como porcentajes enteros. */
function showThresholds(thresholds) {
  const pct = (fraction, fallback) => (Number.isFinite(fraction) ? Math.round(fraction * 1000) / 10 : fallback);
  thresholdWarningEl.value = pct(thresholds?.warning, DEFAULT_THRESHOLDS.warning);
  thresholdCriticalEl.value = pct(thresholds?.critical, DEFAULT_THRESHOLDS.critical);
  for (const input of [thresholdWarningEl, thresholdCriticalEl]) input.removeAttribute?.('aria-invalid');
}

thresholdsResetEl?.addEventListener('click', () => {
  showThresholds({ warning: DEFAULT_THRESHOLDS.warning / 100, critical: DEFAULT_THRESHOLDS.critical / 100 });
  setStatus('');
});

/* ------------------------------------------------------ actualizaciones */

/**
 * Que se ve en la zona de actualizaciones, según el estado.
 *
 * El botón "Instalar ahora y reiniciar" SOLO sale si hay una actualización
 * descargada y lista: si no hay nada, un botón que no hace nada (y que al
 * pulsarlo responde "no hay ninguna actualización lista") hace que la ventana
 * parezca rota.
 *
 *   - `ready`       → el botón, activo.
 *   - `downloading` → el botón, desactivado y con el progreso.
 *   - `available`   → sin botón, pero se dice que hay una versión nueva.
 *   - `error`       → sin botón, y el motivo del fallo.
 *   - `idle`        → nada (es lo normal: no hay nada que instalar).
 *
 * Es una función pura (sin DOM) para poder probarla en Node.
 *
 * @param {object} update {phase, version, percent, error}
 * @returns {{visible: boolean, disabled: boolean, texto: string, estado: string}}
 */
const CHANNEL_LABELS = { stable: 'Estable', beta: 'Beta', auto: 'Automático' };

/**
 * Lo que se le dice al usuario al guardar un cambio de canal (función pura).
 * @param {object} [cambio] `channelSwitch` que devuelve el guardado
 * @returns {{texto: string, error: boolean}|null} null si no hubo cambio de canal
 */
function mensajeCambioCanal(cambio) {
  if (!cambio) return null;
  const canal = `canal ${CHANNEL_LABELS[cambio.channel] || cambio.channel}`;
  if (cambio.error) return { texto: `No se pudo buscar la última del ${canal}: ${cambio.error}.`, error: true };
  if (cambio.noBinary) {
    return { texto: `El ${canal} no tiene ninguna versión con instalador para este sistema.`, error: false };
  }
  if (cambio.upToDate) return { texto: `Ya tienes la última del ${canal}.`, error: false };
  // La última del canal no se puede verificar (sin manifiesto firmado o con
  // una firma que no es de Usagia): no se ofrece ni se baja; se dice por qué.
  if (cambio.unverifiable) {
    return { texto: `No se cambia de versión: ${cambio.reason || 'la última del canal no se puede verificar'}.`, error: true };
  }
  if (cambio.available && cambio.latest) {
    return {
      texto: cambio.downgrade
        ? `Bajando a v${cambio.latest.version}, la última del ${canal} (es una versión más antigua).`
        : `Descargando v${cambio.latest.version}, la última del ${canal}.`,
      error: false,
    };
  }
  return null;
}

function zonaActualizacion(update) {
  const phase = (update && update.phase) || 'idle';
  const version = (update && update.version) || '';
  const percent = Number(update && update.percent) || 0;
  const error = (update && update.error) || '';
  // Cambio de canal: «la última del canal X». Si es MÁS ANTIGUA que la
  // instalada es una bajada de versión y se dice sin rodeos.
  const canal = update && update.channel ? `canal ${CHANNEL_LABELS[update.channel] || update.channel}` : '';
  const bajada = Boolean(update && update.downgrade && version);
  const bajarA = bajada ? `Bajar a v${version} (la última del ${canal})` : '';
  const AVISO_BAJADA =
    ' Una versión antigua puede no entender los ajustes nuevos: tu configuración se conserva, pero lo nuevo se ignora.';
  switch (phase) {
    case 'ready':
      if (bajada) {
        return { visible: true, disabled: false, texto: 'Bajar ahora y reiniciar', estado: `${bajarA}.${AVISO_BAJADA}` };
      }
      return {
        visible: true,
        disabled: false,
        texto: 'Instalar ahora y reiniciar',
        estado: version ? `v${version} lista para instalar${canal ? ` (la última del ${canal})` : ''}` : 'Lista para instalar',
      };
    case 'downloading':
      return {
        visible: true,
        disabled: true,
        texto: `Descargando ${Math.round(percent)} %`,
        estado: bajada ? `Descargando. ${bajarA}.${AVISO_BAJADA}` : version ? `Descargando v${version}` : 'Descargando…',
      };
    case 'available':
      return {
        visible: false,
        disabled: true,
        texto: '',
        estado: bajada
          ? `${bajarA}: se descargará en segundo plano.${AVISO_BAJADA}`
          : version
          ? `Hay una actualización disponible (v${version}): se descargará en segundo plano.`
          : 'Hay una actualización disponible: se descargará en segundo plano.',
      };
    case 'error':
      return {
        visible: false,
        disabled: true,
        texto: '',
        estado: `No se pudo preparar la actualización${error ? `: ${error}` : ''}.`,
      };
    default:
      return { visible: false, disabled: true, texto: '', estado: '' };
  }
}

/** Pinta el botón de instalar y el texto de estado. */
function pintarUpdate(update, autoUpdate) {
  const info = zonaActualizacion(update);
  if (applyUpdateEl) {
    applyUpdateEl.hidden = !info.visible;
    // Sin auto-actualización (portable, .deb o desarrollo) el botón no puede
    // instalar nada: sale deshabilitado y se dice por qué.
    const puede = Boolean(autoUpdate && autoUpdate.ok);
    applyUpdateEl.disabled = info.disabled || !puede;
    applyUpdateEl.textContent = info.texto;
    applyUpdateEl.title = puede
      ? ''
      : 'Este binario no se puede actualizar solo (portable, .deb o desarrollo)';
  }
  if (updateStatusEl) updateStatusEl.textContent = info.estado || '';
}

// El estado de la actualización vive en el proceso principal y puede cambiar
// con la ventana abierta (una descarga que termina sola, un fallo). La vía
// más simple sin tocar el preload es PREGUNTAR: se pide el estado cada
// POLL_MS y se repinta la zona. La ventana se abre poco, así que una IPC
// cada 1,5 s no se nota.
const POLL_MS = 1500;
let pollTimer = null;

function startPoll() {
  if (pollTimer) return;
  pollTimer = setInterval(async () => {
    try {
      const data = await window.usagiaSettings.get();
      pintarUpdate(data && data.update, data && data.autoUpdate);
    } catch {
      /* la ventana se está cerrando */
    }
  }, POLL_MS);
}

/* --------------------------------------------------------------- cuentas */

function buildAccount(account) {
  const row = el('div', 'account');
  row.dataset.id = account.id || '';

  const top = el('div', 'acc-top');

  const swatch = el('span', 'swatch');
  top.appendChild(swatch);

  const select = el('select');
  select.className = 'prov';
  for (const meta of state.catalog) {
    const option = el('option', '', meta.label);
    option.value = meta.id;
    select.appendChild(option);
  }
  select.value = account.provider;
  top.appendChild(select);

  const name = el('input', 'name');
  name.type = 'text';
  name.placeholder = 'Nombre de la cuenta';
  name.value = account.label || '';
  top.appendChild(name);

  const toggle = el('label', 'check');
  const enabled = el('input');
  enabled.type = 'checkbox';
  enabled.className = 'enabled';
  enabled.checked = account.enabled !== false;
  toggle.appendChild(enabled);
  toggle.appendChild(el('span', '', 'Activa'));
  top.appendChild(toggle);

  // Orden: el de esta lista es el del panel, el del tooltip y el del menu.
  // Solo se guarda al pulsar «Guardar».
  const up = el('button', 'icon up');
  up.type = 'button';
  up.textContent = '▲';
  top.appendChild(up);

  const down = el('button', 'icon down');
  down.type = 'button';
  down.textContent = '▼';
  top.appendChild(down);

  const del = el('button', 'icon del');
  del.type = 'button';
  del.title = 'Eliminar esta cuenta';
  del.textContent = '✕';
  top.appendChild(del);

  row.appendChild(top);

  const bottom = el('div', 'acc-bottom');
  const cred = el('input', 'cred');
  cred.type = 'password';
  cred.autocomplete = 'off';
  cred.spellcheck = false;
  cred.value = account.credentials?.apiKey || '';
  bottom.appendChild(cred);

  const show = el('button', 'btn tiny');
  show.type = 'button';
  show.textContent = 'Ver';
  bottom.appendChild(show);

  const test = el('button', 'btn tiny');
  test.type = 'button';
  test.textContent = 'Probar';
  bottom.appendChild(test);

  // Lleva a la web del proveedor: a crear el token si tiene pagina propia
  // (Minimax, DeepSeek) o a su pagina de uso/cuenta si no (Claude,
  // Antigravity). El texto y el destino se ajustan al proveedor elegido.
  const site = el('button', 'btn tiny');
  site.type = 'button';
  bottom.appendChild(site);

  row.appendChild(bottom);

  // Que ventana ensena el tooltip del icono para esta cuenta. Solo existe en
  // proveedores con ventanas de 5 h y semanal; el panel siempre las ensena todas.
  const tipRow = el('div', 'tip-row');
  const tipLabel = el('label', 'tip-label', 'Tooltip');
  const tipSelect = el('select', 'tipwin');
  tipSelect.setAttribute('aria-label', 'Ventana que muestra el tooltip del icono para esta cuenta');
  for (const [value, text] of [['auto', 'Automático'], ['5h', '5 h'], ['weekly', 'Semanal'], ['both', 'Ambos']]) {
    const option = el('option', '', text);
    option.value = value;
    tipSelect.appendChild(option);
  }
  tipSelect.value = TOOLTIP_MODES.includes(account.tooltipWindow) ? account.tooltipWindow : 'auto';
  tipLabel.appendChild(tipSelect);
  tipRow.appendChild(tipLabel);
  tipRow.appendChild(
    el('span', 'tip-hint', 'Automático = la ventana más gastada. Solo cambia el tooltip; el panel enseña todo.')
  );
  row.appendChild(tipRow);

  const hint = el('p', 'acc-hint');
  row.appendChild(hint);

  const note = el('p', 'acc-note');
  row.appendChild(note);
  // Clave guardada que este equipo no puede descifrar (AUD-04): el aviso lo
  // redacta el proceso principal; «Guardar» con el campo vacio la conserva.
  if (account.notice) {
    note.className = 'acc-note warning';
    note.textContent = account.notice;
  }

  const data = {
    id: account.id || `new-${Math.random().toString(36).slice(2, 9)}`,
    provider: account.provider,
    label: account.label || '',
    enabled: account.enabled !== false,
    credentials: { apiKey: account.credentials?.apiKey || '' },
    tooltipWindow: tipSelect.value,
  };

  let siteUrl = '';

  function applyMeta() {
    const meta = providerMeta(data.provider);
    if (!meta) return;
    swatch.style.background = meta.color;
    cred.placeholder = meta.credential.placeholder || '';
    cred.title = meta.credential.hint || '';
    hint.textContent = meta.credential.hint || '';
    select.value = data.provider;
    tipRow.hidden = !meta.tooltipWindows;
    siteUrl = meta.keysUrl || meta.url || '';
    site.hidden = !siteUrl;
    site.textContent = meta.keysUrl ? 'Obtener token ↗' : 'Página del proveedor ↗';
    site.title = siteUrl;
  }

  site.addEventListener('click', () => {
    if (siteUrl) window.usagiaSettings.open(siteUrl);
  });

  select.addEventListener('change', () => {
    const previous = providerMeta(data.provider);
    const next = providerMeta(select.value);
    const autoNamed = !data.label || (previous && data.label === previous.label);
    data.provider = select.value;
    if (autoNamed && next) data.label = next.label;
    if (autoNamed) name.value = data.label;
    applyMeta();
    refreshMoveButtons();
    note.textContent = '';
    note.className = 'acc-note';
  });

  tipSelect.addEventListener('change', () => {
    data.tooltipWindow = tipSelect.value;
  });

  name.addEventListener('input', () => {
    data.label = name.value;
    refreshMoveButtons();
  });

  enabled.addEventListener('change', () => {
    data.enabled = enabled.checked;
    // OJO: `enabled` es el <input>, siempre truthy; lo que vale es .checked.
    row.classList.toggle('disabled', !enabled.checked);
  });

  cred.addEventListener('input', () => {
    data.credentials.apiKey = cred.value;
  });

  show.addEventListener('click', () => {
    const visible = cred.type === 'text';
    cred.type = visible ? 'password' : 'text';
    show.textContent = visible ? 'Ver' : 'Ocultar';
  });

  test.addEventListener('click', async () => {
    test.disabled = true;
    test.textContent = 'Probando…';
    note.className = 'acc-note';
    note.textContent = '';
    try {
      const result = await window.usagiaSettings.test({
        provider: data.provider,
        label: data.label,
        credentials: data.credentials,
      });
      if (result.status === 'ok') {
        note.className = 'acc-note ok';
        note.textContent = `${result.summary || 'sin datos'}${result.note ? ` · ${result.note}` : ''}`;
      } else if (result.status === 'warning') {
        // Hay datos, pero no la CUOTA (por ejemplo, Claude cae a las
        // transcripciones locales). No es un error: se avisa en amarillo.
        note.className = 'acc-note warning';
        note.textContent = `${result.summary || 'cuota no disponible'}${result.note ? ` · ${result.note}` : ''}`;
      } else if (result.status === 'unconfigured') {
        note.className = 'acc-note warning';
        // La nota explica POR QUE no hay cuota (p.ej. el 429 del endpoint de
        // Claude): sin ella, "sin credencial" miente.
        note.textContent = result.note
          ? `Sin cuota disponible. ${result.note}`
          : 'No se ha encontrado ninguna credencial para esta cuenta.';
      } else {
        note.className = 'acc-note error';
        const detalle = [result.error || 'error al consultar', result.note].filter(Boolean).join(' · ');
        note.textContent = detalle;
      }
    } catch (err) {
      note.className = 'acc-note error';
      note.textContent = err?.message || String(err);
    } finally {
      test.disabled = false;
      test.textContent = 'Probar';
    }
  });

  up.addEventListener('click', () => moveRow(row, -1));
  down.addEventListener('click', () => moveRow(row, 1));

  del.addEventListener('click', () => {
    const index = state.accounts.findIndex((a) => a.id === data.id);
    if (index >= 0) state.accounts.splice(index, 1);
    row.remove();
    updateEmpty();
    refreshMoveButtons();
  });

  row.classList.toggle('disabled', !data.enabled);
  applyMeta();

  row._data = data;
  return row;
}

function updateEmpty() {
  emptyEl.hidden = state.accounts.length > 0;
}

/**
 * Mueve el elemento `index` de la lista `delta` puestos (-1 sube, +1 baja).
 * Funcion pura: devuelve una lista NUEVA; en un limite (o con un indice que no
 * existe) devuelve una copia igual.
 */
function moveItem(list, index, delta) {
  const out = Array.from(list);
  const target = index + delta;
  if (!Number.isInteger(index) || index < 0 || index >= out.length || target < 0 || target >= out.length) {
    return out;
  }
  const [item] = out.splice(index, 1);
  out.splice(target, 0, item);
  return out;
}

/** Las filas de cuentas, en el orden en que se ven (que es el que se guarda). */
function accountRows() {
  return Array.from(accountsEl.querySelectorAll('.account'));
}

/** Habilita ▲ ▼ segun el sitio de cada fila y pone su nombre accesible. */
function refreshMoveButtons() {
  const rows = accountRows();
  rows.forEach((row, i) => {
    const up = row.querySelector('.up');
    const down = row.querySelector('.down');
    const meta = providerMeta(row._data.provider);
    const name = row._data.label || (meta && meta.label) || 'cuenta';
    if (up) {
      up.disabled = i === 0;
      up.setAttribute('aria-label', `Subir ${name}`);
      up.title = 'Subir (el orden de esta lista es el del panel)';
    }
    if (down) {
      down.disabled = i === rows.length - 1;
      down.setAttribute('aria-label', `Bajar ${name}`);
      down.title = 'Bajar (el orden de esta lista es el del panel)';
    }
  });
}

/** Mueve una fila arriba o abajo en pantalla. No guarda: eso lo hace «Guardar». */
function moveRow(row, delta) {
  const rows = accountRows();
  const next = moveItem(rows, rows.indexOf(row), delta);
  if (next.every((r, i) => r === rows[i])) return;
  // appendChild MUEVE un nodo que ya esta dentro: se conservan sus textos,
  // el resultado de «Probar» y lo escrito.
  for (const r of next) accountsEl.appendChild(r);
  refreshMoveButtons();
  // Al mover, el navegador suelta el foco: se devuelve al boton que se pulso
  // (o al contrario si ya no se puede seguir en esa direccion).
  const wanted = row.querySelector(delta < 0 ? '.up' : '.down');
  const other = row.querySelector(delta < 0 ? '.down' : '.up');
  (wanted && !wanted.disabled ? wanted : other)?.focus();
}

function render() {
  accountsEl.textContent = '';
  for (const account of state.accounts) {
    accountsEl.appendChild(buildAccount(account));
  }
  updateEmpty();
  refreshMoveButtons();
}

/* ------------------------------------------------------------- acciones */

function collect() {
  const accounts = [];
  for (const row of accountsEl.querySelectorAll('.account')) {
    const data = row._data;
    accounts.push({
      id: data.id,
      provider: data.provider,
      label: data.label,
      enabled: data.enabled,
      credentials: { apiKey: data.credentials.apiKey },
      tooltipWindow: data.tooltipWindow,
    });
  }
  return accounts;
}

document.getElementById('add').addEventListener('click', () => {
  const first = state.catalog[0];
  if (!first) return;
  const account = {
    id: `new-${Math.random().toString(36).slice(2, 9)}`,
    provider: first.id,
    label: '',
    enabled: true,
    credentials: { apiKey: '' },
    tooltipWindow: 'auto',
  };
  state.accounts.push(account);
  const row = buildAccount(account);
  accountsEl.appendChild(row);
  updateEmpty();
  refreshMoveButtons();
  row.querySelector('.name').focus();
});

/** El valor de un campo numerico, o null si esta vacio. */
function numberOrNull(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  return Number(value);
}

document.getElementById('save').addEventListener('click', async () => {
  // Los umbrales se validan AQUI, antes de mandar nada: un par malo no se guarda.
  const thresholds = validateThresholds(thresholdWarningEl.value, thresholdCriticalEl.value);
  for (const input of [thresholdWarningEl, thresholdCriticalEl]) {
    if (thresholds.ok) input.removeAttribute?.('aria-invalid');
    else input.setAttribute?.('aria-invalid', 'true');
  }
  if (!thresholds.ok) {
    setStatus(thresholds.error, 'error');
    thresholdWarningEl.focus?.();
    return;
  }
  setStatus('Guardando…');
  try {
    const result = await window.usagiaSettings.save({
      accounts: collect(),
      general: {
        // Vacio = no cambiar (null), nunca 0: `Number('')` es 0.
        refreshSeconds: numberOrNull(refreshEl.value),
        fastRefreshSeconds: fastRefreshEl ? numberOrNull(fastRefreshEl.value) : null,
        debug: debugEl.checked,
        updateCheck: updateCheckEl.checked,
        updateAutoDownload: updateAutoDownloadEl.checked,
        updateInstallOnQuit: updateInstallOnQuitEl.checked,
        updateChannel: updateChannelEl.value,
        alerts: { enabled: alertsEnabledEl.checked, warning: alertsWarningEl.checked },
        thresholds: thresholds.value,
        compact: compactEl.checked,
        // Solo si se puede cambiar: fuera de Windows instalado no se manda nada.
        ...(launchAtLoginEl && !launchAtLoginEl.disabled ? { launchAtLogin: launchAtLoginEl.checked } : {}),
        // Dias vacios = no cambiar (null), como el refresco.
        history: { enabled: historyEnabledEl.checked, days: numberOrNull(historyDaysEl.value), spark: historySparkEl.checked },
        shortcut: { enabled: shortcutEnabledEl.checked, accelerator: String(shortcutAcceleratorEl.value || '').trim() },
      },
    });
    // El estado real del registro, aunque el guardado en si haya ido bien.
    if (result && result.shortcut) shortcutStatusEl.textContent = result.shortcut.message || '';
    if (!result.ok) {
      // Se deja el formulario tal cual: el usuario puede reintentar.
      setStatus(result.error || 'no se pudo guardar', 'error');
      return;
    }
    state.accounts = result.accounts || [];
    render();
    const cambio = mensajeCambioCanal(result.channelSwitch);
    setStatus(cambio ? `Guardado. ${cambio.texto}` : 'Guardado', cambio && cambio.error ? 'error' : 'ok');
    if (result.channelSwitch) {
      // El cambio de canal deja una descarga en marcha (o nada): se repinta la zona.
      const data = await window.usagiaSettings.get();
      pintarUpdate(data && data.update, data && data.autoUpdate);
    }
    setTimeout(() => setStatus(''), cambio ? 6000 : 2500);
  } catch (err) {
    setStatus(err?.message || String(err), 'error');
  }
});

document.getElementById('cancel').addEventListener('click', () => window.usagiaSettings.close());

document.getElementById('reveal').addEventListener('click', async () => {
  try {
    await window.usagiaSettings.reveal();
  } catch (err) {
    setStatus(err?.message || String(err), 'error');
  }
});

checkNowEl?.addEventListener('click', async () => {
  checkNowEl.disabled = true;
  checkNowEl.textContent = 'Buscando…';
  try {
    // Con el canal elegido ahora en el desplegable, aunque no se haya guardado.
    const result = await window.usagiaSettings.checkUpdates(updateChannelEl.value);
    if (result.available && result.latest) {
      setStatus(`¡Nueva versión ${result.latest.version} disponible!`, 'ok');
    } else if (result.pendingBuild) {
      // La release ya está, pero el binario de este sistema se compila después.
      setStatus(`La v${result.pendingBuild} aún no tiene versión para este sistema`, 'ok');
    } else if (result.error) {
      setStatus(`Error: ${result.error}`, 'error');
    } else {
      setStatus('Ya tienes la última versión', 'ok');
    }
    // La búsqueda cambia el estado de la actualización (o la deja como
    // estaba): se vuelve a pedir para que el botón y el texto estén al día.
    const data = await window.usagiaSettings.get();
    pintarUpdate(data && data.update, data && data.autoUpdate);
    setTimeout(() => setStatus(''), 4000);
  } catch (err) {
    setStatus(err?.message || String(err), 'error');
  } finally {
    checkNowEl.disabled = false;
    checkNowEl.textContent = 'Buscar ahora';
  }
});

applyUpdateEl?.addEventListener('click', async () => {
  applyUpdateEl.disabled = true;
  applyUpdateEl.textContent = 'Instalando…';
  try {
    const result = await window.usagiaSettings.applyUpdate();
    if (!result.ok) {
      setStatus('No hay ninguna actualización lista: pulsa "Buscar ahora"', 'error');
      applyUpdateEl.disabled = false;
      applyUpdateEl.textContent = 'Instalar ahora y reiniciar';
    }
    // Si sale bien, la app se cierra sola y el instalador la vuelve a abrir.
  } catch (err) {
    setStatus(err?.message || String(err), 'error');
    applyUpdateEl.disabled = false;
    applyUpdateEl.textContent = 'Instalar ahora y reiniciar';
  }
});

async function init() {
  try {
    const data = await window.usagiaSettings.get();
    state.catalog = data.catalog || [];
    state.accounts = (data.accounts || []).map((a) => ({
      ...a,
      credentials: { apiKey: a.credentials?.apiKey || '' },
    }));
    const general = data.general || {};
    refreshEl.value = general.refreshSeconds ?? 120;
    if (fastRefreshEl) fastRefreshEl.value = general.fastRefreshSeconds ?? 30;
    debugEl.checked = general.debug === true;
    updateCheckEl.checked = general.updateCheck !== false;
    updateAutoDownloadEl.checked = general.updateAutoDownload !== false;
    updateInstallOnQuitEl.checked = general.updateInstallOnQuit !== false;
    updateChannelEl.value = general.updateChannel || 'auto';
    alertsEnabledEl.checked = general.alerts?.enabled !== false;
    alertsWarningEl.checked = general.alerts?.warning === true;
    showThresholds(general.thresholds);
    compactEl.checked = general.compact === true;
    // Iniciar con Windows: lo que dice el registro; fuera de Windows instalado, la casilla se deshabilita con su motivo.
    if (launchAtLoginEl) {
      const startup = data.startup || {};
      launchAtLoginEl.checked = general.launchAtLogin === true;
      launchAtLoginEl.disabled = startup.available !== true;
      if (launchAtLoginHintEl && startup.available !== true) {
        launchAtLoginHintEl.textContent = `No disponible: ${startup.reason || 'solo en la app instalada en Windows'}.`;
      }
    }
    historyEnabledEl.checked = general.history?.enabled !== false;
    historySparkEl.checked = general.history?.spark !== false;
    historyDaysEl.value = general.history?.days ?? 60;
    historySizeEl.textContent = textoTamanoHistorial(data.historyBytes);
    pedirConfirmacionHistorial(false);
    shortcutEnabledEl.checked = general.shortcut?.enabled === true;
    shortcutAcceleratorEl.value = general.shortcut?.accelerator || SHORTCUT_DEFAULT;
    shortcutStatusEl.textContent = data.shortcutStatus?.message || '';
    // El estado de la actualización: el botón de instalar solo sale si hay
    // algo listo.
    pintarUpdate(data.update, data.autoUpdate);
    startPoll();
    if (versionInfoEl) {
      const auto = data.autoUpdate;
      const motivo = auto && !auto.ok ? ` · ${auto.reason}` : '';
      const version = data.currentVersion || '—';
      versionInfoEl.textContent = auto && auto.ok
        ? `Versión actual: ${version} · se actualiza sola`
        : `Versión actual: ${version} · este binario no se actualiza solo${motivo}`;
    }
    // Sin auto-actualización, el botón de instalar no tiene nada que hacer
    // (lo deja desactivado `pintarUpdate`, con el motivo en el title).
    render();
  } catch (err) {
    setStatus(`No se pudo cargar la configuración: ${err?.message || err}`, 'error');
  }
}

init();
