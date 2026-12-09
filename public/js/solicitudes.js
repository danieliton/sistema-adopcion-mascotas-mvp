/**
 * Listados de solicitudes (GET /api/solicitudes):
 *  - "Mis Solicitudes" para el Adoptante.
 *  - "Panel Publicador" para Refugio/Rescatista, con la alerta RF-04.
 */
import { api } from './api.js';
import { escapar, urlImagen, activarRespaldoImagenes, formatearFecha, insigniaEstado, estadoVacio } from './ui.js';

const CARGANDO = `
  <div class="d-flex justify-content-center py-5">
    <div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div>
  </div>`;

function tarjetaBase(s, cuerpo) {
  const m = s.mascota ?? {};
  return `
    <article class="card tarjeta-solicitud">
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
    </article>`;
}

function detalleComun(s) {
  return `
    ${s.fechaEntrevista ? `<p class="small mb-1"><i class="bi bi-calendar-event me-1" aria-hidden="true"></i>Entrevista: ${escapar(s.fechaEntrevista)}</p>` : ''}
    ${s.observacionesEvaluador ? `<p class="small mb-0"><i class="bi bi-chat-left-text me-1" aria-hidden="true"></i>${escapar(s.observacionesEvaluador)}</p>` : ''}`;
}

function tarjetaAdoptante(s) {
  return tarjetaBase(s, detalleComun(s));
}

function tarjetaPublicador(s) {
  const a = s.adoptante ?? {};
  const alerta = a.alertaDevoluciones ? `
    <span class="badge alerta-rf04">
      <i class="bi bi-exclamation-triangle-fill me-1" aria-hidden="true"></i>RF-04: ${escapar(a.historialDevoluciones)} devolución(es) previa(s)
    </span>` : '';
  return tarjetaBase(s, `
    <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
      <span class="small"><i class="bi bi-person me-1" aria-hidden="true"></i><strong>${escapar(a.nombreCompleto)}</strong></span>
      ${alerta}
    </div>
    ${a.ubicacion ? `<p class="small text-body-secondary mb-1"><i class="bi bi-geo-alt me-1" aria-hidden="true"></i>${escapar(a.ubicacion)}</p>` : ''}
    ${s.notaInteres ? `<p class="small fst-italic mb-1">"${escapar(s.notaInteres)}"</p>` : ''}
    ${detalleComun(s)}`);
}

async function renderizarLista(contenedor, renderizarTarjeta, vacio) {
  contenedor.innerHTML = CARGANDO;
  try {
    const solicitudes = await api.solicitudes();
    contenedor.innerHTML = solicitudes.length
      ? solicitudes.map(renderizarTarjeta).join('')
      : estadoVacio(...vacio);
    activarRespaldoImagenes(contenedor);
  } catch (err) {
    contenedor.innerHTML = estadoVacio('exclamation-circle', 'No se pudieron cargar las solicitudes', err.message);
  }
}

export function cargarMisSolicitudes() {
  return renderizarLista(document.getElementById('lista-mis-solicitudes'), tarjetaAdoptante,
    ['inbox', 'Aún no has enviado solicitudes', 'Explora el catálogo y solicita la adopción de una mascota.']);
}

export function cargarPanelPublicador() {
  return renderizarLista(document.getElementById('lista-panel'), tarjetaPublicador,
    ['inbox', 'No tienes solicitudes recibidas', 'Aquí aparecerán las solicitudes para tus mascotas publicadas.']);
}
