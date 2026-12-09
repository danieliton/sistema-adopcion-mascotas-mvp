/**
 * Persistencia - DAO de la tabla `formularios_refugio`.
 */
const { pool } = require('./db');

function aFormulario(fila) {
  if (!fila) return null;
  return {
    idFormulario: fila.id_formulario,
    idRefugio: fila.id_refugio,
    idMascota: fila.id_mascota,
    alcance: fila.id_mascota === null ? 'general' : 'mascota',
    preguntas: fila.preguntas_json,
  };
}

class FormularioDAO {
  /**
   * Formulario aplicable a una mascota de refugio:
   * prioriza el especifico de la mascota; si no existe, usa el general del refugio.
   */
  static async obtenerAplicable(idRefugio, idMascota, conn = pool) {
    const [filas] = await conn.execute(
      `SELECT * FROM formularios_refugio
        WHERE id_refugio = ? AND (id_mascota = ? OR id_mascota IS NULL)
        ORDER BY (id_mascota IS NULL) ASC, id_formulario DESC
        LIMIT 1`,
      [idRefugio, idMascota]
    );
    return aFormulario(filas[0]);
  }

  static async listarPorRefugio(idRefugio, conn = pool) {
    const [filas] = await conn.execute(
      'SELECT * FROM formularios_refugio WHERE id_refugio = ? ORDER BY id_formulario',
      [idRefugio]
    );
    return filas.map(aFormulario);
  }
}

module.exports = FormularioDAO;
