/**
 * Punto de entrada del frontend: enrutamiento por hash y arranque de modulos.
 *   #catalogo         -> todos
 *   #mis-solicitudes  -> Adoptante
 *   #panel            -> Refugio / Rescatista
 */
import { obtenerUsuario } from './sesion.js';
import { avisar, modal } from './ui.js';
import { iniciarNavbar, renderizarNavbar, pestanasDisponibles } from './navbar.js';
import { iniciarCatalogo, cargarCatalogos, cargarMascotas } from './catalogo.js';
import { iniciarFicha } from './ficha.js';
import { iniciarAuth, pedirLogin } from './auth.js';
import { cargarMisSolicitudes } from './solicitudes.js';
import { iniciarPanel, cargarPanelPublicador } from './panel.js';

const VISTAS = {
  'catalogo': { id: 'vista-catalogo', titulo: 'Catálogo' },
  'mis-solicitudes': { id: 'vista-mis-solicitudes', titulo: 'Mis Solicitudes', cargar: cargarMisSolicitudes },
  'panel': { id: 'vista-panel', titulo: 'Panel Publicador', cargar: cargarPanelPublicador },
};

function rutaActual() {
  return window.location.hash.replace(/^#/, '') || 'catalogo';
}

/**
 * Muestra la vista de la ruta actual si el rol la permite; si no, vuelve al catalogo.
 * `ofrecerLogin`: al entrar a una vista protegida sin sesion se abre el login
 * (no se hace al cerrar sesion, solo al navegar).
 */
function navegar({ ofrecerLogin = true } = {}) {
  let ruta = rutaActual();
  const permitidas = pestanasDisponibles().map((p) => p.ruta);

  if (!VISTAS[ruta] || !permitidas.includes(ruta)) {
    if (ofrecerLogin && VISTAS[ruta] && !obtenerUsuario()) {
      pedirLogin('Inicia sesión para acceder a esta sección.');
      modal('modal-login').show();
    }
    ruta = 'catalogo';
    if (window.location.hash && window.location.hash !== '#catalogo') {
      history.replaceState(null, '', '#catalogo');
    }
  }

  for (const [clave, vista] of Object.entries(VISTAS)) {
    document.getElementById(vista.id).classList.toggle('d-none', clave !== ruta);
  }
  document.title = `${VISTAS[ruta].titulo} | Adopta un Amigo`;
  renderizarNavbar(ruta);
  VISTAS[ruta].cargar?.();
}

function iniciar() {
  iniciarNavbar();
  iniciarAuth();
  iniciarFicha();
  iniciarCatalogo();
  iniciarPanel(); // antes del listener de navegacion: reinicia la sub-pestana al cambiar de sesion

  window.addEventListener('hashchange', () => navegar());
  window.addEventListener('sesion:cambio', () => navegar({ ofrecerLogin: false }));
  window.addEventListener('sesion:expirada', () => avisar('Tu sesión expiró. Inicia sesión nuevamente.', 'warning'));
  window.addEventListener('solicitud:creada', () => {
    if (rutaActual() === 'mis-solicitudes') cargarMisSolicitudes();
  });

  navegar();
  cargarCatalogos();
  cargarMascotas();
}

iniciar();
