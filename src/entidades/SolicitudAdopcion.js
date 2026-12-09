/**
 * Entidad - Solicitud de adopcion de un Adoptante sobre una Mascota.
 */
const Usuario = require('./Usuario');

class SolicitudAdopcion {
  static ESTADOS = Object.freeze(['Pendiente', 'En entrevista', 'Aprobada', 'Rechazada']);

  constructor(datos = {}) {
    this.idSolicitud = datos.id_solicitud;
    this.idAdoptante = datos.id_adoptante;
    this.idMascota = datos.id_mascota;
    this.fechaSolicitud = datos.fecha_solicitud ?? null;
    this.estado = datos.estado;
    this.respuestasFormulario = datos.respuestas_formulario_json ?? null;
    this.notaInteres = datos.nota_interes ?? null;
    this.fechaEntrevista = datos.fecha_entrevista ?? null;
    this.observacionesEvaluador = datos.observaciones_evaluador ?? null;

    // Datos enriquecidos (JOIN) para los paneles de evaluacion
    if (datos.mascota_nombre !== undefined) {
      this.mascota = {
        idMascota: datos.id_mascota,
        nombre: datos.mascota_nombre,
        especieRaza: datos.mascota_especie_raza,
        fotoUrl: datos.mascota_foto_url,
        estado: datos.mascota_estado,
        idPublicador: datos.id_publicador,
      };
    }
    if (datos.adoptante_nombre !== undefined) {
      const devoluciones = Number(datos.adoptante_historial_devoluciones ?? 0);
      this.adoptante = {
        idUsuario: datos.id_adoptante,
        nombreCompleto: datos.adoptante_nombre,
        correo: datos.adoptante_correo,
        edad: datos.adoptante_edad ?? null,
        ubicacion: datos.adoptante_ubicacion ?? null,
        whatsapp: datos.adoptante_whatsapp ?? null,
        // Documentos para la evaluacion (el adoptante no recibe este bloque: ver vistaAdoptante)
        docCedulaUrl: datos.adoptante_doc_cedula_url ?? null,
        docAdicionalUrl: datos.adoptante_doc_adicional_url ?? null,
        historialDevoluciones: devoluciones,
        // RF-04: alerta de precaucion visible para el evaluador
        alertaDevoluciones: devoluciones >= Usuario.UMBRAL_ALERTA_DEVOLUCIONES,
      };
    }
  }

  static desdeFila(fila) {
    return fila ? new SolicitudAdopcion(fila) : null;
  }

  esFinal() {
    return this.estado === 'Aprobada' || this.estado === 'Rechazada';
  }
}

module.exports = SolicitudAdopcion;
