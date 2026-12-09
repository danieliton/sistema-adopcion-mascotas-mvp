/**
 * Punto de entrada - Servidor Express (arquitectura BCE).
 *   Boundary  : public/ (frontend estatico) + rutas /api
 *   Control   : src/control
 *   Entidades : src/entidades
 *   Persistencia: src/persistencia
 *   Servicios : src/servicios (carga de archivos)
 */
require('dotenv').config({ quiet: true });

const path = require('path');
const express = require('express');
const cors = require('cors');

const { verificarConexion } = require('./src/persistencia/db');
const { autenticar, autorizar } = require('./src/control/FiltroSeguridadRoles');
const { manejadorErrores } = require('./src/control/ErrorHttp');
const AuthController = require('./src/control/AuthController');
const CatalogoController = require('./src/control/CatalogoController');
const SolicitudController = require('./src/control/SolicitudController');
const FormularioController = require('./src/control/FormularioController');
const { subirDocumentosRegistro, subirFotoMascota, descartarArchivos } = require('./src/servicios/UploadService');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------
// Rutas /api  (Express 5 propaga automaticamente los errores async)
// ---------------------------------------------------------------------
const api = express.Router();

api.get('/salud', (req, res) => res.json({ estado: 'ok' }));

// Autenticacion
api.post('/auth/register', subirDocumentosRegistro, AuthController.registrar);
api.post('/auth/login', AuthController.login);
api.get('/auth/perfil', autenticar, AuthController.perfil);

// Catalogos y mascotas (publicos)
api.get('/catalogos', CatalogoController.obtenerCatalogos);
api.get('/mascotas', CatalogoController.listarMascotas);
api.get('/mascotas/:id', CatalogoController.obtenerMascota);
// Publicar: se autentica ANTES de Multer para no aceptar archivos de usuarios sin permiso
api.post('/mascotas', autenticar, autorizar('Refugio', 'Rescatista'), subirFotoMascota, CatalogoController.publicarMascota);

// Formularios dinamicos (solo Refugio)
api.post('/formularios', autenticar, autorizar('Refugio'), FormularioController.crear);
api.get('/formularios/mios', autenticar, autorizar('Refugio'), FormularioController.listarMios);

// Solicitudes de adopcion
const evaluadores = autorizar('Refugio', 'Rescatista');
api.post('/solicitudes', autenticar, autorizar('Adoptante'), SolicitudController.crear);
api.get('/solicitudes', autenticar, SolicitudController.listar);
api.get('/solicitudes/:id', autenticar, SolicitudController.obtener);
api.get('/solicitudes/:id/historial-devoluciones', autenticar, evaluadores, SolicitudController.consultarHistorialDevoluciones);
api.patch('/solicitudes/:id/estado', autenticar, evaluadores, SolicitudController.cambiarEstado);

api.use((req, res) => res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` }));

app.use('/api', api);

// Si la peticion falla, se borran los archivos que alcanzo a subir (sin huerfanos en public/uploads)
app.use(async (err, req, res, next) => {
  await descartarArchivos(req);
  next(err);
});
app.use(manejadorErrores);

// ---------------------------------------------------------------------
const PORT = Number(process.env.PORT) || 3000;

if (require.main === module) {
  verificarConexion()
    .then(() => console.log(`Conectado a MySQL (${process.env.DB_NAME})`))
    .catch((err) => console.error(`No se pudo conectar a MySQL: ${err.message}`));

  app.listen(PORT, () => console.log(`Servidor escuchando en http://localhost:${PORT}`));
}

module.exports = app;
