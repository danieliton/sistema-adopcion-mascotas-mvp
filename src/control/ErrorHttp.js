/**
 * Control - Error con codigo HTTP y middleware centralizado de errores.
 */
class ErrorHttp extends Error {
  constructor(status, mensaje, detalles) {
    super(mensaje);
    this.status = status;
    this.detalles = detalles;
  }
}

/** Traduce errores de MySQL (triggers, CHECK, UNIQUE, FK) a respuestas HTTP. */
function traducirErrorMySQL(err) {
  switch (err.code) {
    case 'ER_SIGNAL_EXCEPTION': // SIGNAL SQLSTATE '45000' desde los triggers
      return new ErrorHttp(422, err.sqlMessage);
    case 'ER_DUP_ENTRY':
      return new ErrorHttp(409, 'El registro ya existe.');
    case 'ER_CHECK_CONSTRAINT_VIOLATED':
      return new ErrorHttp(422, 'Los datos no cumplen una regla de integridad.', err.sqlMessage);
    case 'ER_NO_REFERENCED_ROW_2':
      return new ErrorHttp(422, 'Referencia a un registro inexistente.');
    default:
      return null;
  }
}

// eslint-disable-next-line no-unused-vars
function manejadorErrores(err, req, res, next) {
  const errHttp = err instanceof ErrorHttp ? err : traducirErrorMySQL(err);
  if (errHttp) {
    return res.status(errHttp.status).json({
      error: errHttp.message,
      ...(errHttp.detalles ? { detalles: errHttp.detalles } : {}),
    });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON mal formado en el cuerpo de la peticion.' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Error interno del servidor.' });
}

/** Valida que un parametro sea un entero positivo. */
function idValido(valor, nombre = 'id') {
  const n = Number(valor);
  if (!Number.isInteger(n) || n <= 0) {
    throw new ErrorHttp(400, `El parametro '${nombre}' debe ser un entero positivo.`);
  }
  return n;
}

module.exports = { ErrorHttp, manejadorErrores, idValido };
