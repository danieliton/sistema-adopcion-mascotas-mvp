/**
 * Control - Catalogo de filtros y consulta publica de mascotas.
 */
const CatalogoDAO = require('../persistencia/CatalogoDAO');
const MascotaDAO = require('../persistencia/MascotaDAO');
const FormularioDAO = require('../persistencia/FormularioDAO');
const Mascota = require('../entidades/Mascota');
const { conTransaccion } = require('../persistencia/db');
const { urlPublica } = require('../servicios/UploadService');
const { ErrorHttp, idValido, textoRequerido, booleano, textoOpcional: campoOpcional } = require('./ErrorHttp');

/** Normaliza un valor de catalogo: recorta y colapsa espacios internos. */
function valorCatalogo(valor, campo) {
  return textoRequerido(valor, campo, 100).replace(/\s+/g, ' ');
}

/**
 * Devuelve el valor canonico guardado en catalogos_filtros para la categoria,
 * insertandolo si aun no existe (dentro de la transaccion recibida).
 * Como `valor` es UNIQUE en toda la tabla, se rechaza si ya existe en otra categoria.
 */
async function asegurarOpcionCatalogo(categoria, valor, conn) {
  const opcion = await CatalogoDAO.agregarSiNoExiste(categoria, valor, conn);
  if (opcion.categoria !== categoria) {
    throw new ErrorHttp(422, `El valor '${valor}' ya existe en el catalogo como '${opcion.categoria}'; no puede usarse como '${categoria}'.`);
  }
  return opcion.valor;
}

function parsearBooleano(valor, nombre) {
  if (valor === undefined || valor === '') return undefined;
  const v = String(valor).toLowerCase();
  if (['true', '1', 'si', 'sí'].includes(v)) return true;
  if (['false', '0', 'no'].includes(v)) return false;
  throw new ErrorHttp(400, `El filtro '${nombre}' debe ser true/false.`);
}

function textoOpcional(valor) {
  if (valor === undefined) return undefined;
  if (Array.isArray(valor)) throw new ErrorHttp(400, 'Cada filtro admite un unico valor.');
  const t = String(valor).trim();
  return t || undefined;
}

class CatalogoController {
  /** GET /api/catalogos */
  static async obtenerCatalogos(req, res) {
    res.json(await CatalogoDAO.listarAgrupado());
  }

  /**
   * GET /api/mascotas?especie_raza=&edad=&tamano=&tiene_condiciones_especiales=&estado=&id_publicador=
   * Filtros combinables (AND). Por defecto solo mascotas 'Disponible'; estado=todas para ver todo.
   */
  static async listarMascotas(req, res) {
    const q = req.query;
    let estado = textoOpcional(q.estado) ?? 'Disponible';
    if (estado.toLowerCase() === 'todas') estado = undefined;
    else if (!Mascota.ESTADOS.includes(estado)) {
      throw new ErrorHttp(400, `Estado no valido. Valores: ${Mascota.ESTADOS.join(', ')}, todas.`);
    }
    const idPublicador = textoOpcional(q.id_publicador);

    const filtros = {
      especieRaza: textoOpcional(q.especie_raza),
      edad: textoOpcional(q.edad),
      tamano: textoOpcional(q.tamano),
      tieneCondicionesEspeciales: parsearBooleano(q.tiene_condiciones_especiales, 'tiene_condiciones_especiales'),
      estado,
      idPublicador: idPublicador === undefined ? undefined : idValido(idPublicador, 'id_publicador'),
    };

    const mascotas = await MascotaDAO.listar(filtros);
    res.json({ total: mascotas.length, filtros, mascotas });
  }

  /**
   * POST /api/mascotas  (multipart/form-data, Refugio o Rescatista)
   * Campos: nombre, especie_raza, edad, tamano, tiene_condiciones_especiales,
   *         detalle_condiciones_especiales, descripcion.  Archivo: foto (obligatorio).
   * Transaccion ACID: registra en catalogos_filtros las opciones nuevas y luego la mascota.
   */
  static async publicarMascota(req, res) {
    const b = req.body ?? {};
    const nombre = textoRequerido(b.nombre, 'nombre', 150);
    const especieRaza = valorCatalogo(b.especie_raza, 'especie_raza');
    const edad = valorCatalogo(b.edad, 'edad');
    const tamano = valorCatalogo(b.tamano, 'tamano');
    const tieneCondiciones = booleano(b.tiene_condiciones_especiales, 'tiene_condiciones_especiales');
    const detalleCondiciones = campoOpcional(b.detalle_condiciones_especiales, 'detalle_condiciones_especiales', 2000);
    const descripcion = campoOpcional(b.descripcion, 'descripcion', 5000);

    if (tieneCondiciones && !detalleCondiciones) {
      throw new ErrorHttp(422, "Si 'tiene_condiciones_especiales' es true, debe describirlas en 'detalle_condiciones_especiales'.");
    }
    if (!req.file) throw new ErrorHttp(422, "La 'foto' de la mascota es obligatoria (jpg, png o webp).");

    const mascota = await conTransaccion(async (conn) => {
      const idMascota = await MascotaDAO.crear({
        id_publicador: req.usuario.idUsuario,
        nombre,
        especie_raza: await asegurarOpcionCatalogo('especie_raza', especieRaza, conn),
        edad: await asegurarOpcionCatalogo('edad', edad, conn),
        tamano: await asegurarOpcionCatalogo('tamano', tamano, conn),
        tiene_condiciones_especiales: tieneCondiciones,
        detalle_condiciones_especiales: tieneCondiciones ? detalleCondiciones : null,
        descripcion,
        foto_url: urlPublica(req.file),
      }, conn);
      return MascotaDAO.buscarPorId(idMascota, conn);
    });

    res.status(201).json(mascota);
  }

  /** GET /api/mascotas/:id  -> incluye el formulario aplicable si la publico un Refugio. */
  static async obtenerMascota(req, res) {
    const id = idValido(req.params.id);
    const mascota = await MascotaDAO.buscarPorId(id);
    if (!mascota) throw new ErrorHttp(404, 'Mascota no encontrada.');

    const respuesta = { ...mascota, tipoSolicitud: mascota.requiereFormulario() ? 'formulario' : 'nota_interes' };
    if (mascota.requiereFormulario()) {
      respuesta.formulario = await FormularioDAO.obtenerAplicable(mascota.idPublicador, mascota.idMascota);
    }
    res.json(respuesta);
  }
}

module.exports = CatalogoController;
