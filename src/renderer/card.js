'use strict';

const rowsEl = document.getElementById('rows');
const updatedEl = document.getElementById('updated');
const hintEl = document.getElementById('hint');
const statusEl = document.getElementById('status');
const gearEl = document.getElementById('gear');
const refreshEl = document.getElementById('refresh');
const releasesEl = document.getElementById('releases');
const pinEl = document.getElementById('pin');
const updateBannerEl = document.getElementById('updateBanner');
const updateTextEl = document.getElementById('updateText');
const updateLinkEl = document.getElementById('updateLink');
let lastState = null;
let lastHeight = 0;
let lastGear = null;
let lastUpdateAction = null;
let lastUpdateUrl = null;
const MAX_METRICS = 4;

// Animacion de los datos nuevos: la barra se rellena y los contadores suben
// desde el valor anterior, para que el salto se VEA (si no, un "16.3 M" que
// pasa a "16.4 M" cambia sin que nadie lo note).
// Antes de moverse el dato destella FLASH_MS; la animacion dura ANIM_MS (los
// valores y la planificacion viven en rate.js: animationPlan).
const FLASH_MS = 700;
const ANIM_MS = 3600;
// Temporizadores del destello/animacion en curso: se cancelan al repintar o
// al cerrar el panel para que no quede nada colgado.
const animTimers = new Set();
// Fotogramas pedidos por los bucles de animacion (animateNumber): tambien se
// cancelan, o el bucle viejo seguiria escribiendo sobre nodos ya sustituidos.
const animFrames = new Set();
// Sube en cada cancelacion: un bucle de una generacion anterior se para solo
// aunque no haya cancelAnimationFrame.
let animGeneration = 0;
// Animacion de datos nuevos en curso: `from` es el estado desde el que se
// anima. Un repintado sin datos nuevos (el aviso de "refrescando" del
// refresco al abrir) no la reinicia, y unos datos nuevos a mitad animan desde
// `from`, no desde los valores finales.
let animation = null;
function later(fn, ms) {
  const id = setTimeout(() => {
    animTimers.delete(id);
    fn();
  }, ms);
  animTimers.add(id);
  return id;
}
function frame(fn) {
  const id = requestAnimationFrame((timestamp) => {
    animFrames.delete(id);
    fn(timestamp);
  });
  animFrames.add(id);
  return id;
}
function cancelAnimations() {
  for (const id of animTimers) clearTimeout(id);
  animTimers.clear();
  if (typeof cancelAnimationFrame === 'function') {
    for (const id of animFrames) cancelAnimationFrame(id);
  }
  animFrames.clear();
  animGeneration += 1;
  animation = null;
}
function reducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}
// El ritmo es "desde el ultimo dato nuevo". Si el contador lleva mas de esto
// sin moverse (una cache, una ventana de 24 h), el ritmo viejo ya no se
// enseña: se quedaria pegado toda la tarde.
const RATE_MAX_AGE_MS = 6 * 60 * 1000;
// Por debajo de medio minuto, "por minuto" seria una extrapolacion de dos
// refrescos seguidos: no se publica el ritmo.
const MIN_RATE_MINUTES = 0.5;
let tokenRates = new Map(); // clave -> {delta, minutes, rate, at}
const tokenBaseline = new Map(); // clave -> {count, at} del ultimo valor distinto

// Ritmo de cuota en %/h (rate.js, funciones puras). Se mide contra la BASE: los
// datos de la ultima visualizacion ({updatedAt, metrics}); se siembra con el
// primer payload.
const rateLib = (typeof window !== 'undefined' && window.UsagiaRate) || null;
// {updatedAt, metrics, providers, closed}: `closed` es true cuando la base es
// lo que habia en pantalla al cerrar el panel (antes es solo la semilla).
let baseline = null;

// Datos viejos primero: al abrir se pinta la base y, pasado SHOW_DELAY_MS, se
// anima hasta los datos actuales.
//   shownState: lo que hay pintado ahora (lo que se compara con lo nuevo).
//   hiddenNow:  entre card:hidden y card:shown no se pinta nada.
//   phase:      'old' = ensenando la base, esperando al segundo 1; 'live' = normal.
const SHOW_DELAY_MS = 1000;
// Una base mas nueva que esto no sustituye a la anterior: mediria segundos.
const MIN_BASE_MS = (rateLib && rateLib.MIN_RATE_MS) || 2 * 60 * 1000;
let shownState = null;
let hiddenNow = false;
let phase = 'live';
let phaseTimer = null;

// Boton de configuracion (la tarjeta es una ventana normal: recibe sus clics).
gearEl?.addEventListener('click', (event) => {
  event.stopPropagation();
  console.log('clic en el boton de configuracion');
  window.usagia?.settings();
});

// Boton de refrescar, al lado del de configuracion:
//   - clic: pide los datos ya, sin esperar al siguiente ciclo automatico;
//   - doble clic: alterna el refresco rapido (cada `fastRefreshSeconds`).
// Un doble clic genera antes dos `click`: para que no dispare ademas un
// refresco simple, el del clic se aplaza el umbral de doble clic de Windows
// (500 ms por defecto) y se cancela si llega el segundo clic (`detail` >= 2)
// o el `dblclick`. Mientras hay un refresco en marcha (`payload.refreshing`)
// el boton gira y el clic no pide otro, pero NO se deshabilita: un boton
// deshabilitado no recibe el doble clic, y con el refresco rapido activo
// refresca a menudo.
const DOUBLE_CLICK_MS = 500;
let pendingRefresh = null;
let refreshBusy = false;
function cancelPendingRefresh() {
  if (pendingRefresh) clearTimeout(pendingRefresh);
  pendingRefresh = null;
}
refreshEl?.addEventListener('click', (event) => {
  event.stopPropagation();
  if (event.detail >= 2) {
    // Segundo clic de un doble clic: ni refresco simple ni otro aplazado.
    cancelPendingRefresh();
    return;
  }
  cancelPendingRefresh();
  pendingRefresh = setTimeout(() => {
    pendingRefresh = null;
    if (!refreshBusy) window.usagia?.refresh();
  }, DOUBLE_CLICK_MS);
});
refreshEl?.addEventListener('dblclick', (event) => {
  event.stopPropagation();
  cancelPendingRefresh();
  window.usagia?.fastRefresh?.();
});

// «Releases»: abre la pagina de releases. El renderer NO manda ninguna URL: el
// proceso principal usa la suya (y la valida).
releasesEl?.addEventListener('click', (event) => {
  event.stopPropagation();
  window.usagia?.releases();
});

// «Fijar»: pide alternar. El estado (y el aspecto del boton) llega del
// proceso principal en cada `state`, que es quien lo guarda.
// Un clic que llega a menos de PIN_REPEAT_MS del ultimo aceptado se ignora:
// medido UNA vez en Windows real, un solo clic alterno dos veces con 100 ms
// de diferencia (causa NO demostrada: el codigo tiene un unico listener y un
// unico IPC). Un doble clic a proposito en la chincheta (fijar y soltar) no
// tiene sentido; volver a pulsarla tras ver el cambio tarda mas que esto.
const PIN_REPEAT_MS = 200;
let lastPinAt = -Infinity;
pinEl?.addEventListener('click', (event) => {
  event.stopPropagation();
  const now = Date.now();
  if (now - lastPinAt < PIN_REPEAT_MS) {
    console.log(`clic repetido en la chincheta a ${now - lastPinAt} ms: ignorado`);
    return;
  }
  lastPinAt = now;
  window.usagia?.pin();
});

// Arrastre del panel desde CUALQUIER punto que no sea un control. Es manual
// (ventana sin marco ni zona de arrastre nativa): el renderer
// manda la posicion del puntero en pantalla y el main mueve la ventana.
const NO_DRAG_TAGS = ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'];

/** ¿Un pulsado en `target` empieza un arrastre? Nunca sobre un control. */
function canStartDrag(target, event) {
  if (event && event.button !== undefined && event.button !== 0) return false;
  for (let node = target; node; node = node.parentElement) {
    if (NO_DRAG_TAGS.includes(String(node.tagName).toUpperCase())) return false;
    if (node.classList && node.classList.contains('no-drag')) return false;
  }
  // La barra de scroll de la tarjeta (si la hay) es para hacer scroll.
  if (
    target && target.classList && target.classList.contains('card') &&
    typeof target.clientWidth === 'number' && typeof event?.offsetX === 'number' &&
    event.offsetX > target.clientWidth
  ) return false;
  return true;
}

let dragging = false;
document.addEventListener?.('mousedown', (event) => {
  if (!canStartDrag(event.target, event)) return;
  dragging = true;
  window.usagia?.dragStart({ x: event.screenX, y: event.screenY });
});
window.addEventListener?.('mousemove', (event) => {
  if (!dragging) return;
  window.usagia?.dragMove({ x: event.screenX, y: event.screenY });
});
const stopDrag = () => {
  if (!dragging) return;
  dragging = false;
  window.usagia?.dragEnd();
};
window.addEventListener?.('mouseup', stopDrag);
window.addEventListener?.('blur', stopDrag);

// Boton de descarga de la actualizacion. Si el binario se actualiza solo,
// pide bajarla/instalarla; si no (portable, .deb), abre la release.
updateLinkEl?.addEventListener('click', (event) => {
  event.stopPropagation();
  if (lastUpdateAction === 'apply') {
    window.usagia?.applyUpdate();
    return;
  }
  if (lastUpdateUrl) {
    window.usagia?.open(lastUpdateUrl);
  }
});

function relativeTime(ts) {
  if (!ts) return 'sin datos';
  const seconds = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (seconds < 60) return `hace ${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return `hace ${hours} h`;
}

/* ------------------------------------------- cabecera: cuenta atras */

// Datos mas viejos que dos intervalos (y nunca menos de 5 min, para no avisar
// al pasar del refresco rapido al normal) estan obsoletos.
const MIN_STALE_MS = 5 * 60 * 1000;
// Solo corre con el panel a la vista (card:shown -> card:hidden).
let ticking = false;
let tickTimer = null;

/**
 * La cabecera: cuenta atras hasta el siguiente refresco (la hora la manda el
 * proceso principal) y la antiguedad del dato en el title. Si el ultimo
 * intento fallo, los datos estan obsoletos o no hay, la antiguedad se ve
 * tambien en el texto. Sale de `lastState`, no de lo pintado en las filas
 * (que al abrir son las de la ultima visualizacion).
 */
function renderHeader() {
  const state = lastState;
  if (!state) return;
  const updatedAt = Number(state.updatedAt) || 0;
  const age = relativeTime(updatedAt);
  const next = Number(state.nextRefreshAt) || 0;
  const staleMs = Math.max(MIN_STALE_MS, 2000 * (Number(state.refreshEverySeconds) || 0));
  const stale = Boolean(state.refreshFailed) || (updatedAt > 0 && Date.now() - updatedAt > staleMs);
  let text = age;
  if (state.refreshing) {
    text = 'actualizando…';
  } else if (next && rateLib) {
    const countdown = rateLib.formatCountdown(next - Date.now());
    text = stale || !updatedAt ? `${age} · ${countdown}` : countdown;
  }
  updatedEl.textContent = text;
  updatedEl.classList.toggle('stale', stale);
  updatedEl.title = `${updatedAt ? `Actualizado ${age}` : 'Sin datos'}${state.refreshFailed ? ' · el último intento falló' : ''}`;
}

function stopTicker() {
  ticking = false;
  if (tickTimer !== null) clearTimeout(tickTimer);
  tickTimer = null;
}

/** Repinta la cabecera cada segundo, alineado con el cambio de la cuenta. */
function startTicker() {
  stopTicker();
  ticking = true;
  const schedule = () => {
    const left = (Number(lastState?.nextRefreshAt) || 0) - Date.now();
    tickTimer = setTimeout(() => {
      renderHeader();
      schedule();
    }, left > 0 ? left % 1000 || 1000 : 1000);
  };
  schedule();
}

function statusTone(status) {
  if (status === 'ok') return 'ok';
  if (status === 'warning') return 'warning';
  if (status === 'error') return 'critical';
  return 'neutral';
}

/**
 * Tono del punto de un proveedor.
 *
 * Si la consulta va bien, manda la CUOTA: una ventana al 100 % se pinta en
 * rojo. El "ok" de la consulta solo se usa cuando no hay ningun porcentaje
 * con el que opinar (por ejemplo, el saldo de DeepSeek).
 */
function providerTone(provider) {
  if (provider.status !== 'ok') return statusTone(provider.status);
  if (provider.tone && provider.tone !== 'neutral') return provider.tone;
  return 'ok';
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/* --------------------------------------------------------- animacion */

/** Identificador estable de una metrica entre refrescos. */
function metricKey(providerId, label) {
  return `${providerId}\u0000${label}`;
}

function metricMap(state) {
  const map = new Map();
  for (const provider of state?.providers || []) {
    for (const metric of provider.metrics || []) {
      map.set(metricKey(provider.id, metric.label), metric);
    }
  }
  return map;
}

/** Mismo formato que `formatTokens` de http.js (el renderer no lo puede require). */
function formatTokens(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} k`;
  return String(n);
}

/** Para un ritmo, "50.0 k" sobra: se queda en "50 k" (y se redondea lo pequeño). */
function formatRate(n) {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n < 1000) return String(Math.round(n));
  return formatTokens(n).replace(/\.0(?=\s|$)/, '');
}

/**
 * Ritmo de tokens desde el ultimo valor DISTINTO.
 *
 * No vale comparar con el refresco inmediatamente anterior: los tokens de
 * Claude se recalculan como mucho cada 5 min, asi que un refresco de 2 min
 * puede traer el mismo numero. Cuando por fin cambia, el delta acumulado se
 * reparte entre los minutos que han pasado desde el cambio anterior.
 */
function updateTokenRates(payload) {
  const at = Number(payload.updatedAt) || 0;
  if (!at) return;
  for (const provider of payload.providers || []) {
    for (const metric of provider.metrics || []) {
      if (metric.kind !== 'tokens' || typeof metric.count !== 'number') continue;
      const key = metricKey(provider.id, metric.label);
      const base = tokenBaseline.get(key);
      if (!base) {
        tokenBaseline.set(key, { count: metric.count, at });
        continue;
      }
      if (metric.count === base.count) continue;

      const minutes = (at - base.at) / 60000;
      // Refrescos seguidos (el boton ↻): se espera a tener una ventana util.
      if (minutes < MIN_RATE_MINUTES) continue;

      const delta = metric.count - base.count;
      if (delta > 0) {
        tokenRates.set(key, { delta, minutes, rate: delta / minutes, at });
      } else {
        // La ventana de 24 h puede BAJAR (salen transcripciones antiguas):
        // eso no es consumo y no se pinta como ritmo.
        tokenRates.delete(key);
      }
      tokenBaseline.set(key, { count: metric.count, at });
    }
  }
}

/** La base del ritmo arranca con el primer payload con hora. */
function seedBaseline(payload) {
  const at = Number(payload.updatedAt) || 0;
  if (baseline || !at) return;
  baseline = { updatedAt: at, metrics: metricMap(payload), providers: payload.providers || [], closed: false };
}

/**
 * Al cerrar el panel, lo que habia en pantalla pasa a ser la base, salvo que
 * la base actual sea de hace menos de 2 min (para no medir intervalos de
 * segundos con aperturas seguidas).
 */
function advanceBaseline() {
  const shown = shownState;
  const at = shown && Number(shown.updatedAt);
  if (!at) return;
  if (baseline && baseline.closed && at - baseline.updatedAt < MIN_BASE_MS) return;
  baseline = { updatedAt: at, metrics: metricMap(shown), providers: shown.providers || [], closed: true };
}

/** Pinta `payload` como lo que se ve ahora, animando desde lo que habia. */
function paint(payload) {
  if (animation && shownState && payload.updatedAt === shownState.updatedAt) {
    // A mitad de la animacion y sin datos nuevos (p. ej. el aviso de
    // "refrescando" del refresco al abrir): solo el marco; la animacion sigue.
    shownState = payload;
    renderChrome(payload);
    return;
  }
  // Datos nuevos a mitad de la animacion: se anima desde donde empezo, no
  // desde los valores finales de la animacion interrumpida.
  const previous = animation && animation.from ? animation.from : shownState;
  shownState = payload;
  render(payload, previous);
}

/** Pinta la base (datos de la ultima visualizacion) con el resto del estado al dia. */
function paintOld() {
  paint({ ...lastState, updatedAt: baseline.updatedAt, providers: inOrderOf(lastState.providers, baseline.providers) });
}

/**
 * Las filas de la base en el ORDEN actual de las cuentas (el de `current`).
 * La base guarda los datos de la ultima visualizacion, pero si el usuario ha
 * reordenado las cuentas desde entonces, el orden es el nuevo (la clave es el
 * id de la cuenta, no la posicion). Lo que no esta en `current` va al final.
 */
function inOrderOf(current, old) {
  const rank = new Map((current || []).map((p, i) => [p.id, i]));
  return Array.from(old || [])
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (rank.has(a.p.id) ? rank.get(a.p.id) : Infinity) - (rank.has(b.p.id) ? rank.get(b.p.id) : Infinity) || a.i - b.i)
    .map((x) => x.p);
}

function endOld() {
  phaseTimer = null;
  phase = 'live';
  if (lastState) paint(lastState);
}

/** Ritmo en %/h de una metrica en %, contra la base. null si no hay que ensenarlo. */
function pctRateOf(key, metric, payload) {
  if (!rateLib || !baseline || metric.kind === 'balance') return null;
  const base = baseline.metrics.get(key);
  if (!base) return null;
  return rateLib.pctPerHour(base.pct, metric.pct, baseline.updatedAt, Number(payload.updatedAt));
}

/** Clase del dato que se esta moviendo: se pone al empezar y se quita al acabar. */
const MOVING = 'actualizando';

/** Clase del destello previo: el dato llama la atencion ANTES de moverse. */
const FLASHING = 'destello';

/** Planificacion del destaque (rate.animationPlan); respaldo si no esta rate.js. */
function planFor(changed) {
  if (rateLib) return rateLib.animationPlan({ changed, reducedMotion: reducedMotion() });
  return changed
    ? { flash: true, animate: true, flashMs: FLASH_MS, startMs: FLASH_MS, durationMs: ANIM_MS, totalMs: FLASH_MS + ANIM_MS }
    : { flash: false, animate: false, flashMs: 0, startMs: 0, durationMs: 0, totalMs: 0 };
}

/**
 * Destella un nodo y, pasado el destello, lo marca como "en movimiento"
 * mientras dura la animacion. Devuelve false si no hay nada que animar.
 * `onStart` se llama cuando acaba el destello (aqui arranca el movimiento).
 */
function flashThenMove(node, onStart) {
  if (typeof requestAnimationFrame !== 'function' || typeof setTimeout !== 'function') return false;
  const plan = planFor(true);
  if (!plan.animate) return false;
  node.classList.add(FLASHING);
  later(() => {
    node.classList.remove(FLASHING);
    node.classList.add(MOVING);
    if (onStart) onStart(plan);
    later(() => node.classList.remove(MOVING), plan.durationMs);
  }, plan.startMs);
  return true;
}

/**
 * Marca un nodo que acaba de recibir un dato nuevo (el ritmo `+N/min`): destella
 * y luego queda destacado mientras dura la animacion. No hay fotogramas que
 * avisen del final, asi que las marcas caducan solas. Sin requestAnimationFrame
 * no hay animacion y tampoco marca.
 */
function highlightFor(node) {
  flashThenMove(node, null);
}

function animateNumber(node, from, to, format, finalText) {
  if (typeof requestAnimationFrame !== 'function' || from === to || !planFor(true).animate) {
    node.textContent = finalText;
    return;
  }
  // El numero espera en su valor viejo mientras destella.
  node.textContent = format(from);
  flashThenMove(node, (plan) => {
    const generation = animGeneration;
    let start = null;
    const step = (timestamp) => {
      // Repintado o panel cerrado entretanto: este bucle ya no pinta nada.
      if (generation !== animGeneration) return;
      if (start === null) start = timestamp;
      const t = Math.min(1, (timestamp - start) / plan.durationMs);
      if (t >= 1) {
        node.textContent = finalText;
        return;
      }
      const eased = 1 - Math.pow(1 - t, 3);
      node.textContent = format(from + (to - from) * eased);
      frame(step);
    };
    frame(step);
  });
}

/** La barra espera quieta en el valor viejo mientras el dato destella; despues el CSS la lleva al nuevo. */
function animateBar(fill, fromPct, toPct) {
  const width = (pct) => `${Math.max(2, Math.min(1, pct) * 100)}%`;
  if (typeof requestAnimationFrame !== 'function' || fromPct === toPct || !planFor(true).animate) {
    fill.style.width = width(toPct);
    return;
  }
  // Si venia casi vacia, arranca en un tramo visible (rate.startPct).
  fill.style.width = width(rateLib ? rateLib.startPct(fromPct, toPct) : fromPct);
  later(() => {
    frame(() => {
      fill.style.width = width(toPct);
    });
  }, planFor(true).startMs);
}

/** Texto de la cabecera de una cuenta (a la derecha del nombre). */
function headText(provider) {
  if (provider.status === 'unconfigured') return 'sin credencial';
  if (provider.status === 'error') return 'error';
  if (provider.status === 'pending') return '…';
  return provider.primary ?? '';
}

/**
 * Pone `newText` cuando arranca el movimiento (pasado el destello), con
 * `oldText` mientras tanto. Sin texto viejo distinto o sin animacion, ya.
 */
function deferText(node, oldText, newText) {
  const plan = planFor(true);
  if (
    oldText === null || oldText === undefined || String(oldText) === String(newText) ||
    typeof requestAnimationFrame !== 'function' || !plan.animate
  ) {
    node.textContent = newText;
    return;
  }
  node.textContent = oldText;
  later(() => {
    node.textContent = newText;
  }, plan.startMs);
}

function animateMetricValue(node, previous, metric) {
  if (!previous || typeof previous.pct !== 'number' || typeof metric.pct !== 'number') {
    node.textContent = metric.value;
    return;
  }
  // Solo se anima el "NN % usado" de las cuotas. Un saldo o unos tokens no
  // se convierten en un porcentaje que no significan.
  const match = /^(\d+(?:\.(\d+))?)% usado$/.exec(String(metric.value));
  if (!match) {
    node.textContent = metric.value;
    return;
  }
  const decimals = match[2] ? match[2].length : 0;
  animateNumber(
    node,
    previous.pct * 100,
    metric.pct * 100,
    (value) => `${value.toFixed(decimals)}% usado`,
    metric.value
  );
}

function animateTokenValue(node, previous, metric) {
  if (
    !previous ||
    typeof previous.count !== 'number' ||
    typeof metric.count !== 'number' ||
    previous.count === metric.count
  ) {
    node.textContent = metric.value;
    return;
  }
  animateNumber(node, previous.count, metric.count, formatTokens, metric.value);
}

/** "+100 k/min" (y el detalle completo en el tooltip). */
function deltaBadge(rate) {
  const badge = el('span', 'metric-delta', `+${formatRate(rate.rate)}/min`);
  badge.title = `+${formatRate(rate.delta)} tokens en ${rate.minutes.toFixed(1)} min desde el último dato nuevo`;
  return badge;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const SPARK_H = 14;

/**
 * Grafica de las ultimas 24 h de una ventana (serie 0-100 que manda main desde
 * el historial). Decorativa: el valor ya lo lee la barra, asi que va con
 * aria-hidden. Sin serie util (menos de 3 puntos numericos) no hay nada.
 * El trazo toma el color del tono por CSS (`.spark.<tono>`); no se anima.
 */
function sparkline(series, tone) {
  if (!Array.isArray(series) || typeof document.createElementNS !== 'function') return null;
  const values = series.filter((v) => typeof v === 'number' && Number.isFinite(v)).map((v) => Math.min(100, Math.max(0, v)));
  if (values.length < 3) return null;
  const round = (n) => String(Math.round(n * 100) / 100);
  const points = values
    .map((v, i) => `${round((i * 100) / (values.length - 1))},${round(SPARK_H - 1 - (v / 100) * (SPARK_H - 2))}`)
    .join(' ');
  const svg = document.createElementNS(SVG_NS, 'svg');
  // classList y no className: en un SVG real className es de solo lectura.
  svg.classList.add('spark');
  svg.classList.add(tone);
  svg.setAttribute('viewBox', `0 0 100 ${SPARK_H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const line = document.createElementNS(SVG_NS, 'polyline');
  line.setAttribute('points', points);
  line.setAttribute('fill', 'none');
  line.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.appendChild(line);
  return svg;
}

/** Escribe el texto solo si cambia: en una region aria-live, reescribir lo mismo hace hablar al lector. */
function setTextIfChanged(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

const TONE_NAMES = { ok: 'correcto', warning: 'aviso', critical: 'crítico', neutral: 'sin estado' };

/** Estado de los datos para la region viva del pie; NO lleva la cuenta atras (cambia cada segundo). */
function dataStatusText(state) {
  if (!Number(state.updatedAt)) return 'Sin datos';
  const updatedAt = Number(state.updatedAt);
  const staleMs = Math.max(MIN_STALE_MS, 2000 * (Number(state.refreshEverySeconds) || 0));
  if (state.refreshFailed) return 'Datos obsoletos: el último intento falló';
  if (Date.now() - updatedAt > staleMs) return 'Datos obsoletos';
  return 'Datos al día';
}

/**
 * Franja de la actualización. Texto y botón según la fase que manda el
 * proceso principal (`updateState.phase`):
 *
 *   available   -> "v1.0.0 → v1.1.0 disponible" + [Actualizar] (o [Descargar])
 *   downloading -> "Descargando v1.1.0… 42 %" (sin botón)
 *   ready       -> "v1.1.0 lista" + [Reiniciar e instalar]
 *   installing  -> "Instalando v1.1.0…" (sin botón)
 *   error       -> el motivo + [Descargar] (la release, a mano)
 */
function renderUpdateBanner(payload) {
  if (!updateBannerEl || !updateTextEl) return;
  const info = payload.updateInfo;
  const phase = (payload.updateState && payload.updateState.phase) || 'idle';
  const canAuto = Boolean(payload.autoUpdate && payload.autoUpdate.ok);

  if (!info) {
    updateBannerEl.hidden = true;
    updateBannerEl.classList.remove('error');
    lastUpdateAction = null;
    lastUpdateUrl = null;
    return;
  }

  const current = payload.currentVersion || '—';
  const next = info.version || '—';
  lastUpdateUrl = info.url || null;
  let text = `v${current} → v${next} disponible`;
  let label = canAuto ? 'Actualizar' : 'Descargar';
  let action = canAuto ? 'apply' : 'open';
  let hideButton = false;

  if (phase === 'downloading') {
    text = `Descargando v${next}… ${(payload.updateState && payload.updateState.percent) || 0} %`;
    hideButton = true;
  } else if (phase === 'ready') {
    text = `v${next} lista para instalar`;
    label = 'Reiniciar e instalar';
    action = 'apply';
  } else if (phase === 'installing') {
    text = `Instalando v${next}…`;
    hideButton = true;
  } else if (phase === 'error') {
    const motivo = (payload.updateState && payload.updateState.error) || 'no se pudo bajar';
    text = `No se pudo actualizar: ${motivo}`;
    action = 'open';
    label = 'Descargar';
  }

  updateBannerEl.hidden = false;
  updateBannerEl.classList.toggle('error', phase === 'error');
  updateTextEl.textContent = text;
  lastUpdateAction = action;
  if (updateLinkEl) {
    updateLinkEl.hidden = hideButton;
    updateLinkEl.textContent = label;
  }
}

/** Una barra de cuota como progressbar accesible, con el valor FINAL. Sin numero no hay valuenow. */
function applyBarAria(bar, provider, metric) {
  if (!Number.isFinite(metric.pct)) return;
  const now = Math.round(metric.pct * 100);
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', String(now));
  bar.setAttribute('aria-label', `${provider.label} · ${metric.fullLabel || metric.label}`);
  bar.setAttribute(
    'aria-valuetext',
    metric.kind === 'balance'
      ? `saldo: ${now} % del total puesto`
      : [`${now} % usado`, metric.remaining, metric.reset ? `reinicia ${metric.reset}` : ''].filter(Boolean).join(' · ')
  );
}

/**
 * La ventana de cuota MAS gastada de una cuenta: la que resume la fila en la
 * vista compacta (la misma que la cabecera, `summary.primarySummary`). Solo
 * cuentan las cuotas con porcentaje (no el saldo) y las ventanas sin ambito:
 * el extra de un modelo solo cuenta si es lo unico que hay.
 */
function worstQuotaMetric(provider) {
  const quotas = (provider.metrics || []).filter((m) => typeof m.pct === 'number' && Number.isFinite(m.pct) && m.kind !== 'balance');
  const general = quotas.filter((m) => m.window !== 'weekly_scoped');
  const pool = general.length ? general : quotas;
  if (!pool.length) return null;
  return pool.reduce((a, b) => (b.pct > a.pct ? b : a));
}

/**
 * Fila de la vista compacta (S10): UNA por cuenta, con el punto de tono, el
 * nombre, el reinicio de la ventana mas gastada y la cabecera (`primary`), y
 * debajo UNA barra resumen de esa ventana. Sin una fila por ventana, sin
 * graficas ni animacion; el error de la cuenta se conserva.
 */
function renderCompactRow(provider) {
  const row = el('div', `row compact ${provider.status}`);
  const head = el('div', 'row-head');
  const tone = providerTone(provider);
  const dot = el('span', `dot ${tone}`);
  dot.setAttribute('aria-hidden', 'true');
  head.appendChild(dot);
  head.appendChild(el('span', 'sr-only', `Estado: ${TONE_NAMES[tone] || TONE_NAMES.neutral}`));
  if (provider.url) {
    const name = el('button', 'name link', provider.label);
    name.type = 'button';
    name.title = `Abrir la página de uso de ${provider.label}`;
    name.addEventListener('click', (event) => {
      event.stopPropagation();
      window.usagia?.open(provider.url);
    });
    head.appendChild(name);
  } else {
    head.appendChild(el('span', 'name', provider.label));
  }

  const worst = provider.status === 'ok' ? worstQuotaMetric(provider) : null;
  if (worst && worst.reset) head.appendChild(el('span', 'metric-reset', `↻ ${worst.reset}`));
  const value = el('span', 'value', headText(provider));
  value.title = provider.summary || provider.primary || '';
  head.appendChild(value);
  row.appendChild(head);

  if (worst) {
    const bar = el('span', 'bar');
    const fill = el('i', worst.tone || 'neutral');
    fill.style.width = `${Math.max(2, Math.min(1, worst.pct) * 100)}%`;
    bar.title = `${worst.fullLabel || worst.label}: ${Math.round(worst.pct * 100)}% usado`;
    applyBarAria(bar, provider, worst);
    bar.appendChild(fill);
    row.appendChild(bar);
  }
  if (provider.error) row.appendChild(el('div', 'note error', provider.error));
  return row;
}

function render(payload, previous) {
  // Solo hay animacion cuando llegan datos NUEVOS: el aviso de "refrescando"
  // (mismo updatedAt) repinta la tarjeta y no debe volver a contar.
  const isNewData = Boolean(
    previous && previous.updatedAt && payload.updatedAt && payload.updatedAt > previous.updatedAt
  );
  const beforeMetrics = isNewData ? metricMap(previous) : new Map();

  cancelAnimations();
  rowsEl.textContent = '';

  for (const provider of payload.providers || []) {
    if (payload.compact) {
      rowsEl.appendChild(renderCompactRow(provider));
      continue;
    }
    const row = el('div', `row ${provider.status}`);

    const head = el('div', 'row-head');
    const tone = providerTone(provider);
    const dot = el('span', `dot ${tone}`);
    // El color no es la unica señal: el punto es decorativo y el estado va en texto solo para lectores.
    dot.setAttribute('aria-hidden', 'true');
    head.appendChild(dot);
    head.appendChild(el('span', 'sr-only', `Estado: ${TONE_NAMES[tone] || TONE_NAMES.neutral}`));
    // El nombre es el boton que lleva a la pagina de uso del proveedor en su
    // web.
    if (provider.url) {
      const name = el('button', 'name link', provider.label);
      name.type = 'button';
      name.title = `Abrir la página de uso de ${provider.label}`;
      name.appendChild(el('span', 'ext', ' ↗'));
      name.addEventListener('click', (event) => {
        event.stopPropagation();
        window.usagia?.open(provider.url);
      });
      head.appendChild(name);
    } else {
      head.appendChild(el('span', 'name', provider.label));
    }

    const source = el('span', 'source', provider.source || '');
    head.appendChild(source);

    const value = el('span', 'value');
    // La cabecera cambia A LA VEZ que las filas: mientras estas destellan en
    // su valor viejo, la cabecera tambien ensena el viejo.
    const oldProvider = isNewData ? (previous.providers || []).find((p) => p.id === provider.id) : null;
    deferText(value, oldProvider ? headText(oldProvider) : null, headText(provider));
    // El resumen completo, para cuando la columna se recorta.
    value.title = provider.summary || provider.primary || '';
    head.appendChild(value);
    row.appendChild(head);

    const allMetrics = provider.metrics || [];
    const shown = allMetrics.slice(0, MAX_METRICS);
    const hidden = allMetrics.length - shown.length;

    if (shown.length) {
      const metrics = el('div', 'metrics');
      for (const metric of shown) {
        const item = el('div', 'metric');
        const hasPct = typeof metric.pct === 'number';
        const key = metricKey(provider.id, metric.label);
        const before = beforeMetrics.get(key) || null;
        // La etiqueta va solo con el nombre de la ventana: antes llevaba
        // tambien "queda 43 %", que no cabia en 122 px y se cortaba a medias.
        // El % que queda se deja en el tooltip, que si tiene sitio.
        const label = el('span', 'metric-label', metric.label);
        label.title = metric.fullLabel
          ? `${metric.fullLabel}${metric.remaining ? ` · ${metric.remaining}` : ''}`
          : metric.remaining
            ? `${metric.label}: ${metric.remaining}`
            : metric.label;
        item.appendChild(label);

        // Una metrica SIN PORCENTAJE (tokens, peticiones, bonus) no lleva
        // barra: una barra apagada de ancho completo parece "100 % usado" y
        // no significa nada. Se deja solo el valor, que si es concreto.
        if (hasPct) {
          const bar = el('span', 'bar');
          const fill = el('i', metric.tone || 'neutral');
          // La barra arranca donde estaba y se rellena hasta el valor nuevo.
          const fromPct = before && typeof before.pct === 'number' ? before.pct : metric.pct;
          animateBar(fill, fromPct, metric.pct);
          if (metric.kind === 'balance') {
            // El SALDO se mide al reves que las cuotas: la barra se LLENA
            // con lo que queda de dinero (llena = hay saldo). El "% usado"
            // de las demas no sirve aqui: no hay tope de cuota, hay saldo.
            bar.title = `saldo: ${Math.round(metric.pct * 100)}% del total puesto`;
          } else {
            // La barra mide lo CONSUMIDO: llena = cuota agotada.
            const parts = [`${Math.round(metric.pct * 100)}% usado`];
            if (metric.remaining) parts.push(metric.remaining);
            if (metric.reset) parts.push(`reinicia ${metric.reset}`);
            bar.title = `${metric.fullLabel || metric.label}: ${parts.join(' · ')}`;
          }
          // Accesibilidad: la barra es un progressbar con el valor FINAL (la
          // animacion solo mueve el relleno visible).
          applyBarAria(bar, provider, metric);
          bar.appendChild(fill);
          item.appendChild(bar);
          const spark = sparkline(metric.spark, metric.tone || 'neutral');
          if (spark) item.appendChild(spark);
        } else {
          item.classList.add('plain');
        }
        // La columna de la derecha: el valor y, a continuacion, el reinicio
        // de esa ventana. Va en la MISMA linea (con una fuente menor) para
        // que la tarjeta no crezca una linea por ventana.
        const right = el('div', 'metric-right');
        const valueEl = el('span', 'metric-value', metric.value);
        if (hasPct) {
          animateMetricValue(valueEl, before, metric);
        } else if (metric.kind === 'tokens') {
          animateTokenValue(valueEl, before, metric);
        }
        if (hasPct && metric.remaining) {
          valueEl.title = `${metric.label}: ${metric.value} · ${metric.remaining}`;
        }
        right.appendChild(valueEl);
        // El ritmo de tokens del ultimo intervalo ("+100 k/min"), para que la
        // diferencia se vea aunque el contador redondee a "16.4 M".
        if (metric.kind === 'tokens') {
          const rate = tokenRates.get(key);
          const at = Number(payload.updatedAt) || 0;
          if (rate && at && at - rate.at <= RATE_MAX_AGE_MS) {
            const badge = deltaBadge(rate);
            if (isNewData && rate.at === at) highlightFor(badge);
            right.appendChild(badge);
          }
        }
        // El ritmo de cuota ("+10 %/h") desde la ultima visualizacion.
        if (hasPct) {
          const text = rateLib ? rateLib.formatPctPerHour(pctRateOf(key, metric, payload)) : '';
          if (text) {
            const badge = el('span', 'metric-delta metric-rate', text);
            badge.title = `Ritmo de cuota desde la última visualización (${text.slice(1)})`;
            if (isNewData) highlightFor(badge);
            right.appendChild(badge);
          }
        }
        if (metric.reset) {
          right.appendChild(el('span', 'metric-reset', `↻ ${metric.reset}`));
        }
        item.appendChild(right);
        metrics.appendChild(item);
      }
      row.appendChild(metrics);
    }

    const notes = [];
    if (provider.error) notes.push(provider.error);
    else if (provider.note) notes.push(provider.note);
    if (hidden > 0) notes.push(`+${hidden} más`);
    if (notes.length) {
      row.appendChild(el('div', `note${provider.error ? ' error' : ''}`, notes.join(' · ')));
    }

    rowsEl.appendChild(row);
  }

  // Datos nuevos animandose: hasta que acabe, un repintado sin datos nuevos
  // no toca las filas y unos datos nuevos animan desde `previous`.
  // (Solo si de verdad se programo algo: un dato que no cambia no anima.)
  if (isNewData && animTimers.size > 0) {
    animation = { from: previous };
    later(() => {
      animation = null;
    }, planFor(true).totalMs);
  }

  renderChrome(payload);
}

/**
 * Lo que rodea a las filas (tope de altura, aviso de actualizacion, pie,
 * botones de refrescar y de la chincheta) y la medida para el proceso
 * principal. Se repinta tambien a mitad de una animacion sin tocarla.
 */
function renderChrome(payload) {
  // El tope de altura lo pone el proceso principal (la pantalla menos la
  // barra de tareas). La tarjeta CRECE hasta ese limite: el scroll solo
  // sale si de verdad no cabe. Con un tope fijo mas bajo salia una barra
  // por 3 o 4 pixeles.
  const cardEl = document.querySelector('.card');
  // Vista compacta (S10): el CSS afloja el relleno de las filas.
  if (cardEl) cardEl.classList.toggle('compact', Boolean(payload.compact));
  if (cardEl && payload.maxHeight) {
    const max = `${payload.maxHeight}px`;
    if (cardEl.style.maxHeight !== max) cardEl.style.maxHeight = max;
  }

  // Banner de actualizacion: cambia con el punto en que esta la instalacion.
  renderUpdateBanner(payload);

  renderHeader();
  if (refreshEl) {
    const busy = Boolean(payload.refreshing);
    refreshBusy = busy;
    refreshEl.classList.toggle('busy', busy);
    // Sin `disabled`: el doble clic tiene que llegar tambien mientras gira.
    refreshEl.disabled = false;
    refreshEl.setAttribute?.('aria-busy', busy ? 'true' : 'false');
    // Refresco rapido: marcado como la chincheta activa.
    const fast = Boolean(payload.fastRefresh);
    const seconds = Number(payload.fastRefreshSeconds) || 30;
    refreshEl.classList.toggle('active', fast);
    refreshEl.setAttribute?.('aria-pressed', fast ? 'true' : 'false');
    refreshEl.title = busy
      ? 'Actualizando…'
      : fast
        ? `Actualizando cada ${seconds} s · Clic: actualizar · Doble clic: volver al intervalo normal`
        : `Clic: actualizar · Doble clic: actualizar cada ${seconds} s`;
  }
  if (hintEl) {
    // Los botones (refrescar, releases, fijar y configuracion) van al pie, al
    // lado de esta pista: no hace falta nombrarlos en el texto.
    // Sin chincheta el panel se oculta solo a los N s sin el raton encima;
    // con ella solo lo cierra un clic en el icono.
    const autoHide = Number(payload.autoHideSeconds) || 10;
    setTextIfChanged(hintEl, payload.pinned
      ? 'Fijado · siempre encima · clic en el icono para cerrar'
      : `Se oculta solo a los ${autoHide} s · 📌 para fijarlo`);
  }
  // Region viva: solo cambia (y el lector solo habla) cuando cambia el estado de los datos.
  setTextIfChanged(statusEl, dataStatusText(payload));
  if (pinEl) {
    const on = Boolean(payload.pinned);
    const autoHide = Number(payload.autoHideSeconds) || 10;
    pinEl.classList.toggle('active', on);
    pinEl.setAttribute?.('aria-pressed', on ? 'true' : 'false');
    pinEl.title = on
      ? 'Fijado (siempre encima, no se oculta solo): pulsa para soltar'
      : `Fijar: siempre encima y sin ocultarse solo a los ${autoHide} s`;
  }
  reportSize();
}

function reportSize() {
  const card = document.querySelector('.card');
  if (!card) return;
  const height = Math.ceil(card.getBoundingClientRect().height);
  const gear = document.getElementById('gear');
  const rect = gear ? gear.getBoundingClientRect() : null;
  const payload = { width: 380, height };
  if (rect) {
    payload.gear = {
      x: Math.round(rect.x + rect.width / 2),
      y: Math.round(rect.y + rect.height / 2),
    };
  }
  if (Math.abs(height - lastHeight) < 1 && lastGear) return;
  lastHeight = height;
  lastGear = payload.gear || null;
  window.usagia?.reportSize(payload);
}

window.usagia?.onState((payload) => {
  lastState = payload;
  // Las bases del ritmo se siembran con lo que LLEGA (se pinte o no): si no, el
  // segundo refresco solo serviria para tomar la referencia y no enseñaria nada.
  updateTokenRates(payload);
  seedBaseline(payload);
  if (hiddenNow) return;
  // Otra hora prevista: la cuenta se realinea con ella.
  if (ticking) startTicker();
  if (phase === 'old' && baseline) paintOld();
  else paint(payload);
});
// El panel se abre: si ya hubo una visualizacion, se ve primero lo de entonces
// y, pasado 1 s, se anima hasta lo actual. La primera vez no hay nada que animar.
window.usagia?.onShown?.(() => {
  hiddenNow = false;
  startTicker();
  if (phaseTimer) clearTimeout(phaseTimer);
  phaseTimer = null;
  if (baseline && baseline.closed && lastState) {
    phase = 'old';
    paintOld();
    phaseTimer = setTimeout(endOld, SHOW_DELAY_MS);
  } else {
    phase = 'live';
    shownState = null;
    if (lastState) paint(lastState);
  }
});
// El panel se cierra: lo que se veia pasa a ser la base de la proxima apertura.
window.usagia?.onHidden?.(() => {
  stopTicker();
  cancelAnimations();
  if (phaseTimer) clearTimeout(phaseTimer);
  phaseTimer = null;
  phase = 'live';
  hiddenNow = true;
  advanceBaseline();
});
// La tarjeta puede cargarse DESPUES de que el proceso principal haya
// enviado el estado: al avisar, el proceso se lo vuelve a mandar.
window.usagia?.ready();
window.addEventListener('resize', reportSize);
