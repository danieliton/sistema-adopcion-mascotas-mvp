/**
 * Cliente HTTP de la API REST (/api). Centraliza token, JSON/FormData y errores.
 */
import { obtenerToken, cerrarSesion } from './sesion.js';

const BASE = '/api';

const MENSAJES_POR_ESTADO = {
  400: 'La solicitud tiene datos inválidos.',
  401: 'Tu sesión no es válida. Inicia sesión nuevamente.',
  403: 'No tienes permiso para realizar esta acción.',
  404: 'El recurso solicitado no existe.',
  409: 'La operación entra en conflicto con el estado actual.',
  413: 'El archivo supera el tamaño máximo permitido (5 MB).',
  415: 'Tipo de archivo no permitido.',
  422: 'Revisa los datos ingresados.',
  500: 'Error interno del servidor. Intenta más tarde.',
};

export class ErrorApi extends Error {
  constructor(status, mensaje, datos = null) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.status = status;
    this.datos = datos;
  }
}

async function peticion(ruta, { metodo = 'GET', cuerpo, parametros } = {}) {
  const url = new URL(BASE + ruta, window.location.origin);
  if (parametros) {
    for (const [clave, valor] of Object.entries(parametros)) {
      if (valor !== undefined && valor !== null && valor !== '') url.searchParams.set(clave, valor);
    }
  }

  const headers = { Accept: 'application/json' };
  let body;
  if (cuerpo instanceof FormData) {
    body = cuerpo; // el navegador agrega el boundary de multipart
  } else if (cuerpo !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(cuerpo);
  }

  const token = obtenerToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let respuesta;
  try {
    respuesta = await fetch(url, { method: metodo, headers, body });
  } catch {
    throw new ErrorApi(0, 'No se pudo conectar con el servidor. Verifica tu conexión.');
  }

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    /* respuesta sin cuerpo JSON */
  }

  if (!respuesta.ok) {
    // Token vencido o invalidado: se cierra la sesion local
    if (respuesta.status === 401 && token) {
      cerrarSesion();
      window.dispatchEvent(new CustomEvent('sesion:expirada'));
    }
    const mensaje = datos?.error || MENSAJES_POR_ESTADO[respuesta.status] || `Error inesperado (${respuesta.status}).`;
    throw new ErrorApi(respuesta.status, mensaje, datos);
  }
  return datos;
}

export const api = {
  login: (correo, password) => peticion('/auth/login', { metodo: 'POST', cuerpo: { correo, password } }),
  registrar: (formData) => peticion('/auth/register', { metodo: 'POST', cuerpo: formData }),

  catalogos: () => peticion('/catalogos'),
  mascotas: (filtros) => peticion('/mascotas', { parametros: filtros }),
  mascota: (id) => peticion(`/mascotas/${encodeURIComponent(id)}`),
  publicarMascota: (formData) => peticion('/mascotas', { metodo: 'POST', cuerpo: formData }),

  crearSolicitud: (datos) => peticion('/solicitudes', { metodo: 'POST', cuerpo: datos }),
  solicitudes: () => peticion('/solicitudes'),
  cambiarEstadoSolicitud: (id, datos) =>
    peticion(`/solicitudes/${encodeURIComponent(id)}/estado`, { metodo: 'PATCH', cuerpo: datos }),

  formulariosMios: () => peticion('/formularios/mios'),
  crearFormulario: (datos) => peticion('/formularios', { metodo: 'POST', cuerpo: datos }),
};
