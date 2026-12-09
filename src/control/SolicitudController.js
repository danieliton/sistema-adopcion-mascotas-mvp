/**
 * Control - Gestion de solicitudes de adopcion (CUN-1).
 *
 * - Adoptante: crea solicitudes y consulta las suyas.
 * - Refugio / Rescatista: evalua las solicitudes de sus mascotas (RN-01) y ve la alerta RF-04.
 */
const { conTransaccion } = require('../persistencia/db');
const SolicitudDAO = require('../persistencia/SolicitudDAO');
const MascotaDAO = require('../persistencia/MascotaDAO');
const UsuarioDAO = require('../persistencia/UsuarioDAO');
const FormularioDAO = require('../persistencia/FormularioDAO');
const Usuario = require('../entidades/Usuario');
const SolicitudAdopcion = require('../entidades/SolicitudAdopcion');
const GestorMaquinaEstados = require('./GestorMaquinaEstados');
const { ErrorHttp, idValido } = require('./ErrorHttp');

const MAX_TEXTO = 2000;

/** Construye la alerta RF-04 a partir del numero de devoluciones. */
function construirAlertaRF04(historialDevoluciones) {
  const alerta = historialDevoluciones >= Usuario.UMBRAL_ALERTA_DEVOLUCIONES;
  return {
    historialDevoluciones,
    alerta,
    mensaje: alerta
      ? `Precaucion (RF-04): este adoptante registra ${historialDevoluciones} devolucion(es) previa(s).`
      : null,
  };
}

/**
 * Empareja las respuestas del adoptante con las preguntas del formulario.
 * Acepta un array de strings (en el orden de las preguntas) o de objetos { pregunta, respuesta }.
 */
function emparejarRespuestas(preguntas, respuestas) {
  if (!Array.isArray(respuestas)) {
    throw new ErrorHttp(422, "Esta mascota pertenece a un refugio: envie 'respuestasFormulario' como array.");
  }
  const resultado = preguntas.map((pregunta, i) => {
    const r = respuestas[i];
    const texto = typeof r === 'string' ? r : r?.respuesta;
    if (typeof r === 'object' && r !== null && r.pregunta !== undefined && r.pregunta !== pregunta) {
      throw new ErrorHttp(422, `La respuesta ${i + 1} no corresponde a la pregunta '${pregunta}'.`);
    }
    if (typeof texto !== 'string' || !texto.trim()) {
      throw new ErrorHttp(422, `Falta responder la pregunta ${i + 1}: '${pregunta}'.`);
    }
    if (texto.length > MAX_TEXTO) {
      throw new ErrorHttp(422, `La respuesta ${i + 1} supera ${MAX_TEXTO} caracteres.`);
    }
    return { pregunta, respuesta: texto.trim() };
  });
  if (respuestas.length !== preguntas.length) {
    throw new ErrorHttp(422, `Se esperaban ${preguntas.length} respuestas y se recibieron ${respuestas.length}.`);
  }
  return resultado;
}

/** Comprueba que el usuario de la sesion pueda ver la solicitud. */
function verificarAcceso(sesion, solicitud) {
  const esAdoptanteDueno = sesion.rol === 'Adoptante' && solicitud.idAdoptante === sesion.idUsuario;
  const esPublicador = sesion.rol !== 'Adoptante' && solicitud.mascota.idPublicador === sesion.idUsuario;
  if (!esAdoptanteDueno && !esPublicador) {
    throw new ErrorHttp(403, 'No tiene permiso sobre esta solicitud.');
  }
  return { esAdoptanteDueno, esPublicador };
}

/** El adoptante no ve el bloque `adoptante` (con su alerta RF-04), pensado para el evaluador. */
function vistaAdoptante(solicitud) {
  const { adoptante, ...resto } = solicitud;
  return resto;
}

class SolicitudController {
  /**
   * POST /api/solicitudes   (Adoptante)
   * Body: { idMascota, respuestasFormulario?: [...], notaInteres?: string }
   */
  static async crear(req, res) {
    const idMascota = idValido(req.body?.idMascota, 'idMascota');
    const idAdoptante = req.usuario.idUsuario;

    const solicitud = await conTransaccion(async (conn) => {
      const adoptante = await UsuarioDAO.buscarPorId(idAdoptante, conn);
      if (!adoptante?.puedeSolicitarAdopcion()) {
        throw new ErrorHttp(403, 'Debe completar los requisitos minimos (cedula, documento adicional y preguntas de compromiso) antes de solicitar una adopcion.');
      }

      // Bloquea la mascota para evitar solicitudes sobre una mascota que se esta aprobando
      const mascota = await MascotaDAO.buscarPorIdParaActualizar(idMascota, conn);
      if (!mascota) throw new ErrorHttp(404, 'Mascota no encontrada.');
      if (!mascota.estaDisponible()) throw new ErrorHttp(409, 'La mascota ya no esta disponible.');
      if (await SolicitudDAO.existe(idAdoptante, idMascota, conn)) {
        throw new ErrorHttp(409, 'Ya existe una solicitud suya para esta mascota.');
      }

      let respuestasFormulario = null;
      let notaInteres = null;

      if (mascota.requiereFormulario()) {
        const formulario = await FormularioDAO.obtenerAplicable(mascota.idPublicador, mascota.idMascota, conn);
        if (formulario) {
          respuestasFormulario = emparejarRespuestas(formulario.preguntas, req.body.respuestasFormulario);
        }
      } else {
        notaInteres = String(req.body?.notaInteres ?? '').trim();
        if (!notaInteres) {
          throw new ErrorHttp(422, "Esta mascota pertenece a un rescatista: envie una 'notaInteres'.");
        }
        if (notaInteres.length > MAX_TEXTO) {
          throw new ErrorHttp(422, `La nota de interes supera ${MAX_TEXTO} caracteres.`);
        }
      }

      const idSolicitud = await SolicitudDAO.crear({ idAdoptante, idMascota, respuestasFormulario, notaInteres }, conn);
      return SolicitudDAO.buscarPorId(idSolicitud, conn);
    });

    res.status(201).json(vistaAdoptante(solicitud));
  }

  /**
   * GET /api/solicitudes[?estado=]
   * Adoptante: sus solicitudes. Refugio/Rescatista: solicitudes recibidas con alerta RF-04.
   */
  static async listar(req, res) {
    const { idUsuario, rol } = req.usuario;
    const estado = req.query.estado ? String(req.query.estado) : undefined;
    if (estado && !SolicitudAdopcion.ESTADOS.includes(estado)) {
      throw new ErrorHttp(400, `Estado no valido. Valores: ${SolicitudAdopcion.ESTADOS.join(', ')}.`);
    }

    if (rol === 'Adoptante') {
      let solicitudes = await SolicitudDAO.listarPorAdoptante(idUsuario);
      if (estado) solicitudes = solicitudes.filter((s) => s.estado === estado);
      return res.json(solicitudes.map(vistaAdoptante));
    }

    const solicitudes = await SolicitudDAO.listarPorPublicador(idUsuario, { estado });
    res.json(solicitudes.map((s) => ({
      ...s,
      transicionesPermitidas: GestorMaquinaEstados.transicionesPermitidas(s.estado),
    })));
  }

  /** GET /api/solicitudes/:id */
  static async obtener(req, res) {
    const solicitud = await SolicitudDAO.buscarPorId(idValido(req.params.id));
    if (!solicitud) throw new ErrorHttp(404, 'Solicitud no encontrada.');
    const { esPublicador } = verificarAcceso(req.usuario, solicitud);

    if (!esPublicador) return res.json(vistaAdoptante(solicitud));
    res.json({
      ...solicitud,
      alertaRF04: construirAlertaRF04(solicitud.adoptante.historialDevoluciones),
      transicionesPermitidas: GestorMaquinaEstados.transicionesPermitidas(solicitud.estado),
    });
  }

  /**
   * GET /api/solicitudes/:id/historial-devoluciones   (Refugio/Rescatista duenio de la mascota)
   * Consulta en BD el historial_devoluciones actual del adoptante (RF-04).
   */
  static async consultarHistorialDevoluciones(req, res) {
    const solicitud = await SolicitudDAO.buscarPorId(idValido(req.params.id));
    if (!solicitud) throw new ErrorHttp(404, 'Solicitud no encontrada.');
    verificarAcceso(req.usuario, solicitud);

    const historial = await UsuarioDAO.obtenerHistorialDevoluciones(solicitud.idAdoptante);
    res.json({
      idSolicitud: solicitud.idSolicitud,
      idAdoptante: solicitud.idAdoptante,
      adoptante: solicitud.adoptante.nombreCompleto,
      ...construirAlertaRF04(historial ?? 0),
    });
  }

  /**
   * PATCH /api/solicitudes/:id/estado   (Refugio/Rescatista duenio de la mascota)
   * Body: { estado, fechaEntrevista?, observacionesEvaluador? }
   *   (tambien acepta fecha_entrevista / observaciones_evaluador en snake_case)
   * Transaccion ACID: bloquea la solicitud, valida RN-01, actualiza y,
   * si se aprueba, rechaza las demas solicitudes abiertas de la mascota.
   */
  static async cambiarEstado(req, res) {
    const idSolicitud = idValido(req.params.id);
    const b = req.body ?? {};
    const estadoNuevo = String(b.estado ?? '').trim();
    const textoLimitado = (valor, max) => {
      const t = valor === undefined || valor === null ? '' : String(valor).trim();
      return t ? t.slice(0, max) : null;
    };
    const fechaEntrevista = textoLimitado(b.fechaEntrevista ?? b.fecha_entrevista, 100);
    const observacionesEvaluador = textoLimitado(b.observacionesEvaluador ?? b.observaciones_evaluador, MAX_TEXTO);

    const resultado = await conTransaccion(async (conn) => {
      const solicitud = await SolicitudDAO.buscarPorIdParaActualizar(idSolicitud, conn);
      if (!solicitud) throw new ErrorHttp(404, 'Solicitud no encontrada.');
      if (solicitud.mascota.idPublicador !== req.usuario.idUsuario) {
        throw new ErrorHttp(403, 'Solo el publicador de la mascota puede evaluar esta solicitud.');
      }

      GestorMaquinaEstados.validarTransicion(solicitud.estado, estadoNuevo, { fechaEntrevista });

      await SolicitudDAO.actualizarEstado(idSolicitud, { estado: estadoNuevo, fechaEntrevista, observacionesEvaluador }, conn);

      let solicitudesRechazadasAutomaticamente = 0;
      if (estadoNuevo === 'Aprobada') {
        solicitudesRechazadasAutomaticamente = await SolicitudDAO.rechazarAbiertasDeMascota(
          solicitud.idMascota,
          idSolicitud,
          'Rechazada automaticamente: la mascota fue adoptada por otro solicitante.',
          conn
        );
      }

      const actualizada = await SolicitudDAO.buscarPorId(idSolicitud, conn);
      return { solicitud: actualizada, solicitudesRechazadasAutomaticamente };
    });

    res.json({
      ...resultado.solicitud,
      transicionesPermitidas: GestorMaquinaEstados.transicionesPermitidas(resultado.solicitud.estado),
      solicitudesRechazadasAutomaticamente: resultado.solicitudesRechazadasAutomaticamente,
    });
  }
}

module.exports = SolicitudController;
