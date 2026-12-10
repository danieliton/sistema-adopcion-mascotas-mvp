/**
 * Control - Formularios dinamicos de preguntas abiertas (solo rol Refugio).
 *
 * Un formulario puede ser:
 *  - general (id_mascota = null): aplica a todas las mascotas del refugio;
 *  - especifico (id_mascota = N): aplica solo a esa mascota y tiene prioridad sobre el general.
 * Si se crea otro formulario con el mismo alcance, el mas reciente es el que se aplica.
 */
const { conTransaccion } = require('../persistencia/db');
const FormularioDAO = require('../persistencia/FormularioDAO');
const MascotaDAO = require('../persistencia/MascotaDAO');
const { ErrorHttp, idValido } = require('./ErrorHttp');

const MAX_PREGUNTAS = 30;
const MAX_LARGO_PREGUNTA = 500;

/** Valida preguntas_json: array (o texto JSON de un array) de preguntas abiertas no vacias. */
function parsearPreguntas(valor) {
  let preguntas = valor;
  if (typeof valor === 'string') {
    try {
      preguntas = JSON.parse(valor);
    } catch {
      throw new ErrorHttp(400, "'preguntas_json' no es un JSON valido.");
    }
  }
  if (!Array.isArray(preguntas) || preguntas.length === 0) {
    throw new ErrorHttp(422, "'preguntas_json' debe ser un array con al menos una pregunta.");
  }
  if (preguntas.length > MAX_PREGUNTAS) {
    throw new ErrorHttp(422, `Un formulario admite como maximo ${MAX_PREGUNTAS} preguntas.`);
  }
  const limpias = preguntas.map((p, i) => {
    if (typeof p !== 'string' || !p.trim()) {
      throw new ErrorHttp(422, `La pregunta ${i + 1} debe ser un texto no vacio.`);
    }
    const t = p.trim().replace(/\s+/g, ' ');
    if (t.length > MAX_LARGO_PREGUNTA) {
      throw new ErrorHttp(422, `La pregunta ${i + 1} supera ${MAX_LARGO_PREGUNTA} caracteres.`);
    }
    return t;
  });
  const repetidas = limpias.filter((p, i) => limpias.findIndex((q) => q.toLowerCase() === p.toLowerCase()) !== i);
  if (repetidas.length) {
    throw new ErrorHttp(422, `Pregunta repetida: '${repetidas[0]}'.`);
  }
  return limpias;
}

/** Valida un booleano opcional del body (acepta true/false, "true"/"false", 1/0). */
function parsearBooleano(valor, nombre) {
  if (valor === undefined || valor === null || valor === '') return false;
  if (valor === true || valor === 'true' || valor === 1 || valor === '1') return true;
  if (valor === false || valor === 'false' || valor === 0 || valor === '0') return false;
  throw new ErrorHttp(400, `'${nombre}' debe ser booleano.`);
}

/**
 * Antepone las preguntas del formulario general a las especificas.
 * Las especificas que repiten una general (sin distinguir mayusculas) se omiten.
 */
function combinarConGenerales(generales, especificas) {
  const existentes = new Set(generales.map((p) => p.toLowerCase()));
  const combinadas = [...generales, ...especificas.filter((p) => !existentes.has(p.toLowerCase()))];
  if (combinadas.length > MAX_PREGUNTAS) {
    throw new ErrorHttp(422,
      `Con las ${generales.length} preguntas generales el formulario tendria ${combinadas.length} preguntas; el maximo es ${MAX_PREGUNTAS}.`);
  }
  return combinadas;
}

class FormularioController {
  /**
   * POST /api/formularios   (Refugio)
   * Body JSON: { preguntas_json: [...], id_mascota?: number|null, incluir_preguntas_generales?: boolean }
   *
   * Con incluir_preguntas_generales = true (solo formularios especificos) se copian al
   * inicio las preguntas del formulario general vigente del refugio, seguidas de las
   * preguntas especificas enviadas.
   */
  static async crear(req, res) {
    const idRefugio = req.usuario.idUsuario;
    const preguntasEspecificas = parsearPreguntas(req.body?.preguntas_json);
    const valorMascota = req.body?.id_mascota;
    const idMascota = valorMascota === undefined || valorMascota === null || valorMascota === ''
      ? null
      : idValido(valorMascota, 'id_mascota');
    const incluyePreguntasGenerales = parsearBooleano(
      req.body?.incluir_preguntas_generales, 'incluir_preguntas_generales');
    if (incluyePreguntasGenerales && idMascota === null) {
      throw new ErrorHttp(422, 'Solo un formulario especifico de mascota puede incluir las preguntas generales.');
    }

    const formulario = await conTransaccion(async (conn) => {
      if (idMascota !== null) {
        const mascota = await MascotaDAO.buscarPorIdParaActualizar(idMascota, conn);
        if (!mascota) throw new ErrorHttp(404, 'Mascota no encontrada.');
        if (mascota.idPublicador !== idRefugio) {
          throw new ErrorHttp(403, 'Solo puede crear formularios para mascotas publicadas por su refugio.');
        }
      }

      let preguntas = preguntasEspecificas;
      if (incluyePreguntasGenerales) {
        const general = await FormularioDAO.obtenerGeneralVigente(idRefugio, conn);
        if (!general) {
          throw new ErrorHttp(422, 'Aun no tiene un formulario general cuyas preguntas incluir. Cree primero uno general.');
        }
        preguntas = combinarConGenerales(general.preguntas, preguntasEspecificas);
      }

      const idFormulario = await FormularioDAO.crear({ idRefugio, idMascota, preguntas, incluyePreguntasGenerales }, conn);
      return FormularioDAO.buscarPorId(idFormulario, conn);
    });

    res.status(201).json(formulario);
  }

  /** GET /api/formularios/mios   (Refugio) -> formularios del refugio, del mas reciente al mas antiguo. */
  static async listarMios(req, res) {
    res.json(await FormularioDAO.listarPorRefugio(req.usuario.idUsuario));
  }
}

module.exports = FormularioController;
