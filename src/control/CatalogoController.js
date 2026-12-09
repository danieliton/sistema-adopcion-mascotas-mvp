/**
 * Control - Catalogo de filtros y consulta publica de mascotas.
 */
const CatalogoDAO = require('../persistencia/CatalogoDAO');
const MascotaDAO = require('../persistencia/MascotaDAO');
const FormularioDAO = require('../persistencia/FormularioDAO');
const Mascota = require('../entidades/Mascota');
const { ErrorHttp, idValido } = require('./ErrorHttp');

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
   * GET /api/mascotas?especie_raza=&edad=&tamano=&tiene_condiciones_especiales=&estado=
   * Filtros combinables (AND). Por defecto solo mascotas 'Disponible'; estado=todas para ver todo.
   */
  static async listarMascotas(req, res) {
    const q = req.query;
    let estado = textoOpcional(q.estado) ?? 'Disponible';
    if (estado.toLowerCase() === 'todas') estado = undefined;
    else if (!Mascota.ESTADOS.includes(estado)) {
      throw new ErrorHttp(400, `Estado no valido. Valores: ${Mascota.ESTADOS.join(', ')}, todas.`);
    }

    const filtros = {
      especieRaza: textoOpcional(q.especie_raza),
      edad: textoOpcional(q.edad),
      tamano: textoOpcional(q.tamano),
      tieneCondicionesEspeciales: parsearBooleano(q.tiene_condiciones_especiales, 'tiene_condiciones_especiales'),
      estado,
    };

    const mascotas = await MascotaDAO.listar(filtros);
    res.json({ total: mascotas.length, filtros, mascotas });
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
