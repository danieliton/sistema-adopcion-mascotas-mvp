/**
 * Persistencia - DAO de la tabla `usuarios`.
 * Todos los metodos aceptan `conn` opcional para participar en una transaccion.
 */
const { pool } = require('./db');
const Usuario = require('../entidades/Usuario');

class UsuarioDAO {
  static async buscarPorCorreo(correo, conn = pool) {
    const [filas] = await conn.execute(
      'SELECT * FROM usuarios WHERE correo = ? LIMIT 1',
      [correo]
    );
    return Usuario.desdeFila(filas[0]);
  }

  static async buscarPorId(idUsuario, conn = pool) {
    const [filas] = await conn.execute(
      'SELECT * FROM usuarios WHERE id_usuario = ? LIMIT 1',
      [idUsuario]
    );
    return Usuario.desdeFila(filas[0]);
  }

  /**
   * Inserta un usuario y devuelve su id.
   * `datos` usa los nombres de columna de la tabla (snake_case).
   */
  static async crear(datos, conn = pool) {
    const [res] = await conn.execute(
      `INSERT INTO usuarios
         (nombre_completo, correo, password_hash, rol, edad, cedula, whatsapp, ubicacion,
          descripcion_publica, doc_cedula_url, doc_adicional_url, respuestas_compromiso_json,
          requisitos_minimos_completos)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        datos.nombre_completo,
        datos.correo,
        datos.password_hash,
        datos.rol,
        datos.edad ?? null,
        datos.cedula ?? null,
        datos.whatsapp ?? null,
        datos.ubicacion ?? null,
        datos.descripcion_publica ?? null,
        datos.doc_cedula_url ?? null,
        datos.doc_adicional_url ?? null,
        datos.respuestas_compromiso_json == null ? null : JSON.stringify(datos.respuestas_compromiso_json),
        datos.requisitos_minimos_completos ? 1 : 0,
      ]
    );
    return res.insertId;
  }

  /** RF-04: numero de devoluciones previas registradas para el usuario. */
  static async obtenerHistorialDevoluciones(idUsuario, conn = pool) {
    const [filas] = await conn.execute(
      'SELECT historial_devoluciones FROM usuarios WHERE id_usuario = ?',
      [idUsuario]
    );
    return filas.length ? Number(filas[0].historial_devoluciones) : null;
  }
}

module.exports = UsuarioDAO;
