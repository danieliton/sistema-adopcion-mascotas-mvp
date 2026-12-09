/**
 * Panel Publicador > Publicar Mascota (CUS-01.3) -> POST /api/mascotas (multipart/form-data).
 * Especie/Raza, Edad y Tamano usan <datalist> con las opciones de GET /api/catalogos:
 * se puede elegir una existente o escribir una nueva (el backend la agrega al catalogo).
 */
import { api } from './api.js';
import { avisar, mostrarMensaje, botonCargando } from './ui.js';
import { cargarCatalogos, cargarMascotas } from './catalogo.js';

const EXTENSIONES_FOTO = ['.jpg', '.jpeg', '.png', '.webp'];
const TAMANO_MAXIMO = 5 * 1024 * 1024;

const DATALISTS = {
  especie_raza: 'lista-especie',
  edad: 'lista-edad',
  tamano: 'lista-tamano',
};

const $ = (id) => document.getElementById(id);
let urlVistaPrevia = null;

/** Carga las opciones existentes del catalogo en los <datalist>. */
export async function prepararPublicar() {
  try {
    const catalogos = await api.catalogos();
    for (const [categoria, idLista] of Object.entries(DATALISTS)) {
      const lista = $(idLista);
      lista.replaceChildren(...(catalogos[categoria] ?? []).map(({ valor }) => new Option(valor, valor)));
    }
  } catch {
    // Sin catalogo igual se puede escribir el valor a mano
  }
}

function mostrarDetalleCondiciones() {
  const activo = $('pub-condiciones').checked;
  $('pub-detalle-grupo').classList.toggle('d-none', !activo);
  $('pub-detalle').required = activo;
  if (!activo) $('pub-detalle').value = '';
}

function limpiarVistaPrevia() {
  if (urlVistaPrevia) URL.revokeObjectURL(urlVistaPrevia);
  urlVistaPrevia = null;
  $('pub-foto-vista').classList.add('d-none');
  $('pub-foto-vista').removeAttribute('src');
}

/** Valida tipo y tamano de la foto (el backend vuelve a validarlo) y muestra la vista previa. */
function validarFoto() {
  const input = $('pub-foto');
  const archivo = input.files[0];
  let mensaje = '';
  if (!archivo) mensaje = 'Selecciona una foto.';
  else if (!EXTENSIONES_FOTO.some((ext) => archivo.name.toLowerCase().endsWith(ext))) mensaje = 'Formato no permitido. Usa JPG, PNG o WEBP.';
  else if (archivo.size > TAMANO_MAXIMO) mensaje = 'La foto supera 5 MB.';

  input.setCustomValidity(mensaje);
  $('pub-foto-error').textContent = mensaje || 'Selecciona una foto.';

  limpiarVistaPrevia();
  if (archivo && !mensaje) {
    urlVistaPrevia = URL.createObjectURL(archivo);
    $('pub-foto-vista').src = urlVistaPrevia;
    $('pub-foto-vista').classList.remove('d-none');
  }
}

async function publicar(e) {
  e.preventDefault();
  const form = e.currentTarget;
  mostrarMensaje($('publicar-error'), null);

  // Rechaza textos con solo espacios en los campos obligatorios
  form.querySelectorAll('input[type="text"][required], textarea[required]').forEach((el) => {
    el.setCustomValidity(el.value.trim() ? '' : 'Obligatorio');
  });
  validarFoto();
  form.classList.add('was-validated');
  if (!form.checkValidity()) {
    form.querySelector(':invalid')?.focus();
    return;
  }

  const valor = (id) => $(id).value.trim().replace(/\s+/g, ' ');
  const fd = new FormData();
  fd.append('nombre', valor('pub-nombre'));
  fd.append('especie_raza', valor('pub-especie'));
  fd.append('edad', valor('pub-edad'));
  fd.append('tamano', valor('pub-tamano'));
  fd.append('tiene_condiciones_especiales', $('pub-condiciones').checked ? 'true' : 'false');
  if ($('pub-condiciones').checked) fd.append('detalle_condiciones_especiales', $('pub-detalle').value.trim());
  const descripcion = $('pub-descripcion').value.trim();
  if (descripcion) fd.append('descripcion', descripcion);
  fd.append('foto', $('pub-foto').files[0]);

  const restaurar = botonCargando($('btn-publicar'), 'Publicando...');
  try {
    const mascota = await api.publicarMascota(fd);
    form.reset();
    avisar(`${mascota.nombre} fue publicada y ya aparece en el catálogo.`, 'success');
    // Nuevas opciones de filtro y nueva tarjeta en el catalogo principal
    cargarCatalogos();
    cargarMascotas();
    prepararPublicar();
    window.dispatchEvent(new CustomEvent('mascota:publicada', { detail: { mascota } }));
  } catch (err) {
    mostrarMensaje($('publicar-error'), err.message);
    $('publicar-error').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } finally {
    restaurar();
  }
}

export function iniciarPublicar() {
  const form = $('form-publicar');
  form.addEventListener('submit', publicar);
  $('pub-condiciones').addEventListener('change', mostrarDetalleCondiciones);
  $('pub-foto').addEventListener('change', validarFoto);
  form.addEventListener('input', (e) => {
    if (e.target.matches('input[type="text"], textarea')) e.target.setCustomValidity('');
  });
  // type="reset": restablece tambien la UI dependiente despues de que el navegador limpie los campos
  form.addEventListener('reset', () => setTimeout(() => {
    form.classList.remove('was-validated');
    form.querySelectorAll('input, textarea').forEach((el) => el.setCustomValidity(''));
    mostrarDetalleCondiciones();
    limpiarVistaPrevia();
    mostrarMensaje($('publicar-error'), null);
  }, 0));
}
