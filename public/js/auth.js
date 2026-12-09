/**
 * Autenticacion: modal de inicio de sesion (POST /api/auth/login)
 * y modal de registro (POST /api/auth/register con FormData).
 */
import { api } from './api.js';
import { guardarSesion } from './sesion.js';
import { escapar, modal, ocultarModal, cambiarModal, avisar, mostrarMensaje, botonCargando } from './ui.js';

const $ = (id) => document.getElementById(id);

// ==================================================================
// Inicio de sesion
// ==================================================================

const USUARIOS_PRUEBA = [
  { nombre: 'Andrea Torres', correo: 'andrea.torres@example.com', detalle: 'Adoptante completo' },
  { nombre: 'Luis Pérez', correo: 'luis.perez@example.com', detalle: 'Adoptante con 2 devoluciones (RF-04)' },
  { nombre: 'Sofía Castro', correo: 'sofia.castro@example.com', detalle: 'Adoptante incompleto' },
  { nombre: 'Refugio Huellas Cartagena', correo: 'contacto@huellascartagena.org', detalle: 'Refugio' },
  { nombre: 'Carlos Mendoza', correo: 'carlos.mendoza@example.com', detalle: 'Rescatista' },
];
const CLAVE_PRUEBA = 'password';

let accionTrasLogin = null;
let loginExitoso = false;

/** Abre el login con un mensaje informativo y, opcionalmente, una accion a ejecutar al ingresar. */
export function pedirLogin(mensaje, alIngresar = null) {
  mostrarMensaje($('login-info'), mensaje);
  accionTrasLogin = alIngresar;
}

async function iniciarSesion(correo, password, boton) {
  mostrarMensaje($('login-error'), null);
  const restaurar = botonCargando(boton, 'Ingresando...');
  // Deshabilita todo el modal mientras se procesa
  const botones = $('modal-login').querySelectorAll('button:not(.btn-close)');
  botones.forEach((b) => { b.disabled = true; });
  try {
    const { token, usuario } = await api.login(correo, password);
    guardarSesion(token, usuario);
    loginExitoso = true;
    ocultarModal('modal-login');
    avisar(`Bienvenido(a), ${usuario.nombreCompleto}.`, 'success');
  } catch (err) {
    const mensaje = err.status === 401 ? 'Correo o contraseña incorrectos.' : err.message;
    mostrarMensaje($('login-error'), mensaje);
  } finally {
    botones.forEach((b) => { b.disabled = false; });
    restaurar();
  }
}

function iniciarLogin() {
  const form = $('form-login');

  $('lista-acceso-rapido').innerHTML = USUARIOS_PRUEBA.map((u) => `
    <button type="button" class="list-group-item list-group-item-action" data-correo="${escapar(u.correo)}">
      <span class="text-start">
        <span class="d-block fw-semibold">${escapar(u.nombre)}</span>
        <span class="d-block small text-body-secondary">${escapar(u.detalle)} &middot; ${escapar(u.correo)}</span>
      </span>
      <i class="bi bi-box-arrow-in-right text-primary" aria-hidden="true"></i>
    </button>`).join('');

  $('lista-acceso-rapido').addEventListener('click', (e) => {
    const boton = e.target.closest('[data-correo]');
    if (!boton) return;
    $('login-correo').value = boton.dataset.correo;
    $('login-password').value = CLAVE_PRUEBA;
    form.classList.remove('was-validated');
    iniciarSesion(boton.dataset.correo, CLAVE_PRUEBA, boton);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    iniciarSesion($('login-correo').value.trim(), $('login-password').value, $('btn-login'));
  });

  $('btn-ir-registro').addEventListener('click', () => cambiarModal('modal-login', 'modal-registro'));

  const el = $('modal-login');
  el.addEventListener('shown.bs.modal', () => $('login-correo').focus());
  el.addEventListener('hidden.bs.modal', () => {
    const accion = loginExitoso ? accionTrasLogin : null;
    loginExitoso = false;
    accionTrasLogin = null;
    form.reset();
    form.classList.remove('was-validated');
    mostrarMensaje($('login-error'), null);
    mostrarMensaje($('login-info'), null);
    accion?.();
  });
}

// ==================================================================
// Registro
// ==================================================================

const SI_NO = ['Sí', 'No'];

/** Configuracion de campos y preguntas de compromiso (opcion multiple) por rol. */
const CONFIG_ROLES = {
  Adoptante: {
    descripcion: 'Quieres adoptar un perro o un gato.',
    etiquetaNombre: 'Nombre completo',
    etiquetaCedula: 'Cédula',
    mostrarEdad: true,
    whatsappObligatorio: false,
    etiquetaDocCedula: 'Copia de la cédula',
    etiquetaDocAdicional: 'Certificado adicional (salud, antecedentes o laboral)',
    preguntas: [
      { clave: 'tipo_vivienda', texto: '¿En qué tipo de vivienda vives?', opciones: ['Casa con patio', 'Casa sin patio', 'Apartamento', 'Finca'] },
      { clave: 'vivienda_propia_o_permiso', texto: '¿La vivienda es propia o tienes permiso para tener mascotas?', opciones: SI_NO },
      { clave: 'horas_sola_al_dia', texto: '¿Cuántas horas al día estaría sola la mascota?', opciones: ['Menos de 4 horas', 'Entre 4 y 8 horas', 'Más de 8 horas'] },
      { clave: 'acepta_esterilizacion_y_vacunas', texto: '¿Te comprometes a mantener vacunas y esterilización al día?', opciones: SI_NO },
      { clave: 'acepta_seguimiento_post_adopcion', texto: '¿Aceptas seguimiento después de la adopción?', opciones: SI_NO },
    ],
  },
  Refugio: {
    descripcion: 'Organización que publica mascotas y evalúa solicitudes con formularios propios.',
    etiquetaNombre: 'Nombre del refugio',
    etiquetaCedula: 'NIT',
    mostrarEdad: false,
    whatsappObligatorio: false,
    etiquetaDocCedula: 'Documento del representante legal',
    etiquetaDocAdicional: 'Documento legal del refugio (RUT o Cámara de Comercio)',
    preguntas: [
      { clave: 'cuenta_con_registro_legal', texto: '¿El refugio cuenta con registro legal?', opciones: ['Sí', 'En trámite', 'No'] },
      { clave: 'realiza_seguimiento_post_adopcion', texto: '¿Realizan seguimiento después de la adopción?', opciones: ['Sí, durante 6 meses', 'Sí, durante 12 meses', 'No'] },
      { clave: 'entrega_mascotas_esterilizadas', texto: '¿Entregan las mascotas esterilizadas?', opciones: SI_NO },
    ],
  },
  Rescatista: {
    descripcion: 'Persona independiente que rescata y da en adopción. El contacto se hace por WhatsApp.',
    etiquetaNombre: 'Nombre completo',
    etiquetaCedula: 'Cédula',
    mostrarEdad: true,
    whatsappObligatorio: true,
    etiquetaDocCedula: 'Copia de la cédula',
    etiquetaDocAdicional: 'Certificado veterinario o legal',
    preguntas: [
      { clave: 'mascotas_con_valoracion_veterinaria', texto: '¿Tus mascotas tienen valoración veterinaria?', opciones: ['Sí, todas', 'Algunas', 'No'] },
      { clave: 'acepta_visita_de_verificacion', texto: '¿Aceptas una visita de verificación?', opciones: SI_NO },
      { clave: 'tiempo_de_hogar_temporal', texto: '¿Cuánto tiempo puedes dar hogar temporal?', opciones: ['Máximo 1 mes', 'Máximo 3 meses', 'Hasta encontrar adoptante'] },
    ],
  },
};

const EXTENSIONES_DOCUMENTO = ['.pdf', '.png', '.jpg', '.jpeg'];
const TAMANO_MAXIMO = 5 * 1024 * 1024;

function rolSeleccionado() {
  return document.querySelector('#form-registro input[name="rol"]:checked').value;
}

function campo(nombre) {
  return document.querySelector(`#form-registro [data-campo="${nombre}"]`);
}

function renderizarPreguntas(config) {
  $('reg-compromiso').innerHTML = config.preguntas.map((p, i) => `
    <div class="col-12 col-md-6">
      <label for="reg-preg-${i}" class="form-label small">${escapar(p.texto)}</label>
      <select class="form-select form-select-sm" id="reg-preg-${i}" data-clave="${escapar(p.clave)}">
        <option value="">Selecciona una opción</option>
        ${p.opciones.map((o) => `<option value="${escapar(o)}">${escapar(o)}</option>`).join('')}
      </select>
    </div>`).join('');
}

function aplicarRol() {
  const rol = rolSeleccionado();
  const config = CONFIG_ROLES[rol];

  $('rol-descripcion').textContent = config.descripcion;
  $('reg-nombre-label').textContent = config.etiquetaNombre;
  $('reg-cedula-label').textContent = config.etiquetaCedula;
  $('reg-doc-cedula-label').textContent = config.etiquetaDocCedula;
  $('reg-doc-adicional-label').textContent = config.etiquetaDocAdicional;

  campo('edad').classList.toggle('d-none', !config.mostrarEdad);
  if (!config.mostrarEdad) $('reg-edad').value = '';

  const whatsapp = $('reg-whatsapp');
  whatsapp.required = config.whatsappObligatorio;
  $('reg-whatsapp-label').innerHTML = config.whatsappObligatorio
    ? 'WhatsApp <span class="text-danger">*</span>'
    : 'WhatsApp <span class="text-body-secondary small">(opcional)</span>';

  renderizarPreguntas(config);
  actualizarEstadoRequisitos();
}

/** Lee las respuestas de compromiso y si todas estan diligenciadas. */
function leerCompromiso() {
  const selects = [...$('reg-compromiso').querySelectorAll('select')];
  const respuestas = Object.fromEntries(selects.map((s) => [s.dataset.clave, s.value.trim()]));
  const todasRespondidas = selects.length > 0 && selects.every((s) => s.value.trim() !== '');
  return { respuestas, todasRespondidas };
}

function archivoValido(input) {
  const archivo = input.files[0];
  return Boolean(archivo) && input.validity.valid;
}

/**
 * Estado de los requisitos minimos. El registro es "completo" solo con las dos copias
 * de documentos y todas las preguntas respondidas (mismo criterio que el backend).
 */
function estadoRequisitos() {
  const { respuestas, todasRespondidas } = leerCompromiso();
  const docCedula = archivoValido($('reg-doc-cedula'));
  const docAdicional = archivoValido($('reg-doc-adicional'));
  return { respuestas, todasRespondidas, docCedula, docAdicional, completo: todasRespondidas && docCedula && docAdicional };
}

function actualizarEstadoRequisitos() {
  const estado = estadoRequisitos();
  const el = $('reg-estado-requisitos');
  if (estado.completo) {
    el.className = 'alert alert-success mb-0';
    el.innerHTML = '<i class="bi bi-check-circle-fill me-1" aria-hidden="true"></i>Tu registro quedará <strong>completo</strong>: cumple los requisitos mínimos.';
    return;
  }
  const faltantes = [];
  if (!estado.docCedula) faltantes.push('documento de identidad');
  if (!estado.docAdicional) faltantes.push('documento adicional');
  if (!estado.todasRespondidas) faltantes.push('responder todas las preguntas de compromiso');
  const consecuencia = rolSeleccionado() === 'Adoptante'
    ? ' No podrás enviar solicitudes de adopción hasta completarlo.'
    : '';
  const nota = estado.todasRespondidas
    ? ' Las respuestas de compromiso solo se guardan cuando adjuntas ambos documentos.'
    : '';
  el.className = 'alert alert-warning mb-0';
  el.innerHTML = `<i class="bi bi-exclamation-triangle-fill me-1" aria-hidden="true"></i>Tu cuenta se creará como <strong>registro incompleto</strong>. Falta: ${escapar(faltantes.join(', '))}.${escapar(consecuencia)}${escapar(nota)}`;
}

/** Valida tipo y tamano del archivo en el navegador (el backend vuelve a validarlo). */
function validarArchivo(input) {
  const archivo = input.files[0];
  const error = $(`${input.id}-error`);
  let mensaje = '';
  if (archivo) {
    const nombre = archivo.name.toLowerCase();
    if (!EXTENSIONES_DOCUMENTO.some((ext) => nombre.endsWith(ext))) mensaje = 'Formato no permitido. Usa PDF, PNG o JPG.';
    else if (archivo.size > TAMANO_MAXIMO) mensaje = 'El archivo supera 5 MB.';
  }
  input.setCustomValidity(mensaje);
  error.textContent = mensaje;
  input.classList.toggle('is-invalid', Boolean(mensaje));
}

/** Arma el FormData para POST /api/auth/register. */
function construirFormData() {
  const valor = (id) => $(id).value.trim();
  const fd = new FormData();
  fd.append('rol', rolSeleccionado());
  fd.append('nombre_completo', valor('reg-nombre'));
  fd.append('correo', valor('reg-correo'));
  fd.append('password', $('reg-password').value);

  const opcionales = {
    edad: CONFIG_ROLES[rolSeleccionado()].mostrarEdad ? valor('reg-edad') : '',
    cedula: valor('reg-cedula'),
    whatsapp: valor('reg-whatsapp'),
    ubicacion: valor('reg-ubicacion'),
    descripcion_publica: valor('reg-descripcion'),
  };
  for (const [clave, v] of Object.entries(opcionales)) if (v) fd.append(clave, v);

  const docCedula = $('reg-doc-cedula').files[0];
  const docAdicional = $('reg-doc-adicional').files[0];
  if (docCedula) fd.append('doc_cedula', docCedula);
  if (docAdicional) fd.append('doc_adicional', docAdicional);

  // El backend responde 422 si llegan respuestas vacias. Solo se envian cuando el
  // registro es completo (todas respondidas + ambos documentos); si no, se omiten
  // para que la cuenta se guarde como incompleta (requisitos_minimos_completos = false).
  const estado = estadoRequisitos();
  if (estado.completo) fd.append('respuestas_compromiso_json', JSON.stringify(estado.respuestas));

  return { fd, completo: estado.completo };
}

async function registrar(e) {
  e.preventDefault();
  const form = e.currentTarget;
  mostrarMensaje($('registro-error'), null);

  validarArchivo($('reg-doc-cedula'));
  validarArchivo($('reg-doc-adicional'));
  form.classList.add('was-validated');
  if (!form.checkValidity()) {
    form.querySelector(':invalid')?.focus();
    return;
  }

  const { fd, completo } = construirFormData();
  const restaurar = botonCargando($('btn-registrar'), 'Creando cuenta...');
  try {
    const { token, usuario } = await api.registrar(fd);
    guardarSesion(token, usuario);
    ocultarModal('modal-registro');
    reiniciarRegistro();
    if (completo || usuario.rol !== 'Adoptante') {
      avisar(`Cuenta creada. Bienvenido(a), ${usuario.nombreCompleto}.`, completo ? 'success' : 'warning');
    } else {
      avisar('Cuenta creada como registro incompleto. Completa tus documentos y preguntas para poder solicitar adopciones.', 'warning');
    }
  } catch (err) {
    mostrarMensaje($('registro-error'), err.message);
    $('registro-error').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } finally {
    restaurar();
  }
}

function reiniciarRegistro() {
  const form = $('form-registro');
  form.reset();
  form.classList.remove('was-validated');
  form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
  ['reg-doc-cedula', 'reg-doc-adicional'].forEach((id) => $(id).setCustomValidity(''));
  mostrarMensaje($('registro-error'), null);
  aplicarRol();
}

function iniciarRegistro() {
  const form = $('form-registro');

  form.querySelectorAll('input[name="rol"]').forEach((r) => r.addEventListener('change', aplicarRol));
  ['reg-doc-cedula', 'reg-doc-adicional'].forEach((id) => {
    $(id).addEventListener('change', (e) => {
      validarArchivo(e.target);
      actualizarEstadoRequisitos();
    });
  });
  $('reg-compromiso').addEventListener('change', actualizarEstadoRequisitos);
  form.addEventListener('submit', registrar);

  $('btn-ir-login').addEventListener('click', () => cambiarModal('modal-registro', 'modal-login'));
  $('modal-registro').addEventListener('shown.bs.modal', () => $('reg-nombre').focus());
  $('modal-registro').addEventListener('show.bs.modal', () => mostrarMensaje($('registro-error'), null));

  aplicarRol();
}

export function iniciarAuth() {
  iniciarLogin();
  iniciarRegistro();
}
