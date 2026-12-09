/**
 * Panel Publicador > Solicitudes Recibidas (CUS-01.4).
 * Evaluacion conectada a PATCH /api/solicitudes/:id/estado siguiendo la maquina RN-01:
 *   Pendiente -> En entrevista -> Aprobada | Rechazada  (estados finales sin edicion)
 */
import { api } from './api.js';
import {
  escapar, activarRespaldoImagenes, estadoVacio, avisar, confirmar, urlDocumento, urlWhatsapp,
} from './ui.js';
import { CARGANDO, tarjetaBase, detalleComun } from './solicitudes.js';
import { cargarMascotas } from './catalogo.js';

const ESTADOS_ABIERTOS = ['Pendiente', 'En entrevista'];

let solicitudesActuales = [];

const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------
// Render
// ------------------------------------------------------------------

/** Banner rojo RF-04 cuando el adoptante tiene devoluciones previas. */
function bannerRF04(a) {
  if (!(a.historialDevoluciones > 0)) return '';
  return `
    <div class="alert alert-danger banner-rf04 rounded-0 rounded-top mb-0 d-flex gap-2 align-items-start" role="alert">
      <i class="bi bi-exclamation-octagon-fill fs-5" aria-hidden="true"></i>
      <div>
        <strong>Alerta RF-04:</strong> ${escapar(a.nombreCompleto)} registra
        <strong>${escapar(a.historialDevoluciones)} devolución(es)</strong> previa(s) de mascotas adoptadas.
        Evalúa esta solicitud con precaución.
      </div>
    </div>`;
}

function enlacesDocumentos(a) {
  const docs = [
    ['Cédula', urlDocumento(a.docCedulaUrl)],
    ['Documento adicional', urlDocumento(a.docAdicionalUrl)],
  ];
  return `
    <div class="d-flex flex-wrap gap-2 mb-2">
      ${docs.map(([nombre, url]) => (url
    ? `<a class="btn btn-outline-secondary btn-sm" href="${escapar(url)}" target="_blank" rel="noopener">
             <i class="bi bi-file-earmark-text me-1" aria-hidden="true"></i>${nombre}
           </a>`
    : `<span class="badge text-bg-light border">${nombre}: no adjuntado</span>`)).join('')}
    </div>`;
}

function datosAdoptante(a) {
  const whatsapp = urlWhatsapp(a.whatsapp);
  return `
    <div class="small mb-2">
      <p class="mb-1"><i class="bi bi-person me-1" aria-hidden="true"></i><strong>${escapar(a.nombreCompleto)}</strong>${a.edad ? ` &middot; ${escapar(a.edad)} años` : ''}</p>
      ${a.ubicacion ? `<p class="mb-1 text-body-secondary"><i class="bi bi-geo-alt me-1" aria-hidden="true"></i>${escapar(a.ubicacion)}</p>` : ''}
      <p class="mb-1 text-body-secondary">
        <i class="bi bi-envelope me-1" aria-hidden="true"></i><a href="mailto:${escapar(a.correo)}">${escapar(a.correo)}</a>
        ${whatsapp ? ` &middot; <a href="${escapar(whatsapp)}" target="_blank" rel="noopener"><i class="bi bi-whatsapp me-1" aria-hidden="true"></i>${escapar(a.whatsapp)}</a>` : ''}
      </p>
    </div>
    ${enlacesDocumentos(a)}`;
}

function respuestasYNota(s) {
  if (Array.isArray(s.respuestasFormulario) && s.respuestasFormulario.length) {
    return `
      <details class="respuestas-formulario mb-2">
        <summary class="small fw-semibold">Respuestas al formulario (${s.respuestasFormulario.length})</summary>
        <dl class="small mt-2 mb-0">
          ${s.respuestasFormulario.map((r) => `
            <dt class="fw-semibold">${escapar(r.pregunta)}</dt>
            <dd class="mb-2">${escapar(r.respuesta)}</dd>`).join('')}
        </dl>
      </details>`;
  }
  if (s.notaInteres) {
    return `
      <div class="nota-interes small mb-2">
        <span class="fw-semibold d-block mb-1">Nota de interés</span>
        <span class="fst-italic">"${escapar(s.notaInteres)}"</span>
      </div>`;
  }
  return '';
}

/** "2026-12-15T10:00" en hora local, para el atributo min del datetime-local. */
function ahoraLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/** Controles de evaluacion segun el estado actual (RN-01). */
function controlesEvaluacion(s) {
  const id = escapar(s.idSolicitud);

  if (s.estado === 'Pendiente') {
    return `
      <form class="form-evaluacion" data-accion="entrevista" data-id="${id}" novalidate>
        <p class="small fw-semibold mb-2"><i class="bi bi-calendar-plus me-1" aria-hidden="true"></i>Agendar entrevista</p>
        <div class="row g-2">
          <div class="col-12 col-sm-5">
            <label class="form-label small mb-1" for="fecha-${id}">Fecha y hora <span class="text-danger">*</span></label>
            <input type="datetime-local" class="form-control form-control-sm" id="fecha-${id}" name="fechaEntrevista"
                   min="${ahoraLocal()}" required>
            <div class="invalid-feedback">Indica una fecha y hora futura.</div>
          </div>
          <div class="col-12 col-sm-7">
            <label class="form-label small mb-1" for="obs-${id}">Observaciones (opcional)</label>
            <textarea class="form-control form-control-sm" id="obs-${id}" name="observaciones" rows="1" maxlength="2000"
                      placeholder="Ej. Entrevista virtual por videollamada"></textarea>
          </div>
        </div>
        <div class="d-flex justify-content-end mt-2">
          <button type="submit" class="btn btn-primary btn-sm">
            <i class="bi bi-calendar-check me-1" aria-hidden="true"></i>Agendar entrevista
          </button>
        </div>
      </form>`;
  }

  if (s.estado === 'En entrevista') {
    return `
      <div class="form-evaluacion" data-id="${id}">
        <p class="small fw-semibold mb-2"><i class="bi bi-clipboard-check me-1" aria-hidden="true"></i>Decisión final</p>
        <label class="form-label small mb-1" for="obs-${id}">Observaciones del evaluador</label>
        <textarea class="form-control form-control-sm mb-2" id="obs-${id}" name="observaciones" rows="2" maxlength="2000"
                  placeholder="Resultado de la entrevista, acuerdos, motivo de la decisión...">${escapar(s.observacionesEvaluador ?? '')}</textarea>
        <div class="d-flex flex-column flex-sm-row justify-content-end gap-2">
          <button type="button" class="btn btn-outline-danger btn-sm" data-decision="Rechazada">
            <i class="bi bi-x-circle me-1" aria-hidden="true"></i>Rechazar Solicitud
          </button>
          <button type="button" class="btn btn-success btn-sm" data-decision="Aprobada">
            <i class="bi bi-check-circle me-1" aria-hidden="true"></i>Aprobar Adopción
          </button>
        </div>
      </div>`;
  }

  // Aprobada / Rechazada: estado final, sin controles de edicion (RN-01)
  const aprobada = s.estado === 'Aprobada';
  return `
    <p class="estado-final small mb-0 ${aprobada ? 'text-success-emphasis' : 'text-body-secondary'}">
      <i class="bi bi-lock-fill me-1" aria-hidden="true"></i>
      Estado final: <strong>${escapar(s.estado)}</strong>. La solicitud está cerrada y no admite cambios.
    </p>`;
}

function tarjetaEvaluacion(s) {
  const a = s.adoptante ?? {};
  return tarjetaBase(s, `${datosAdoptante(a)}${respuestasYNota(s)}${detalleComun(s)}`, {
    atributos: `data-id-solicitud="${escapar(s.idSolicitud)}"`,
    cabecera: bannerRF04(a),
    pie: controlesEvaluacion(s),
  });
}

function resumen(solicitudes) {
  const contar = (estado) => solicitudes.filter((s) => s.estado === estado).length;
  return `
    <p class="small text-body-secondary mb-0" role="status">
      ${solicitudes.length} solicitud(es): ${contar('Pendiente')} pendiente(s),
      ${contar('En entrevista')} en entrevista, ${contar('Aprobada')} aprobada(s), ${contar('Rechazada')} rechazada(s).
    </p>`;
}

export async function cargarSolicitudesRecibidas() {
  const contenedor = $('lista-panel');
  contenedor.innerHTML = CARGANDO;
  try {
    solicitudesActuales = await api.solicitudes();
    contenedor.innerHTML = solicitudesActuales.length
      ? resumen(solicitudesActuales) + solicitudesActuales.map(tarjetaEvaluacion).join('')
      : estadoVacio('inbox', 'No tienes solicitudes recibidas', 'Aquí aparecerán las solicitudes para tus mascotas publicadas.');
    activarRespaldoImagenes(contenedor);
  } catch (err) {
    contenedor.innerHTML = estadoVacio('exclamation-circle', 'No se pudieron cargar las solicitudes', err.message);
  }
}

// ------------------------------------------------------------------
// Acciones
// ------------------------------------------------------------------

function bloquearTarjeta(tarjeta, bloquear) {
  tarjeta.querySelectorAll('.tarjeta-solicitud__pie button, .tarjeta-solicitud__pie input, .tarjeta-solicitud__pie textarea')
    .forEach((el) => { el.disabled = bloquear; });
}

async function enviarCambio(tarjeta, idSolicitud, datos, mensajeExito) {
  bloquearTarjeta(tarjeta, true);
  try {
    const resultado = await api.cambiarEstadoSolicitud(idSolicitud, datos);
    let mensaje = mensajeExito;
    if (resultado.solicitudesRechazadasAutomaticamente > 0) {
      mensaje += ` ${resultado.solicitudesRechazadasAutomaticamente} solicitud(es) abierta(s) de esta mascota se rechazaron automáticamente.`;
    }
    avisar(mensaje, 'success');
    await cargarSolicitudesRecibidas();
    if (datos.estado === 'Aprobada') cargarMascotas(); // la mascota sale del catalogo (Adoptada)
  } catch (err) {
    avisar(err.message, 'danger');
    bloquearTarjeta(tarjeta, false);
  }
}

/** "2026-12-15T10:00" -> "2026-12-15 10:00" */
function formatearFechaEntrevista(valor) {
  return valor.replace('T', ' ');
}

function agendarEntrevista(form) {
  const input = form.querySelector('[name="fechaEntrevista"]');
  const valor = input.value;
  input.setCustomValidity(valor && new Date(valor) > new Date() ? '' : 'Debe ser una fecha futura');
  form.classList.add('was-validated');
  if (!form.checkValidity()) return;

  const observaciones = form.querySelector('[name="observaciones"]').value.trim();
  enviarCambio(form.closest('.tarjeta-solicitud'), form.dataset.id, {
    estado: 'En entrevista',
    fechaEntrevista: formatearFechaEntrevista(valor),
    observaciones_evaluador: observaciones || undefined,
  }, 'Entrevista agendada.');
}

async function decidir(boton) {
  const contenedor = boton.closest('.form-evaluacion');
  const tarjeta = boton.closest('.tarjeta-solicitud');
  const id = contenedor.dataset.id;
  const decision = boton.dataset.decision;
  const solicitud = solicitudesActuales.find((s) => String(s.idSolicitud) === String(id));
  const nombreMascota = solicitud?.mascota?.nombre ?? 'la mascota';
  const observaciones = contenedor.querySelector('[name="observaciones"]').value.trim();

  let ok;
  if (decision === 'Aprobada') {
    const otrasAbiertas = solicitudesActuales.filter((s) =>
      s.idMascota === solicitud?.idMascota && s.idSolicitud !== solicitud?.idSolicitud && ESTADOS_ABIERTOS.includes(s.estado)).length;
    ok = await confirmar({
      titulo: 'Aprobar adopción',
      textoBoton: 'Sí, aprobar adopción',
      claseBoton: 'btn-success',
      mensajeHtml: `
        <p>Vas a aprobar la adopción de <strong>${escapar(nombreMascota)}</strong> para
        <strong>${escapar(solicitud?.adoptante?.nombreCompleto)}</strong>.</p>
        <div class="alert alert-warning small mb-0">
          <i class="bi bi-exclamation-triangle-fill me-1" aria-hidden="true"></i>
          La mascota pasará a <strong>Adoptada</strong> y dejará de aparecer en el catálogo.
          ${otrasAbiertas > 0
    ? `Las <strong>${otrasAbiertas}</strong> solicitud(es) abierta(s) restantes de esta mascota se rechazarán automáticamente.`
    : 'Las demás solicitudes abiertas de esta mascota, si las hubiera, se rechazarán automáticamente.'}
          Esta acción no se puede deshacer.
        </div>`,
    });
  } else {
    ok = await confirmar({
      titulo: 'Rechazar solicitud',
      textoBoton: 'Sí, rechazar',
      claseBoton: 'btn-danger',
      mensajeHtml: `<p class="mb-0">Vas a rechazar la solicitud de <strong>${escapar(solicitud?.adoptante?.nombreCompleto)}</strong>
        para <strong>${escapar(nombreMascota)}</strong>. Es un estado final y no se puede deshacer.</p>`,
    });
  }
  if (!ok) return;

  enviarCambio(tarjeta, id, { estado: decision, observaciones_evaluador: observaciones || undefined },
    decision === 'Aprobada' ? `Adopción de ${nombreMascota} aprobada.` : 'Solicitud rechazada.');
}

export function iniciarPanelSolicitudes() {
  const contenedor = $('lista-panel');
  contenedor.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-accion="entrevista"]');
    if (!form) return;
    e.preventDefault();
    agendarEntrevista(form);
  });
  contenedor.addEventListener('click', (e) => {
    const boton = e.target.closest('button[data-decision]');
    if (boton) decidir(boton);
  });
}
