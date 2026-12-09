/**
 * Entidad - Mascota publicada por un Refugio o Rescatista.
 */
class Mascota {
  static ESTADOS = Object.freeze(['Disponible', 'Adoptada']);

  constructor(datos = {}) {
    this.idMascota = datos.id_mascota;
    this.idPublicador = datos.id_publicador;
    this.nombre = datos.nombre;
    this.especieRaza = datos.especie_raza;
    this.edad = datos.edad;
    this.tamano = datos.tamano;
    this.tieneCondicionesEspeciales = Boolean(datos.tiene_condiciones_especiales);
    this.detalleCondicionesEspeciales = datos.detalle_condiciones_especiales ?? null;
    this.descripcion = datos.descripcion ?? null;
    this.fotoUrl = datos.foto_url;
    this.estado = datos.estado;
    this.fechaPublicacion = datos.fecha_publicacion ?? null;

    // Datos del publicador cuando la consulta hace JOIN con usuarios
    if (datos.publicador_nombre !== undefined) {
      this.publicador = {
        idUsuario: datos.id_publicador,
        nombreCompleto: datos.publicador_nombre,
        rol: datos.publicador_rol,
        ubicacion: datos.publicador_ubicacion ?? null,
        descripcionPublica: datos.publicador_descripcion ?? null,
        ...(datos.publicador_rol === 'Rescatista' ? { whatsapp: datos.publicador_whatsapp } : {}),
      };
    }
  }

  static desdeFila(fila) {
    return fila ? new Mascota(fila) : null;
  }

  estaDisponible() {
    return this.estado === 'Disponible';
  }

  /** Mascotas de refugio se solicitan con formulario; las de rescatista con nota de interes. */
  requiereFormulario() {
    return this.publicador?.rol === 'Refugio';
  }
}

module.exports = Mascota;
