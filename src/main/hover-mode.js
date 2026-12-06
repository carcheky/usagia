'use strict';

/**
 * Que hace el raton sobre el icono de la bandeja.
 *
 * Hay UN solo ajuste para el raton (`hoverMode`):
 *
 *   - 'panel' (por defecto): al pasar el raton se abre la tarjeta. El tooltip
 *     nativo se oculta mientras esta abierta, porque Windows lo pinta encima
 *     y le tapa sus botones.
 *   - 'tooltip': el raton NO abre la tarjeta: se ve el tooltip del sistema y
 *     la tarjeta se abre con un clic en el icono (y queda fijada). Al entrar
 *     en el icono se refrescan los datos si son viejos, para que el texto del
 *     tooltip este al dia.
 *
 * Antes habia DOS ajustes que se contradecian: la casilla "Mostrar la tarjeta
 * al pasar el raton por el icono de la bandeja" (`showOnHover`) y este
 * desplegable. La casilla desaparece (migracion en `src/main/config.js`): el
 * desplegable lo decide todo.
 *
 * Es una regla pura para poder probarla sin Electron (scripts/test-local.js).
 */

/** Los dos modos que hay. */
const MODES = ['panel', 'tooltip'];

/** ¿El raton abre la tarjeta? (en modo tooltip, no: la abre un clic). */
function abreConHover(hoverMode) {
  return hoverMode !== 'tooltip';
}

/**
 * Que hay que hacer al pasar el raton por el icono.
 *
 * @param {object} estado
 * @param {string} estado.hoverMode 'panel' | 'tooltip'
 * @param {boolean} estado.overIcon el puntero esta sobre el icono
 * @param {boolean} estado.panelVisible la tarjeta esta a la vista
 * @param {boolean} estado.pinned la tarjeta esta fijada
 * @returns {{abrir: boolean, refrescar: boolean}}
 *   - abrir: hay que mostrar la tarjeta.
 *   - refrescar: hay que pedir datos nuevos. El que decide si de verdad estan
 *     viejos es `refreshIfStale()` (30 s).
 */
function alPasarPorElIcono({ hoverMode, overIcon, panelVisible, pinned }) {
  if (!overIcon || pinned) return { abrir: false, refrescar: false };
  if (!abreConHover(hoverMode)) {
    // Modo tooltip: el raton no abre la tarjeta, solo deja el texto del
    // tooltip del sistema al dia.
    return { abrir: false, refrescar: true };
  }
  if (panelVisible) return { abrir: false, refrescar: false };
  return { abrir: true, refrescar: true };
}

module.exports = { MODES, abreConHover, alPasarPorElIcono };
