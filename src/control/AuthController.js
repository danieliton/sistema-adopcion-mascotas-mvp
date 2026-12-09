/**
 * Control - Autenticacion (login y perfil de la sesion).
 */
const bcrypt = require('bcryptjs');
const UsuarioDAO = require('../persistencia/UsuarioDAO');
const { emitirToken } = require('./FiltroSeguridadRoles');
const { ErrorHttp } = require('./ErrorHttp');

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

  /** GET /api/auth/perfil  (requiere token) */
  static async perfil(req, res) {
    const usuario = await UsuarioDAO.buscarPorId(req.usuario.idUsuario);
    if (!usuario) throw new ErrorHttp(404, 'Usuario no encontrado.');
    res.json(usuario);
  }
}

module.exports = AuthController;
