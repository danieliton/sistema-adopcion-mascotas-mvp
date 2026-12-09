/**
 * Panel Publicador (Refugio / Rescatista): navegacion entre sub-pestanas.
 *   solicitudes -> Solicitudes Recibidas (CUS-01.4)
 *   publicar    -> Publicar Mascota (CUS-01.3)
 *   formularios -> Mis Formularios (solo Refugio)
 */
import { obtenerUsuario } from './sesion.js';
import { iniciarPanelSolicitudes, cargarSolicitudesRecibidas } from './panel-solicitudes.js';
import { iniciarPublicar, prepararPublicar } from './publicar.js';
import { iniciarFormularios, cargarFormularios } from './formularios.js';

const SUBVISTAS = {
  solicitudes: { panel: 'panel-solicitudes', cargar: cargarSolicitudesRecibidas },
  publicar: { panel: 'panel-publicar', cargar: prepararPublicar },
  formularios: { panel: 'panel-formularios', cargar: cargarFormularios, soloRol: 'Refugio' },
};

let subvistaActual = 'solicitudes';

function permitida(clave) {
  const rol = SUBVISTAS[clave].soloRol;
  return !rol || obtenerUsuario()?.rol === rol;
}

function mostrarSubvista(clave) {
  if (!SUBVISTAS[clave] || !permitida(clave)) clave = 'solicitudes';
  subvistaActual = clave;

  document.querySelectorAll('#panel-subpestanas [data-subvista]').forEach((boton) => {
    const activa = boton.dataset.subvista === clave;
    boton.classList.toggle('active', activa);
    boton.setAttribute('aria-selected', String(activa));
  });
  for (const [k, sub] of Object.entries(SUBVISTAS)) {
    document.getElementById(sub.panel).classList.toggle('d-none', k !== clave);
  }
  SUBVISTAS[clave].cargar();
}

/** Llamado por el enrutador al entrar a #panel. */
export function cargarPanelPublicador() {
  // "Mis Formularios" solo existe para el rol Refugio
  document.getElementById('subpestana-formularios').classList.toggle('d-none', !permitida('formularios'));
  mostrarSubvista(subvistaActual);
}

export function iniciarPanel() {
  iniciarPanelSolicitudes();
  iniciarPublicar();
  iniciarFormularios();
  document.getElementById('panel-subpestanas').addEventListener('click', (e) => {
    const boton = e.target.closest('[data-subvista]');
    if (boton) mostrarSubvista(boton.dataset.subvista);
  });
  // Al cerrar sesion o cambiar de usuario, se vuelve a la primera sub-pestana
  window.addEventListener('sesion:cambio', () => { subvistaActual = 'solicitudes'; });
}
