/**
 * Control - Filtro de seguridad: autenticacion JWT y autorizacion RBAC por rol.
 *
 * Uso:
 *   router.get('/ruta', autenticar, autorizar('Refugio', 'Rescatista'), handler)
 */
const jwt = require('jsonwebtoken');
const { ErrorHttp } = require('./ErrorHttp');
const Usuario = require('../entidades/Usuario');

const JWT_EXPIRACION = process.env.JWT_EXPIRES_IN || '8h';

function secreto() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET no esta definido en .env');
  return s;
}

/** Firma el token de sesion con los datos minimos para RBAC. */
function emitirToken(usuario) {
  return jwt.sign(
    { sub: String(usuario.idUsuario), rol: usuario.rol, nombre: usuario.nombreCompleto },
    secreto(),
    { expiresIn: JWT_EXPIRACION }
  );
}

/** Verifica el header `Authorization: Bearer <token>` y deja la sesion en req.usuario. */
function autenticar(req, res, next) {
  const header = req.headers.authorization || '';
  const [esquema, token] = header.split(' ');
  if (esquema !== 'Bearer' || !token) {
    return next(new ErrorHttp(401, 'Se requiere autenticacion (token Bearer).'));
  }
  try {
    const payload = jwt.verify(token, secreto());
    if (!Usuario.ROLES.includes(payload.rol)) {
      return next(new ErrorHttp(401, 'Token con rol invalido.'));
    }
    req.usuario = { idUsuario: Number(payload.sub), rol: payload.rol, nombre: payload.nombre };
    return next();
  } catch (err) {
    const mensaje = err.name === 'TokenExpiredError' ? 'La sesion ha expirado.' : 'Token invalido.';
    return next(new ErrorHttp(401, mensaje));
  }
}

/** Restringe el acceso a los roles indicados. Debe ir despues de `autenticar`. */
function autorizar(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.usuario) return next(new ErrorHttp(401, 'Se requiere autenticacion.'));
    if (!rolesPermitidos.includes(req.usuario.rol)) {
      return next(new ErrorHttp(403, `Acceso restringido a: ${rolesPermitidos.join(', ')}.`));
    }
    return next();
  };
}

module.exports = { emitirToken, autenticar, autorizar };
