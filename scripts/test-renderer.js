'use strict';

// Pruebas del RENDERER de la tarjeta (src/renderer/card.js) con un DOM
// minimo de mentira: lo justo para que el script se cargue y pinte. Asi se
// fija lo que se ve sin arrancar Electron:
//
//   - una metrica SIN porcentaje no lleva barra (una barra apagada al 100 %
//     parecia "agotado"),
//   - la barra de una cuota se llena con lo CONSUMIDO y la del saldo con lo
//     que QUEDA,
//   - el reinicio va junto a su barra, el punto de la fila lleva el tono de
//     la cuota, y con mas de 4 metricas sale "+N mas",
//   - el tope de altura que manda el proceso principal se aplica,
//   - al llegar datos nuevos la barra y los contadores se animan desde el
//     valor anterior, y los tokens enseñan el ritmo (+N/min) del intervalo.
//
// Node PURO: lo lanza scripts/test.js (npm test).

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const t = require('./test-lib');

const { assert } = t;

/* --------------------------------------------------------- DOM minimo */

class FakeElement {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.className = '';
    this.title = '';
    this.style = {};
    this._text = '';
    this.id = '';
    this.listeners = {};
    // Campos de formulario (los usa la ventana de configuracion).
    this.value = '';
    this.checked = false;
    this.type = '';
    this.hidden = false;
    this.disabled = false;
    this.placeholder = '';
    this.dataset = {};
    this.attributes = {};
    this.classList = {
      add: (c) => {
        if (!this.classList.contains(c)) this.className = `${this.className} ${c}`.trim();
      },
      remove: (c) => {
        this.className = this.className
          .split(/\s+/)
          .filter((x) => x && x !== c)
          .join(' ');
      },
      toggle: (c, force) => {
        const on = force === undefined ? !this.classList.contains(c) : Boolean(force);
        if (on) this.classList.add(c);
        else this.classList.remove(c);
        return on;
      },
      contains: (c) => this.className.split(/\s+/).includes(c),
    };
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }
  getAttribute(name) {
    return name in this.attributes ? this.attributes[name] : null;
  }
  get textContent() {
    return this._text;
  }
  set textContent(value) {
    this._text = String(value);
    if (this._text === '') this.children = [];
  }
  appendChild(node) {
    // Como el DOM de verdad: un nodo que ya esta dentro SE MUEVE, no se duplica.
    const at = this.children.indexOf(node);
    if (at >= 0) this.children.splice(at, 1);
    this.children.push(node);
    node.parent = this;
    return node;
  }
  addEventListener(type, fn) {
    this.listeners[type] = fn;
  }
  remove() {
    this.removed = true;
    if (this.parent) {
      const at = this.parent.children.indexOf(this);
      if (at >= 0) this.parent.children.splice(at, 1);
      this.parent = null;
    }
  }
  focus() {
    this.focused = true;
  }
  getBoundingClientRect() {
    // Alto "medido": 100 + 10 por elemento descendiente, para que cambie con
    // el contenido.
    return { x: 0, y: 0, width: 380, height: 100 + 10 * countAll(this) };
  }
  querySelector(selector) {
    return findAll(this, selector)[0] || null;
  }
  querySelectorAll(selector) {
    return findAll(this, selector);
  }
}

function countAll(node) {
  return node.children.reduce((n, c) => n + 1 + countAll(c), 0);
}

function matches(node, selector) {
  if (selector.startsWith('.')) return node.classList.contains(selector.slice(1));
  if (selector.startsWith('#')) return node.id === selector.slice(1);
  return node.tagName === selector;
}

function findAll(node, selector, out = []) {
  for (const child of node.children) {
    if (matches(child, selector)) out.push(child);
    findAll(child, selector, out);
  }
  return out;
}

/** Carga card.js en un contexto con el DOM falso; devuelve el "mundo". */
function loadCard({ noRaf = false, clock = false } = {}) {
  const body = new FakeElement('body');
  const card = new FakeElement('div');
  card.className = 'card';
  body.appendChild(card);
  const byId = {};
  const buttons = ['updateLink', 'gear', 'refresh', 'releases', 'pin'];
  for (const id of ['rows', 'updated', 'hint', 'status', 'gear', 'refresh', 'releases', 'pin', 'updateBanner', 'updateText', 'updateLink']) {
    const el = new FakeElement(buttons.includes(id) ? 'button' : 'div');
    el.id = id;
    byId[id] = el;
    card.appendChild(el);
  }
  const document = {
    getElementById: (id) => byId[id] || null,
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (ns, tag) => {
      const node = new FakeElement(tag);
      node.namespaceURI = ns;
      return node;
    },
    querySelector: (selector) => body.querySelector(selector),
  };
  // requestAnimationFrame de mentira: las animaciones se quedan en cola hasta
  // que la prueba llama a flushFrames(), con tiempos controlados. Asi se
  // puede comprobar que el primer fotograma pinta el valor VIEJO.
  const frames = [];
  const flushFrames = () => {
    // El destello previo (FLASH_MS) corre antes de que arranque el movimiento.
    advance(700);
    let ts = 0;
    for (let i = 0; i < 200 && frames.length; i += 1) {
      const callbacks = frames.splice(0);
      for (const fn of callbacks) fn(ts);
      ts += 50;
    }
  };
  // setTimeout de mentira con tiempo virtual: advance(ms) lo hace correr.
  const timers = [];
  let now = 0;
  let nextTimer = 1;
  const advance = (ms) => {
    const target = now + ms;
    for (;;) {
      const due = timers.filter((x) => x.at <= target).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      timers.splice(timers.indexOf(due), 1);
      now = due.at;
      due.fn();
    }
    now = target;
  };
  // Con `clock`, Date.now() sigue al tiempo virtual (la cuenta atras).
  const epoch = Date.UTC(2026, 11, 7, 12, 0, 0);
  const bridge = {
    stateHandler: null,
    shownHandler: null,
    hiddenHandler: null,
    sizes: [],
    ready: 0,
    settingsOpened: 0,
    opened: [],
    updates: 0,
    refreshes: 0,
    releases: 0,
    pins: 0,
    fastToggles: 0,
    drags: [],
  };
  const winListeners = {};
  const docListeners = {};
  const window = {
    usagia: {
      onState: (fn) => {
        bridge.stateHandler = fn;
      },
      onShown: (fn) => {
        bridge.shownHandler = fn;
      },
      onHidden: (fn) => {
        bridge.hiddenHandler = fn;
      },
      reportSize: (payload) => bridge.sizes.push(payload),
      ready: () => {
        bridge.ready += 1;
      },
      settings: () => {
        bridge.settingsOpened += 1;
      },
      refresh: () => {
        bridge.refreshes += 1;
      },
      open: (url) => bridge.opened.push(url),
      releases: () => {
        bridge.releases += 1;
      },
      pin: () => {
        bridge.pins += 1;
      },
      fastRefresh: () => {
        bridge.fastToggles += 1;
      },
      dragStart: (point) => bridge.drags.push(['start', point]),
      dragMove: (point) => bridge.drags.push(['move', point]),
      dragEnd: () => bridge.drags.push(['end']),
      applyUpdate: () => {
        bridge.updates += 1;
      },
    },
    addEventListener: (type, fn) => {
      winListeners[type] = fn;
    },
  };
  document.addEventListener = (type, fn) => {
    docListeners[type] = fn;
  };
  const context = {
    document,
    window,
    console: { log: () => {} },
    setInterval: () => 0,
    setTimeout: (fn, ms) => {
      const id = nextTimer;
      nextTimer += 1;
      timers.push({ id, at: now + (Number(ms) || 0), fn });
      return id;
    },
    clearTimeout: (id) => {
      const i = timers.findIndex((x) => x.id === id);
      if (i >= 0) timers.splice(i, 1);
    },
    Date: clock ? { now: () => epoch + now } : Date,
    Math,
    Number,
    String,
    Boolean,
  };
  if (!noRaf) {
    let rafId = 0;
    const rafById = new Map();
    context.requestAnimationFrame = (fn) => {
      rafId += 1;
      frames.push(fn);
      rafById.set(rafId, fn);
      return rafId;
    };
    context.cancelAnimationFrame = (id) => {
      const fn = rafById.get(id);
      rafById.delete(id);
      const i = frames.indexOf(fn);
      if (i >= 0) frames.splice(i, 1);
    };
  }
  vm.createContext(context);
  for (const file of ['rate.js', 'card.js']) {
    const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', file), 'utf8');
    vm.runInContext(code, context, { filename: file });
  }
  return {
    card,
    byId,
    bridge,
    winListeners,
    docListeners,
    body,
    frames,
    flushFrames,
    pendingTimers: () => timers.length,
    advance,
    now: () => (clock ? epoch + now : Date.now()),
    render: (payload) => bridge.stateHandler(payload),
    // El proceso principal avisa de que el panel se abre / se cierra.
    shown: () => bridge.shownHandler && bridge.shownHandler(),
    hidden: () => bridge.hiddenHandler && bridge.hiddenHandler(),
  };
}

function metricsOf(row) {
  return findAll(row, '.metric');
}

const basePayload = (providers, extra = {}) => ({
  updatedAt: Date.now() - 30 * 1000,
  refreshing: false,
  pinned: false,
  maxHeight: 852,
  providers,
  ...extra,
});

/* ------------------------------------------------------------ pruebas */

t.section('tarjeta (renderer):');

t.check('al cargar avisa de que esta lista y se suscribe al estado', () => {
  const world = loadCard();
  assert.strictEqual(world.bridge.ready, 1, 'tiene que pedir el estado al proceso principal');
  assert.strictEqual(typeof world.bridge.stateHandler, 'function');
  // El boton de configuracion abre la ventana y no deja pasar el clic.
  let stopped = false;
  world.byId.gear.listeners.click({ stopPropagation: () => (stopped = true) });
  assert.strictEqual(world.bridge.settingsOpened, 1);
  assert.ok(stopped);
});

/** Eventos del raton sobre un boton: un clic (con su `detail`) o el dblclick. */
const tap = (el, type, detail = 1) => {
  let stopped = false;
  el.listeners[type]({ detail, stopPropagation: () => (stopped = true) });
  return stopped;
};

t.check('el boton de refrescar: un clic simple pide datos una vez (tras el umbral del doble clic)', () => {
  const world = loadCard();
  world.render(basePayload([]));
  assert.ok(!world.byId.refresh.classList.contains('busy'));
  assert.ok(tap(world.byId.refresh, 'click'), 'el clic no debe propagarse');
  // Espera el umbral de doble clic de Windows (500 ms): si fuera el primero
  // de un doble clic, no debe refrescar.
  world.advance(499);
  assert.strictEqual(world.bridge.refreshes, 0);
  world.advance(1);
  assert.strictEqual(world.bridge.refreshes, 1, 'un refresco');
  world.advance(5000);
  assert.strictEqual(world.bridge.refreshes, 1, 'y solo uno');
});

t.check('refrescando: gira pero NO se deshabilita (el doble clic tiene que llegar) y un clic no repite la peticion', () => {
  const world = loadCard();
  world.render(basePayload([], { refreshing: true }));
  assert.ok(world.byId.refresh.classList.contains('busy'));
  assert.strictEqual(world.byId.refresh.disabled, false);
  assert.strictEqual(world.byId.refresh.title, 'Actualizando…');
  tap(world.byId.refresh, 'click');
  world.advance(1000);
  assert.strictEqual(world.bridge.refreshes, 0, 'refrescando, el clic no pide otro');
  tap(world.byId.refresh, 'click');
  tap(world.byId.refresh, 'click', 2);
  tap(world.byId.refresh, 'dblclick', 2);
  assert.strictEqual(world.bridge.fastToggles, 1, 'el doble clic si llega');
  world.render(basePayload([]));
  assert.ok(!world.byId.refresh.classList.contains('busy'));
});

t.check('doble clic en el boton de refrescar: alterna el refresco rapido y NO refresca dos veces', () => {
  const world = loadCard();
  world.render(basePayload([]));
  tap(world.byId.refresh, 'click', 1);
  world.advance(200);
  tap(world.byId.refresh, 'click', 2);
  assert.ok(tap(world.byId.refresh, 'dblclick', 2), 'el doble clic no se propaga');
  world.advance(5000);
  assert.strictEqual(world.bridge.fastToggles, 1, 'alterna una vez');
  assert.strictEqual(world.bridge.refreshes, 0, 'sin refrescos simples');
});

t.check('refresco rapido activo: el boton queda marcado como la chincheta y su tooltip dice el intervalo', () => {
  const world = loadCard();
  world.render(basePayload([], { fastRefresh: false, fastRefreshSeconds: 30 }));
  assert.ok(!world.byId.refresh.classList.contains('active'));
  assert.strictEqual(world.byId.refresh.title, 'Clic: actualizar · Doble clic: actualizar cada 30 s');
  world.render(basePayload([], { fastRefresh: true, fastRefreshSeconds: 45 }));
  assert.ok(world.byId.refresh.classList.contains('active'), 'marcado');
  assert.strictEqual(world.byId.refresh.getAttribute('aria-pressed'), 'true');
  assert.strictEqual(
    world.byId.refresh.title,
    'Actualizando cada 45 s · Clic: actualizar · Doble clic: volver al intervalo normal'
  );
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.css'), 'utf8');
  assert.ok(/\.refresh\.active/.test(css) && /\.pin\.active,\s*\n?\s*\.refresh\.active|\.refresh\.active,\s*\n?\s*\.pin\.active/.test(css), 'mismo estilo que la chincheta activa');
});

t.check('una fila con cuotas: punto con el tono de la cuota, barra llena con lo CONSUMIDO y reinicio al lado', () => {
  const world = loadCard();
  world.render(
    basePayload([
      {
        id: 'claude',
        label: 'Claude',
        status: 'ok',
        tone: 'critical',
        primary: '100% usado · ventana 5 h',
        summary: 'x',
        source: 'Claude Code',
        metrics: [
          { label: 'ventana 5 h', value: '100% usado', remaining: 'queda 0%', pct: 1, tone: 'critical', reset: '16/11, 18:30' },
          { label: 'semanal', value: '28% usado', remaining: 'queda 72%', pct: 0.28, tone: 'ok' },
        ],
        note: '',
        error: '',
      },
    ])
  );
  const rows = findAll(world.byId.rows, '.row');
  assert.strictEqual(rows.length, 1);
  assert.ok(rows[0].classList.contains('ok'), rows[0].className);
  const dot = rows[0].querySelector('.dot');
  assert.ok(dot.classList.contains('critical'), `el punto refleja la cuota: ${dot.className}`);
  assert.strictEqual(rows[0].querySelector('.name').textContent, 'Claude');
  assert.strictEqual(rows[0].querySelector('.value').textContent, '100% usado · ventana 5 h');
  assert.strictEqual(rows[0].querySelector('.source').textContent, 'Claude Code');

  const metrics = metricsOf(rows[0]);
  assert.strictEqual(metrics.length, 2);
  const fill5h = metrics[0].querySelector('.bar').children[0];
  assert.strictEqual(fill5h.style.width, '100%', 'cuota agotada = barra llena');
  assert.ok(fill5h.classList.contains('critical'));
  assert.strictEqual(metrics[0].querySelector('.bar').title, 'ventana 5 h: 100% usado · queda 0% · reinicia 16/11, 18:30');
  assert.strictEqual(metrics[0].querySelector('.metric-reset').textContent, '↻ 16/11, 18:30');
  // (parseFloat: 0.28 * 100 da 28.000000000000004, que CSS acepta igual)
  assert.strictEqual(Math.round(parseFloat(metrics[1].querySelector('.bar').children[0].style.width)), 28);
  assert.strictEqual(metrics[1].querySelector('.metric-reset'), null, 'sin reinicio no hay texto');
  // La etiqueta solo lleva el nombre; lo que queda, en el tooltip.
  assert.strictEqual(metrics[1].querySelector('.metric-label').textContent, 'semanal');
  assert.strictEqual(metrics[1].querySelector('.metric-label').title, 'semanal: queda 72%');
});

t.check('el nombre de la fila es un boton que abre la pagina de uso del proveedor', () => {
  const world = loadCard();
  world.render(
    basePayload([
      {
        id: 'claude',
        label: 'Claude',
        url: 'https://claude.ai/settings/usage',
        status: 'ok',
        primary: '',
        metrics: [],
      },
    ])
  );
  const row = findAll(world.byId.rows, '.row')[0];
  const name = row.querySelector('.name');
  assert.strictEqual(name.tagName, 'button', 'el nombre tiene que ser pulsable');
  assert.strictEqual(name.title, 'Abrir la página de uso de Claude');
  let stopped = false;
  name.listeners.click({ stopPropagation: () => (stopped = true) });
  assert.deepStrictEqual(world.bridge.opened, ['https://claude.ai/settings/usage']);
  assert.ok(stopped, 'el clic no debe propagarse');
});

t.check('sin pagina de uso el nombre no invita a pulsar', () => {
  const world = loadCard();
  world.render(basePayload([{ id: 'x', label: 'X', status: 'ok', primary: '', metrics: [] }]));
  const name = findAll(world.byId.rows, '.row')[0].querySelector('.name');
  assert.strictEqual(name.tagName, 'span');
  assert.strictEqual(name.listeners.click, undefined);
});

t.check('una metrica SIN porcentaje no lleva barra; el SALDO se llena con lo que queda', () => {
  const world = loadCard();
  world.render(
    basePayload([
      {
        id: 'deepseek',
        label: 'DeepSeek',
        status: 'ok',
        tone: 'ok',
        primary: '$33.64 · aguanta 12 meses',
        metrics: [
          { label: 'saldo', value: '$33.64', pct: 0.16, tone: 'ok', kind: 'balance' },
          { label: 'tokens', value: '2.4 M', pct: null, tone: 'neutral' },
        ],
      },
    ])
  );
  const metrics = metricsOf(findAll(world.byId.rows, '.row')[0]);
  const saldo = metrics[0];
  assert.strictEqual(saldo.querySelector('.bar').children[0].style.width, '16%');
  assert.strictEqual(saldo.querySelector('.bar').title, 'saldo: 16% del total puesto');
  const tokens = metrics[1];
  assert.strictEqual(tokens.querySelector('.bar'), null, 'sin porcentaje no hay barra');
  assert.ok(tokens.classList.contains('plain'));
  assert.strictEqual(tokens.querySelector('.metric-value').textContent, '2.4 M');
});

t.check('un porcentaje minusculo sigue pintando algo (ancho minimo 2 %)', () => {
  const world = loadCard();
  world.render(
    basePayload([{ id: 'm', label: 'M', status: 'ok', primary: '', metrics: [{ label: 'x', value: '0% usado', pct: 0, tone: 'ok' }] }])
  );
  const fill = metricsOf(findAll(world.byId.rows, '.row')[0])[0].querySelector('.bar').children[0];
  assert.strictEqual(fill.style.width, '2%');
});

t.check('los estados sin cuota: sin credencial, error (con nota en rojo), pendiente y aviso', () => {
  const world = loadCard();
  world.render(
    basePayload([
      { id: 'a', label: 'A', status: 'unconfigured', primary: 'sin credencial', metrics: [] },
      { id: 'b', label: 'B', status: 'error', primary: 'error', metrics: [], error: 'HTTP 500', note: 'se ignora' },
      { id: 'c', label: 'C', status: 'pending', primary: '—', metrics: [] },
      { id: 'd', label: 'D', status: 'warning', tone: 'neutral', primary: 'cuota no disponible', metrics: [], note: 'leído de 3 transcripciones' },
    ])
  );
  const rows = findAll(world.byId.rows, '.row');
  assert.deepStrictEqual(
    rows.map((r) => r.querySelector('.value').textContent),
    ['sin credencial', 'error', '…', 'cuota no disponible']
  );
  assert.deepStrictEqual(
    rows.map((r) => r.querySelector('.dot').className),
    ['dot neutral', 'dot critical', 'dot neutral', 'dot warning']
  );
  const errorNote = rows[1].querySelector('.note');
  assert.strictEqual(errorNote.textContent, 'HTTP 500', 'con error, la nota es el error (no la nota normal)');
  assert.ok(errorNote.classList.contains('error'));
  assert.strictEqual(rows[3].querySelector('.note').textContent, 'leído de 3 transcripciones');
  assert.strictEqual(rows[0].querySelector('.note'), null);
});

t.check('con mas de 4 metricas se enseñan 4 y la nota dice "+N más"', () => {
  const world = loadCard();
  const metrics = Array.from({ length: 6 }, (_, i) => ({ label: `m${i}`, value: `${i}`, pct: null }));
  world.render(basePayload([{ id: 'x', label: 'X', status: 'ok', primary: '', metrics, note: 'nota' }]));
  const row = findAll(world.byId.rows, '.row')[0];
  assert.strictEqual(metricsOf(row).length, 4);
  assert.strictEqual(row.querySelector('.note').textContent, 'nota · +2 más');
});

t.check('el tope de altura del proceso principal se aplica como max-height, y la medida se reporta', () => {
  const world = loadCard();
  world.render(basePayload([{ id: 'x', label: 'X', status: 'ok', primary: '', metrics: [] }], { maxHeight: 852 }));
  assert.strictEqual(world.card.style.maxHeight, '852px');
  assert.ok(world.bridge.sizes.length >= 1, 'tiene que reportar su tamaño');
  const last = world.bridge.sizes[world.bridge.sizes.length - 1];
  assert.strictEqual(last.width, 380);
  assert.ok(last.height > 0);
  assert.ok(last.gear && typeof last.gear.x === 'number', 'la posicion del boton de configuracion viaja con la medida');
  // Repintar con el mismo contenido NO vuelve a reportar (evita bucles).
  const before = world.bridge.sizes.length;
  world.render(basePayload([{ id: 'x', label: 'X', status: 'ok', primary: '', metrics: [] }]));
  assert.strictEqual(world.bridge.sizes.length, before);
});

t.check('la version nueva sale en el banner y el boton pide actualizar (o abre la release)', () => {
  const world = loadCard();
  // Sin actualizacion no hay banner.
  world.render(basePayload([]));
  assert.strictEqual(world.byId.updateBanner.hidden, true);
  assert.strictEqual(world.byId.updateText.textContent, '');

  const info = {
    version: '1.1.0-beta.0003',
    tag: 'v1.1.0-beta.0003',
    url: 'https://github.com/carcheky/usagia/releases/tag/v1.1.0-beta.0003',
  };

  // Binario que se actualiza solo: boton "Actualizar".
  world.render(
    basePayload([], {
      currentVersion: '1.1.0-beta.0002',
      updateInfo: info,
      updateState: { phase: 'available', version: info.version, percent: 0, error: '' },
      autoUpdate: { ok: true, reason: 'nsis' },
    })
  );
  assert.strictEqual(world.byId.updateBanner.hidden, false);
  assert.strictEqual(world.byId.updateText.textContent, 'v1.1.0-beta.0002 → v1.1.0-beta.0003 disponible');
  assert.strictEqual(world.byId.updateLink.textContent, 'Actualizar');
  world.byId.updateLink.listeners.click({ stopPropagation: () => {} });
  assert.strictEqual(world.bridge.updates, 1, 'el boton pide la actualizacion a la app');

  // Bajando: porcentaje y sin boton.
  world.render(
    basePayload([], {
      currentVersion: '1.1.0-beta.0002',
      updateInfo: info,
      updateState: { phase: 'downloading', version: info.version, percent: 42, error: '' },
      autoUpdate: { ok: true, reason: 'nsis' },
    })
  );
  assert.strictEqual(world.byId.updateText.textContent, 'Descargando v1.1.0-beta.0003… 42 %');
  assert.strictEqual(world.byId.updateLink.hidden, true);

  // Lista: "Reiniciar e instalar".
  world.render(
    basePayload([], {
      currentVersion: '1.1.0-beta.0002',
      updateInfo: info,
      updateState: { phase: 'ready', version: info.version, percent: 100, error: '' },
      autoUpdate: { ok: true, reason: 'nsis' },
    })
  );
  assert.strictEqual(world.byId.updateText.textContent, 'v1.1.0-beta.0003 lista para instalar');
  assert.strictEqual(world.byId.updateLink.textContent, 'Reiniciar e instalar');
  world.byId.updateLink.listeners.click({ stopPropagation: () => {} });
  assert.strictEqual(world.bridge.updates, 2);

  // Binario que NO se actualiza solo (portable): "Descargar" abre la release.
  world.render(
    basePayload([], {
      currentVersion: '1.1.0-beta.0002',
      updateInfo: info,
      updateState: { phase: 'available', version: info.version, percent: 0, error: '' },
      autoUpdate: { ok: false, reason: 'es la versión portable' },
    })
  );
  assert.strictEqual(world.byId.updateLink.textContent, 'Descargar');
  world.byId.updateLink.listeners.click({ stopPropagation: () => {} });
  assert.deepStrictEqual(world.bridge.opened, [info.url]);
  assert.strictEqual(world.bridge.updates, 2, 'sin auto-actualizacion no se pide instalar');

  // Error: se dice el motivo, en rojo, y queda el enlace de descarga.
  world.render(
    basePayload([], {
      currentVersion: '1.1.0-beta.0002',
      updateInfo: info,
      updateState: { phase: 'error', version: info.version, percent: 0, error: 'sin red' },
      autoUpdate: { ok: true, reason: 'nsis' },
    })
  );
  assert.strictEqual(world.byId.updateText.textContent, 'No se pudo actualizar: sin red');
  assert.ok(world.byId.updateBanner.classList.contains('error'));
  assert.strictEqual(world.byId.updateLink.textContent, 'Descargar');

  // Si la actualizacion desaparece, el banner se esconde.
  world.render(basePayload([]));
  assert.strictEqual(world.byId.updateBanner.hidden, true);
  world.byId.updateLink.listeners.click({ stopPropagation: () => {} });
  assert.deepStrictEqual(world.bridge.opened, [info.url], 'sin actualizacion no se abre nada nuevo');
});

t.check('el boton de configuracion esta en el PIE de la tarjeta, al lado de la pista', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.html'), 'utf8');
  const footer = html.match(/<footer class="foot">([\s\S]*?)<\/footer>/);
  assert.ok(footer, 'la tarjeta tiene que seguir con un pie');
  assert.ok(
    /id="gear"/.test(footer[1]),
    'el boton de configuracion va en el pie, junto a la pista y al de refrescar'
  );
  // El de refrescar va JUSTO ANTES: mismo sitio, misma pinta, sin competir.
  assert.ok(/id="refresh"/.test(footer[1]), 'el boton de refrescar va en el pie, junto al de configuracion');
  assert.ok(
    footer[1].indexOf('id="refresh"') < footer[1].indexOf('id="gear"'),
    'el boton de refrescar queda al lado (a la izquierda) del de configuracion'
  );
  // Y NO esta en la cabecera: la cabecera solo lleva el titulo y la hora.
  const head = html.match(/<header class="head">([\s\S]*?)<\/header>/);
  assert.ok(head, 'la tarjeta tiene que seguir con una cabecera');
  assert.ok(!/id="gear"/.test(head[1]), 'el boton no vuelve a la cabecera');
});

t.check('el pie: "actualizando…" mientras refresca, "hace N s" despues, y la pista cambia al fijar', () => {
  const world = loadCard();
  world.render(basePayload([], { refreshing: true }));
  assert.strictEqual(world.byId.updated.textContent, 'actualizando…');
  world.render(basePayload([], { updatedAt: Date.now() - 30 * 1000 }));
  assert.strictEqual(world.byId.updated.textContent, 'hace 30 s');
  world.render(basePayload([], { updatedAt: Date.now() - 5 * 60 * 1000 }));
  assert.strictEqual(world.byId.updated.textContent, 'hace 5 min');
  world.render(basePayload([], { updatedAt: Date.now() - 3 * 3600 * 1000 }));
  assert.strictEqual(world.byId.updated.textContent, 'hace 3 h');
  world.render(basePayload([], { updatedAt: 0 }));
  assert.strictEqual(world.byId.updated.textContent, 'sin datos');
  // Sin chincheta el pie avisa de que se oculta solo (y a los cuantos segundos).
  assert.strictEqual(world.byId.hint.textContent, 'Se oculta solo a los 10 s · 📌 para fijarlo');
  world.render(basePayload([], { autoHideSeconds: 15 }));
  assert.strictEqual(world.byId.hint.textContent, 'Se oculta solo a los 15 s · 📌 para fijarlo');
  world.render(basePayload([], { pinned: true }));
  assert.strictEqual(world.byId.hint.textContent, 'Fijado · siempre encima · clic en el icono para cerrar');
});

t.check('«Releases» y «Fijar»: en el pie, junto a refrescar y configuracion, y sin mandar nada del renderer', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.html'), 'utf8');
  const footer = html.match(/<footer class="foot">([\s\S]*?)<\/footer>/)[1];
  for (const id of ['refresh', 'releases', 'pin', 'gear']) {
    assert.ok(footer.includes(`id="${id}"`), `el boton ${id} va en el pie`);
  }
  assert.ok(footer.indexOf('id="refresh"') < footer.indexOf('id="releases"'));
  assert.ok(footer.indexOf('id="pin"') < footer.indexOf('id="gear"'));
  assert.ok(/id="pin"[^>]*aria-pressed="false"/.test(footer), 'el boton de fijar es un interruptor accesible');

  const world = loadCard();
  let stopped = 0;
  const ev = { stopPropagation: () => (stopped += 1) };
  world.byId.releases.listeners.click(ev);
  assert.strictEqual(world.bridge.releases, 1, 'avisa al proceso principal (sin URL)');
  world.byId.pin.listeners.click(ev);
  assert.strictEqual(world.bridge.pins, 1);
  assert.strictEqual(stopped, 2, 'los clics no se propagan');
});

t.check('«Fijar»: el boton refleja el estado que manda el proceso principal', () => {
  const world = loadCard();
  world.render(basePayload([], { pinned: false }));
  assert.ok(!world.byId.pin.classList.contains('active'));
  assert.strictEqual(world.byId.pin.title, 'Fijar: siempre encima y sin ocultarse solo a los 10 s');
  world.render(basePayload([], { pinned: true }));
  assert.ok(world.byId.pin.classList.contains('active'), 'activo cuando esta fijado');
  assert.strictEqual(world.byId.pin.title, 'Fijado (siempre encima, no se oculta solo): pulsa para soltar');
  world.render(basePayload([], { pinned: false }));
  assert.ok(!world.byId.pin.classList.contains('active'), 'vuelve a inactivo');
});

// Medido una vez en Windows real: UN clic alterno dos veces con 100 ms de
// diferencia. La causa no esta demostrada; esto solo fija la proteccion.
t.check('«Fijar»: un segundo clic a menos de 200 ms no vuelve a alternar; uno posterior si', () => {
  const world = loadCard({ clock: true });
  const ev = { stopPropagation() {} };
  world.byId.pin.listeners.click(ev);
  world.advance(100);
  world.byId.pin.listeners.click(ev);
  assert.strictEqual(world.bridge.pins, 1, 'el clic repetido a los 100 ms se ignora');
  world.advance(150);
  world.byId.pin.listeners.click(ev);
  assert.strictEqual(world.bridge.pins, 2, 'la ventana cuenta desde el clic aceptado: a los 250 ms alterna');
  world.advance(50);
  world.byId.pin.listeners.click(ev);
  assert.strictEqual(world.bridge.pins, 2, 'y otra vez 200 ms de proteccion');
  world.advance(200);
  world.byId.pin.listeners.click(ev);
  assert.strictEqual(world.bridge.pins, 3);
});

t.check('arrastre: desde cualquier punto menos los controles; manda posicion de pantalla y termina al soltar', () => {
  const world = loadCard();
  const down = world.docListeners.mousedown;
  assert.strictEqual(typeof down, 'function', 'escucha el pulsado en el documento');

  // Cuerpo del panel: arrastra.
  const fila = new FakeElement('div');
  fila.parentElement = world.card;
  down({ target: fila, button: 0, screenX: 100, screenY: 200 });
  world.winListeners.mousemove({ screenX: 130, screenY: 215 });
  world.winListeners.mouseup({});
  // (JSON: los objetos nacen en otro contexto de vm y deepStrictEqual los vería distintos)
  assert.strictEqual(
    JSON.stringify(world.bridge.drags),
    JSON.stringify([
      ['start', { x: 100, y: 200 }],
      ['move', { x: 130, y: 215 }],
      ['end'],
    ])
  );

  // Sin pulsar no hay arrastre; tras soltar, mover no manda nada.
  world.bridge.drags.length = 0;
  world.winListeners.mousemove({ screenX: 1, screenY: 1 });
  assert.deepStrictEqual(world.bridge.drags, []);

  // Un boton (y lo que cuelga de uno) no arrastra; ni el boton derecho.
  for (const id of ['gear', 'refresh', 'releases', 'pin', 'updateLink']) {
    down({ target: world.byId[id], button: 0, screenX: 5, screenY: 5 });
  }
  const dentro = new FakeElement('span');
  dentro.parentElement = world.byId.pin;
  down({ target: dentro, button: 0, screenX: 5, screenY: 5 });
  down({ target: fila, button: 2, screenX: 5, screenY: 5 });
  assert.deepStrictEqual(world.bridge.drags, [], 'ningun control ni el boton derecho arrastran');
});

t.check('con datos nuevos, la barra y los contadores se animan desde el valor anterior y los tokens enseñan el ritmo', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  const datos = (count, pct) => [
    {
      id: 'deepseek',
      label: 'DeepSeek',
      status: 'ok',
      primary: '',
      metrics: [
        {
          label: 'tokens mes',
          value: count === 1000000 ? '1.0 M' : '1.2 M',
          pct: null,
          tone: 'neutral',
          kind: 'tokens',
          count,
        },
        { label: 'ventana 5 h', value: pct === 0.2 ? '20% usado' : '25% usado', pct, tone: 'ok' },
      ],
    },
  ];

  world.render(basePayload(datos(1000000, 0.2), { updatedAt: t0 }));
  let metrics = metricsOf(findAll(world.byId.rows, '.row')[0]);
  assert.strictEqual(metrics[0].querySelector('.metric-value').textContent, '1.0 M');
  assert.strictEqual(metrics[0].querySelector('.metric-delta'), null, 'sin datos previos no hay ritmo');

  world.render(basePayload(datos(1200000, 0.25), { updatedAt: t0 + 2 * 60 * 1000 }));
  metrics = metricsOf(findAll(world.byId.rows, '.row')[0]);
  // Antes de los fotogramas se ve el valor VIEJO: asi el salto es la animacion.
  assert.strictEqual(metrics[0].querySelector('.metric-value').textContent, '1.0 M');
  assert.strictEqual(metrics[1].querySelector('.bar').children[0].style.width, '20%');
  // Al terminar los fotogramas, el valor nuevo.
  world.flushFrames();
  assert.strictEqual(metrics[0].querySelector('.metric-value').textContent, '1.2 M');
  assert.strictEqual(metrics[1].querySelector('.bar').children[0].style.width, '25%');
  assert.strictEqual(metrics[1].querySelector('.metric-value').textContent, '25% usado');

  // La diferencia de tokens, por minuto: 200 k en 2 min = 100 k/min.
  const rate = metrics[0].querySelector('.metric-delta');
  assert.ok(rate, 'la diferencia de tokens tiene que verse');
  assert.strictEqual(rate.textContent, '+100 k/min');
  assert.ok(rate.title.includes('200 k tokens'), rate.title);
  assert.ok(rate.title.includes('2.0 min'), rate.title);
});

t.check('un repintado sin datos nuevos no reanima ni pierde el ritmo', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  const datos = (count) => [
    {
      id: 'deepseek',
      label: 'DeepSeek',
      status: 'ok',
      primary: '',
      metrics: [{ label: 'tokens mes', value: '1.2 M', pct: null, tone: 'neutral', kind: 'tokens', count }],
    },
  ];
  world.render(basePayload(datos(1000000), { updatedAt: t0 }));
  world.render(basePayload(datos(1200000), { updatedAt: t0 + 2 * 60 * 1000 }));
  world.flushFrames();

  // Mismo `updatedAt` (el aviso de "refrescando"): valores finales, sin
  // volver a animar, y el ritmo del intervalo sigue a la vista.
  world.render(basePayload(datos(1200000), { updatedAt: t0 + 2 * 60 * 1000, refreshing: true }));
  const metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  assert.strictEqual(metric.querySelector('.metric-value').textContent, '1.2 M');
  assert.strictEqual(metric.querySelector('.metric-delta').textContent, '+100 k/min');
  assert.strictEqual(world.frames.length, 0, 'sin datos nuevos no se anima');
});

t.check('sin tokens nuevos (igual o a la baja) no se inventa ritmo, y el viejo caduca', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  const datos = (count, updatedAt) =>
    basePayload(
      [
        {
          id: 'claude',
          label: 'Claude',
          status: 'ok',
          primary: '',
          metrics: [{ label: 'tokens 24 h', value: '1.0 M', pct: null, tone: 'neutral', kind: 'tokens', count }],
        },
      ],
      { updatedAt }
    );

  world.render(datos(1000000, t0));
  world.render(datos(1000000, t0 + 60000));
  let metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  assert.strictEqual(metric.querySelector('.metric-delta'), null, 'sin cambios no hay ritmo');

  // Con un ritmo medido, si el valor no se mueve durante mas de 6 min el
  // ritmo viejo deja de enseñarse (no se queda pegado toda la tarde).
  world.render(datos(1200000, t0 + 120000));
  metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  assert.ok(metric.querySelector('.metric-delta'), 'el ritmo medido se ve');
  world.render(datos(1200000, t0 + 120000 + 7 * 60 * 1000));
  metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  assert.strictEqual(metric.querySelector('.metric-delta'), null, 'un ritmo de hace 7 min ya no vale');

  // La ventana de 24 h puede bajar (salen transcripciones antiguas): eso no
  // es consumo y no se pinta como ritmo positivo.
  world.render(datos(900000, t0 + 900000));
  metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  assert.strictEqual(metric.querySelector('.metric-delta'), null);
});

t.check('sin requestAnimationFrame (o sin cambio) se pinta el valor final sin animacion', () => {
  const world = loadCard({ noRaf: true });
  const t0 = 1700000000000;
  const datos = (count, value) => [
    {
      id: 'deepseek',
      label: 'DeepSeek',
      status: 'ok',
      primary: '',
      metrics: [{ label: 'tokens mes', value, pct: null, tone: 'neutral', kind: 'tokens', count }],
    },
  ];
  world.render(basePayload(datos(1000000, '1.0 M'), { updatedAt: t0 }));
  world.render(basePayload(datos(1200000, '1.2 M'), { updatedAt: t0 + 60000 }));
  const metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  assert.strictEqual(metric.querySelector('.metric-value').textContent, '1.2 M');
  assert.strictEqual(metric.querySelector('.metric-delta').textContent, '+200 k/min');
});

/* ------------------------------------------------- destacar lo que se mueve */

t.section('destacar los datos en movimiento:');

const destacarDatos = (count, pct, value) => [
  {
    id: 'deepseek',
    label: 'DeepSeek',
    status: 'ok',
    primary: '',
    metrics: [
      { label: 'tokens mes', value, pct: null, tone: 'neutral', kind: 'tokens', count },
      { label: 'ventana 5 h', value: `${Math.round(pct * 100)}% usado`, pct, tone: 'ok' },
    ],
  },
];
const valuesOf = (world) => metricsOf(findAll(world.byId.rows, '.row')[0]).map((m) => m.querySelector('.metric-value'));
const badgesOf = (world) => findAll(world.byId.rows, '.metric-delta');

t.check('mientras se anima, el valor lleva "actualizando" y al terminar se quita', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  world.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 }));
  assert.ok(!valuesOf(world)[0].classList.contains('actualizando'), 'la primera vez no hay nada que destacar');
  world.render(basePayload(destacarDatos(1200000, 0.25, '1.2 M'), { updatedAt: t0 + 120000 }));
  const [tokens, quota] = valuesOf(world);
  assert.ok(tokens.classList.contains('destello'), 'tokens destellan antes de moverse');
  assert.ok(quota.classList.contains('destello'), 'cuota destella antes de moverse');
  assert.ok(!tokens.classList.contains('actualizando'), 'aun no se mueve');
  world.advance(700);
  assert.ok(tokens.classList.contains('actualizando'), 'tokens destacados durante la animacion');
  assert.ok(quota.classList.contains('actualizando'), 'cuota destacada durante la animacion');
  assert.ok(!tokens.classList.contains('destello'), 'el destello acaba cuando arranca el movimiento');
  world.flushFrames();
  world.advance(3600);
  assert.ok(!tokens.classList.contains('actualizando'), 'tokens: la marca se quita al terminar');
  assert.ok(!quota.classList.contains('actualizando'), 'cuota: la marca se quita al terminar');
  assert.strictEqual(tokens.textContent, '1.2 M');
  assert.strictEqual(quota.textContent, '25% usado');
});

t.check('un repintado con el mismo updatedAt no marca nada', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  world.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 }));
  world.render(basePayload(destacarDatos(1200000, 0.25, '1.2 M'), { updatedAt: t0 + 120000 }));
  world.flushFrames();
  world.advance(5000);
  world.render(basePayload(destacarDatos(1200000, 0.25, '1.2 M'), { updatedAt: t0 + 120000, refreshing: true }));
  for (const node of [...valuesOf(world), ...badgesOf(world)]) {
    assert.ok(!node.classList.contains('actualizando'), 'repintado sin datos nuevos: sin marca');
  }
});

t.check('sin requestAnimationFrame o sin cambio, ningun nodo queda marcado', () => {
  const sinRaf = loadCard({ noRaf: true });
  const t0 = 1700000000000;
  sinRaf.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 }));
  sinRaf.render(basePayload(destacarDatos(1200000, 0.25, '1.2 M'), { updatedAt: t0 + 120000 }));
  for (const node of [...valuesOf(sinRaf), ...badgesOf(sinRaf)]) {
    assert.ok(!node.classList.contains('actualizando'), 'sin rAF no se marca');
  }
  const igual = loadCard();
  igual.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 }));
  igual.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 + 120000 }));
  for (const node of valuesOf(igual)) {
    assert.ok(!node.classList.contains('actualizando'), 'valor sin cambio: no se marca');
  }
});

t.check('los ritmos ("+N/min", "+N %/h") se marcan con datos nuevos y la marca caduca', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  world.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 }));
  world.render(basePayload(destacarDatos(1200000, 0.25, '1.2 M'), { updatedAt: t0 + 120000 }));
  const badges = badgesOf(world);
  assert.ok(badges.length >= 1, 'hay al menos el ritmo de tokens');
  for (const b of badges) assert.ok(b.classList.contains('destello'), `${b.textContent} destella`);
  world.flushFrames();
  world.advance(3600);
  for (const b of badges) assert.ok(!b.classList.contains('actualizando'), 'la marca del ritmo caduca');
  // Un repintado posterior sin datos nuevos los pinta sin marca.
  world.render(basePayload(destacarDatos(1200000, 0.25, '1.2 M'), { updatedAt: t0 + 120000, refreshing: true }));
  for (const b of badgesOf(world)) assert.ok(!b.classList.contains('actualizando'));
});

/* ------------------------------------------------------------ %/h */

t.section('ritmo de cuota en %/h (rate.js y tarjeta):');

const rate = require('../src/renderer/rate');

t.check('rate: 41 % -> 56 % en 1,5 h son +10 %/h', () => {
  const t0 = 1700000000000;
  const r = rate.pctPerHour(0.41, 0.56, t0, t0 + 90 * 60 * 1000);
  assert.ok(Math.abs(r - 10) < 1e-9, String(r));
  assert.strictEqual(rate.formatPctPerHour(r), '+10 %/h');
});

t.check('rate: un % que baja (ventana reiniciada) o que no se mueve no da ritmo', () => {
  const t0 = 1700000000000;
  assert.strictEqual(rate.pctPerHour(0.8, 0.1, t0, t0 + 3600000), null);
  assert.strictEqual(rate.pctPerHour(0.5, 0.5, t0, t0 + 3600000), null);
});

t.check('rate: menos de 2 min no da ritmo; con 2 min justos si', () => {
  const t0 = 1700000000000;
  assert.strictEqual(rate.pctPerHour(0.1, 0.2, t0, t0 + 119999), null);
  assert.ok(rate.pctPerHour(0.1, 0.2, t0, t0 + 120000) > 0);
});

t.check('rate: las metricas sin pct (o sin hora) se ignoran', () => {
  const t0 = 1700000000000;
  assert.strictEqual(rate.pctPerHour(null, 0.5, t0, t0 + 3600000), null);
  assert.strictEqual(rate.pctPerHour(0.1, undefined, t0, t0 + 3600000), null);
  assert.strictEqual(rate.pctPerHour(0.1, NaN, t0, t0 + 3600000), null);
  assert.strictEqual(rate.pctPerHour(0.1, 0.5, 0, NaN), null);
});

t.check('rate: formato con un decimal por debajo de 10 y sin ruido en lo minusculo', () => {
  assert.strictEqual(rate.formatPctPerHour(4.5), '+4.5 %/h');
  assert.strictEqual(rate.formatPctPerHour(9.96), '+10 %/h', 'no sale "+10.0"');
  assert.strictEqual(rate.formatPctPerHour(37.4), '+37 %/h');
  assert.strictEqual(rate.formatPctPerHour(0.01), '');
  assert.strictEqual(rate.formatPctPerHour(null), '');
});

t.check('la tarjeta enseña el %/h junto a cada % que sube (no en saldo ni sin base)', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  const datos = (p5h, sem, saldo) => [
    {
      id: 'claude',
      label: 'Claude',
      status: 'ok',
      primary: '',
      metrics: [
        { label: 'ventana 5 h', value: `${Math.round(p5h * 100)}% usado`, pct: p5h, tone: 'ok' },
        { label: 'semanal', value: `${Math.round(sem * 100)}% usado`, pct: sem, tone: 'ok' },
        { label: 'saldo', value: '$1', pct: saldo, tone: 'ok', kind: 'balance' },
      ],
    },
  ];
  // Primera lectura: sin base no hay ritmo.
  world.render(basePayload(datos(0.41, 0.5, 0.2), { updatedAt: t0 }));
  let metrics = metricsOf(findAll(world.byId.rows, '.row')[0]);
  assert.strictEqual(metrics[0].querySelector('.metric-rate'), null);

  // 1,5 h despues: la ventana de 5 h sube 15 puntos; la semanal baja (reinicio).
  world.render(basePayload(datos(0.56, 0.1, 0.5), { updatedAt: t0 + 90 * 60 * 1000 }));
  world.flushFrames();
  metrics = metricsOf(findAll(world.byId.rows, '.row')[0]);
  assert.strictEqual(metrics[0].querySelector('.metric-rate').textContent, '+10 %/h');
  assert.strictEqual(metrics[1].querySelector('.metric-rate'), null, 'una ventana que baja no tiene ritmo');
  assert.strictEqual(metrics[2].querySelector('.metric-rate'), null, 'el saldo no es consumo de cuota');
});

/* ----------------------------------------------- destello previo a la animacion */

t.section('destello previo y animacion mas larga:');

t.check('animationPlan: destello de 700 ms y animacion del doble que antes (3600 ms)', () => {
  const plan = rate.animationPlan({ changed: true });
  assert.strictEqual(rate.FLASH_MS, 700);
  assert.strictEqual(rate.ANIM_MS, 3600, 'el doble de los 1800 ms de antes');
  assert.deepStrictEqual(
    [plan.flash, plan.animate, plan.flashMs, plan.startMs, plan.durationMs, plan.totalMs],
    [true, true, 700, 700, 3600, 4300]
  );
  assert.ok(plan.startMs >= plan.flashMs, 'el movimiento no arranca antes de acabar el destello');
});

t.check('animationPlan: sin cambio o con movimiento reducido no hay destello ni animacion', () => {
  for (const opts of [{ changed: false }, { changed: true, reducedMotion: true }, undefined]) {
    const plan = rate.animationPlan(opts);
    assert.deepStrictEqual(
      [plan.flash, plan.animate, plan.flashMs, plan.startMs, plan.durationMs, plan.totalMs],
      [false, false, 0, 0, 0, 0]
    );
  }
});

t.check('el numero y la barra esperan quietos mientras el dato destella y luego se mueven', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  world.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 }));
  world.render(basePayload(destacarDatos(1200000, 0.25, '1.2 M'), { updatedAt: t0 + 120000 }));
  const metrics = metricsOf(findAll(world.byId.rows, '.row')[0]);
  const fill = metrics[1].querySelector('.bar').children[0];
  const [tokens, quota] = valuesOf(world);
  world.advance(699);
  assert.strictEqual(world.frames.length, 0, 'ni un fotograma antes de que acabe el destello');
  assert.strictEqual(tokens.textContent, '1.0 M', 'el numero sigue en su valor viejo');
  assert.strictEqual(quota.textContent, '20% usado');
  assert.strictEqual(fill.style.width, '20%', 'la barra sigue quieta');
  world.advance(1);
  assert.ok(world.frames.length > 0, 'a los 700 ms arranca el movimiento');
  world.flushFrames();
  assert.strictEqual(fill.style.width, '25%');
  assert.strictEqual(tokens.textContent, '1.2 M');
  assert.ok(tokens.classList.contains('actualizando'), 'sigue destacado mientras se mueve');
  // flushFrames ya avanzo 700 ms mas: el movimiento acaba a los 700 + 3600 ms.
  world.advance(4300 - 1400 - 1);
  assert.ok(tokens.classList.contains('actualizando'), 'la animacion dura 3,6 s');
  world.advance(1);
  assert.ok(!tokens.classList.contains('actualizando'), 'a los 3,6 s se quita la marca');
});

t.check('si el panel se cierra durante el destello no queda nada colgado', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  world.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 }));
  world.render(basePayload(destacarDatos(1200000, 0.25, '1.2 M'), { updatedAt: t0 + 120000 }));
  const nodes = [...valuesOf(world), ...badgesOf(world)];
  assert.ok(nodes.some((n) => n.classList.contains('destello')), 'esta destellando');
  world.hidden();
  world.advance(10000);
  assert.strictEqual(world.frames.length, 0, 'no arranca ninguna animacion tras cerrar');
  assert.strictEqual(world.pendingTimers(), 0, 'no queda ningun temporizador');
});

t.check('un valor que no cambia no destella', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  world.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 }));
  world.render(basePayload(destacarDatos(1000000, 0.2, '1.0 M'), { updatedAt: t0 + 120000 }));
  for (const node of valuesOf(world)) assert.ok(!node.classList.contains('destello'), 'sin cambio no destella');
  assert.strictEqual(world.pendingTimers(), 0);
});

t.check('la cabecera de la cuenta cambia a la vez que las filas, no durante el destello', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  const conCabecera = (pct, primary) => destacarDatos(1000000, pct, '1.0 M').map((p) => ({ ...p, primary, summary: primary }));
  world.render(basePayload(conCabecera(0.2, '20% usado'), { updatedAt: t0 }));
  world.render(basePayload(conCabecera(0.25, '25% usado'), { updatedAt: t0 + 120000 }));
  const head = () => findAll(world.byId.rows, '.row')[0].querySelector('.value');
  world.advance(699);
  assert.strictEqual(valuesOf(world)[1].textContent, '20% usado', 'la fila sigue en el viejo');
  assert.strictEqual(head().textContent, '20% usado', 'la cabecera tambien sigue en el viejo');
  world.advance(1);
  assert.strictEqual(head().textContent, '25% usado', 'a los 700 ms cambia con las filas');
  world.advance(10000);
  assert.strictEqual(head().textContent, '25% usado');
});

t.check('sin animacion (sin requestAnimationFrame) la cabecera sale ya con el valor nuevo', () => {
  const world = loadCard({ noRaf: true });
  const t0 = 1700000000000;
  const conCabecera = (pct, primary) => destacarDatos(1000000, pct, '1.0 M').map((p) => ({ ...p, primary }));
  world.render(basePayload(conCabecera(0.2, '20% usado'), { updatedAt: t0 }));
  world.render(basePayload(conCabecera(0.25, '25% usado'), { updatedAt: t0 + 120000 }));
  assert.strictEqual(findAll(world.byId.rows, '.row')[0].querySelector('.value').textContent, '25% usado');
});

/* ------------------------- barras que no se estrechan ni se quedan en un pelo */

t.section('barra durante la actualizacion (startPct y barra a ancho completo):');

t.check('startPct: si la barra venia casi vacia arranca en un tramo visible', () => {
  assert.ok(rate.startPct(0, 0.5) >= rate.MIN_START_PCT, 'desde 0 no se arranca en un pelo');
  assert.ok(rate.startPct(0.01, 0.5) >= rate.MIN_START_PCT);
  assert.strictEqual(rate.startPct(0, 0.5), rate.MIN_START_PCT);
});

t.check('startPct: valores normales y casos de borde', () => {
  assert.strictEqual(rate.startPct(0.4, 0.6), 0.4, 'un valor viejo visible se respeta');
  assert.strictEqual(rate.startPct(0, 0.03), 0.03, 'nunca arranca por encima del destino');
  assert.strictEqual(rate.startPct(0, 0), 0, 'sin cambio no se inventa relleno');
  assert.strictEqual(rate.startPct(0.9, 0.1), 0.9, 'una ventana que baja arranca donde estaba');
  assert.strictEqual(rate.startPct(NaN, 0.5), 0.5);
});

t.check('la barra que venia a 0 arranca con relleno visible y llega al valor nuevo', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  const datos = (p) => [
    {
      id: 'claude',
      label: 'Claude',
      status: 'ok',
      primary: '',
      metrics: [{ label: 'ventana 5 h', value: `${Math.round(p * 100)}% usado`, pct: p, tone: 'ok' }],
    },
  ];
  world.render(basePayload(datos(0), { updatedAt: t0 }));
  world.render(basePayload(datos(0.4), { updatedAt: t0 + 3 * 60 * 1000 }));
  const metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  const fill = metric.querySelector('.bar').children[0];
  assert.ok(parseFloat(fill.style.width) >= rate.MIN_START_PCT * 100, `arranca en ${fill.style.width}`);
  world.flushFrames();
  assert.strictEqual(fill.style.width, '40%');
});

t.check('el ritmo va junto al valor y la barra, en su propia linea, no compite con el', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  const datos = (p) => [
    {
      id: 'claude',
      label: 'Claude',
      status: 'ok',
      primary: '',
      metrics: [{ label: 'ventana 5 h', value: `${Math.round(p * 100)}% usado`, pct: p, tone: 'ok' }],
    },
  ];
  world.render(basePayload(datos(0.2), { updatedAt: t0 }));
  let metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  assert.strictEqual(metric.querySelector('.metric-slot'), null, 'ya no hay hueco reservado');
  assert.strictEqual(metric.querySelector('.metric-rate'), null);

  world.render(basePayload(datos(0.5), { updatedAt: t0 + 90 * 60 * 1000 }));
  metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  const right = metric.querySelector('.metric-right');
  assert.strictEqual(findAll(right, '.metric-rate').length, 1, 'el ritmo va junto al valor');
  // La barra es hija directa de la metrica (su propia linea), no de la columna del valor.
  assert.ok(metric.children.includes(metric.querySelector('.bar')), 'la barra es hija de .metric');
});

t.check('el CSS: la barra ocupa toda la linea y el valor crece si lo pide', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.css'), 'utf8');
  const block = (sel) => {
    const m = new RegExp(`(^|\\n)${sel.replace('.', '\\.')}\\s*\\{([^}]*)\\}`).exec(css);
    return m ? m[2] : '';
  };
  const value = block('.metric-value');
  assert.ok(/min-width:\s*80px/.test(value), 'min-width, no width fijo');
  assert.ok(!/(^|[\s;])width:\s*80px/.test(value), 'sin width fijo de 80 px');
  assert.ok(/display:\s*grid/.test(block('.metric')), '.metric es una rejilla');
  assert.ok(/grid-column:\s*1\s*\/\s*-1/.test(block('.bar')), 'la barra ocupa todas las columnas');
  assert.ok(!/flex:\s*1/.test(block('.bar')), 'la barra ya no es la elastica de la fila');
  assert.ok(!/metric-slot/.test(css), 'sin hueco reservado');
});

/* --------------------------------- datos de la ultima visualizacion */

t.section('datos de la ultima visualizacion y animacion diferida:');

const quota = (pct, updatedAt, extra = {}) =>
  basePayload(
    [
      {
        id: 'claude',
        label: 'Claude',
        status: 'ok',
        primary: '',
        metrics: [{ label: 'ventana 5 h', value: `${Math.round(pct * 100)}% usado`, pct, tone: 'ok' }],
      },
    ],
    { updatedAt, ...extra }
  );

const shownPct = (world) => {
  const m = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  return {
    width: m.querySelector('.bar').children[0].style.width,
    text: m.querySelector('.metric-value').textContent,
    rate: m.querySelector('.metric-rate'),
  };
};

const T0 = 1700000000000;
const MIN = 60 * 1000;

t.check('al abrir se pinta lo de la ultima visualizacion y al segundo 1 se anima hasta lo actual', () => {
  const world = loadCard();
  world.render(quota(0.2, T0));
  world.hidden();
  world.shown();
  // Datos mas nuevos llegan justo al abrir (broadcast tras card.show).
  world.render(quota(0.25, T0 + 3 * MIN));
  assert.deepStrictEqual([shownPct(world).width, shownPct(world).text], ['20%', '20% usado']);
  assert.strictEqual(world.frames.length, 0, 'no se anima antes del segundo 1');
  world.advance(999);
  assert.strictEqual(shownPct(world).text, '20% usado', 'a 999 ms todavia la base');
  world.advance(1);
  // Arranca desde el valor viejo y termina en el nuevo.
  assert.strictEqual(shownPct(world).text, '20% usado');
  assert.strictEqual(shownPct(world).width, '20%');
  world.flushFrames();
  assert.deepStrictEqual([shownPct(world).width, shownPct(world).text], ['25%', '25% usado']);
});

t.check('si los datos llegan a los 3 s, la animacion empieza al llegar', () => {
  const world = loadCard();
  world.render(quota(0.2, T0));
  world.hidden();
  world.shown();
  world.advance(3000);
  assert.strictEqual(shownPct(world).text, '20% usado', 'sin datos nuevos se sigue viendo lo anterior');
  assert.strictEqual(world.frames.length, 0);
  world.render(quota(0.25, T0 + 3 * MIN));
  assert.strictEqual(shownPct(world).text, '20% usado', 'al llegar arranca desde la base');
  assert.strictEqual(world.frames.length, 0, 'primero destella: aun no hay fotogramas');
  world.advance(700);
  assert.ok(world.frames.length > 0, 'la animacion empieza al llegar (tras el destello), no hay que esperar otro segundo');
  world.flushFrames();
  assert.strictEqual(shownPct(world).text, '25% usado');
});

/** Ejecuta `rounds` tandas de fotogramas pendientes (una animacion a medias). */
const runFrames = (world, rounds, from = 0) => {
  let ts = from;
  for (let i = 0; i < rounds && world.frames.length; i += 1) {
    for (const fn of world.frames.splice(0)) fn(ts);
    ts += 50;
  }
};

t.check('repintar a mitad de la animacion cancela el bucle de fotogramas viejo', () => {
  const world = loadCard();
  world.render(quota(0.2, T0));
  world.render(quota(0.6, T0 + 3 * MIN));
  world.advance(700);
  runFrames(world, 3);
  assert.ok(world.frames.length > 0, 'la animacion esta a medias');
  world.render(quota(0.7, T0 + 6 * MIN));
  assert.strictEqual(world.frames.length, 0, 'el bucle viejo no pide mas fotogramas');
});

t.check('cerrar el panel a mitad de la animacion cancela el bucle de fotogramas', () => {
  const world = loadCard();
  world.render(quota(0.2, T0));
  world.render(quota(0.6, T0 + 3 * MIN));
  world.advance(700);
  runFrames(world, 3);
  world.hidden();
  assert.strictEqual(world.frames.length, 0);
  world.advance(10000);
  assert.strictEqual(world.frames.length, 0);
});

t.check('el refresco al abrir no reinicia la animacion desde los valores finales', () => {
  const world = loadCard();
  world.render(quota(0.2, T0));
  world.hidden();
  world.shown();
  world.render(quota(0.25, T0 + 3 * MIN)); // el estado que sigue a card.show()
  world.advance(1000); // segundo 1: empieza la animacion 20 % -> 25 %
  world.advance(700);
  runFrames(world, 2);
  assert.notStrictEqual(shownPct(world).text, '25% usado', 'a medias');
  // El refresco al abrir avisa de que esta refrescando (mismo updatedAt)...
  world.render(quota(0.25, T0 + 3 * MIN, { refreshing: true }));
  assert.strictEqual(world.byId.updated.textContent, 'actualizando…', 'el pie si se repinta');
  assert.notStrictEqual(shownPct(world).text, '25% usado', 'no salta al valor final');
  assert.ok(world.frames.length > 0, 'la animacion sigue');
  // ...y luego llegan los datos nuevos: se anima desde donde empezo (20 %).
  world.render(quota(0.3, T0 + 4 * MIN));
  assert.deepStrictEqual([shownPct(world).width, shownPct(world).text], ['20%', '20% usado']);
  world.flushFrames();
  assert.deepStrictEqual([shownPct(world).width, shownPct(world).text], ['30%', '30% usado']);
});

t.check('primera apertura (sin visualizacion previa): datos actuales y sin animacion', () => {
  const world = loadCard();
  world.shown();
  world.render(quota(0.25, T0));
  assert.deepStrictEqual([shownPct(world).width, shownPct(world).text], ['25%', '25% usado']);
  assert.strictEqual(world.frames.length, 0);
  world.advance(5000);
  assert.strictEqual(world.frames.length, 0);
});

t.check('aperturas con menos de 2 min no mueven la base, y con mas de 2 min si', () => {
  const world = loadCard();
  world.render(quota(0.2, T0));
  world.hidden(); // base = 20 % @T0

  world.shown();
  world.render(quota(0.25, T0 + 1 * MIN));
  world.advance(1000);
  world.flushFrames();
  assert.strictEqual(shownPct(world).text, '25% usado');
  world.hidden(); // 1 min desde la base: la base sigue siendo 20 %

  world.shown();
  assert.strictEqual(shownPct(world).text, '20% usado', 'la base sigue siendo la primera');
  world.render(quota(0.3, T0 + 3 * MIN));
  world.advance(1000);
  world.flushFrames();
  assert.strictEqual(shownPct(world).text, '30% usado');
  // De 20 % a 30 % en 3 min = +200 %/h contra la base conservada.
  assert.strictEqual(shownPct(world).rate.textContent, '+200 %/h');
  world.hidden(); // 3 min desde la base: ahora si se mueve

  world.shown();
  assert.strictEqual(shownPct(world).text, '30% usado', 'la base paso a ser lo ultimo que se vio');
  assert.strictEqual(shownPct(world).rate, null, 'la base no lleva ritmo');
});

t.check('con la tarjeta oculta no se pinta nada y sin avisos de mostrar/ocultar sigue la animacion de siempre', () => {
  const world = loadCard();
  world.render(quota(0.2, T0));
  world.hidden();
  world.render(quota(0.9, T0 + 10 * MIN)); // llega oculta (carga inicial, forzada)
  assert.strictEqual(shownPct(world).text, '20% usado', 'oculta, no se repinta');

  // Sin eventos shown/hidden (preview, pruebas viejas) todo es como antes.
  const plain = loadCard();
  plain.render(quota(0.2, T0));
  plain.render(quota(0.25, T0 + 3 * MIN));
  assert.strictEqual(shownPct(plain).text, '20% usado');
  plain.flushFrames();
  assert.strictEqual(shownPct(plain).text, '25% usado');
});

/* ------------------------------------------------- ventana de configuracion */

/**
 * Carga `src/renderer/settings.js` en un DOM de mentira: lo justo para que
 * se cargue y pinte el formulario. Se usa para fijar el bloque "General":
 * que no quede el ajuste del raton (eliminado) y que conserve los demas.
 */
function loadSettings({
  general = {},
  update = { phase: 'idle', version: '', percent: 0, error: '' },
  autoUpdate = { ok: true },
  catalog = [],
  accounts = [],
  startup,

  historyBytes = 0,
  shortcutStatus,
  saveResult = { ok: true, accounts: [] },
} = {}) {
  const ids = [
    'accounts', 'empty', 'status', 'refresh', 'fastRefresh', 'debug',
    'updateCheck', 'updateAutoDownload', 'updateInstallOnQuit', 'updateChannel',
    'alertsEnabled', 'alertsWarning', 'thresholdWarning', 'thresholdCritical', 'thresholdsReset', 'compact', 'launchAtLogin', 'launchAtLoginHint', 'historyEnabled', 'historySpark', 'historyDays', 'historySize', 'historyClear', 'historyClearConfirm', 'historyClearCancel', 'shortcutEnabled', 'shortcutAccelerator', 'shortcutStatus', 'checkNow', 'applyUpdate', 'versionInfo', 'updateStatus', 'add', 'save', 'cancel', 'reveal',
  ];
  const byId = {};
  for (const id of ids) {
    const el = new FakeElement('div');
    el.id = id;
    byId[id] = el;
  }
  const document = {
    getElementById: (id) => byId[id] || null,
    createElement: (tag) => new FakeElement(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const bridge = { saved: null, closed: 0, revealed: 0, checked: [], historyCleared: 0 };
  const window = {
    usagiaSettings: {
      get: async () => ({
        catalog,
        accounts,
        general: {
          refreshSeconds: 120,
          fastRefreshSeconds: 30,
          debug: false,
          updateCheck: true,
          updateAutoDownload: true,
          updateInstallOnQuit: true,
          updateChannel: 'auto',
          ...general,
        },
        currentVersion: '0.0.0',
        autoUpdate,
        ...(startup ? { startup } : {}),
        configPath: '/tmp/config.json',
        update,
        historyBytes,
        ...(shortcutStatus ? { shortcutStatus } : {}),
      }),
      clearHistory: async () => {
        bridge.historyCleared += 1;
        return { ok: true, bytes: 0 };
      },
      save: async (payload) => {
        bridge.saved = payload;
        return saveResult;
      },
      close: () => {
        bridge.closed += 1;
      },
      reveal: async () => {
        bridge.revealed += 1;
        return { ok: true };
      },
      test: async () => ({ status: 'ok', summary: 'x' }),
      open: () => {},
      checkUpdates: async (...args) => {
        bridge.checked.push(args);
        return { available: false };
      },
      applyUpdate: async () => ({ ok: false }),
    },
    addEventListener: () => {},
  };
  const context = {
    document,
    window,
    console: { log: () => {} },
    setTimeout: () => 0,
    setInterval: () => 1,
    clearTimeout: () => {},
    Date,
    Math,
    Number,
    String,
    Boolean,
    Promise,
    JSON,
  };
  vm.createContext(context);
  const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.js'), 'utf8');
  vm.runInContext(code, context, { filename: 'settings.js' });
  return { byId, bridge, window, document, context };
}

/** Espera a que termine el `init()` asíncrono de la ventana. */
function settle() {
  return new Promise((resolve) => setImmediate(resolve));
}

t.section('ventana de configuracion (bloque General):');

t.check('la ventana ya no tiene el ajuste del raton y conserva los demas', async () => {
  const world = loadSettings({ general: { hoverMode: 'tooltip' } });
  await settle();
  assert.strictEqual(world.byId.hoverMode, undefined, 'el desplegable hoverMode no existe');
  assert.strictEqual(world.byId.showOnHover, undefined, 'la casilla showOnHover no existe');
  // Los demas ajustes siguen en su sitio.
  assert.strictEqual(world.byId.refresh.value, 120);
  assert.strictEqual(world.byId.debug.checked, false);
});

t.check('al guardar no manda hoverMode, showOnHover ni hoverCloseDelayMs (el panel no se cierra solo)', async () => {
  const world = loadSettings({ general: { hoverMode: 'tooltip' } });
  await settle();
  await world.byId.save.listeners.click({});
  await settle();
  assert.ok(world.bridge.saved, 'se mando algo');
  for (const key of ['hoverMode', 'showOnHover', 'hoverCloseDelayMs']) {
    assert.ok(!(key in world.bridge.saved.general), `no se manda ${key}`);
  }
  assert.strictEqual(world.bridge.saved.general.refreshSeconds, 120);
});

t.check('refresco rapido en los ajustes: se pinta, se guarda y vacio va como null', async () => {
  const world = loadSettings({ general: { fastRefreshSeconds: 45 } });
  await settle();
  assert.strictEqual(world.byId.fastRefresh.value, 45);
  await world.byId.save.listeners.click({});
  await settle();
  assert.strictEqual(world.bridge.saved.general.fastRefreshSeconds, 45);
  world.byId.fastRefresh.value = '';
  await world.byId.save.listeners.click({});
  await settle();
  assert.strictEqual(world.bridge.saved.general.fastRefreshSeconds, null);
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  assert.ok(/Refresco rápido cada \(segundos\)/.test(html), 'la etiqueta');
  assert.ok(/id="fastRefresh"[^>]*min="15"/.test(html), 'el campo con su minimo');
  assert.ok(/doble clic en ↻ para activarlo/i.test(html), 'la ayuda');
});

t.check('avisos de cuota en los ajustes: se pintan, se guardan y la casilla amarilla sale apagada de serie', async () => {
  const world = loadSettings();
  await settle();
  assert.strictEqual(world.byId.alertsEnabled.checked, true, 'activados de serie');
  assert.strictEqual(world.byId.alertsWarning.checked, false, 'amarillo apagado de serie');
  world.byId.alertsWarning.checked = true;
  await world.byId.save.listeners.click({});
  await settle();
  assert.deepStrictEqual({ ...world.bridge.saved.general.alerts }, { enabled: true, warning: true });
  const dado = loadSettings({ general: { alerts: { enabled: false, warning: true } } });
  await settle();
  assert.strictEqual(dado.byId.alertsEnabled.checked, false);
  assert.strictEqual(dado.byId.alertsWarning.checked, true);
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  assert.ok(/id="alertsEnabled"/.test(html) && /Avisarme cuando una cuota esté a punto de agotarse/.test(html), 'la casilla');
  assert.ok(/id="alertsWarning"/.test(html) && /también en amarillo/.test(html), 'la casilla amarilla');
});

t.section('ventana de configuracion (Colores del icono, S7):');

t.check('colores del icono: los campos salen en % (50 y 20 de serie), se guardan como fraccion y el boton restaura', async () => {
  const world = loadSettings();
  await settle();
  assert.strictEqual(world.byId.thresholdWarning.value, 50);
  assert.strictEqual(world.byId.thresholdCritical.value, 20);
  await world.byId.save.listeners.click({});
  await settle();
  assert.deepStrictEqual({ ...world.bridge.saved.general.thresholds }, { warning: 0.5, critical: 0.2 });
  world.byId.thresholdWarning.value = '60';
  world.byId.thresholdCritical.value = '35';
  await world.byId.save.listeners.click({});
  await settle();
  assert.deepStrictEqual({ ...world.bridge.saved.general.thresholds }, { warning: 0.6, critical: 0.35 });
  world.byId.thresholdsReset.listeners.click({});
  assert.strictEqual(world.byId.thresholdWarning.value, 50);
  assert.strictEqual(world.byId.thresholdCritical.value, 20);
  const dado = loadSettings({ general: { thresholds: { warning: 0.7, critical: 0.35 } } });
  await settle();
  assert.strictEqual(dado.byId.thresholdWarning.value, 70);
  assert.strictEqual(dado.byId.thresholdCritical.value, 35);
});

t.check('colores del icono: un par invalido no se guarda y la propia ventana dice por que', async () => {
  const mal = [
    ['30', '30', /menor/i],
    ['20', '40', /menor/i],
    ['40', '38', /5/],
    ['99', '20', /entre 5 y 95/i],
    ['50', '2', /entre 5 y 95/i],
    ['', '20', /n[uú]mero|vac/i],
    ['abc', '20', /n[uú]mero|vac/i],
  ];
  for (const [warning, critical, mensaje] of mal) {
    const world = loadSettings();
    await settle();
    world.byId.thresholdWarning.value = warning;
    world.byId.thresholdCritical.value = critical;
    await world.byId.save.listeners.click({});
    await settle();
    assert.strictEqual(world.bridge.saved, null, `${warning}/${critical}: no se manda nada`);
    assert.ok(/error/.test(world.byId.status.className), `${warning}/${critical}: ${world.byId.status.className}`);
    assert.ok(mensaje.test(world.byId.status.textContent), `${warning}/${critical}: ${world.byId.status.textContent}`);
  }
  // Corregido el par, se guarda.
  const world = loadSettings();
  await settle();
  world.byId.thresholdCritical.value = '60';
  await world.byId.save.listeners.click({});
  await settle();
  assert.strictEqual(world.bridge.saved, null);
  world.byId.thresholdCritical.value = '25';
  await world.byId.save.listeners.click({});
  await settle();
  assert.deepStrictEqual({ ...world.bridge.saved.general.thresholds }, { warning: 0.5, critical: 0.25 });
});

t.check('colores del icono: el HTML tiene el bloque, los campos 5-95 y «Valores por defecto»', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  assert.ok(/<h2>Colores del icono<\/h2>/.test(html));
  assert.ok(/id="thresholdWarning"[^>]*min="5"[^>]*max="95"/.test(html), 'amarillo entre 5 y 95');
  assert.ok(/id="thresholdCritical"[^>]*min="5"[^>]*max="95"/.test(html), 'rojo entre 5 y 95');
  assert.ok(/id="thresholdsReset"[^>]*>\s*Valores por defecto/.test(html), 'boton de restaurar');
  assert.ok(/solo el icono|solo cambia/i.test(html), 'dice que no cambia el color de las barras');
});

t.section('ventana de configuracion (Vista compacta, S10):');

t.check('vista compacta: casilla apagada de serie, se pinta, se guarda y el HTML la tiene', async () => {
  const world = loadSettings();
  await settle();
  assert.strictEqual(world.byId.compact.checked, false);
  world.byId.compact.checked = true;
  await world.byId.save.listeners.click({});
  await settle();
  assert.strictEqual(world.bridge.saved.general.compact, true);
  const dado = loadSettings({ general: { compact: true } });
  await settle();
  assert.strictEqual(dado.byId.compact.checked, true);
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  assert.ok(/id="compact"/.test(html) && /Vista compacta/.test(html));
  assert.ok(!/id="compact"[^>]*checked/.test(html), 'sin checked en el HTML');
});

t.section('ventana de configuracion (Sistema: iniciar con Windows, S6):');

t.check('iniciar con Windows: casilla apagada de serie, se pinta con el registro y se manda al guardar', async () => {
  const world = loadSettings({ startup: { available: true, reason: '' } });
  await settle();
  assert.strictEqual(world.byId.launchAtLogin.checked, false, 'desactivada por defecto');
  assert.strictEqual(world.byId.launchAtLogin.disabled, false);
  world.byId.launchAtLogin.checked = true;
  await world.byId.save.listeners.click({});
  await settle();
  assert.strictEqual(world.bridge.saved.general.launchAtLogin, true);
  const dado = loadSettings({ general: { launchAtLogin: true }, startup: { available: true, reason: '' } });
  await settle();
  assert.strictEqual(dado.byId.launchAtLogin.checked, true, 'refleja el registro');
});

t.check('iniciar con Windows: fuera de Windows empaquetado la casilla se deshabilita con una nota y no se manda', async () => {
  const world = loadSettings({ general: { launchAtLogin: false }, startup: { available: false, reason: 'solo en la app instalada' } });
  await settle();
  assert.strictEqual(world.byId.launchAtLogin.disabled, true);
  assert.strictEqual(world.byId.launchAtLogin.checked, false);
  assert.ok(/solo en la app instalada/.test(world.byId.launchAtLoginHint.textContent), world.byId.launchAtLoginHint.textContent);
  await world.byId.save.listeners.click({});
  await settle();
  assert.ok(!('launchAtLogin' in world.bridge.saved.general), 'no se manda lo que no se puede cambiar');
});

t.check('iniciar con Windows: el HTML tiene el bloque Sistema con su casilla', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  assert.ok(/<h2>Sistema<\/h2>/.test(html) && /id="launchAtLogin"/.test(html) && /id="launchAtLoginHint"/.test(html));
  assert.ok(!/id="launchAtLogin"[^>]*checked/.test(html), 'sin checked en el HTML');
});

t.check('historial en los ajustes: casilla, dias, tamano, se guarda y el HTML explica que no sale del equipo', async () => {
  const world = loadSettings({ historyBytes: 1536 });
  await settle();
  assert.strictEqual(world.byId.historyEnabled.checked, true, 'activado de serie');
  assert.strictEqual(world.byId.historyDays.value, 60, '60 dias de serie');
  assert.ok(/1[,.]5 KB/.test(world.byId.historySize.textContent), world.byId.historySize.textContent);
  world.byId.historyEnabled.checked = false;
  world.byId.historyDays.value = '30';
  await world.byId.save.listeners.click({});
  await settle();
  assert.deepStrictEqual({ ...world.bridge.saved.general.history }, { enabled: false, days: 30, spark: true });
  world.byId.historyDays.value = '';
  await world.byId.save.listeners.click({});
  await settle();
  assert.strictEqual(world.bridge.saved.general.history.days, null, 'vacio = no cambiar');
  const dado = loadSettings({ general: { history: { enabled: false, days: 14 } } });
  await settle();
  assert.strictEqual(dado.byId.historyEnabled.checked, false);
  assert.strictEqual(dado.byId.historyDays.value, 14);
  assert.ok(/sin datos|0 B/i.test(dado.byId.historySize.textContent), dado.byId.historySize.textContent);
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  assert.ok(/Historial/.test(html) && /Guardar el historial de consumo en este equipo/.test(html), 'la casilla');
  assert.ok(/Se guarda solo en tu equipo; no se envía a ningún sitio\./.test(html), 'la frase de privacidad');
  for (const id of ['historyEnabled', 'historySpark', 'historyDays', 'historySize', 'historyClear', 'historyClearConfirm', 'historyClearCancel']) {
    assert.ok(new RegExp(`id="${id}"`).test(html), id);
  }
  assert.ok(/id="historyDays"[^>]*min="7"[^>]*max="365"/.test(html), 'dias entre 7 y 365');
  assert.ok(!/innerHTML/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.js'), 'utf8')), 'sin innerHTML');
});

t.check('atajo global en los ajustes: apagado de serie, campo con el valor por defecto, se guarda y pinta el estado real', async () => {
  const world = loadSettings({ saveResult: { ok: true, accounts: [], shortcut: { ok: false, reason: 'ocupado', message: 'Ese atajo está ocupado por otra aplicación' } } });
  await settle();
  assert.strictEqual(world.byId.shortcutEnabled.checked, false, 'desactivado de serie');
  assert.strictEqual(world.byId.shortcutAccelerator.value, 'CommandOrControl+Alt+U');
  world.byId.shortcutEnabled.checked = true;
  world.byId.shortcutAccelerator.value = ' Ctrl+Alt+K ';
  await world.byId.save.listeners.click({});
  await settle();
  assert.deepStrictEqual({ ...world.bridge.saved.general.shortcut }, { enabled: true, accelerator: 'Ctrl+Alt+K' });
  assert.strictEqual(world.byId.shortcutStatus.textContent, 'Ese atajo está ocupado por otra aplicación');
  const ok = loadSettings({ saveResult: { ok: true, accounts: [], shortcut: { ok: true, reason: 'registrado', message: 'Registrado' } } });
  await settle();
  await ok.byId.save.listeners.click({});
  await settle();
  assert.strictEqual(ok.byId.shortcutStatus.textContent, 'Registrado');
  const dado = loadSettings({ general: { shortcut: { enabled: true, accelerator: 'Alt+Space' } }, shortcutStatus: { ok: false, reason: 'formato', message: 'Formato no válido' } });
  await settle();
  assert.strictEqual(dado.byId.shortcutEnabled.checked, true);
  assert.strictEqual(dado.byId.shortcutAccelerator.value, 'Alt+Space');
  assert.strictEqual(dado.byId.shortcutStatus.textContent, 'Formato no válido', 'el estado del registro al abrir');
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  assert.ok(/Atajo/.test(html) && /Atajo global para abrir el panel/.test(html), 'la casilla');
  for (const id of ['shortcutEnabled', 'shortcutAccelerator', 'shortcutStatus']) assert.ok(new RegExp(`id="${id}"`).test(html), id);
  assert.ok(!/id="shortcutEnabled"[^>]*checked/.test(html), 'sin checked en el HTML');
  assert.ok(/Wayland/.test(html), 'nota de Linux');
});

t.check('«Borrar historial» pide confirmacion en la propia ventana y solo entonces borra', async () => {
  const world = loadSettings({ historyBytes: 4096 });
  await settle();
  const { historyClear: clear, historyClearConfirm: confirm, historyClearCancel: cancel } = world.byId;
  assert.strictEqual(confirm.hidden, true, 'la confirmacion no se ve de entrada');
  assert.strictEqual(cancel.hidden, true);
  await clear.listeners.click({});
  assert.strictEqual(world.bridge.historyCleared, 0, 'un clic no borra');
  assert.strictEqual(confirm.hidden, false, 'sale la confirmacion');
  assert.strictEqual(clear.hidden, true, 'y el boton de borrar se esconde');
  await cancel.listeners.click({});
  assert.strictEqual(world.bridge.historyCleared, 0, 'cancelar no borra');
  assert.strictEqual(confirm.hidden, true);
  assert.strictEqual(clear.hidden, false);
  await clear.listeners.click({});
  await confirm.listeners.click({});
  await settle();
  assert.strictEqual(world.bridge.historyCleared, 1, 'confirmar borra una vez');
  assert.strictEqual(confirm.hidden, true);
  assert.strictEqual(clear.hidden, false);
  assert.ok(/0 B|sin datos/i.test(world.byId.historySize.textContent), world.byId.historySize.textContent);
  assert.ok(/borrado/i.test(world.byId.status.textContent), world.byId.status.textContent);
});

t.check('un campo vacio se manda como vacio (null), no como 0', async () => {
  const world = loadSettings();
  await settle();
  world.byId.refresh.value = '';
  await world.byId.save.listeners.click({});
  await settle();
  assert.strictEqual(world.bridge.saved.general.refreshSeconds, null);
});

t.check('"Buscar ahora" pide la busqueda con el canal elegido en el desplegable', async () => {
  const world = loadSettings({ general: { updateChannel: 'stable' } });
  await settle();
  world.byId.updateChannel.value = 'beta';
  await world.byId.checkNow.listeners.click({});
  await settle();
  assert.deepStrictEqual(world.bridge.checked, [['beta']]);
});

t.check('el HTML del bloque General: modelo clic/chincheta, sin cierre diferido y debug que tambien comprueba', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  assert.ok(!html.includes('showOnHover'), 'la casilla desaparece de la ventana');
  assert.ok(!html.includes('id="hoverMode"'), 'el desplegable del raton desaparece');
  assert.ok(!html.includes('id="hoverDelay"'), 'el ajuste del cierre diferido desaparece');
  assert.ok(!/Cerrar la tarjeta tras|cierre autom/i.test(html), 'ni su etiqueta ni su explicacion');
  assert.ok(/tooltip/i.test(html), 'se explica el tooltip del sistema');
  assert.ok(/clic en el icono/i.test(html) && /siempre encima/i.test(html), 'clic abre/cierra; chincheta = siempre encima');
  assert.ok(/se oculta solo a los 10 s/i.test(html), 'sin chincheta se oculta a los 10 s');
  assert.ok(!/no se cierra solo/i.test(html), 'ya no dice que nunca se cierra solo');
  assert.ok(/Actualizar cada/.test(html), 'sigue el ajuste de refresco');
  assert.ok(/Modo debug[^<]*actualizaciones al abrir el panel/.test(html), 'debug dice que comprueba actualizaciones al abrir');
});

t.section('ventana de configuracion (zona de actualizaciones):');

t.check('sin actualizacion no sale el boton de instalar', async () => {
  const world = loadSettings({ update: { phase: 'idle', version: '', percent: 0, error: '' } });
  await settle();
  assert.strictEqual(world.byId.applyUpdate.hidden, true, 'sin nada que instalar no hay boton');
  assert.strictEqual(world.byId.updateStatus.textContent, '', 'ni texto de estado');
});

t.check('con la actualizacion lista el boton sale y se puede pulsar', async () => {
  const world = loadSettings({ update: { phase: 'ready', version: '1.2.3', percent: 100, error: '' } });
  await settle();
  assert.strictEqual(world.byId.applyUpdate.hidden, false, 'el boton sale');
  assert.strictEqual(world.byId.applyUpdate.disabled, false, 'y se puede pulsar');
  assert.strictEqual(world.byId.applyUpdate.textContent, 'Instalar ahora y reiniciar');
});

t.check('mientras se descarga el boton sale pero desactivado, con el progreso', async () => {
  const world = loadSettings({ update: { phase: 'downloading', version: '1.2.3', percent: 42, error: '' } });
  await settle();
  assert.strictEqual(world.byId.applyUpdate.hidden, false);
  assert.strictEqual(world.byId.applyUpdate.disabled, true, 'no se puede pulsar todavia');
  assert.ok(/42/.test(world.byId.applyUpdate.textContent), world.byId.applyUpdate.textContent);
});

t.check('hay una version disponible pero sin descargar: sin boton y con el texto', async () => {
  const world = loadSettings({ update: { phase: 'available', version: '1.2.3', percent: 0, error: '' } });
  await settle();
  assert.strictEqual(world.byId.applyUpdate.hidden, true, 'sin descargar no hay boton de instalar');
  assert.ok(/1\.2\.3/.test(world.byId.updateStatus.textContent), world.byId.updateStatus.textContent);
});

t.check('si la preparacion falla, se dice por que y no hay boton', async () => {
  const world = loadSettings({ update: { phase: 'error', version: '1.2.3', percent: 0, error: 'sin red' } });
  await settle();
  assert.strictEqual(world.byId.applyUpdate.hidden, true);
  assert.ok(/sin red/.test(world.byId.updateStatus.textContent), world.byId.updateStatus.textContent);
});

t.check('la funcion pura de la zona de actualizaciones', () => {
  const world = loadSettings();
  const zona = world.context.zonaActualizacion;
  assert.strictEqual(typeof zona, 'function', 'la funcion pura existe en el renderer');
  // Sin estado: nada.
  const idle = zona({ phase: 'idle' });
  assert.strictEqual(idle.visible, false);
  assert.strictEqual(idle.disabled, true);
  assert.strictEqual(idle.texto, '');
  assert.strictEqual(idle.estado, '');
  // Lista: el boton, activo.
  const lista = zona({ phase: 'ready', version: '1.2.3', percent: 100 });
  assert.strictEqual(lista.visible, true);
  assert.strictEqual(lista.disabled, false);
  assert.strictEqual(lista.texto, 'Instalar ahora y reiniciar');
  assert.ok(/1\.2\.3/.test(lista.estado), lista.estado);
  // Descargando: el boton, desactivado y con el progreso.
  const bajando = zona({ phase: 'downloading', version: '1.2.3', percent: 42 });
  assert.strictEqual(bajando.visible, true);
  assert.strictEqual(bajando.disabled, true);
  assert.ok(/42/.test(bajando.texto), bajando.texto);
  // Disponible: sin boton, con el texto de la version.
  const disponible = zona({ phase: 'available', version: '1.2.3' });
  assert.strictEqual(disponible.visible, false);
  assert.ok(/1\.2\.3/.test(disponible.estado), disponible.estado);
  // Error: sin boton, con el motivo.
  const error = zona({ phase: 'error', version: '1.2.3', error: 'sin red' });
  assert.strictEqual(error.visible, false);
  assert.ok(/sin red/.test(error.estado), error.estado);
  // Un estado raro no rompe nada.
  const raro = zona(null);
  assert.strictEqual(raro.visible, false);
  assert.strictEqual(raro.texto, '');
});

t.check('bajada de version por cambio de canal: lo dice claro y avisa de los ajustes nuevos', () => {
  const zona = loadSettings().context.zonaActualizacion;
  const lista = zona({ phase: 'ready', version: '1.1.0', percent: 100, downgrade: true, channel: 'stable' });
  assert.strictEqual(lista.visible, true);
  assert.strictEqual(lista.disabled, false);
  assert.strictEqual(lista.texto, 'Bajar ahora y reiniciar');
  assert.ok(lista.estado.includes('Bajar a v1.1.0 (la última del canal Estable)'), lista.estado);
  assert.ok(/no entender los ajustes nuevos/.test(lista.estado), lista.estado);
  assert.ok(/se conserva/.test(lista.estado), lista.estado);
  const bajando = zona({ phase: 'downloading', version: '1.1.0', percent: 30, downgrade: true, channel: 'stable' });
  assert.ok(bajando.estado.includes('Bajar a v1.1.0 (la última del canal Estable)'), bajando.estado);
  const pendiente = zona({ phase: 'available', version: '1.1.0', downgrade: true, channel: 'stable' });
  assert.ok(pendiente.estado.includes('Bajar a v1.1.0 (la última del canal Estable)'), pendiente.estado);
  // Sin bajada (p. ej. a beta desde una estable) se queda el texto de siempre, con el canal.
  const subida = zona({ phase: 'ready', version: '1.2.0-beta.0003', percent: 100, channel: 'beta' });
  assert.strictEqual(subida.texto, 'Instalar ahora y reiniciar');
  assert.ok(/1\.2\.0-beta\.0003/.test(subida.estado) && /canal Beta/.test(subida.estado), subida.estado);
});
t.check('mensajes al guardar un cambio de canal: bajada, ya tienes la ultima, sin binario, error', () => {
  const msg = loadSettings().context.mensajeCambioCanal;
  assert.strictEqual(msg(undefined), null, 'sin cambio de canal no hay mensaje');
  const bajada = msg({ available: true, downgrade: true, channel: 'stable', latest: { version: '1.1.0' } });
  assert.ok(/v1\.1\.0.*canal Estable.*más antigua/.test(bajada.texto), bajada.texto);
  assert.ok(/Descargando v1\.2\.0-beta\.0003.*canal Beta/.test(msg({ available: true, downgrade: false, channel: 'beta', latest: { version: '1.2.0-beta.0003' } }).texto));
  assert.strictEqual(msg({ available: false, upToDate: true, channel: 'stable' }).texto, 'Ya tienes la última del canal Estable.');
  const sin = msg({ available: false, noBinary: true, channel: 'stable' });
  assert.ok(/ninguna versión con instalador/.test(sin.texto) && sin.error === false, sin.texto);
  assert.strictEqual(msg({ available: false, channel: 'stable', error: 'sin red' }).error, true);
  // Una version que no se puede verificar no se ofrece: se dice por que, como error.
  const motivo = 'la estable publicada (1.0.0) no lleva manifiesto firmado: no se puede instalar de forma segura; hace falta una estable firmada';
  const noVerif = msg({ available: false, unverifiable: true, channel: 'stable', reason: motivo });
  assert.strictEqual(noVerif.error, true);
  assert.ok(noVerif.texto.includes(motivo), noVerif.texto);
});
t.check('si el binario no se puede actualizar solo, el boton sale pero deshabilitado', async () => {
  const world = loadSettings({
    update: { phase: 'ready', version: '1.2.3', percent: 100, error: '' },
    autoUpdate: { ok: false, reason: 'portable' },
  });
  await settle();
  assert.strictEqual(world.byId.applyUpdate.hidden, false, 'hay algo listo: sale');
  assert.strictEqual(world.byId.applyUpdate.disabled, true, 'pero no se puede instalar');
  assert.ok(/no se puede actualizar solo/.test(world.byId.applyUpdate.title), world.byId.applyUpdate.title);
});

/* --------------------------------------------------- orden de las cuentas */

t.section('orden de las cuentas (tarjeta y ventana de configuracion):');

const names = (world) => findAll(world.byId.rows, '.name').map((n) => n.textContent.replace(/ ↗$/, ''));
const prov = (id, label, provider, extra = {}) => ({
  id, label, provider, color: '#fff', url: '', status: 'ok', summary: '', primary: '10%', tone: 'ok', metrics: [], ...extra,
});

t.check('la tarjeta pinta las filas en el orden recibido: ni por proveedor ni alfabetico', () => {
  const world = loadCard();
  world.render(basePayload([
    prov('z', 'Zeta', 'minimax'),
    prov('a', 'Alfa', 'claude'),
    prov('m', 'Medio', 'minimax'),
    prov('b', 'Beta', 'deepseek', { status: 'pending' }),
  ]));
  assert.deepStrictEqual(names(world), ['Zeta', 'Alfa', 'Medio', 'Beta']);
});

t.check('reordenar: la tarjeta sigue el orden nuevo, tambien al abrirse con la base vieja (sin mezclar datos entre cuentas)', () => {
  const world = loadCard();
  const t0 = Date.now() - 600000;
  const viejo = basePayload([
    prov('a', 'A', 'claude', { primary: '11%' }),
    prov('b', 'B', 'claude', { primary: '22%' }),
    prov('c', 'C', 'minimax', { primary: '33%' }),
  ], { updatedAt: t0 });
  world.render(viejo);
  world.hidden(); // lo que se veia pasa a ser la base (con el orden ANTIGUO)
  world.render(basePayload([
    prov('c', 'C', 'minimax', { primary: '34%' }),
    prov('a', 'A', 'claude', { primary: '12%' }),
    prov('b', 'B', 'claude', { primary: '23%' }),
  ], { updatedAt: t0 + 300000 }));
  world.shown();
  assert.deepStrictEqual(names(world), ['C', 'A', 'B'], 'al abrir ya sale en el orden nuevo');
  // Cada fila lleva el dato de SU cuenta (la clave es el id, no la posicion).
  const values = findAll(world.byId.rows, '.value').map((v) => v.textContent);
  assert.deepStrictEqual(values, ['33%', '11%', '22%'], 'datos viejos de cada cuenta, en el sitio nuevo');
  world.advance(1500);
  world.flushFrames();
  assert.deepStrictEqual(names(world), ['C', 'A', 'B']);
});

const CATALOG = [
  { id: 'minimax', label: 'Minimax', color: '#f00', url: 'https://m', keysUrl: null, credential: { field: 'apiKey', label: 'k', placeholder: '', hint: '' } },
  { id: 'claude', label: 'Claude', color: '#0f0', url: 'https://c', keysUrl: null, credential: { field: 'apiKey', label: 'k', placeholder: '', hint: '' } },
];
const ACCOUNTS = [
  { id: 'a1', provider: 'minimax', label: 'Uno', enabled: true, credentials: { apiKey: 'k1' } },
  { id: 'a2', provider: 'claude', label: 'Dos', enabled: false, credentials: { apiKey: 'k2' } },
  { id: 'a3', provider: 'minimax', label: 'Tres', enabled: true, credentials: { apiKey: 'k3' } },
];
const rowIds = (world) => world.byId.accounts.querySelectorAll('.account').map((r) => r._data.id);
const btn = (world, index, which) => world.byId.accounts.querySelectorAll('.account')[index].querySelector(`.${which}`);

t.check('la funcion pura moveItem mueve uno y respeta los limites', () => {
  const { context } = loadSettings();
  const move = context.moveItem;
  assert.strictEqual(typeof move, 'function');
  assert.deepStrictEqual(Array.from(move(['a', 'b', 'c'], 1, -1)), ['b', 'a', 'c']);
  assert.deepStrictEqual(Array.from(move(['a', 'b', 'c'], 1, 1)), ['a', 'c', 'b']);
  assert.deepStrictEqual(Array.from(move(['a', 'b', 'c'], 0, -1)), ['a', 'b', 'c'], 'el primero no sube');
  assert.deepStrictEqual(Array.from(move(['a', 'b', 'c'], 2, 1)), ['a', 'b', 'c'], 'el ultimo no baja');
  assert.deepStrictEqual(Array.from(move(['a', 'b', 'c'], 5, -1)), ['a', 'b', 'c'], 'un indice raro no rompe nada');
  const original = ['a', 'b'];
  move(original, 0, 1);
  assert.deepStrictEqual(original, ['a', 'b'], 'no toca la lista original');
});

t.check('cada cuenta tiene ▲ ▼ accesibles; el primero no sube y el ultimo no baja', async () => {
  const world = loadSettings({ catalog: CATALOG, accounts: ACCOUNTS });
  await settle();
  assert.deepStrictEqual(rowIds(world), ['a1', 'a2', 'a3']);
  for (let i = 0; i < 3; i += 1) {
    assert.ok(btn(world, i, 'up'), `la fila ${i} tiene boton subir`);
    assert.ok(btn(world, i, 'down'), `la fila ${i} tiene boton bajar`);
    assert.ok(/subir/i.test(btn(world, i, 'up').getAttribute('aria-label')), 'aria-label de subir');
    assert.ok(/bajar/i.test(btn(world, i, 'down').getAttribute('aria-label')), 'aria-label de bajar');
    assert.strictEqual(btn(world, i, 'up').type, 'button');
  }
  assert.strictEqual(btn(world, 0, 'up').disabled, true);
  assert.strictEqual(btn(world, 0, 'down').disabled, false);
  assert.strictEqual(btn(world, 1, 'up').disabled, false);
  assert.strictEqual(btn(world, 1, 'down').disabled, false);
  assert.strictEqual(btn(world, 2, 'down').disabled, true);
});

t.check('pulsar ▼/▲ mueve la fila, actualiza los extremos y NO guarda hasta pulsar Guardar', async () => {
  const world = loadSettings({ catalog: CATALOG, accounts: ACCOUNTS });
  await settle();
  btn(world, 0, 'down').listeners.click({});
  assert.deepStrictEqual(rowIds(world), ['a2', 'a1', 'a3']);
  assert.strictEqual(btn(world, 0, 'up').disabled, true, 'la nueva primera no sube');
  assert.strictEqual(btn(world, 1, 'up').disabled, false);
  btn(world, 2, 'up').listeners.click({});
  assert.deepStrictEqual(rowIds(world), ['a2', 'a3', 'a1']);
  assert.strictEqual(btn(world, 2, 'down').disabled, true, 'la nueva ultima no baja');
  assert.strictEqual(world.bridge.saved, null, 'mover no guarda');
  await world.byId.save.listeners.click({});
  await settle();
  const enviado = JSON.parse(JSON.stringify(world.bridge.saved.accounts));
  assert.deepStrictEqual(enviado.map((a) => a.id), ['a2', 'a3', 'a1'], 'el orden viaja en el payload');
  assert.deepStrictEqual(
    enviado.map((a) => [a.label, a.enabled, a.credentials.apiKey]),
    [['Dos', false, 'k2'], ['Tres', true, 'k3'], ['Uno', true, 'k1']],
    'lo editado va con su cuenta'
  );
});

t.check('Cancelar no guarda nada (el orden se descarta)', async () => {
  const world = loadSettings({ catalog: CATALOG, accounts: ACCOUNTS });
  await settle();
  btn(world, 0, 'down').listeners.click({});
  world.byId.cancel.listeners.click({});
  assert.strictEqual(world.bridge.closed, 1);
  assert.strictEqual(world.bridge.saved, null);
});

t.check('una cuenta nueva se añade al final y el que era ultimo ya puede bajar; borrar actualiza los extremos', async () => {
  const world = loadSettings({ catalog: CATALOG, accounts: ACCOUNTS });
  await settle();
  world.byId.add.listeners.click({});
  const ids = rowIds(world);
  assert.strictEqual(ids.length, 4);
  assert.strictEqual(ids[3].startsWith('new-'), true);
  assert.strictEqual(btn(world, 2, 'down').disabled, false, 'a3 ya no es el ultimo');
  assert.strictEqual(btn(world, 3, 'down').disabled, true);
  // Borrar la ultima devuelve el extremo.
  world.byId.accounts.querySelectorAll('.account')[3].querySelector('.del').listeners.click({});
  assert.strictEqual(btn(world, 2, 'down').disabled, true);
});

/* ----------------------------------- ventana del tooltip por cuenta */

t.section('ventana del tooltip por cuenta (ventana de configuracion):');

const CAT2 = [
  { ...CATALOG[0], tooltipWindows: true },
  { id: 'deepseek', label: 'DeepSeek', color: '#00f', url: 'https://d', keysUrl: null, tooltipWindows: false, credential: { field: 'apiKey', label: 'k', placeholder: '', hint: '' } },
];
const ACC2 = [
  { id: 'm1', provider: 'minimax', label: 'MM', enabled: true, credentials: { apiKey: 'k' }, tooltipWindow: 'weekly' },
  { id: 'd1', provider: 'deepseek', label: 'DS', enabled: true, credentials: { apiKey: 'k' }, tooltipWindow: 'auto' },
  { id: 'm2', provider: 'minimax', label: 'MM2', enabled: true, credentials: { apiKey: 'k' } },
];
const tipRow = (world, i) => world.byId.accounts.querySelectorAll('.account')[i].querySelector('.tip-row');
const tipSel = (world, i) => world.byId.accounts.querySelectorAll('.account')[i].querySelector('.tipwin');

t.check('el selector «Tooltip» solo sale en cuentas cuyo proveedor tiene ventanas de 5 h y semanal', async () => {
  const world = loadSettings({ catalog: CAT2, accounts: ACC2 });
  await settle();
  assert.strictEqual(tipRow(world, 0).hidden, false);
  assert.strictEqual(tipRow(world, 1).hidden, true, 'DeepSeek (saldo) no lo tiene');
  assert.strictEqual(tipRow(world, 2).hidden, false);
  assert.strictEqual(tipSel(world, 0).value, 'weekly', 'muestra lo guardado');
  assert.strictEqual(tipSel(world, 2).value, 'auto', 'sin clave guardada = Automatico');
  assert.ok(tipSel(world, 0).getAttribute('aria-label'), 'es accesible');
  const opciones = tipSel(world, 0).children.map((o) => [o.value, o.textContent]);
  assert.deepStrictEqual(opciones, [['auto', 'Automático'], ['5h', '5 h'], ['weekly', 'Semanal'], ['both', 'Ambos']]);
});

t.check('el valor elegido viaja al guardar, con su cuenta (tambien tras reordenar)', async () => {
  const world = loadSettings({ catalog: CAT2, accounts: ACC2 });
  await settle();
  tipSel(world, 2).value = 'both';
  tipSel(world, 2).listeners.change({});
  btn(world, 2, 'up').listeners.click({});
  await world.byId.save.listeners.click({});
  await settle();
  const enviado = JSON.parse(JSON.stringify(world.bridge.saved.accounts));
  assert.deepStrictEqual(enviado.map((a) => [a.id, a.tooltipWindow]), [['m1', 'weekly'], ['m2', 'both'], ['d1', 'auto']]);
});

t.check('cambiar de proveedor muestra u oculta el selector', async () => {
  const world = loadSettings({ catalog: CAT2, accounts: ACC2 });
  await settle();
  const sel = world.byId.accounts.querySelectorAll('.account')[0].querySelector('.prov');
  sel.value = 'deepseek';
  sel.listeners.change({});
  assert.strictEqual(tipRow(world, 0).hidden, true);
  sel.value = 'minimax';
  sel.listeners.change({});
  assert.strictEqual(tipRow(world, 0).hidden, false);
});

/* ------------------------------------- cuenta atras de la cabecera */

t.section('cabecera: cuenta atras hasta la siguiente actualizacion:');

t.check('formatCountdown: "en 25 s" / "en 1 min 05 s", redondeo hacia arriba y nunca negativos', () => {
  const { formatCountdown } = require('../src/renderer/rate.js');
  assert.strictEqual(formatCountdown(25000), 'en 25 s');
  assert.strictEqual(formatCountdown(24001), 'en 25 s');
  assert.strictEqual(formatCountdown(59000), 'en 59 s');
  assert.strictEqual(formatCountdown(60000), 'en 1 min 00 s');
  assert.strictEqual(formatCountdown(105000), 'en 1 min 45 s');
  assert.strictEqual(formatCountdown(65000), 'en 1 min 05 s');
  assert.strictEqual(formatCountdown(0), 'en 0 s');
  assert.strictEqual(formatCountdown(-5000), 'en 0 s');
  assert.strictEqual(formatCountdown(NaN), '');
});

/** Panel abierto con reloj virtual y un estado cuyo siguiente refresco es en `inMs`. */
function openPanel({ inMs = 105000, age = 15000, ...extra } = {}) {
  const world = loadCard({ clock: true });
  const state = (more = {}) =>
    basePayload([], { updatedAt: world.now() - age, nextRefreshAt: world.now() + inMs, refreshEverySeconds: 120, ...more });
  world.shown();
  world.render(state(extra));
  return { world, state, header: world.byId.updated };
}

t.check('cuenta atras cada segundo, con la antiguedad en el title', () => {
  const { world, header } = openPanel();
  assert.strictEqual(header.textContent, 'en 1 min 45 s');
  assert.strictEqual(header.title, 'Actualizado hace 15 s');
  world.advance(1000);
  assert.strictEqual(header.textContent, 'en 1 min 44 s');
  world.advance(79000);
  assert.strictEqual(header.textContent, 'en 25 s');
  assert.strictEqual(header.title, 'Actualizado hace 2 min');
  world.advance(60000);
  assert.strictEqual(header.textContent, 'en 0 s', 'sin respuesta: ni negativos ni otra cosa');
});

t.check('mientras refresca: "actualizando…"; despues, la cuenta del nuevo siguiente refresco', () => {
  const { world, state, header } = openPanel();
  world.render(state({ refreshing: true }));
  assert.strictEqual(header.textContent, 'actualizando…');
  world.advance(3000);
  assert.strictEqual(header.textContent, 'actualizando…');
  assert.strictEqual(header.title, 'Actualizado hace 18 s');
  world.render(state({ updatedAt: world.now(), nextRefreshAt: world.now() + 30000 }));
  assert.strictEqual(header.textContent, 'en 30 s');
  world.advance(1000);
  assert.strictEqual(header.textContent, 'en 29 s');
});

t.check('con el panel oculto no queda ningun temporizador; al reabrir vuelve la cuenta', () => {
  const { world, state, header } = openPanel();
  assert.strictEqual(world.pendingTimers(), 1);
  world.render(state());
  world.render(state());
  assert.strictEqual(world.pendingTimers(), 1, 'un solo temporizador, no uno por estado');
  world.hidden();
  assert.strictEqual(world.pendingTimers(), 0);
  world.render(state());
  assert.strictEqual(world.pendingTimers(), 0, 'un estado con el panel oculto no arranca nada');
  world.advance(5000);
  world.shown();
  world.render(state({ nextRefreshAt: world.now() + 40000 }));
  world.advance(2000);
  assert.strictEqual(header.textContent, 'en 38 s');
});

t.check('la carga inicial (panel aun sin abrir) no deja temporizadores', () => {
  const world = loadCard({ clock: true });
  world.render(basePayload([], { updatedAt: world.now(), nextRefreshAt: world.now() + 30000 }));
  assert.strictEqual(world.pendingTimers(), 0);
});

t.check('refresco fallido o datos obsoletos: la antiguedad se sigue viendo, marcada', () => {
  const failed = openPanel({ refreshFailed: true, age: 120000, inMs: 25000 });
  assert.strictEqual(failed.header.textContent, 'hace 2 min · en 25 s');
  assert.ok(failed.header.classList.contains('stale'));
  assert.strictEqual(failed.header.title, 'Actualizado hace 2 min · el último intento falló');
  const old = openPanel({ age: 7 * 60000, inMs: 25000 });
  assert.strictEqual(old.header.textContent, 'hace 7 min · en 25 s');
  assert.ok(old.header.classList.contains('stale'));
  const none = openPanel({ updatedAt: 0, inMs: 25000 });
  assert.strictEqual(none.header.textContent, 'sin datos · en 25 s');
  assert.strictEqual(none.header.title, 'Sin datos');
  none.world.render(none.state({ updatedAt: none.world.now() }));
  assert.strictEqual(none.header.textContent, 'en 25 s');
  assert.ok(!none.header.classList.contains('stale'));
});

/* ------------------------------------------------ accesibilidad (aria) */

t.section('accesibilidad de la tarjeta (aria):');

const cssText = () => fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.css'), 'utf8');
const ariaProvider = (extra = {}) => ({
  id: 'claude',
  label: 'Claude · Personal',
  status: 'ok',
  tone: 'ok',
  primary: '',
  metrics: [
    { label: 'ventana 5 h', value: '42% usado', remaining: 'queda 58%', pct: 0.42, tone: 'ok' },
    { label: 'saldo', value: '$33.64', pct: 0.16, tone: 'ok', kind: 'balance' },
    { label: 'tokens', value: '2.4 M', pct: null, tone: 'neutral' },
  ],
  ...extra,
});

t.check('cada barra es un progressbar con rango 0-100, valor y nombre accesible', () => {
  const world = loadCard();
  world.render(basePayload([ariaProvider()]));
  const metrics = metricsOf(findAll(world.byId.rows, '.row')[0]);
  const bar = metrics[0].querySelector('.bar');
  assert.strictEqual(bar.getAttribute('role'), 'progressbar');
  assert.strictEqual(bar.getAttribute('aria-valuemin'), '0');
  assert.strictEqual(bar.getAttribute('aria-valuemax'), '100');
  assert.strictEqual(bar.getAttribute('aria-valuenow'), '42', 'el % usado ya redondeado');
  assert.strictEqual(bar.getAttribute('aria-label'), 'Claude · Personal · ventana 5 h');
  assert.strictEqual(bar.getAttribute('aria-valuetext'), '42 % usado · queda 58%');
  // El valor accesible es el FINAL aunque la barra se anime desde otro.
  const saldo = metrics[1].querySelector('.bar');
  assert.strictEqual(saldo.getAttribute('role'), 'progressbar');
  assert.strictEqual(saldo.getAttribute('aria-valuenow'), '16');
  assert.strictEqual(saldo.getAttribute('aria-valuetext'), 'saldo: 16 % del total puesto');
});

t.check('el valor accesible es el final aunque la barra se anime desde otro', () => {
  const world = loadCard();
  const t0 = 1700000000000;
  const datos = (p) => [ariaProvider({ metrics: [{ label: 'ventana 5 h', value: `${p * 100}% usado`, pct: p, tone: 'ok' }] })];
  world.render(basePayload(datos(0.2), { updatedAt: t0 }));
  world.render(basePayload(datos(0.25), { updatedAt: t0 + 120000 }));
  const bar = metricsOf(findAll(world.byId.rows, '.row')[0])[0].querySelector('.bar');
  assert.strictEqual(bar.children[0].style.width, '20%', 'la barra visible aun esta en el valor viejo');
  assert.strictEqual(bar.getAttribute('aria-valuenow'), '25', 'pero el lector ya lee el nuevo');
});

t.check('una metrica sin porcentaje no lleva barra ni valuenow; su valor sigue en el texto', () => {
  const world = loadCard();
  world.render(basePayload([ariaProvider()]));
  const tokens = metricsOf(findAll(world.byId.rows, '.row')[0])[2];
  assert.strictEqual(tokens.querySelector('.bar'), null);
  assert.strictEqual(tokens.querySelector('.metric-value').textContent, '2.4 M');
  assert.strictEqual(tokens.querySelectorAll('[aria-valuenow]').length, 0);
  // Un pct que no es un numero (NaN) tampoco inventa un valuenow.
  const raro = loadCard();
  raro.render(basePayload([ariaProvider({ metrics: [{ label: 'x', value: '?', pct: NaN, tone: 'ok' }] })]));
  const bar = metricsOf(findAll(raro.byId.rows, '.row')[0])[0].querySelector('.bar');
  if (bar) assert.strictEqual(bar.getAttribute('aria-valuenow'), null, 'sin numero no hay valuenow');
});

t.check('el estado del punto no es la unica señal: el punto se oculta al lector y hay texto de estado', () => {
  const world = loadCard();
  world.render(
    basePayload([
      ariaProvider({ tone: 'critical' }),
      { id: 'b', label: 'B', status: 'error', primary: 'error', metrics: [], error: 'HTTP 500' },
    ])
  );
  const rows = findAll(world.byId.rows, '.row');
  const dot = rows[0].querySelector('.dot');
  assert.strictEqual(dot.getAttribute('aria-hidden'), 'true', 'el punto es decorativo');
  assert.strictEqual(rows[0].querySelector('.sr-only').textContent, 'Estado: crítico');
  assert.strictEqual(rows[1].querySelector('.sr-only').textContent, 'Estado: crítico');
  const ok = loadCard();
  ok.render(basePayload([ariaProvider()]));
  assert.strictEqual(findAll(ok.byId.rows, '.row')[0].querySelector('.sr-only').textContent, 'Estado: correcto');
});

t.check('el pie lleva una region aria-live="polite" que solo cambia cuando cambia el texto', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.html'), 'utf8');
  const footer = html.match(/<footer class="foot">([\s\S]*?)<\/footer>/)[1];
  assert.ok(/id="status"[^>]*aria-live="polite"/.test(footer), 'region viva en el pie');
  assert.ok(/id="hint"[^>]*aria-live="polite"/.test(footer), 'la pista (fijado / se oculta) tambien');

  const world = loadCard();
  const writes = [];
  const status = world.byId.status;
  let text = '';
  Object.defineProperty(status, 'textContent', {
    get: () => text,
    set: (v) => {
      text = String(v);
      writes.push(text);
    },
  });
  world.render(basePayload([]));
  assert.strictEqual(text, 'Datos al día');
  const after = writes.length;
  // Los refrescos de 30 s y la cuenta atras no vuelven a escribir el mismo texto.
  world.render(basePayload([], { updatedAt: Date.now() - 1000 }));
  world.render(basePayload([], { refreshing: true }));
  world.render(basePayload([]));
  assert.strictEqual(writes.length, after, 'mismo estado: no se reescribe, el lector no habla');
  world.render(basePayload([], { refreshFailed: true }));
  assert.strictEqual(text, 'Datos obsoletos: el último intento falló');
  world.render(basePayload([], { updatedAt: 0 }));
  assert.strictEqual(text, 'Sin datos');
  // El texto que cambia cada segundo (cuenta atras) NO esta en la region viva.
  assert.notStrictEqual(world.byId.updated.getAttribute('aria-live'), 'polite');
});

t.check('la pista del pie solo se reescribe si cambia', () => {
  const world = loadCard();
  const hint = world.byId.hint;
  let writes = 0;
  let text = '';
  Object.defineProperty(hint, 'textContent', {
    get: () => text,
    set: (v) => {
      text = String(v);
      writes += 1;
    },
  });
  world.render(basePayload([]));
  world.render(basePayload([]));
  world.render(basePayload([], { refreshing: true }));
  assert.strictEqual(writes, 1);
  world.render(basePayload([], { pinned: true }));
  assert.strictEqual(writes, 2);
});

t.check('los botones del pie conservan su nombre accesible y su estado', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.html'), 'utf8');
  for (const id of ['refresh', 'releases', 'pin', 'gear']) {
    assert.ok(new RegExp(`id="${id}"[^>]*aria-label="[^"]+"`).test(html), `${id} lleva aria-label`);
  }
  const world = loadCard();
  world.render(basePayload([], { pinned: true, fastRefresh: true }));
  assert.strictEqual(world.byId.pin.getAttribute('aria-pressed'), 'true');
  assert.strictEqual(world.byId.refresh.getAttribute('aria-pressed'), 'true');
});

t.check('el CSS: foco visible por teclado en los botones y texto solo para lectores', () => {
  const css = cssText();
  assert.ok(/:focus-visible/.test(css), 'hay :focus-visible');
  for (const sel of ['.gear:focus-visible', '.refresh:focus-visible', '.pin:focus-visible', '.releases:focus-visible', '.name.link:focus-visible', '.update-link:focus-visible']) {
    assert.ok(css.includes(sel), `${sel} tiene contorno`);
  }
  assert.ok(/\.sr-only\s*\{[^}]*position:\s*absolute/.test(css), '.sr-only oculta sin quitar del arbol de accesibilidad');
  assert.ok(!/\.sr-only\s*\{[^}]*display:\s*none/.test(css), 'sin display:none');
});

t.check('el renderer no usa innerHTML', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.js'), 'utf8');
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML/.test(js));
});

/* ------------------------------------- grafica de 24 h (S3b) */

t.section('grafica de 24 h (S3b):');

const conSerie = (spark, tone = 'warning') => [
  ariaProvider({ metrics: [{ label: 'ventana 5 h', value: '42% usado', pct: 0.42, tone, ...(spark ? { spark } : {}) }] }),
];
const sparkDe = (world) => findAll(world.byId.rows, 'svg');

t.check('la ventana con serie lleva un svg con una polyline con los puntos correctos', () => {
  const world = loadCard();
  world.render(basePayload(conSerie([0, 50, 100, 25])));
  const svgs = sparkDe(world);
  assert.strictEqual(svgs.length, 1);
  const svg = svgs[0];
  assert.strictEqual(svg.namespaceURI, 'http://www.w3.org/2000/svg');
  assert.ok(svg.classList.contains('spark') && svg.classList.contains('warning'), 'clase con el tono');
  assert.strictEqual(svg.getAttribute('viewBox'), '0 0 100 14');
  assert.strictEqual(svg.getAttribute('preserveAspectRatio'), 'none');
  const line = svg.querySelector('polyline');
  assert.ok(line, 'hay polyline');
  assert.strictEqual(line.getAttribute('fill'), 'none');
  // x reparte 0..100 entre 4 puntos; y: 0 % abajo (13), 100 % arriba (1).
  assert.strictEqual(line.getAttribute('points'), '0,13 33.33,7 66.67,1 100,10');
});

t.check('la grafica va dentro de su metrica, despues de la barra', () => {
  const world = loadCard();
  world.render(basePayload(conSerie([10, 20, 30])));
  const metric = metricsOf(findAll(world.byId.rows, '.row')[0])[0];
  const kinds = metric.children.map((c) => c.className.split(' ')[0] || c.tagName);
  assert.ok(kinds.indexOf('bar') >= 0 && kinds.indexOf('spark') > kinds.indexOf('bar'), kinds.join(','));
});

t.check('sin serie no hay svg (y con menos de 3 puntos tampoco)', () => {
  const world = loadCard();
  world.render(basePayload(conSerie(null)));
  assert.strictEqual(sparkDe(world).length, 0);
  world.render(basePayload(conSerie([10, 20])));
  assert.strictEqual(sparkDe(world).length, 0);
  world.render(basePayload(conSerie('basura')));
  assert.strictEqual(sparkDe(world).length, 0);
});

t.check('el svg es decorativo: aria-hidden, sin foco ni role', () => {
  const world = loadCard();
  world.render(basePayload(conSerie([10, 20, 30])));
  const svg = sparkDe(world)[0];
  assert.strictEqual(svg.getAttribute('aria-hidden'), 'true');
  assert.strictEqual(svg.getAttribute('focusable'), 'false');
  assert.strictEqual(svg.getAttribute('role'), null);
  // La barra sigue siendo el progressbar con su valor.
  const bar = metricsOf(findAll(world.byId.rows, '.row')[0])[0].querySelector('.bar');
  assert.strictEqual(bar.getAttribute('role'), 'progressbar');
});

t.check('valores fuera de 0-100 o no numericos no rompen los puntos', () => {
  const world = loadCard();
  world.render(basePayload(conSerie([-20, 'x', 150, 50, 50])));
  const pts = sparkDe(world)[0].querySelector('polyline').getAttribute('points');
  assert.ok(!/NaN|undefined/.test(pts), pts);
  assert.strictEqual(pts.split(' ').length, 4, 'se descarta lo no numerico');
});

t.check('la grafica no se anima y respeta prefers-reduced-motion en el CSS', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.css'), 'utf8');
  assert.ok(/\.spark\s*\{[^}]*height:\s*14px/.test(css), '14 px de alto');
  assert.ok(!/\.spark[^{]*\{[^}]*(animation|transition)/.test(css), 'sin animacion en .spark');
  assert.ok(/\.spark polyline\s*\{[^}]*fill:\s*none/.test(css) || /\.spark polyline\s*\{[^}]*stroke/.test(css));
});

t.check('settings: la casilla de la grafica existe y se manda en history.spark', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  assert.ok(/id="historySpark"/.test(html));
  assert.ok(html.includes('Mostrar gráfica de las últimas 24 h en la tarjeta'));
  const js = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.js'), 'utf8');
  assert.ok(/historySpark/.test(js) && /spark:/.test(js));
});

/* ------------------------------------- vista compacta (S10) */

t.section('vista compacta (S10):');

const compactProviders = () => [
  {
    id: 'claude',
    label: 'Claude · Personal',
    url: 'https://claude.ai/settings/usage',
    status: 'ok',
    tone: 'warning',
    primary: '80% usado · ventana 5 h',
    source: 'Claude Code',
    metrics: [
      { label: 'ventana 5 h', window: '5h', value: '80% usado', remaining: 'queda 20%', pct: 0.8, tone: 'warning', reset: '18:30', spark: [10, 40, 80] },
      { label: 'semanal', window: 'weekly', value: '28% usado', remaining: 'queda 72%', pct: 0.28, tone: 'ok', reset: '20/12' },
      { label: 'tokens', window: 'daily', value: '2.4 M', pct: null, kind: 'tokens', tone: 'neutral' },
    ],
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    status: 'ok',
    tone: 'ok',
    primary: '$33.64 · aguanta 12 meses',
    metrics: [{ label: 'saldo', value: '$33.64', pct: 0.4, kind: 'balance', tone: 'ok' }],
  },
  { id: 'minimax', label: 'Minimax', status: 'unconfigured', primary: 'sin credencial', metrics: [] },
  { id: 'otro', label: 'Otro', status: 'error', primary: 'error', metrics: [], error: 'HTTP 500' },
];
const compactWorld = (extra = { compact: true }) => {
  const world = loadCard();
  world.render(basePayload(compactProviders(), extra));
  return world;
};

t.check('compacto: una fila por cuenta, sin una barra por ventana, con nombre, punto, valor y reinicio', () => {
  const world = compactWorld();
  const rows = findAll(world.byId.rows, '.row');
  assert.strictEqual(rows.length, 4, 'una fila por cuenta');
  assert.ok(world.card.classList.contains('compact'), 'la tarjeta lo marca para el CSS');
  for (const row of rows) {
    assert.ok(row.classList.contains('compact'), row.className);
    assert.strictEqual(findAll(row, '.metric').length, 0, 'sin una fila por ventana');
    assert.strictEqual(findAll(row, '.metric-label').length, 0);
    assert.strictEqual(findAll(row, 'svg').length, 0, 'ni graficas');
    assert.ok(findAll(row, '.bar').length <= 1, 'como mucho UNA barra resumen');
  }
  const claude = rows[0];
  assert.strictEqual(claude.querySelector('.name').textContent.replace(/ ↗$/, ''), 'Claude · Personal');
  assert.ok(claude.querySelector('.dot').classList.contains('warning'), 'punto con el tono');
  assert.strictEqual(claude.querySelector('.value').textContent, '80% usado · ventana 5 h');
  assert.strictEqual(claude.querySelector('.metric-reset').textContent, '↻ 18:30', 'el reinicio de la ventana mas gastada');
  // La barra resumen es la de la ventana MAS gastada, con lo consumido.
  const bar = claude.querySelector('.bar');
  assert.strictEqual(bar.children[0].style.width, '80%');
  assert.ok(bar.children[0].classList.contains('warning'));
  // Sin porcentaje de cuota (saldo), sin sitio o con error: sin barra.
  assert.strictEqual(findAll(rows[1], '.bar').length, 0, 'el saldo no es una cuota');
  assert.strictEqual(rows[1].querySelector('.value').textContent, '$33.64 · aguanta 12 meses');
  assert.strictEqual(findAll(rows[2], '.bar').length, 0);
  assert.strictEqual(rows[2].querySelector('.value').textContent, 'sin credencial');
  assert.strictEqual(rows[3].querySelector('.note').textContent, 'HTTP 500', 'el error no se pierde');
  assert.strictEqual(rows[3].querySelector('.note').classList.contains('error'), true);
});

t.check('compacto: la barra resumen es un progressbar accesible con el valor final', () => {
  const world = compactWorld();
  const rows = findAll(world.byId.rows, '.row');
  const bar = rows[0].querySelector('.bar');
  assert.strictEqual(bar.getAttribute('role'), 'progressbar');
  assert.strictEqual(bar.getAttribute('aria-valuemin'), '0');
  assert.strictEqual(bar.getAttribute('aria-valuemax'), '100');
  assert.strictEqual(bar.getAttribute('aria-valuenow'), '80');
  assert.strictEqual(bar.getAttribute('aria-label'), 'Claude · Personal · ventana 5 h');
  assert.strictEqual(bar.getAttribute('aria-valuetext'), '80 % usado · queda 20% · reinicia 18:30');
  // El punto sigue siendo decorativo y el estado va en texto para lectores.
  assert.strictEqual(rows[0].querySelector('.dot').getAttribute('aria-hidden'), 'true');
  assert.strictEqual(rows[0].querySelector('.sr-only').textContent, 'Estado: aviso');
});

t.check('compacto: el pie sigue siendo una region viva, el max-height se aplica y el nombre sigue abriendo la pagina de uso', () => {
  const world = compactWorld({ compact: true, maxHeight: 400 });
  assert.strictEqual(world.byId.status.textContent, 'Datos al día');
  assert.strictEqual(world.card.style.maxHeight, '400px');
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.html'), 'utf8');
  assert.ok(/id="status"[^>]*aria-live="polite"/.test(html));
  const name = findAll(world.byId.rows, '.row')[0].querySelector('.name');
  assert.strictEqual(name.tagName, 'button');
  name.listeners.click({ stopPropagation() {} });
  assert.deepStrictEqual(world.bridge.opened, ['https://claude.ai/settings/usage']);
  assert.ok(world.bridge.sizes.length > 0, 'se reporta la medida (la tarjeta encoge)');
});

t.check('modo normal intacto: sin compact (o false) hay una fila por ventana y la tarjeta no lleva la clase', () => {
  for (const extra of [{}, { compact: false }]) {
    const world = loadCard();
    world.render(basePayload(compactProviders(), extra));
    const rows = findAll(world.byId.rows, '.row');
    assert.ok(!world.card.classList.contains('compact'));
    assert.ok(!rows[0].classList.contains('compact'));
    assert.strictEqual(metricsOf(rows[0]).length, 3, 'una fila por ventana');
    assert.strictEqual(findAll(rows[0], '.bar').length, 2);
    assert.strictEqual(findAll(rows[0], 'svg').length, 1, 'la grafica sigue');
  }
});

t.check('cambiar de normal a compacto y volver repinta sin dejar restos', () => {
  const world = loadCard();
  const t0 = Date.now() - 60000;
  world.render(basePayload(compactProviders(), { updatedAt: t0 }));
  assert.strictEqual(metricsOf(findAll(world.byId.rows, '.row')[0]).length, 3);
  world.render(basePayload(compactProviders(), { updatedAt: t0, compact: true }));
  assert.strictEqual(findAll(world.byId.rows, '.row').length, 4);
  assert.strictEqual(findAll(world.byId.rows, '.metric').length, 0);
  assert.ok(world.card.classList.contains('compact'));
  world.render(basePayload(compactProviders(), { updatedAt: t0, compact: false }));
  assert.strictEqual(metricsOf(findAll(world.byId.rows, '.row')[0]).length, 3);
  assert.ok(!world.card.classList.contains('compact'));
});

t.check('compacto: sin innerHTML y con reglas de CSS propias', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'card.js'), 'utf8');
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML/.test(js));
  assert.ok(/compact/.test(js));
  const css = cssText();
  assert.ok(/\.card\.compact|\.row\.compact/.test(css), 'hay CSS compacto');
  assert.ok(/overflow-y:\s*auto/.test(css) || /overflow:\s*auto/.test(css), 'el scroll de la tarjeta sigue');
});

t.finish('OK: el renderer pasa');
