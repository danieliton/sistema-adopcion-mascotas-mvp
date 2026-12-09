/**
 * Persistencia - DAO de la tabla `solicitudes_adopcion`.
 */
const { pool } = require('./db');
const SolicitudAdopcion = require('../entidades/SolicitudAdopcion');

// Incluye historial_devoluciones del adoptante para la alerta RF-04
const SELECT_DETALLE = `
  SELECT s.*,
         m.nombre         AS mascota_nombre,
         m.especie_raza   AS mascota_especie_raza,
         m.foto_url       AS mascota_foto_url,
         m.estado         AS mascota_estado,
         m.id_publicador,
         a.nombre_completo        AS adoptante_nombre,
         a.correo                 AS adoptante_correo,
         a.edad                   AS adoptante_edad,
         a.ubicacion              AS adoptante_ubicacion,
         a.whatsapp               AS adoptante_whatsapp,
         a.historial_devoluciones AS adoptante_historial_devoluciones,
         a.doc_cedula_url         AS adoptante_doc_cedula_url,
         a.doc_adicional_url      AS adoptante_doc_adicional_url
    FROM solicitudes_adopcion s
    JOIN mascotas m ON m.id_mascota = s.id_mascota
    JOIN usuarios a ON a.id_usuario = s.id_adoptante`;

class SolicitudDAO {
  static async buscarPorId(idSolicitud, conn = pool) {
    const [filas] = await conn.execute(
      `${SELECT_DETALLE} WHERE s.id_solicitud = ? LIMIT 1`,
      [idSolicitud]
    );
    return SolicitudAdopcion.desdeFila(filas[0]);
  }

  /** Bloquea la solicitud (SELECT ... FOR UPDATE) para cambiar su estado sin condiciones de carrera. */
  static async buscarPorIdParaActualizar(idSolicitud, conn) {
    const [filas] = await conn.execute(
      `${SELECT_DETALLE} WHERE s.id_solicitud = ? FOR UPDATE`,
      [idSolicitud]
    );
    return SolicitudAdopcion.desdeFila(filas[0]);
  }

  /** Solicitudes recibidas por un Refugio/Rescatista sobre sus mascotas (panel de evaluacion). */
  static async listarPorPublicador(idPublicador, { estado } = {}, conn = pool) {
    const valores = [idPublicador];
    let filtro = '';
    if (estado) { filtro = 'AND s.estado = ?'; valores.push(estado); }
    const [filas] = await conn.execute(
      `${SELECT_DETALLE} WHERE m.id_publicador = ? ${filtro} ORDER BY s.fecha_solicitud DESC`,
      valores
    );
    return filas.map(SolicitudAdopcion.desdeFila);
  }

  /** Solicitudes enviadas por un Adoptante. */
  static async listarPorAdoptante(idAdoptante, conn = pool) {
    const [filas] = await conn.execute(
      `${SELECT_DETALLE} WHERE s.id_adoptante = ? ORDER BY s.fecha_solicitud DESC`,
      [idAdoptante]
    );
    return filas.map(SolicitudAdopcion.desdeFila);
  }

  static async existe(idAdoptante, idMascota, conn = pool) {
    const [filas] = await conn.execute(
      'SELECT 1 FROM solicitudes_adopcion WHERE id_adoptante = ? AND id_mascota = ? LIMIT 1',
      [idAdoptante, idMascota]
    );
    return filas.length > 0;
  }

  static async crear({ idAdoptante, idMascota, respuestasFormulario = null, notaInteres = null }, conn = pool) {
    const [res] = await conn.execute(
      `INSERT INTO solicitudes_adopcion
         (id_adoptante, id_mascota, respuestas_formulario_json, nota_interes)
       VALUES (?, ?, ?, ?)`,
      [
        idAdoptante,
        idMascota,
        respuestasFormulario === null ? null : JSON.stringify(respuestasFormulario),
        notaInteres,
      ]
    );
    return res.insertId;
  }

  static async actualizarEstado(idSolicitud, { estado, fechaEntrevista, observacionesEvaluador }, conn = pool) {
    await conn.execute(
      `UPDATE solicitudes_adopcion
          SET estado = ?,
              fecha_entrevista = COALESCE(?, fecha_entrevista),
              observaciones_evaluador = COALESCE(?, observaciones_evaluador)
        WHERE id_solicitud = ?`,
      [estado, fechaEntrevista ?? null, observacionesEvaluador ?? null, idSolicitud]
    );
  }

  /**
   * Al aprobar una solicitud, las demas solicitudes abiertas de la misma mascota se rechazan.
   * (El trigger trg_solicitudes_au_aprobada marca la mascota como 'Adoptada'.)
   */
  static async rechazarAbiertasDeMascota(idMascota, idSolicitudAprobada, motivo, conn = pool) {
    const [res] = await conn.execute(
      `UPDATE solicitudes_adopcion
          SET estado = 'Rechazada',
              observaciones_evaluador = ?
        WHERE id_mascota = ?
          AND id_solicitud <> ?
          AND estado IN ('Pendiente', 'En entrevista')`,
      [motivo, idMascota, idSolicitudAprobada]
    );
    return res.affectedRows;
  }
}

module.exports = SolicitudDAO;
