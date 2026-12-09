/**
 * Persistencia - DAO de la tabla `catalogos_filtros`.
 */
const { pool } = require('./db');

const CATEGORIAS = Object.freeze(['especie_raza', 'edad', 'tamano']);

class CatalogoDAO {
  static CATEGORIAS = CATEGORIAS;

  /** Devuelve las opciones agrupadas: { especie_raza: [...], edad: [...], tamano: [...] } */
  static async listarAgrupado(conn = pool) {
    const [filas] = await conn.execute(
      'SELECT id_opcion, categoria, valor FROM catalogos_filtros ORDER BY categoria, id_opcion'
    );
    const agrupado = Object.fromEntries(CATEGORIAS.map((c) => [c, []]));
    for (const f of filas) {
      agrupado[f.categoria].push({ idOpcion: f.id_opcion, valor: f.valor });
    }
    return agrupado;
  }

  static async buscarPorValor(valor, conn = pool) {
    const [filas] = await conn.execute(
      'SELECT id_opcion, categoria, valor FROM catalogos_filtros WHERE valor = ?',
      [valor]
    );
    return filas[0] ?? null;
  }

  /**
   * Registra una opcion nueva (agregada por un Refugio/Rescatista al publicar).
   * Idempotente: si el valor ya existe no falla.
   */
  static async agregarSiNoExiste(categoria, valor, conn = pool) {
    await conn.execute(
      'INSERT IGNORE INTO catalogos_filtros (categoria, valor) VALUES (?, ?)',
      [categoria, valor]
    );
    return CatalogoDAO.buscarPorValor(valor, conn);
  }
}

module.exports = CatalogoDAO;
