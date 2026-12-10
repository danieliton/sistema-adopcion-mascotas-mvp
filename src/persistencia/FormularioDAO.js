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
    ...(fila.mascota_nombre !== undefined ? { mascotaNombre: fila.mascota_nombre } : {}),
    preguntas: fila.preguntas_json,
    incluyePreguntasGenerales: Boolean(fila.incluye_preguntas_generales),
    fechaCreacion: fila.fecha_creacion ?? null,
  };
}

class FormularioDAO {
  /**
   * Formulario aplicable a una mascota de refugio:
   * prioriza el especifico de la mascota; si no existe, usa el general del refugio.
   * Si hay varios del mismo alcance, gana el mas reciente.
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

  /** Formulario general vigente (el mas reciente sin mascota) del refugio, o null. */
  static async obtenerGeneralVigente(idRefugio, conn = pool) {
    const [filas] = await conn.execute(
      `SELECT * FROM formularios_refugio
        WHERE id_refugio = ? AND id_mascota IS NULL
        ORDER BY id_formulario DESC
        LIMIT 1`,
      [idRefugio]
    );
    return aFormulario(filas[0]);
  }

  static async buscarPorId(idFormulario, conn = pool) {
    const [filas] = await conn.execute(
      `SELECT f.*, m.nombre AS mascota_nombre
         FROM formularios_refugio f
         LEFT JOIN mascotas m ON m.id_mascota = f.id_mascota
        WHERE f.id_formulario = ?`,
      [idFormulario]
    );
    return aFormulario(filas[0]);
  }

  static async listarPorRefugio(idRefugio, conn = pool) {
    const [filas] = await conn.execute(
      `SELECT f.*, m.nombre AS mascota_nombre
         FROM formularios_refugio f
         LEFT JOIN mascotas m ON m.id_mascota = f.id_mascota
        WHERE f.id_refugio = ?
        ORDER BY f.id_formulario DESC`,
      [idRefugio]
    );
    return filas.map(aFormulario);
  }

  static async crear({ idRefugio, idMascota = null, preguntas, incluyePreguntasGenerales = false }, conn = pool) {
    const [res] = await conn.execute(
      `INSERT INTO formularios_refugio
         (id_refugio, id_mascota, preguntas_json, incluye_preguntas_generales)
       VALUES (?, ?, ?, ?)`,
      [idRefugio, idMascota, JSON.stringify(preguntas), incluyePreguntasGenerales ? 1 : 0]
    );
    return res.insertId;
  }
}

module.exports = FormularioDAO;
