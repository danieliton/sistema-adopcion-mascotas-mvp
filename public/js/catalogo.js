/**
 * Catalogo principal (CUS-01.1): filtros dinamicos y cuadricula de mascotas.
 * Las opciones de Especie/Raza, Edad y Tamano se cargan SOLO desde GET /api/catalogos.
 */
import { api } from './api.js';
import { escapar, urlImagen, activarRespaldoImagenes, estadoVacio } from './ui.js';
import { abrirFicha } from './ficha.js';

const SELECTORES = {
  especie_raza: 'filtro-especie',
  edad: 'filtro-edad',
  tamano: 'filtro-tamano',
};

let ultimaConsulta = 0; // descarta respuestas viejas si el usuario cambia filtros rapido

function elementos() {
  return {
    form: document.getElementById('form-filtros'),
    grid: document.getElementById('grid-mascotas'),
    estado: document.getElementById('estado-catalogo'),
  };
}

/** Llena un <select> con "Todas" + las opciones del catalogo, conservando la seleccion previa. */
function poblarSelect(select, opciones) {
  const previo = select.value;
  select.replaceChildren(new Option('Todas', ''));
  for (const { valor } of opciones) select.add(new Option(valor, valor));
  if (opciones.some((o) => o.valor === previo)) select.value = previo;
  select.disabled = false;
}

export async function cargarCatalogos() {
  try {
    const catalogos = await api.catalogos();
    for (const [categoria, idSelect] of Object.entries(SELECTORES)) {
      poblarSelect(document.getElementById(idSelect), catalogos[categoria] ?? []);
    }
  } catch (err) {
    for (const idSelect of Object.values(SELECTORES)) {
      const select = document.getElementById(idSelect);
      select.replaceChildren(new Option('No disponible', ''));
      select.disabled = true;
    }
    elementos().estado.textContent = `No se pudieron cargar los filtros: ${err.message}`;
  }
}

function filtrosActivos() {
  const datos = new FormData(elementos().form);
  return Object.fromEntries([...datos.entries()].filter(([, v]) => v !== ''));
}

function tarjetaMascota(m) {
  return `
    <div class="col">
      <article class="card h-100 tarjeta-mascota">
        <div class="tarjeta-mascota__media">
          <img src="${escapar(urlImagen(m.fotoUrl))}" alt="Foto de ${escapar(m.nombre)}" loading="lazy">
          ${m.tieneCondicionesEspeciales ? `
            <span class="badge insignia-condiciones">
              <i class="bi bi-heart-pulse-fill me-1" aria-hidden="true"></i>Condiciones especiales
            </span>` : ''}
        </div>
        <div class="card-body d-flex flex-column">
          <h2 class="tarjeta-mascota__titulo">${escapar(m.nombre)}</h2>
          <p class="text-body-secondary small mb-2">${escapar(m.especieRaza)}</p>
          <div class="d-flex flex-wrap gap-1 mb-3">
            <span class="badge dato-chip"><i class="bi bi-calendar-heart me-1" aria-hidden="true"></i>${escapar(m.edad)}</span>
            <span class="badge dato-chip"><i class="bi bi-rulers me-1" aria-hidden="true"></i>${escapar(m.tamano)}</span>
          </div>
          <button type="button" class="btn btn-primary w-100 mt-auto" data-id-mascota="${escapar(m.idMascota)}">
            Ver Ficha
          </button>
        </div>
      </article>
    </div>`;
}

function esqueletos(cantidad = 4) {
  return Array.from({ length: cantidad }, () =>
    '<div class="col"><div class="esqueleto" aria-hidden="true"></div></div>').join('');
}

export async function cargarMascotas() {
  const { grid, estado } = elementos();
  const consulta = ++ultimaConsulta;
  const filtros = filtrosActivos();

  grid.setAttribute('aria-busy', 'true');
  grid.innerHTML = esqueletos();
  estado.textContent = 'Buscando mascotas...';

  try {
    const { total, mascotas } = await api.mascotas(filtros);
    if (consulta !== ultimaConsulta) return;

    if (total === 0) {
      const hayFiltros = Object.keys(filtros).length > 0;
      grid.innerHTML = `<div class="col-12">${estadoVacio('search',
        'No encontramos mascotas',
        hayFiltros ? 'Prueba con otros filtros o límpialos para ver todas.' : 'Aún no hay mascotas disponibles.')}</div>`;
      estado.textContent = '';
    } else {
      grid.innerHTML = mascotas.map(tarjetaMascota).join('');
      activarRespaldoImagenes(grid);
      estado.textContent = `${total} ${total === 1 ? 'mascota disponible' : 'mascotas disponibles'}`;
    }
  } catch (err) {
    if (consulta !== ultimaConsulta) return;
    grid.innerHTML = `
      <div class="col-12">
        ${estadoVacio('wifi-off', 'No se pudo cargar el catálogo', err.message)}
        <div class="text-center"><button type="button" class="btn btn-outline-primary btn-sm" data-accion="reintentar">Reintentar</button></div>
      </div>`;
    estado.textContent = '';
  } finally {
    if (consulta === ultimaConsulta) grid.removeAttribute('aria-busy');
  }
}

export function iniciarCatalogo() {
  const { form, grid } = elementos();

  form.addEventListener('change', cargarMascotas);
  form.addEventListener('submit', (e) => e.preventDefault());
  // type="reset" restablece los <select>; se recarga despues de que el navegador lo aplique
  form.addEventListener('reset', () => setTimeout(cargarMascotas, 0));

  grid.addEventListener('click', (e) => {
    const boton = e.target.closest('button');
    if (!boton) return;
    if (boton.dataset.idMascota) abrirFicha(boton.dataset.idMascota);
    if (boton.dataset.accion === 'reintentar') cargarMascotas();
  });
}
