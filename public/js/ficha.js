/**
 * Ficha de mascota (GET /api/mascotas/:id) y envio de la solicitud de adopcion.
 */
import { api } from './api.js';
import { obtenerUsuario } from './sesion.js';
import {
  escapar, urlImagen, activarRespaldoImagenes, modal, ocultarModal, cambiarModal, avisar,
  mostrarMensaje, botonCargando, insigniaEstado, etiquetaRol, estadoVacio, urlWhatsapp,
} from './ui.js';
import { pedirLogin } from './auth.js';

let mascotaActual = null;

const $ = (id) => document.getElementById(id);

function contenidoFicha(m) {
  const p = m.publicador ?? {};
  return `
    <div class="row g-3 g-md-4">
      <div class="col-12 col-md-5">
        <img class="ficha__foto" src="${escapar(urlImagen(m.fotoUrl))}" alt="Foto de ${escapar(m.nombre)}">
      </div>
      <div class="col-12 col-md-7">
        <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
          ${insigniaEstado(m.estado)}
          ${m.tieneCondicionesEspeciales ? `
            <span class="badge insignia-condiciones">
              <i class="bi bi-heart-pulse-fill me-1" aria-hidden="true"></i>Condiciones especiales
            </span>` : ''}
        </div>
        <h3 class="h4 mb-3">${escapar(m.nombre)}</h3>

        <dl class="row ficha__datos mb-2">
          <div class="col-6 col-sm-4"><dt>Especie / Raza</dt><dd>${escapar(m.especieRaza)}</dd></div>
          <div class="col-6 col-sm-4"><dt>Edad</dt><dd>${escapar(m.edad)}</dd></div>
          <div class="col-6 col-sm-4"><dt>Tamaño</dt><dd>${escapar(m.tamano)}</dd></div>
        </dl>

        ${m.tieneCondicionesEspeciales ? `
          <div class="aviso-condiciones mb-3">
            <p class="fw-semibold mb-1"><i class="bi bi-heart-pulse me-1" aria-hidden="true"></i>Condiciones especiales</p>
            <p class="mb-0 small">${escapar(m.detalleCondicionesEspeciales)}</p>
          </div>` : ''}

        ${m.descripcion ? `
          <h4 class="h6">Descripción</h4>
          <p class="mb-3">${escapar(m.descripcion)}</p>` : ''}
      </div>
    </div>

    <section class="tarjeta-publicador mt-3" aria-labelledby="ficha-publicador-titulo">
      <h4 class="h6 mb-2" id="ficha-publicador-titulo">Publicado por</h4>
      <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
        <span class="fw-semibold">${escapar(p.nombreCompleto)}</span>
        ${p.rol ? etiquetaRol(p.rol) : ''}
      </div>
      ${p.ubicacion ? `<p class="small text-body-secondary mb-1"><i class="bi bi-geo-alt me-1" aria-hidden="true"></i>${escapar(p.ubicacion)}</p>` : ''}
      ${p.descripcionPublica ? `<p class="small mb-0">${escapar(p.descripcionPublica)}</p>` : ''}
    </section>`;
}

/** Explica por que el usuario actual no puede solicitar (o null si puede). */
function motivoNoSolicitar(m) {
  const usuario = obtenerUsuario();
  if (m.estado !== 'Disponible') return 'Esta mascota ya fue adoptada.';
  if (!usuario) return null; // al pulsar se pide iniciar sesion
  if (usuario.rol !== 'Adoptante') return 'Solo las cuentas de Adoptante pueden solicitar adopciones.';
  if (!usuario.requisitosMinimosCompletos) {
    return 'Tu registro está incompleto: necesitas cédula, documento adicional y preguntas de compromiso para solicitar.';
  }
  return null;
}

function actualizarBotonSolicitar() {
  const boton = $('btn-solicitar');
  const aviso = $('ficha-aviso');
  if (!mascotaActual) {
    boton.disabled = true;
    aviso.textContent = '';
    return;
  }
  const motivo = motivoNoSolicitar(mascotaActual);
  boton.disabled = Boolean(motivo);
  aviso.className = `small me-sm-auto align-self-center ${motivo ? 'text-warning-emphasis' : 'text-body-secondary'}`;
  aviso.textContent = motivo ?? (obtenerUsuario() ? '' : 'Inicia sesión como Adoptante para solicitar.');
}

export async function abrirFicha(idMascota) {
  mascotaActual = null;
  $('ficha-titulo').textContent = 'Ficha de la mascota';
  $('ficha-contenido').innerHTML = `
    <div class="d-flex justify-content-center py-5">
      <div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div>
    </div>`;
  actualizarBotonSolicitar();
  modal('modal-ficha').show();

  try {
    const mascota = await api.mascota(idMascota);
    mascotaActual = mascota;
    $('ficha-titulo').textContent = mascota.nombre;
    $('ficha-contenido').innerHTML = contenidoFicha(mascota);
    activarRespaldoImagenes($('ficha-contenido'));
  } catch (err) {
    $('ficha-contenido').innerHTML = estadoVacio('exclamation-circle', 'No se pudo cargar la ficha', err.message);
  }
  actualizarBotonSolicitar();
}

// ------------------------------------------------------------------
// Solicitud de adopcion
// ------------------------------------------------------------------

function camposSolicitud(m) {
  const intro = `<p class="small text-body-secondary">Solicitud para <strong>${escapar(m.nombre)}</strong>, publicada por ${escapar(m.publicador?.nombreCompleto)}.</p>`;

  if (m.tipoSolicitud === 'nota_interes') {
    // Contacto directo con el rescatista si tiene WhatsApp registrado
    const whatsapp = urlWhatsapp(m.publicador?.whatsapp,
      `Hola ${m.publicador?.nombreCompleto ?? ''}, vi a ${m.nombre} en Adopta un Amigo y me interesa su adopción.`);
    const contacto = whatsapp ? `
      <div class="contacto-whatsapp d-flex flex-column flex-sm-row align-items-sm-center gap-2 mt-3">
        <a class="btn btn-whatsapp" href="${escapar(whatsapp)}" target="_blank" rel="noopener">
          <i class="bi bi-whatsapp me-1" aria-hidden="true"></i>Contactar por WhatsApp
        </a>
        <span class="small text-body-secondary">${escapar(m.publicador.whatsapp)} &middot; La solicitud formal se registra con tu nota.</span>
      </div>` : '';
    return `${intro}
      <label for="sol-nota" class="form-label">Nota de interés para el rescatista</label>
      <textarea class="form-control" id="sol-nota" rows="4" maxlength="2000" required
                placeholder="Cuéntale por qué quieres adoptar y tu disponibilidad para conocer a la mascota."></textarea>
      <div class="invalid-feedback">Escribe una nota de interés.</div>
      ${contacto}`;
  }

  const preguntas = m.formulario?.preguntas ?? [];
  if (preguntas.length === 0) {
    return `${intro}<p class="mb-0">Este refugio no tiene preguntas adicionales. Puedes enviar tu solicitud directamente.</p>`;
  }
  return `${intro}
    <p class="small mb-3">Responde el formulario del refugio:</p>
    ${preguntas.map((pregunta, i) => `
      <div class="mb-3">
        <label for="sol-resp-${i}" class="form-label">${i + 1}. ${escapar(pregunta)}</label>
        <textarea class="form-control" id="sol-resp-${i}" data-respuesta rows="2" maxlength="2000" required></textarea>
        <div class="invalid-feedback">Esta pregunta es obligatoria.</div>
      </div>`).join('')}`;
}

function iniciarSolicitud() {
  if (!mascotaActual) return;
  if (!obtenerUsuario()) {
    const id = mascotaActual.idMascota;
    // Tras iniciar sesion se vuelve a abrir la ficha para continuar la solicitud
    cambiarModal('modal-ficha', 'modal-login', () =>
      pedirLogin('Inicia sesión como Adoptante para solicitar la adopción.', () => abrirFicha(id)));
    return;
  }
  if (motivoNoSolicitar(mascotaActual)) return;

  const m = mascotaActual;
  cambiarModal('modal-ficha', 'modal-solicitud', () => {
    $('solicitud-titulo').textContent = `Solicitar adopción de ${m.nombre}`;
    $('solicitud-campos').innerHTML = camposSolicitud(m);
    $('form-solicitud').classList.remove('was-validated');
    mostrarMensaje($('solicitud-error'), null);
  });
}

async function enviarSolicitud(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const m = mascotaActual;
  if (!m) return;

  // Rechaza textos con solo espacios
  form.querySelectorAll('textarea').forEach((t) => t.setCustomValidity(t.value.trim() ? '' : 'Obligatorio'));
  form.classList.add('was-validated');
  if (!form.checkValidity()) return;

  const datos = { idMascota: m.idMascota };
  if (m.tipoSolicitud === 'nota_interes') {
    datos.notaInteres = $('sol-nota').value.trim();
  } else if (m.formulario?.preguntas?.length) {
    datos.respuestasFormulario = [...form.querySelectorAll('[data-respuesta]')].map((t) => t.value.trim());
  }

  mostrarMensaje($('solicitud-error'), null);
  const restaurar = botonCargando($('btn-enviar-solicitud'), 'Enviando...');
  try {
    await api.crearSolicitud(datos);
    ocultarModal('modal-solicitud');
    avisar(`Solicitud enviada para ${m.nombre}. Puedes seguirla en "Mis Solicitudes".`, 'success');
    window.dispatchEvent(new CustomEvent('solicitud:creada'));
  } catch (err) {
    mostrarMensaje($('solicitud-error'), err.message);
  } finally {
    restaurar();
  }
}

export function iniciarFicha() {
  $('btn-solicitar').addEventListener('click', iniciarSolicitud);
  $('form-solicitud').addEventListener('submit', enviarSolicitud);
  // Si cambia la sesion con la ficha abierta, se recalcula el boton
  window.addEventListener('sesion:cambio', actualizarBotonSolicitar);
}
