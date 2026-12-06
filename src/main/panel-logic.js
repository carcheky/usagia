'use strict';

/**
 * Reglas puras del panel (sin Electron, probadas en scripts/test-local.js).
 *
 * Comportamiento fijo del raton sobre el icono de la bandeja:
 *   - pasar el raton  -> solo el tooltip nativo del sistema;
 *   - clic en el icono -> abre o cierra el panel (siempre, aunque este fijado).
 *
 * "Fijar" (`pinned` en la configuracion) = siempre encima y sin cierre
 * automatico: ni el cierre diferido ni perder el foco lo cierran.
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

/**
 * ¿Hay que cerrar el panel por el cierre diferido (el raton salio del icono y
 * de la tarjeta)? Nunca si esta fijado, ni si no esta visible, ni si el
 * puntero sigue sobre el icono o sobre la tarjeta.
 */
function debeCerrarPorInactividad({ pinned, visible, overIcon, overCard, dragging }) {
  if (!visible || pinned || dragging) return false;
  return !overIcon && !overCard;
}

/**
 * Un arrastre sin `card:drag-start`/`card:drag-move` en este tiempo se da por
 * terminado. Red de seguridad: si se pierde el `mouseup` (y con el el
 * `card:drag-end`), `dragging` se quedaba activo para siempre y el panel no se
 * cerraba nunca solo. Mientras se arrastra de verdad el puntero esta sobre el
 * panel (y eso ya impide el cierre), asi que caducar no corta nada.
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
 * Mantiene la tarjeta dentro de un area de trabajo (que no se pueda perder
 * fuera de la pantalla): al menos `margin` px de ella siguen a la vista.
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

/**
 * ¿Hay que recolocar la tarjeta junto al icono? No si el usuario la movio y
 * (sigue abierta o esta fijada); si esta fijada su sitio se respeta tambien
 * al reabrirla. Al cerrar y reabrir sin fijar, vuelve al ancla.
 *
 * @param {object} e
 * @param {boolean} e.moved el usuario la ha arrastrado
 * @param {boolean} e.pinned fijada
 * @param {boolean} e.reopening se esta abriendo (estaba oculta)
 */
function debeRecolocar({ moved, pinned, reopening }) {
  if (!moved) return true;
  if (pinned) return false;
  return Boolean(reopening) === true;
}

module.exports = {
  RELEASES_URL,
  isReleasesUrl,
  normalizePinned,
  debeCerrarPorInactividad,
  DRAG_IDLE_MS,
  arrastreVigente,
  dragPosition,
  clampToArea,
  debeRecolocar,
};
