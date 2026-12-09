/**
 * Entidad - Usuario (Adoptante, Refugio o Rescatista).
 */
class Usuario {
  static ROLES = Object.freeze(['Adoptante', 'Refugio', 'Rescatista']);

  /** Umbral de devoluciones a partir del cual se muestra la alerta RF-04. */
  static UMBRAL_ALERTA_DEVOLUCIONES = 1;

  constructor(datos = {}) {
    this.idUsuario = datos.id_usuario;
    this.nombreCompleto = datos.nombre_completo;
    this.correo = datos.correo;
    this.passwordHash = datos.password_hash;
    this.rol = datos.rol;
    this.edad = datos.edad ?? null;
    this.cedula = datos.cedula ?? null;
    this.whatsapp = datos.whatsapp ?? null;
    this.ubicacion = datos.ubicacion ?? null;
    this.descripcionPublica = datos.descripcion_publica ?? null;
    this.docCedulaUrl = datos.doc_cedula_url ?? null;
    this.docAdicionalUrl = datos.doc_adicional_url ?? null;
    this.respuestasCompromiso = datos.respuestas_compromiso_json ?? null;
    this.requisitosMinimosCompletos = Boolean(datos.requisitos_minimos_completos);
    this.historialDevoluciones = Number(datos.historial_devoluciones ?? 0);
  }

  static desdeFila(fila) {
    return fila ? new Usuario(fila) : null;
  }

  esAdoptante() { return this.rol === 'Adoptante'; }
  esRefugio() { return this.rol === 'Refugio'; }
  esRescatista() { return this.rol === 'Rescatista'; }

  puedeSolicitarAdopcion() {
    return this.esAdoptante() && this.requisitosMinimosCompletos;
  }

  /** RF-04: bandera de precaucion por devoluciones previas. */
  tieneAlertaDevoluciones() {
    return this.historialDevoluciones >= Usuario.UMBRAL_ALERTA_DEVOLUCIONES;
  }

  /** Datos de la sesion (sin informacion sensible). */
  aSesion() {
    return {
      idUsuario: this.idUsuario,
      nombreCompleto: this.nombreCompleto,
      correo: this.correo,
      rol: this.rol,
      requisitosMinimosCompletos: this.requisitosMinimosCompletos,
    };
  }

  /** Perfil publico: sin documentos, cedula ni hash. */
  aPerfilPublico() {
    return {
      idUsuario: this.idUsuario,
      nombreCompleto: this.nombreCompleto,
      rol: this.rol,
      ubicacion: this.ubicacion,
      descripcionPublica: this.descripcionPublica,
      ...(this.esRescatista() || this.esRefugio() ? { whatsapp: this.whatsapp } : {}),
    };
  }

  toJSON() {
    const { passwordHash, ...resto } = this;
    return resto;
  }
}

module.exports = Usuario;
