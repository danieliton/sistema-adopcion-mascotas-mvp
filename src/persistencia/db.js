/**
 * Persistencia - Pool de conexiones MySQL (mysql2/promise) y helper de transacciones ACID.
 */
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'BD_Adopcion_Mascotas',
  charset: 'utf8mb4',
  timezone: '-05:00',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/**
 * Ejecuta `trabajo(conn)` dentro de una transaccion.
 * COMMIT si termina bien; ROLLBACK si lanza cualquier error (que se propaga).
 * Los DAOs reciben `conn` para que todas sus operaciones queden en la misma transaccion.
 */
async function conTransaccion(trabajo) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const resultado = await trabajo(conn);
    await conn.commit();
    return resultado;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function verificarConexion() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
  } finally {
    conn.release();
  }
}

module.exports = { pool, conTransaccion, verificarConexion };
