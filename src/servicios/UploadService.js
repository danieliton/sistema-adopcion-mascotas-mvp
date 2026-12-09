/**
 * Servicio - Carga de archivos con Multer en public/uploads/.
 *
 *  - Fotos de mascotas:        jpg, png, webp
 *  - Documentos de usuario:    pdf, png, jpg
 *  - Tamano maximo por archivo: 5 MB
 *
 * Los archivos se sirven como estaticos en /uploads/<archivo>.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { ErrorHttp } = require('../control/ErrorHttp');

const DIRECTORIO_UPLOADS = path.join(__dirname, '..', '..', 'public', 'uploads');
const RUTA_PUBLICA = '/uploads';
const TAMANO_MAXIMO = 5 * 1024 * 1024; // 5 MB

fs.mkdirSync(DIRECTORIO_UPLOADS, { recursive: true });

// extension -> mimetypes aceptados
const TIPOS = Object.freeze({
  '.jpg':  ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png':  ['image/png'],
  '.webp': ['image/webp'],
  '.pdf':  ['application/pdf'],
});

const PERMITIDOS_IMAGEN = Object.freeze(['.jpg', '.jpeg', '.png', '.webp']);
const PERMITIDOS_DOCUMENTO = Object.freeze(['.pdf', '.png', '.jpg', '.jpeg']);

// Extensiones permitidas por nombre de campo del formulario multipart
const PERMITIDOS_POR_CAMPO = Object.freeze({
  foto: PERMITIDOS_IMAGEN,
  doc_cedula: PERMITIDOS_DOCUMENTO,
  doc_adicional: PERMITIDOS_DOCUMENTO,
});

const almacenamiento = multer.diskStorage({
  destination: (req, file, cb) => {
    // Por si la carpeta se borra con el servidor en marcha
    fs.mkdir(DIRECTORIO_UPLOADS, { recursive: true }, (err) => cb(err, DIRECTORIO_UPLOADS));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    // Nombre aleatorio: evita colisiones y no expone el nombre original del usuario
    cb(null, `${file.fieldname}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
  },
});

function filtroArchivos(req, file, cb) {
  const permitidos = PERMITIDOS_POR_CAMPO[file.fieldname];
  if (!permitidos) {
    return cb(new ErrorHttp(400, `Campo de archivo no esperado: '${file.fieldname}'.`));
  }
  const ext = path.extname(file.originalname).toLowerCase();
  const tipoValido = permitidos.includes(ext) && TIPOS[ext].includes(file.mimetype);
  if (!tipoValido) {
    const lista = [...new Set(permitidos.map((e) => (e === '.jpeg' ? '.jpg' : e)))].join(', ');
    return cb(new ErrorHttp(415, `Tipo de archivo no permitido en '${file.fieldname}'. Formatos aceptados: ${lista}.`));
  }
  return cb(null, true);
}

const upload = multer({
  storage: almacenamiento,
  fileFilter: filtroArchivos,
  limits: { fileSize: TAMANO_MAXIMO, files: 2, fields: 30 },
});

/** Middleware: documentos opcionales del registro (doc_cedula, doc_adicional). */
const subirDocumentosRegistro = upload.fields([
  { name: 'doc_cedula', maxCount: 1 },
  { name: 'doc_adicional', maxCount: 1 },
]);

/** Middleware: foto de la mascota (campo `foto`). */
const subirFotoMascota = upload.single('foto');

/** URL publica de un archivo subido (o null). */
function urlPublica(archivo) {
  return archivo ? `${RUTA_PUBLICA}/${archivo.filename}` : null;
}

/** Primer archivo de un campo en req.files (upload.fields). */
function archivoDeCampo(req, campo) {
  return req.files?.[campo]?.[0] ?? null;
}

/**
 * Elimina del disco los archivos subidos en la peticion.
 * Se usa cuando la operacion falla, para no dejar archivos huerfanos.
 */
async function descartarArchivos(req) {
  const archivos = [
    ...(req.file ? [req.file] : []),
    ...Object.values(req.files ?? {}).flat(),
  ];
  await Promise.all(archivos.map((a) => fs.promises.unlink(a.path).catch(() => {})));
}

module.exports = {
  DIRECTORIO_UPLOADS,
  TAMANO_MAXIMO,
  subirDocumentosRegistro,
  subirFotoMascota,
  urlPublica,
  archivoDeCampo,
  descartarArchivos,
};
