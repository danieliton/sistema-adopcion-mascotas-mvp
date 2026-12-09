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
