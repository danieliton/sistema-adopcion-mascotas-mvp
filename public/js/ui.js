/**
 * Utilidades de interfaz: escape de HTML, avisos (toasts), modales y formato.
 */

const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapa texto para insertarlo de forma segura en plantillas HTML. */
export function escapar(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);
}

/** Imagen de respaldo cuando una foto no existe o falla al cargar. */
export const IMAGEN_RESPALDO = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">' +
  '<rect width="400" height="300" fill="#e2e8f0"/>' +
  '<text x="200" y="158" font-family="system-ui,sans-serif" font-size="20" fill="#64748b" text-anchor="middle">Sin foto</text>' +
  '</svg>'
);

/** Solo acepta rutas locales (/uploads, /mockups) o http(s); si no, usa la imagen de respaldo. */
export function urlImagen(url) {
  if (typeof url === 'string' && (/^\/[^/]/.test(url) || /^https?:\/\//i.test(url))) return url;
  return IMAGEN_RESPALDO;
}

/** Reemplaza por la imagen de respaldo las <img> que fallen dentro de `contenedor`. */
export function activarRespaldoImagenes(contenedor) {
  contenedor.querySelectorAll('img').forEach((img) => {
    img.addEventListener('error', () => { img.src = IMAGEN_RESPALDO; }, { once: true });
  });
}

/** Muestra un aviso temporal (toast). tipo: success | danger | warning | info */
export function avisar(mensaje, tipo = 'info') {
  const contenedor = document.getElementById('contenedor-avisos');
  const iconos = { success: 'check-circle-fill', danger: 'x-octagon-fill', warning: 'exclamation-triangle-fill', info: 'info-circle-fill' };
  const el = document.createElement('div');
  el.className = `toast align-items-center text-bg-${tipo} border-0`;
  el.setAttribute('role', tipo === 'danger' ? 'alert' : 'status');
  el.innerHTML = `
    <div class="d-flex">
      <div class="toast-body d-flex gap-2">
        <i class="bi bi-${iconos[tipo] ?? iconos.info}" aria-hidden="true"></i>
        <span>${escapar(mensaje)}</span>
      </div>
      <button type="button" class="btn-close ${tipo === 'warning' ? '' : 'btn-close-white'} me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button>
    </div>`;
  contenedor.appendChild(el);
  el.addEventListener('hidden.bs.toast', () => el.remove());
  bootstrap.Toast.getOrCreateInstance(el, { delay: 5000 }).show();
}

export function modal(id) {
  return bootstrap.Modal.getOrCreateInstance(document.getElementById(id));
}

// Bootstrap ignora hide()/show() mientras un modal esta en animacion:
// se registra que modales estan abriendose para esperar a que terminen.
document.addEventListener('show.bs.modal', (e) => { e.target.dataset.abriendo = '1'; });
document.addEventListener('shown.bs.modal', (e) => { delete e.target.dataset.abriendo; });

/** Cierra un modal; si aun esta abriendose, espera a que termine la animacion. */
export function ocultarModal(id) {
  const el = document.getElementById(id);
  if (el.dataset.abriendo) {
    el.addEventListener('shown.bs.modal', () => setTimeout(() => modal(id).hide(), 0), { once: true });
  } else {
    modal(id).hide();
  }
}

/** Cierra el modal `desde` y abre `hacia` cuando el primero termina de ocultarse. */
export function cambiarModal(desde, hacia, alAbrir) {
  const elDesde = document.getElementById(desde);
  const abrirDestino = () => {
    alAbrir?.();
    modal(hacia).show();
  };

  if (elDesde.dataset.abriendo) {
    // setTimeout: deja que el listener de `document` limpie la marca antes de reintentar
    elDesde.addEventListener('shown.bs.modal', () => setTimeout(() => cambiarModal(desde, hacia, alAbrir), 0), { once: true });
    return;
  }
  if (!elDesde.classList.contains('show')) {
    abrirDestino();
    return;
  }
  elDesde.addEventListener('hidden.bs.modal', abrirDestino, { once: true });
  modal(desde).hide();
}

/**
 * Modal de confirmacion. Devuelve una promesa que resuelve true si se confirma.
 * `mensajeHtml` se inserta como HTML: quien llama debe escapar los datos variables.
 */
export function confirmar({ titulo, mensajeHtml, textoBoton = 'Confirmar', claseBoton = 'btn-primary' }) {
  const el = document.getElementById('modal-confirmar');
  const boton = document.getElementById('confirmar-aceptar');
  document.getElementById('confirmar-titulo').textContent = titulo;
  document.getElementById('confirmar-mensaje').innerHTML = mensajeHtml;
  boton.textContent = textoBoton;
  boton.className = `btn ${claseBoton}`;

  return new Promise((resolver) => {
    let aceptado = false;
    const alAceptar = () => {
      aceptado = true;
      ocultarModal('modal-confirmar');
    };
    boton.addEventListener('click', alAceptar, { once: true });
    el.addEventListener('hidden.bs.modal', () => {
      boton.removeEventListener('click', alAceptar);
      resolver(aceptado);
    }, { once: true });
    modal('modal-confirmar').show();
  });
}

/** Enlace wa.me a partir de un numero (solo digitos; los numeros de 10 digitos se asumen de Colombia). */
export function urlWhatsapp(numero, mensaje = '') {
  let digitos = String(numero ?? '').replace(/\D/g, '');
  if (digitos.length < 7) return null;
  if (digitos.length === 10) digitos = `57${digitos}`;
  return `https://wa.me/${digitos}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`;
}

/** Solo permite documentos servidos por la propia aplicacion. */
export function urlDocumento(url) {
  return typeof url === 'string' && /^\/(uploads|mockups)\/[\w.-]+$/.test(url) ? url : null;
}

/** Muestra u oculta un mensaje dentro de un contenedor de alerta. */
export function mostrarMensaje(el, mensaje) {
  el.textContent = mensaje ?? '';
  el.classList.toggle('d-none', !mensaje);
}

/** Pone un boton en estado "cargando" y devuelve una funcion para restaurarlo. */
export function botonCargando(boton, texto = 'Procesando...') {
  const original = boton.innerHTML;
  boton.disabled = true;
  boton.innerHTML = `<span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>${escapar(texto)}`;
  return () => {
    boton.disabled = false;
    boton.innerHTML = original;
  };
}

export function formatearFecha(valor) {
  if (!valor) return '';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}

const CLASES_ESTADO = {
  'Pendiente': 'text-bg-secondary',
  'En entrevista': 'text-bg-info',
  'Aprobada': 'text-bg-success',
  'Rechazada': 'text-bg-danger',
  'Disponible': 'text-bg-success',
  'Adoptada': 'text-bg-dark',
};

export function insigniaEstado(estado) {
  return `<span class="badge ${CLASES_ESTADO[estado] ?? 'text-bg-light'}">${escapar(estado)}</span>`;
}

export function etiquetaRol(rol, extra = '') {
  return `<span class="badge rounded-pill etiqueta-rol etiqueta-rol--${escapar(String(rol).toLowerCase())} ${extra}">${escapar(rol)}</span>`;
}

export function estadoVacio(icono, titulo, texto = '') {
  return `
    <div class="estado-vacio">
      <i class="bi bi-${icono}" aria-hidden="true"></i>
      <p class="fw-semibold mb-1">${escapar(titulo)}</p>
      ${texto ? `<p class="small mb-0">${escapar(texto)}</p>` : ''}
    </div>`;
}
