/**
 * "Mis Solicitudes" del Adoptante (GET /api/solicitudes) y piezas de tarjeta
 * reutilizadas por el Panel Publicador (js/panel-solicitudes.js).
 */
import { api } from './api.js';
import { escapar, urlImagen, activarRespaldoImagenes, formatearFecha, insigniaEstado, estadoVacio } from './ui.js';

export const CARGANDO = `
  <div class="d-flex justify-content-center py-5">
    <div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div>
  </div>`;

/**
 * Tarjeta comun: foto, nombre de la mascota, estado y fecha.
 * `cuerpo`, `cabecera` y `pie` son HTML ya escapado; cabecera y pie ocupan todo el ancho.
 */
export function tarjetaBase(s, cuerpo, { atributos = '', cabecera = '', pie = '' } = {}) {
  const m = s.mascota ?? {};
  return `
    <article class="card tarjeta-solicitud" ${atributos}>
      ${cabecera}
      <div class="card-body d-flex gap-3">
        <img class="tarjeta-solicitud__foto" src="${escapar(urlImagen(m.fotoUrl))}" alt="Foto de ${escapar(m.nombre)}" loading="lazy">
        <div class="flex-grow-1 min-w-0">
          <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">
            <h2 class="h6 mb-0">${escapar(m.nombre)}</h2>
            ${insigniaEstado(s.estado)}
          </div>
          <p class="small text-body-secondary mb-2">${escapar(m.especieRaza)} &middot; Enviada el ${escapar(formatearFecha(s.fechaSolicitud))}</p>
          ${cuerpo}
        </div>
      </div>
      ${pie ? `<div class="card-footer tarjeta-solicitud__pie">${pie}</div>` : ''}
    </article>`;
}

export function detalleComun(s) {
  return `
    ${s.fechaEntrevista ? `<p class="small mb-1"><i class="bi bi-calendar-event me-1" aria-hidden="true"></i>Entrevista: ${escapar(s.fechaEntrevista)}</p>` : ''}
    ${s.observacionesEvaluador ? `<p class="small mb-0"><i class="bi bi-chat-left-text me-1" aria-hidden="true"></i>${escapar(s.observacionesEvaluador)}</p>` : ''}`;
}

function tarjetaAdoptante(s) {
  return tarjetaBase(s, detalleComun(s));
}

export async function cargarMisSolicitudes() {
  const contenedor = document.getElementById('lista-mis-solicitudes');
  contenedor.innerHTML = CARGANDO;
  try {
    const solicitudes = await api.solicitudes();
    contenedor.innerHTML = solicitudes.length
      ? solicitudes.map(tarjetaAdoptante).join('')
      : estadoVacio('inbox', 'Aún no has enviado solicitudes', 'Explora el catálogo y solicita la adopción de una mascota.');
    activarRespaldoImagenes(contenedor);
  } catch (err) {
    contenedor.innerHTML = estadoVacio('exclamation-circle', 'No se pudieron cargar las solicitudes', err.message);
  }
}
