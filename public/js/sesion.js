/**
 * Sesion del usuario: token JWT y datos basicos guardados en localStorage.
 * Emite el evento `sesion:cambio` en window cada vez que inicia o termina la sesion.
 */
const CLAVE_TOKEN = 'adopcion.token';
const CLAVE_USUARIO = 'adopcion.usuario';

function notificarCambio() {
  window.dispatchEvent(new CustomEvent('sesion:cambio', { detail: { usuario: obtenerUsuario() } }));
}

/** Lee la fecha de expiracion (exp) del JWT sin validar la firma (eso lo hace el backend). */
function tokenExpirado(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(base64));
    return typeof exp === 'number' && exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

export function obtenerToken() {
  const token = localStorage.getItem(CLAVE_TOKEN);
  if (token && tokenExpirado(token)) {
    limpiar();
    return null;
  }
  return token;
}

export function obtenerUsuario() {
  if (!obtenerToken()) return null;
  try {
    return JSON.parse(localStorage.getItem(CLAVE_USUARIO));
  } catch {
    return null;
  }
}

export function haySesion() {
  return obtenerUsuario() !== null;
}

/** Guarda solo los datos necesarios para la interfaz (sin documentos ni datos sensibles). */
export function guardarSesion(token, usuario) {
  const datos = {
    idUsuario: usuario.idUsuario,
    nombreCompleto: usuario.nombreCompleto,
    correo: usuario.correo,
    rol: usuario.rol,
    requisitosMinimosCompletos: Boolean(usuario.requisitosMinimosCompletos),
  };
  localStorage.setItem(CLAVE_TOKEN, token);
  localStorage.setItem(CLAVE_USUARIO, JSON.stringify(datos));
  notificarCambio();
}

function limpiar() {
  localStorage.removeItem(CLAVE_TOKEN);
  localStorage.removeItem(CLAVE_USUARIO);
}

export function cerrarSesion() {
  limpiar();
  notificarCambio();
}
