'use strict';

/**
 * Reglas puras del panel (sin Electron, probadas en scripts/test-local.js y,
 * enganchadas al proceso principal, en scripts/test-main.js).
 *
 * Comportamiento fijo:
 *   - pasar el raton por el icono -> solo el tooltip nativo del sistema;
 *   - clic en el icono -> abre el panel; el siguiente clic lo cierra, salvo
 *     que otra ventana lo haya tapado (con chincheta, solo una «siempre
 *     encima» puede): entonces lo sube al frente (accionAlClicar);
 *   - sin chincheta, el panel se oculta solo a los AUTO_HIDE_MS (10 s) con el
 *     raton fuera del icono y del panel (y sin arrastrarlo). Con chincheta no
 *     se cierra solo nunca. Ni el foco ni un clic fuera lo cierran;
 *   - chincheta (`pinned`) -> siempre encima (alwaysOnTop) y sin ocultarse solo;
 *   - posicion: la que deje el usuario al arrastrarlo (`panelPosition`), que
 *     se respeta al reabrir y al reiniciar, ajustada a una pantalla que exista.
 */

/** Pagina de releases: la unica URL externa que abre el boton «Releases». */
const RELEASES_URL = 'https://github.com/carcheky/usagia/releases';

/**
 * ¿Es la URL que el proceso principal abre para el boton «Releases»? Solo la
 * exacta (con o sin barra final). El renderer NO elige la URL: el main usa
 * RELEASES_URL y esta funcion es el cinturon de seguridad.
 */
function isReleasesUrl(url) {
  if (typeof url !== 'string') return false;
  return url.replace(/\/+$/, '') === RELEASES_URL;
}

/** `pinned` siempre es booleano: cualquier otra cosa vale `false`. */
function normalizePinned(value) {
  return value === true;
}

/** Sin chincheta, el panel se oculta solo tras 10 s sin el raton encima. */
const AUTO_HIDE_MS = 10000;

/**
 * Ocultado automatico del panel sin chincheta, como reductor puro: el
 * proceso principal lo llama en cada sondeo del puntero (150 ms) con lo que
 * ve y con el `awaySince` que le devolvio la vez anterior.
 *
 * Cuenta desde que el raton no esta ni sobre el icono ni sobre el panel
 * (aunque no haya llegado a entrar en el panel tras abrirlo). Con el panel
 * cerrado, con chincheta, arrastrandolo o con el raton encima de nuevo, no
 * cuenta y la cuenta se cancela (al volver a salir empieza de cero).
 *
 * @param {object} e
 * @param {boolean} e.visible panel a la vista
 * @param {boolean} e.pinned chincheta
 * @param {boolean} e.dragging se esta arrastrando
 * @param {boolean} e.overIcon raton sobre el icono
 * @param {boolean} e.overCard raton sobre el panel
 * @param {number|null} e.awaySince desde cuando esta fuera (null = no cuenta)
 * @param {number} e.now reloj
 * @param {number} [e.delayMs] retraso (AUTO_HIDE_MS)
 * @returns {{awaySince: number|null, ocultar: boolean}}
 */
function autoOcultar({ visible, pinned, dragging, overIcon, overCard, awaySince, now, delayMs = AUTO_HIDE_MS }) {
  if (!visible || pinned || dragging || overIcon || overCard) return { awaySince: null, ocultar: false };
  const since = Number.isFinite(awaySince) ? awaySince : now;
  return { awaySince: since, ocultar: now - since >= delayMs };
}

/**
 * Tope para saber si el panel esta tapado (covered.js) al hacer clic en el
 * icono. Pasado, el clic hace lo de siempre (cerrar) y queda en la traza.
 */
const COVER_TIMEOUT_MS = 1500;

/**
 * ¿Hay que preguntar si el panel esta tapado antes de decidir el clic? Solo
 * con el panel abierto (cerrado se abre sin mas), tenga o no la chincheta:
 * fijado va encima de las ventanas normales, pero otra ventana «siempre
 * encima» puede taparlo igual.
 */
function debeConsultarTapado({ visible }) {
  return Boolean(visible);
}

/**
 * Que hace un clic en el icono:
 *   - cerrado -> 'abrir' (al frente, card.show);
 *   - abierto y TAPADO por otra ventana -> 'subir' (al frente, sin cerrarlo),
 *     con chincheta o sin ella;
 *   - abierto y a la vista, o sin saber si esta tapado -> 'cerrar'.
 *
 * @param {object} e
 * @param {boolean} e.visible panel abierto
 * @param {boolean} [e.pinned] chincheta (no cambia la decision; se conserva por claridad)
 * @param {boolean|null} e.covered tapado (solo `true` cuenta; null = no se sabe)
 * @returns {'abrir'|'subir'|'cerrar'}
 */
function accionAlClicar({ visible, covered }) {
  if (!visible) return 'abrir';
  return covered === true ? 'subir' : 'cerrar';
}

/**
 * Un arrastre sin `card:drag-start`/`card:drag-move` en este tiempo se da por
 * terminado. Red de seguridad: si se pierde el `mouseup` (y con el el
 * `card:drag-end`), `dragging` se quedaba activo para siempre y el panel no
 * se ocultaba solo nunca (panelLogic.autoOcultar).
 */
const DRAG_IDLE_MS = 2000;

/**
 * ¿Sigue vigente el arrastre? Solo si hubo actividad (inicio o movimiento)
 * hace menos de `maxIdleMs`.
 *
 * @param {object} e
 * @param {{lastAt: number}|null} e.drag arrastre en curso
 * @param {number} e.now reloj
 * @param {number} [e.maxIdleMs]
 */
function arrastreVigente({ drag, now, maxIdleMs = DRAG_IDLE_MS }) {
  if (!drag || !Number.isFinite(drag.lastAt)) return false;
  return now - drag.lastAt < maxIdleMs;
}

/**
 * Posicion de la tarjeta al arrastrarla: el origen de la ventana mas lo que se
 * ha movido el puntero desde que se empezo (coordenadas de pantalla en DIP).
 */
function dragPosition({ origin, start, current }) {
  return {
    x: Math.round(origin.x + (current.x - start.x)),
    y: Math.round(origin.y + (current.y - start.y)),
  };
}

/**
 * Mantiene la tarjeta dentro de un area de trabajo MIENTRAS se arrastra: al
 * menos `margin` px de ella siguen a la vista (se puede asomar por un borde).
 */
function clampToArea(pos, size, area, margin = 40) {
  const minX = area.x - size.width + margin;
  const maxX = area.x + area.width - margin;
  const minY = area.y;
  const maxY = area.y + area.height - margin;
  return {
    x: Math.max(minX, Math.min(pos.x, maxX)),
    y: Math.max(minY, Math.min(pos.y, maxY)),
  };
}

/** La tarjeta ENTERA dentro del area (si no cabe, pegada arriba a la izquierda). */
function insideArea(pos, size, area) {
  const x = Math.max(area.x, Math.min(pos.x, area.x + area.width - size.width));
  const y = Math.max(area.y, Math.min(pos.y, area.y + area.height - size.height));
  return { x: Math.round(x), y: Math.round(y) };
}

/** Superficie comun de dos rectangulos (0 si no se tocan). */
function overlap(a, b) {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Donde poner la tarjeta guardada en `pos` con las pantallas de AHORA: en el
 * area de trabajo de la pantalla que mas la contiene, y entera dentro. Si ya
 * no cae en ninguna (el monitor se quito), en la primera (la principal).
 *
 * @param {object} e
 * @param {{x: number, y: number}} e.pos posicion guardada (DIP)
 * @param {{width: number, height: number}} e.size tamano de la tarjeta
 * @param {Array<{workArea: object}>} e.displays pantallas (la primera = principal)
 * @returns {{x: number, y: number}|null} null sin posicion o sin pantallas
 */
function posicionEnPantalla({ pos, size, displays }) {
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return null;
  const list = (Array.isArray(displays) ? displays : []).filter((d) => d && d.workArea);
  if (!list.length) return null;
  const box = { x: pos.x, y: pos.y, width: size.width, height: size.height };
  let best = list[0];
  let bestArea = 0;
  for (const display of list) {
    const area = overlap(box, display.workArea);
    if (area > bestArea) {
      best = display;
      bestArea = area;
    }
  }
  return insideArea(pos, size, best.workArea);
}

/**
 * Punto de pantalla en DIP -> pixeles fisicos (solo para la traza de
 * `--verbose`). El DIP ya es absoluto: lo que se escala es la distancia al
 * origen del monitor, y se suma su origen fisico (`nativeOrigin` si Electron
 * lo da; si no, el de `bounds`). Sumar `bounds.x` a un DIP absoluto contaba
 * dos veces el origen.
 */
function dipToPhysical(dip, display) {
  const bounds = (display && display.bounds) || { x: 0, y: 0 };
  const origin = (display && display.nativeOrigin) || bounds;
  const scale = (display && display.scaleFactor) || 1;
  return {
    x: Math.round(origin.x + (dip.x - bounds.x) * scale),
    y: Math.round(origin.y + (dip.y - bounds.y) * scale),
  };
}

module.exports = {
  dipToPhysical,
  RELEASES_URL,
  isReleasesUrl,
  normalizePinned,
  AUTO_HIDE_MS,
  autoOcultar,
  COVER_TIMEOUT_MS,
  debeConsultarTapado,
  accionAlClicar,
  DRAG_IDLE_MS,
  arrastreVigente,
  dragPosition,
  clampToArea,
  insideArea,
  posicionEnPantalla,
};
