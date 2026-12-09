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
    case 'ER_DUP_ENTRY': {
      const msg = err.sqlMessage || '';
      if (msg.includes('uq_usuarios_correo')) return new ErrorHttp(409, 'El correo ya esta registrado.');
      if (msg.includes('uq_usuarios_cedula')) return new ErrorHttp(409, 'La cedula/NIT ya esta registrada.');
      if (msg.includes('uq_solicitud_adoptante_mascota')) return new ErrorHttp(409, 'Ya existe una solicitud suya para esta mascota.');
      return new ErrorHttp(409, 'El registro ya existe.');
    }
    case 'ER_CHECK_CONSTRAINT_VIOLATED':
      return new ErrorHttp(422, 'Los datos no cumplen una regla de integridad.', err.sqlMessage);
    case 'ER_NO_REFERENCED_ROW_2':
      return new ErrorHttp(422, 'Referencia a un registro inexistente.');
    default:
      return null;
  }
}

/** Traduce errores de Multer (carga de archivos) a respuestas HTTP. */
function traducirErrorMulter(err) {
  if (err.name !== 'MulterError') return null;
  switch (err.code) {
    case 'LIMIT_FILE_SIZE':
      return new ErrorHttp(413, `El archivo '${err.field}' supera el tamano maximo de 5 MB.`);
    case 'LIMIT_UNEXPECTED_FILE':
      return new ErrorHttp(400, `Campo de archivo no esperado o repetido: '${err.field}'.`);
    default:
      return new ErrorHttp(400, `Error en la carga de archivos: ${err.message}.`);
  }
}

// eslint-disable-next-line no-unused-vars
function manejadorErrores(err, req, res, next) {
  const errHttp = err instanceof ErrorHttp ? err : (traducirErrorMulter(err) ?? traducirErrorMySQL(err));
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

/** Texto obligatorio, recortado y con longitud maxima. */
function textoRequerido(valor, nombre, max) {
  const t = textoOpcional(valor, nombre, max);
  if (!t) throw new ErrorHttp(422, `El campo '${nombre}' es obligatorio.`);
  return t;
}

/** Texto opcional: devuelve null si viene vacio; valida longitud maxima. */
function textoOpcional(valor, nombre, max) {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== 'string' && typeof valor !== 'number') {
    throw new ErrorHttp(400, `El campo '${nombre}' debe ser texto.`);
  }
  const t = String(valor).trim();
  if (!t) return null;
  if (max && t.length > max) {
    throw new ErrorHttp(422, `El campo '${nombre}' supera ${max} caracteres.`);
  }
  return t;
}

/** Booleano desde JSON o multipart ('true'/'false', '1'/'0', 'si'/'no'). */
function booleano(valor, nombre, porDefecto = false) {
  if (valor === undefined || valor === null || valor === '') return porDefecto;
  if (typeof valor === 'boolean') return valor;
  const v = String(valor).trim().toLowerCase();
  if (['true', '1', 'si', 'sí', 'on'].includes(v)) return true;
  if (['false', '0', 'no', 'off'].includes(v)) return false;
  throw new ErrorHttp(400, `El campo '${nombre}' debe ser true/false.`);
}

module.exports = { ErrorHttp, manejadorErrores, idValido, textoRequerido, textoOpcional, booleano };
