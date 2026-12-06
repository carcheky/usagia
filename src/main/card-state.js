'use strict';

/**
 * El estado de la tarjeta y CUANDO se le manda.
 *
 * Regla (commit 3d6369b): con la tarjeta OCULTA no se repinta. Los datos
 * nuevos (el refresco en segundo plano, un ajuste guardado...) solo se ven
 * cuando el usuario la despliega, y la animacion se ve al abrirla.
 *
 * Pero al mostrarse, la tarjeta tiene que recibir el estado: si no, se queda
 * con lo que hubiera. Eso era un fallo VISIBLE en el modo `--preview` (el
 * 2026-12-06): el primer refresco se pide con la tarjeta todavia oculta, el
 * estado se perdia y la captura salia con "actualizando..." en vez de los
 * datos.
 *
 * Es una regla pura para poder probarla sin Electron (scripts/test-local.js).
 */

/**
 * @param {(estado: object) => void} enviar manda el estado a la tarjeta
 * @returns {{offer: Function, shown: Function}} el canal del estado
 */
function createCardState(enviar) {
  let pendiente = null;

  return {
    /**
     * Se ofrece un estado nuevo.
     *
     * @param {object} estado el estado a mandar
     * @param {{visible: boolean, force?: boolean}} opciones
     *   - visible: la tarjeta esta a la vista: se manda ahora.
     *   - force: salta la guarda (la carga inicial del renderer).
     * @returns {boolean} true si se ha mandado ahora
     */
    offer(estado, { visible, force = false } = {}) {
      if (force || visible) {
        pendiente = null;
        enviar(estado);
        return true;
      }
      // Oculta: no se repinta, pero el estado se guarda para cuando se
      // muestre (que es cuando el usuario lo va a ver).
      pendiente = estado;
      return false;
    },

    /**
     * La tarjeta se ha mostrado: se le manda el estado pendiente (si lo
     * habia). Solo el ULTIMO: los intermedios no se ven.
     *
     * @returns {boolean} true si se ha mandado algo
     */
    shown() {
      const estado = pendiente;
      pendiente = null;
      if (!estado) return false;
      enviar(estado);
      return true;
    },
  };
}

module.exports = { createCardState };
