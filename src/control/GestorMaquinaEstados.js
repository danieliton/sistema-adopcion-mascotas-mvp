/**
 * Control - Maquina de estados de la solicitud de adopcion (RN-01).
 *
 *   Pendiente ──► En entrevista ──► Aprobada
 *                              └──► Rechazada
 *
 * - No hay retrocesos.
 * - Aprobada y Rechazada son estados finales: no admiten cambios.
 */
const { ErrorHttp } = require('./ErrorHttp');

const TRANSICIONES = Object.freeze({
  'Pendiente':     Object.freeze(['En entrevista']),
  'En entrevista': Object.freeze(['Aprobada', 'Rechazada']),
  'Aprobada':      Object.freeze([]),
  'Rechazada':     Object.freeze([]),
});

class GestorMaquinaEstados {
  static ESTADOS = Object.freeze(Object.keys(TRANSICIONES));

  static esEstadoValido(estado) {
    return Object.prototype.hasOwnProperty.call(TRANSICIONES, estado);
  }

  static esFinal(estado) {
    return GestorMaquinaEstados.esEstadoValido(estado) && TRANSICIONES[estado].length === 0;
  }

  static transicionesPermitidas(estadoActual) {
    return TRANSICIONES[estadoActual] ?? [];
  }

  static puedeTransicionar(estadoActual, estadoNuevo) {
    return GestorMaquinaEstados.transicionesPermitidas(estadoActual).includes(estadoNuevo);
  }

  /**
   * Valida la transicion y los datos que exige; lanza ErrorHttp si no procede.
   * @param {string} estadoActual
   * @param {string} estadoNuevo
   * @param {{ fechaEntrevista?: string }} datos
   */
  static validarTransicion(estadoActual, estadoNuevo, datos = {}) {
    if (!GestorMaquinaEstados.esEstadoValido(estadoNuevo)) {
      throw new ErrorHttp(400, `Estado '${estadoNuevo}' no valido. Valores: ${GestorMaquinaEstados.ESTADOS.join(', ')}.`);
    }
    if (GestorMaquinaEstados.esFinal(estadoActual)) {
      throw new ErrorHttp(409, `RN-01: la solicitud ya esta '${estadoActual}' y no admite cambios.`);
    }
    if (!GestorMaquinaEstados.puedeTransicionar(estadoActual, estadoNuevo)) {
      const permitidas = GestorMaquinaEstados.transicionesPermitidas(estadoActual).join(', ');
      throw new ErrorHttp(409, `RN-01: transicion no permitida '${estadoActual}' -> '${estadoNuevo}'. Desde '${estadoActual}' solo se permite: ${permitidas}.`);
    }
    if (estadoNuevo === 'En entrevista' && !String(datos.fechaEntrevista ?? '').trim()) {
      throw new ErrorHttp(422, "Para pasar a 'En entrevista' debe indicar 'fechaEntrevista'.");
    }
  }
}

module.exports = GestorMaquinaEstados;
