/**
 * Panel Publicador > Mis Formularios (solo rol Refugio).
 *  - Lista: GET /api/formularios/mios
 *  - Crear: POST /api/formularios { id_mascota: null | id, preguntas_json: [...], incluir_preguntas_generales?: bool }
 * Un formulario especifico puede incluir (copiadas al guardar) las preguntas del general vigente.
 * Para cada alcance (general o una mascota) se aplica el formulario mas reciente.
 */
import { api } from './api.js';
import { obtenerUsuario } from './sesion.js';
import { escapar, estadoVacio, avisar, mostrarMensaje, botonCargando, formatearFecha } from './ui.js';
import { CARGANDO } from './solicitudes.js';

const MAX_PREGUNTAS = 30;
const MAX_LARGO = 500;

const $ = (id) => document.getElementById(id);

/** Formulario general vigente del refugio (se actualiza al cargar el listado). */
let generalVigente = null;

// ------------------------------------------------------------------
// Listado
// ------------------------------------------------------------------

function tarjetaFormulario(f, vigente) {
  const alcance = f.alcance === 'general'
    ? '<span class="badge text-bg-primary">General</span>'
    : `<span class="badge dato-chip"><i class="bi bi-tag me-1" aria-hidden="true"></i>${escapar(f.mascotaNombre ?? `Mascota #${f.idMascota}`)}</span>`;
  const conGenerales = f.incluyePreguntasGenerales
    ? '<span class="badge text-bg-info" title="Se copiaron las preguntas del formulario general al crearlo">+ Preguntas generales</span>'
    : '';
  const estado = vigente
    ? '<span class="badge text-bg-success">Vigente</span>'
    : '<span class="badge text-bg-light border" title="Hay un formulario más reciente para el mismo alcance">Reemplazado</span>';
  return `
    <article class="card panel-tarjeta ${vigente ? '' : 'opacity-75'}">
      <div class="card-body">
        <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
          ${alcance} ${conGenerales} ${estado}
          <span class="small text-body-secondary ms-auto">${escapar(formatearFecha(f.fechaCreacion))}</span>
        </div>
        <ol class="small mb-0 ps-3">
          ${(f.preguntas ?? []).map((p) => `<li class="mb-1">${escapar(p)}</li>`).join('')}
        </ol>
      </div>
    </article>`;
}

async function cargarListado() {
  const contenedor = $('lista-formularios');
  contenedor.innerHTML = CARGANDO;
  try {
    const formularios = await api.formulariosMios(); // del mas reciente al mas antiguo
    generalVigente = formularios.find((f) => f.alcance === 'general') ?? null;
    actualizarVistaGenerales();
    const vistos = new Set();
    contenedor.innerHTML = formularios.length
      ? formularios.map((f) => {
        const clave = f.idMascota ?? 'general';
        const vigente = !vistos.has(clave);
        vistos.add(clave);
        return tarjetaFormulario(f, vigente);
      }).join('')
      : estadoVacio('ui-checks', 'Aún no tienes formularios',
        'Crea un formulario general para que los adoptantes respondan tus preguntas al solicitar.');
  } catch (err) {
    contenedor.innerHTML = estadoVacio('exclamation-circle', 'No se pudieron cargar tus formularios', err.message);
  }
}

/** Llena el selector con las mascotas disponibles publicadas por este refugio. */
async function cargarMascotasPropias() {
  const select = $('form-mascota');
  const usuario = obtenerUsuario();
  select.replaceChildren(new Option('Cargando...', ''));
  try {
    const { mascotas } = await api.mascotas({ id_publicador: usuario.idUsuario, estado: 'Disponible' });
    select.replaceChildren(new Option(mascotas.length ? 'Selecciona una mascota disponible' : 'No tienes mascotas disponibles', ''));
    for (const m of mascotas) select.add(new Option(m.nombre, m.idMascota));
  } catch {
    select.replaceChildren(new Option('No se pudieron cargar tus mascotas', ''));
  }
}

export function cargarFormularios() {
  return Promise.all([cargarListado(), cargarMascotasPropias()]);
}

// ------------------------------------------------------------------
// Editor de preguntas
// ------------------------------------------------------------------

function filaPregunta(valor = '') {
  const li = document.createElement('li');
  li.className = 'fila-pregunta d-flex gap-2 align-items-start';
  li.innerHTML = `
    <span class="numero-pregunta small text-body-secondary pt-1" aria-hidden="true"></span>
    <div class="flex-grow-1">
      <input type="text" class="form-control form-control-sm" maxlength="${MAX_LARGO}" required
             placeholder="Escribe una pregunta abierta">
      <div class="invalid-feedback">La pregunta no puede estar vacía.</div>
    </div>
    <button type="button" class="btn btn-outline-danger btn-sm" data-accion="eliminar-pregunta">
      <i class="bi bi-trash" aria-hidden="true"></i><span class="visually-hidden">Eliminar pregunta</span>
    </button>`;
  li.querySelector('input').value = valor;
  return li;
}

/** Renumera, actualiza etiquetas accesibles y evita eliminar la ultima pregunta. */
function actualizarPreguntas() {
  const filas = [...$('form-preguntas').children];
  filas.forEach((li, i) => {
    li.querySelector('.numero-pregunta').textContent = `${i + 1}.`;
    li.querySelector('input').setAttribute('aria-label', `Pregunta ${i + 1}`);
    li.querySelector('[data-accion="eliminar-pregunta"]').disabled = filas.length === 1;
  });
  $('btn-agregar-pregunta').disabled = filas.length >= MAX_PREGUNTAS;
}

function agregarPregunta(valor = '', enfocar = true) {
  const li = filaPregunta(valor);
  $('form-preguntas').appendChild(li);
  actualizarPreguntas();
  if (enfocar) li.querySelector('input').focus();
}

/** Muestra (solo lectura) las preguntas generales que se agregaran si el interruptor esta activo. */
function actualizarVistaGenerales() {
  const interruptor = $('form-incluir-generales');
  const vista = $('form-generales-vista');
  const preguntas = generalVigente?.preguntas ?? [];
  interruptor.disabled = preguntas.length === 0;
  if (interruptor.disabled) interruptor.checked = false;

  const activo = interruptor.checked && $('alcance-mascota').checked;
  $('form-preguntas-titulo').textContent = activo ? 'Preguntas adicionales para esta mascota' : 'Preguntas abiertas';
  if (!preguntas.length) {
    vista.classList.remove('d-none');
    vista.textContent = 'Aún no tienes un formulario general; crea uno para poder incluir sus preguntas.';
    return;
  }
  vista.classList.toggle('d-none', !activo);
  vista.innerHTML = `
    <span class="fw-semibold d-block mb-1">Se incluirán estas ${preguntas.length} preguntas generales:</span>
    <ol class="mb-0 ps-3">${preguntas.map((p) => `<li>${escapar(p)}</li>`).join('')}</ol>`;
}

function alternarAlcance() {
  const especifico = $('alcance-mascota').checked;
  $('form-mascota-grupo').classList.toggle('d-none', !especifico);
  $('form-mascota').required = especifico;
  actualizarVistaGenerales();
}

function reiniciarFormulario() {
  const form = $('form-formulario');
  form.reset();
  form.classList.remove('was-validated');
  $('form-preguntas').replaceChildren();
  agregarPregunta('', false);
  alternarAlcance();
  mostrarMensaje($('formulario-error'), null);
}

async function guardar(e) {
  e.preventDefault();
  const form = e.currentTarget;
  mostrarMensaje($('formulario-error'), null);

  const inputs = [...$('form-preguntas').querySelectorAll('input')];
  inputs.forEach((i) => i.setCustomValidity(i.value.trim() ? '' : 'Obligatorio'));
  form.classList.add('was-validated');
  if (!form.checkValidity()) {
    form.querySelector(':invalid')?.focus();
    return;
  }

  const preguntas = inputs.map((i) => i.value.trim().replace(/\s+/g, ' '));
  const repetida = preguntas.find((p, i) => preguntas.findIndex((q) => q.toLowerCase() === p.toLowerCase()) !== i);
  if (repetida) {
    mostrarMensaje($('formulario-error'), `La pregunta "${repetida}" está repetida.`);
    return;
  }

  const idMascota = $('alcance-mascota').checked ? Number($('form-mascota').value) : null;
  const incluirGenerales = idMascota !== null && $('form-incluir-generales').checked;
  if (incluirGenerales && generalVigente) {
    const generales = new Set(generalVigente.preguntas.map((p) => p.toLowerCase()));
    const total = generalVigente.preguntas.length + preguntas.filter((p) => !generales.has(p.toLowerCase())).length;
    if (total > MAX_PREGUNTAS) {
      mostrarMensaje($('formulario-error'),
        `Con las preguntas generales el formulario tendría ${total} preguntas; el máximo es ${MAX_PREGUNTAS}.`);
      return;
    }
  }
  const restaurar = botonCargando($('btn-guardar-formulario'), 'Guardando...');
  try {
    await api.crearFormulario({
      id_mascota: idMascota,
      preguntas_json: preguntas,
      incluir_preguntas_generales: incluirGenerales,
    });
    avisar(idMascota
      ? (incluirGenerales ? 'Formulario específico guardado con las preguntas generales.' : 'Formulario específico guardado.')
      : 'Formulario general guardado.', 'success');
    reiniciarFormulario();
    await cargarListado();
  } catch (err) {
    mostrarMensaje($('formulario-error'), err.message);
  } finally {
    restaurar();
  }
}

export function iniciarFormularios() {
  $('form-formulario').addEventListener('submit', guardar);
  $('btn-agregar-pregunta').addEventListener('click', () => agregarPregunta());
  $('form-preguntas').addEventListener('click', (e) => {
    const boton = e.target.closest('[data-accion="eliminar-pregunta"]');
    if (!boton || boton.disabled) return;
    boton.closest('li').remove();
    actualizarPreguntas();
  });
  $('form-preguntas').addEventListener('input', (e) => e.target.setCustomValidity(''));
  document.querySelectorAll('#form-formulario input[name="alcance"]').forEach((r) => r.addEventListener('change', alternarAlcance));
  $('form-incluir-generales').addEventListener('change', actualizarVistaGenerales);
  // Una mascota recien publicada debe poder elegirse para un formulario especifico
  window.addEventListener('mascota:publicada', () => {
    if (obtenerUsuario()?.rol === 'Refugio') cargarMascotasPropias();
  });
  reiniciarFormulario();
}
