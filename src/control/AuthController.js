/**
 * Control - Autenticacion (login y perfil de la sesion).
 */
const bcrypt = require('bcryptjs');
const UsuarioDAO = require('../persistencia/UsuarioDAO');
const Usuario = require('../entidades/Usuario');
const { emitirToken } = require('./FiltroSeguridadRoles');
const { ErrorHttp, textoRequerido, textoOpcional } = require('./ErrorHttp');
const { urlPublica, archivoDeCampo } = require('../servicios/UploadService');

const COSTO_BCRYPT = 10;
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_WHATSAPP = /^\+?[0-9][0-9\s-]{6,18}$/;

/**
 * Interpreta respuestas_compromiso_json (texto JSON en multipart, u objeto en JSON).
 * Debe ser un objeto { pregunta: respuesta } o un array, no vacio y con todas las respuestas.
 * Devuelve null si no se envio.
 */
function parsearRespuestasCompromiso(valor) {
  if (valor === undefined || valor === null || (typeof valor === 'string' && !valor.trim())) return null;

  let datos = valor;
  if (typeof valor === 'string') {
    try {
      datos = JSON.parse(valor);
    } catch {
      throw new ErrorHttp(400, "'respuestas_compromiso_json' no es un JSON valido.");
    }
  }
  if (typeof datos !== 'object' || datos === null) {
    throw new ErrorHttp(422, "'respuestas_compromiso_json' debe ser un objeto o un array JSON.");
  }
  const respuestas = Array.isArray(datos) ? datos : Object.values(datos);
  if (respuestas.length === 0) {
    throw new ErrorHttp(422, "'respuestas_compromiso_json' no contiene respuestas.");
  }
  const incompleta = respuestas.some((r) =>
    r === null || r === undefined || (typeof r === 'string' && !r.trim()));
  if (incompleta) {
    throw new ErrorHttp(422, 'Todas las preguntas de compromiso deben estar respondidas.');
  }
  return datos;
}

function parsearEdad(valor) {
  const t = textoOpcional(valor, 'edad', 3);
  if (t === null) return null;
  const n = Number(t);
  if (!Number.isInteger(n) || n < 18 || n > 120) {
    throw new ErrorHttp(422, "La 'edad' debe ser un numero entero entre 18 y 120.");
  }
  return n;
}

// Hash ficticio para igualar el tiempo de respuesta cuando el correo no existe
const HASH_FICTICIO = bcrypt.hashSync('hash-ficticio-sin-usuario', 10);

/**
 * Los hashes semilla usan el prefijo $2y$ (PHP). El algoritmo es identico a $2b$;
 * se normaliza el prefijo para que bcryptjs los verifique sin depender de su version.
 */
function normalizarHash(hash) {
  return typeof hash === 'string' ? hash.replace(/^\$2y\$/, '$2b$') : hash;
}

class AuthController {
  /** POST /api/auth/login  { correo, password } */
  static async login(req, res) {
    const correo = String(req.body?.correo ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!correo || !password) {
      throw new ErrorHttp(400, "Los campos 'correo' y 'password' son obligatorios.");
    }

    const usuario = await UsuarioDAO.buscarPorCorreo(correo);
    const valido = await bcrypt.compare(password, normalizarHash(usuario?.passwordHash ?? HASH_FICTICIO));
    if (!usuario || !valido) {
      throw new ErrorHttp(401, 'Correo o contrasena incorrectos.');
    }

    res.json({ token: emitirToken(usuario), usuario: usuario.aSesion() });
  }

  /**
   * POST /api/auth/register  (multipart/form-data o JSON)
   * Campos: nombre_completo, correo, password, rol, edad, cedula, whatsapp, ubicacion,
   *         descripcion_publica, respuestas_compromiso_json
   * Archivos opcionales: doc_cedula, doc_adicional
   */
  static async registrar(req, res) {
    const b = req.body ?? {};

    const nombreCompleto = textoRequerido(b.nombre_completo, 'nombre_completo', 150);
    const correo = textoRequerido(b.correo, 'correo', 150).toLowerCase();
    if (!REGEX_CORREO.test(correo)) throw new ErrorHttp(422, "El 'correo' no tiene un formato valido.");

    const password = typeof b.password === 'string' ? b.password : '';
    if (password.length < 8) throw new ErrorHttp(422, "La 'password' debe tener al menos 8 caracteres.");
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new ErrorHttp(422, "La 'password' no puede superar 72 bytes.");
    }

    const rol = textoRequerido(b.rol, 'rol', 20);
    if (!Usuario.ROLES.includes(rol)) {
      throw new ErrorHttp(422, `El 'rol' debe ser uno de: ${Usuario.ROLES.join(', ')}.`);
    }

    const whatsapp = textoOpcional(b.whatsapp, 'whatsapp', 20);
    if (whatsapp && !REGEX_WHATSAPP.test(whatsapp)) {
      throw new ErrorHttp(422, "El 'whatsapp' no tiene un formato valido.");
    }
    if (rol === 'Rescatista' && !whatsapp) {
      throw new ErrorHttp(422, "El 'whatsapp' es obligatorio para el rol Rescatista.");
    }

    const respuestasCompromiso = parsearRespuestasCompromiso(b.respuestas_compromiso_json);
    const docCedulaUrl = urlPublica(archivoDeCampo(req, 'doc_cedula'));
    const docAdicionalUrl = urlPublica(archivoDeCampo(req, 'doc_adicional'));

    // Misma condicion que el CHECK chk_usuarios_requisitos_minimos de MySQL
    const requisitosMinimosCompletos = Boolean(docCedulaUrl && docAdicionalUrl && respuestasCompromiso);

    if (await UsuarioDAO.buscarPorCorreo(correo)) {
      throw new ErrorHttp(409, 'El correo ya esta registrado.');
    }

    const idUsuario = await UsuarioDAO.crear({
      nombre_completo: nombreCompleto,
      correo,
      password_hash: await bcrypt.hash(password, COSTO_BCRYPT),
      rol,
      edad: parsearEdad(b.edad),
      cedula: textoOpcional(b.cedula, 'cedula', 20),
      whatsapp,
      ubicacion: textoOpcional(b.ubicacion, 'ubicacion', 150),
      descripcion_publica: textoOpcional(b.descripcion_publica, 'descripcion_publica', 2000),
      doc_cedula_url: docCedulaUrl,
      doc_adicional_url: docAdicionalUrl,
      respuestas_compromiso_json: respuestasCompromiso,
      requisitos_minimos_completos: requisitosMinimosCompletos,
    });

    const usuario = await UsuarioDAO.buscarPorId(idUsuario);
    res.status(201).json({ token: emitirToken(usuario), usuario });
  }

  /** GET /api/auth/perfil  (requiere token) */
  static async perfil(req, res) {
    const usuario = await UsuarioDAO.buscarPorId(req.usuario.idUsuario);
    if (!usuario) throw new ErrorHttp(404, 'Usuario no encontrado.');
    res.json(usuario);
  }
}

module.exports = AuthController;
