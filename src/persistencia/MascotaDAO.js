/**
 * Persistencia - DAO de la tabla `mascotas`.
 */
const { pool } = require('./db');
const Mascota = require('../entidades/Mascota');

const SELECT_CON_PUBLICADOR = `
  SELECT m.*,
         u.nombre_completo AS publicador_nombre,
         u.rol             AS publicador_rol,
         u.ubicacion       AS publicador_ubicacion,
         u.whatsapp        AS publicador_whatsapp
    FROM mascotas m
    JOIN usuarios u ON u.id_usuario = m.id_publicador`;

class MascotaDAO {
  /**
   * Lista mascotas con filtros combinables (todos opcionales):
   * { especieRaza, edad, tamano, tieneCondicionesEspeciales (bool), estado, idPublicador }
   */
  static async listar(filtros = {}, conn = pool) {
    const condiciones = [];
    const valores = [];

    if (filtros.especieRaza) { condiciones.push('m.especie_raza = ?'); valores.push(filtros.especieRaza); }
    if (filtros.edad)        { condiciones.push('m.edad = ?');         valores.push(filtros.edad); }
    if (filtros.tamano)      { condiciones.push('m.tamano = ?');       valores.push(filtros.tamano); }
    if (typeof filtros.tieneCondicionesEspeciales === 'boolean') {
      condiciones.push('m.tiene_condiciones_especiales = ?');
      valores.push(filtros.tieneCondicionesEspeciales ? 1 : 0);
    }
    if (filtros.estado)       { condiciones.push('m.estado = ?');        valores.push(filtros.estado); }
    if (filtros.idPublicador) { condiciones.push('m.id_publicador = ?'); valores.push(filtros.idPublicador); }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const [filas] = await conn.execute(
      `${SELECT_CON_PUBLICADOR} ${where} ORDER BY m.fecha_publicacion DESC, m.id_mascota DESC`,
      valores
    );
    return filas.map(Mascota.desdeFila);
  }

  static async buscarPorId(idMascota, conn = pool) {
    const [filas] = await conn.execute(
      `${SELECT_CON_PUBLICADOR} WHERE m.id_mascota = ? LIMIT 1`,
      [idMascota]
    );
    return Mascota.desdeFila(filas[0]);
  }

  /** Lee la mascota bloqueando su fila hasta el fin de la transaccion. */
  static async buscarPorIdParaActualizar(idMascota, conn) {
    const [filas] = await conn.execute(
      `${SELECT_CON_PUBLICADOR} WHERE m.id_mascota = ? FOR UPDATE`,
      [idMascota]
    );
    return Mascota.desdeFila(filas[0]);
  }
}

module.exports = MascotaDAO;
