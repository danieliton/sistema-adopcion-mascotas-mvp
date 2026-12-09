/**
 * Barra de navegacion dinamica segun la sesion y el rol.
 */
import { obtenerUsuario, cerrarSesion } from './sesion.js';
import { escapar, etiquetaRol, modal, avisar } from './ui.js';

/** Pestanas visibles por rol. `ruta` coincide con el hash de la URL. */
export const PESTANAS_POR_ROL = {
  Adoptante: [
    { ruta: 'catalogo', texto: 'Catálogo', icono: 'grid-3x3-gap' },
    { ruta: 'mis-solicitudes', texto: 'Mis Solicitudes', icono: 'card-checklist' },
  ],
  Refugio: [
    { ruta: 'catalogo', texto: 'Catálogo', icono: 'grid-3x3-gap' },
    { ruta: 'panel', texto: 'Panel Publicador', icono: 'clipboard-data' },
  ],
  Rescatista: [
    { ruta: 'catalogo', texto: 'Catálogo', icono: 'grid-3x3-gap' },
    { ruta: 'panel', texto: 'Panel Publicador', icono: 'clipboard-data' },
  ],
};

const PESTANAS_SIN_SESION = [{ ruta: 'catalogo', texto: 'Catálogo', icono: 'grid-3x3-gap' }];

export function pestanasDisponibles() {
  const usuario = obtenerUsuario();
  return usuario ? (PESTANAS_POR_ROL[usuario.rol] ?? PESTANAS_SIN_SESION) : PESTANAS_SIN_SESION;
}

function cerrarMenuMovil() {
  const menu = document.getElementById('menu-principal');
  if (menu.classList.contains('show')) bootstrap.Collapse.getOrCreateInstance(menu).hide();
}

export function renderizarNavbar(rutaActiva) {
  const usuario = obtenerUsuario();
  const contPestanas = document.getElementById('nav-pestanas');
  const contSesion = document.getElementById('nav-sesion');

  contPestanas.innerHTML = pestanasDisponibles().map((p) => `
    <li class="nav-item">
      <a class="nav-link ${p.ruta === rutaActiva ? 'active' : ''}" href="#${p.ruta}"
         ${p.ruta === rutaActiva ? 'aria-current="page"' : ''}>
        <i class="bi bi-${p.icono} me-1" aria-hidden="true"></i>${escapar(p.texto)}
      </a>
    </li>`).join('');

  if (!usuario) {
    contSesion.innerHTML = `
      <button type="button" class="btn btn-outline-light btn-sm" data-accion="login">
        <i class="bi bi-box-arrow-in-right me-1" aria-hidden="true"></i>Iniciar Sesión
      </button>
      <button type="button" class="btn btn-light btn-sm text-primary fw-semibold" data-accion="registro">
        <i class="bi bi-person-plus me-1" aria-hidden="true"></i>Registrarse
      </button>`;
  } else {
    contSesion.innerHTML = `
      <div class="usuario-sesion d-flex align-items-center gap-2">
        <i class="bi bi-person-circle fs-5" aria-hidden="true"></i>
        <span class="fw-semibold text-truncate usuario-sesion__nombre">${escapar(usuario.nombreCompleto)}</span>
        ${etiquetaRol(usuario.rol)}
      </div>
      <button type="button" class="btn btn-outline-light btn-sm" data-accion="logout">
        <i class="bi bi-box-arrow-right me-1" aria-hidden="true"></i>Cerrar Sesión
      </button>`;
  }
}

export function iniciarNavbar() {
  document.getElementById('nav-sesion').addEventListener('click', (e) => {
    const accion = e.target.closest('[data-accion]')?.dataset.accion;
    if (!accion) return;
    cerrarMenuMovil();
    if (accion === 'login') modal('modal-login').show();
    if (accion === 'registro') modal('modal-registro').show();
    if (accion === 'logout') {
      cerrarSesion();
      avisar('Sesión cerrada.', 'info');
    }
  });
  document.getElementById('nav-pestanas').addEventListener('click', (e) => {
    if (e.target.closest('a')) cerrarMenuMovil();
  });
}
