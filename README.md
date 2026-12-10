# Sistema de Adopción de Mascotas (MVP)

Aplicación web para gestionar la adopción de perros y gatos. Los **refugios** y **rescatistas** publican mascotas; los **adoptantes** envían solicitudes, y quien publicó la mascota las evalúa hasta aprobarlas o rechazarlas.

- **Backend:** Node.js + Express 5 (API REST en `/api`)
- **Base de datos:** MySQL 8 (mediante `mysql2/promise`)
- **Frontend:** HTML + JavaScript (módulos ES) + Bootstrap 5, servido por el mismo Express desde `public/`
- **Arquitectura:** BCE (Boundary – Control – Entity) con una capa de persistencia (DAO)

---

## 1. Requisitos para ejecutarlo localmente

| Software | Versión | ¿Obligatorio? | Para qué |
|---|---|---|---|
| **Node.js** (incluye **npm**) | 20 o superior (LTS recomendado) | Sí | Ejecutar el servidor e instalar las dependencias |
| **MySQL Server** | **8.0.16 o superior** | Sí | Base de datos. Se requiere 8.0.16+ porque el esquema usa restricciones `CHECK`, columnas `JSON` y triggers |
| **MySQL Workbench** | 8.x | Opcional (recomendado) | Ejecutar el script de la base de datos y consultar las tablas con interfaz gráfica |
| **Cliente de línea de comandos `mysql`** | El que viene con MySQL Server | Opcional | Solo si quieres crear la base con `npm run db:init` desde la terminal |
| **Git** | Cualquiera reciente | Opcional | Clonar el repositorio |
| **Navegador moderno** | Chrome, Edge, Firefox | Sí | Usar la interfaz |
| **Conexión a internet** | — | Sí (para el frontend) | Bootstrap y Bootstrap Icons se cargan desde un CDN (jsDelivr) |

> En Windows, el instalador **MySQL Installer** permite instalar en un solo paso MySQL Server, MySQL Workbench y el cliente `mysql`.

### Dependencias de npm (se instalan con `npm install`)

| Paquete | Uso |
|---|---|
| `express` | Servidor HTTP y enrutamiento |
| `mysql2` | Conexión a MySQL con pool y promesas |
| `jsonwebtoken` | Emisión y verificación de tokens JWT (sesión) |
| `bcryptjs` | Hash de contraseñas |
| `multer` | Subida de archivos (fotos y documentos) |
| `dotenv` | Lectura de variables de entorno desde `.env` |
| `cors` | Habilitar CORS en la API |

---

## 2. Puesta en marcha

### 2.1 Clonar e instalar dependencias

```bash
git clone https://github.com/danieliton/sistema-adopcion-mascotas-mvp.git
cd sistema-adopcion-mascotas-mvp
npm install
```

### 2.2 Crear la base de datos

El script [database/schema_y_seed.sql](database/schema_y_seed.sql) **borra y vuelve a crear** la base `BD_Adopcion_Mascotas` con todas las tablas, triggers y datos de ejemplo.

**Opción A – MySQL Workbench**
1. Conéctate a tu servidor local (por ejemplo `root@localhost:3306`).
2. *File → Open SQL Script…* y elige `database/schema_y_seed.sql`.
3. Ejecuta todo el script (icono del rayo ⚡).

**Opción B – Terminal** (requiere el cliente `mysql` en el PATH)
```bash
npm run db:init
# equivale a: mysql -u root -p < database/schema_y_seed.sql
```

> ⚠️ Ejecutar el script completo **elimina todos los datos existentes**. Si ya tienes una base creada con una versión anterior y quieres conservar los datos, aplica solo las migraciones de la carpeta `database/` (por ejemplo `migracion_preguntas_generales.sql`).

### 2.3 Configurar variables de entorno

Crea un archivo `.env` en la raíz del proyecto (está en `.gitignore`, no se sube al repositorio):

```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_contraseña_de_mysql
DB_NAME=BD_Adopcion_Mascotas
JWT_SECRET=una_cadena_larga_y_aleatoria
# Opcional: duración de la sesión (por defecto 8h)
# JWT_EXPIRES_IN=8h
```

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `PORT` | Puerto del servidor | `3000` |
| `DB_HOST` / `DB_PORT` | Dirección del servidor MySQL | `localhost` / `3306` |
| `DB_USER` / `DB_PASSWORD` | Credenciales de MySQL | — (obligatorias) |
| `DB_NAME` | Nombre de la base | `BD_Adopcion_Mascotas` |
| `JWT_SECRET` | Clave para firmar los tokens de sesión | — (**obligatoria**; sin ella falla el login) |
| `JWT_EXPIRES_IN` | Vigencia del token | `8h` |

### 2.4 Iniciar el servidor

```bash
npm start      # modo normal
npm run dev    # modo desarrollo: se reinicia al cambiar archivos (node --watch)
```

Abre **http://localhost:3000**. En la consola debe aparecer:

```
Servidor escuchando en http://localhost:3000
Conectado a MySQL (BD_Adopcion_Mascotas)
```

Si aparece `No se pudo conectar a MySQL`, revisa que el servicio de MySQL esté encendido y los datos del `.env`. También puedes comprobar la API en `http://localhost:3000/api/salud`.

### 2.5 Usuarios de prueba

Todos los usuarios de ejemplo tienen la contraseña **`password`**.

| Correo | Rol | Observación |
|---|---|---|
| `contacto@huellascartagena.org` | Refugio | Tiene formulario general y uno específico (Rocky) |
| `adopciones@patitasseguras.org` | Refugio | Tiene formulario general |
| `carlos.mendoza@example.com` | Rescatista | |
| `laura.gomez@example.com` | Rescatista | |
| `andrea.torres@example.com` | Adoptante | Requisitos completos |
| `luis.perez@example.com` | Adoptante | 2 devoluciones previas → dispara la alerta RF-04 |
| `sofia.castro@example.com` | Adoptante | Requisitos **incompletos** → no puede solicitar |

---

## 3. Estructura del proyecto

```
├── server.js                  Punto de entrada: Express, rutas /api y archivos estáticos
├── database/
│   ├── schema_y_seed.sql      Esquema completo + triggers + datos semilla
│   └── migracion_*.sql        Cambios incrementales para bases ya creadas
├── src/
│   ├── control/               Lógica de negocio (controladores, seguridad, máquina de estados)
│   ├── entidades/             Modelos de dominio: Usuario, Mascota, SolicitudAdopcion
│   ├── persistencia/          Pool MySQL, transacciones y DAOs (acceso a datos)
│   └── servicios/             UploadService (Multer)
└── public/                    Frontend (Boundary)
    ├── index.html             Página única (SPA con enrutamiento por hash)
    ├── js/                    Módulos ES: api, auth, catálogo, panel, formularios…
    ├── css/styles.css
    ├── mockups/               Imágenes y documentos de los datos de ejemplo
    └── uploads/               Archivos subidos por los usuarios (ignorado por git)
```

### Capas (BCE)

1. **Boundary** – `public/` (interfaz) y las rutas de `server.js`. El frontend se comunica con la API mediante `fetch` ([public/js/api.js](public/js/api.js)), enviando el token en `Authorization: Bearer <token>`.
2. **Control** – `src/control/`. Valida las entradas, aplica las reglas de negocio y coordina los DAOs dentro de transacciones.
3. **Entidades** – `src/entidades/`. Encapsulan reglas del dominio (por ejemplo `Usuario.puedeSolicitarAdopcion()` o `Mascota.requiereFormulario()`).
4. **Persistencia** – `src/persistencia/`. Un DAO por tabla. [db.js](src/persistencia/db.js) expone el pool y `conTransaccion()`, que hace `COMMIT` si todo sale bien y `ROLLBACK` ante cualquier error.

---

## 4. Funcionamiento técnico

### 4.1 Roles y seguridad

- **Registro** (`POST /api/auth/register`, multipart): la contraseña se guarda con **bcrypt**. Se pueden adjuntar `doc_cedula` y `doc_adicional`. El usuario queda con `requisitos_minimos_completos = TRUE` solo si sube ambos documentos y responde las preguntas de compromiso.
- **Login** (`POST /api/auth/login`): devuelve un **JWT** con `sub` (id), `rol` y `nombre`, válido por 8 h por defecto.
- **Autorización por rol (RBAC)**: el middleware `autenticar` valida el token y `autorizar(...roles)` restringe cada ruta ([FiltroSeguridadRoles.js](src/control/FiltroSeguridadRoles.js)).

| Rol | Puede |
|---|---|
| **Adoptante** | Ver el catálogo, enviar solicitudes y consultar las suyas |
| **Refugio** | Publicar mascotas, crear formularios de preguntas y evaluar solicitudes |
| **Rescatista** | Publicar mascotas y evaluar solicitudes (sin formularios: el adoptante envía una nota de interés) |

### 4.2 Mascotas y catálogo

- `GET /api/mascotas` lista las mascotas con filtros (`especie_raza`, `edad`, `tamano`, `tiene_condiciones_especiales`, `estado`, `id_publicador`). Por defecto muestra solo las *Disponibles*; `estado=todas` las muestra todas.
- Al publicar (`POST /api/mascotas`, con la foto obligatoria en el campo `foto`) se pueden usar opciones de filtro nuevas, que se agregan a la tabla `catalogos_filtros`.
- Una mascota pasa de **Disponible** a **Adoptada** automáticamente (trigger `trg_solicitudes_au_aprobada`) cuando se aprueba una solicitud.

### 4.3 Formularios dinámicos (solo Refugio)

- **General** (`id_mascota = NULL`): aplica a todas las mascotas del refugio.
- **Específico** (`id_mascota = N`): aplica solo a esa mascota y tiene **prioridad** sobre el general.
- Si hay varios con el mismo alcance, se usa el **más reciente**.
- Un formulario específico puede activar **"Incluir las preguntas del formulario general"**: al guardarlo, se copian al inicio las preguntas del general vigente, seguidas de las preguntas propias de la mascota (se omiten las repetidas). Queda registrado en la columna `incluye_preguntas_generales`. Es una copia: si después cambias el general, los específicos ya creados no cambian.
- Límite de 30 preguntas por formulario y 500 caracteres por pregunta.

### 4.4 Solicitudes de adopción

Al crear una solicitud (`POST /api/solicitudes`), dentro de una transacción se valida que:
- el adoptante tenga los requisitos mínimos completos;
- la mascota exista y esté disponible (se bloquea con `SELECT … FOR UPDATE`);
- no exista ya una solicitud del mismo adoptante para esa mascota;
- si la mascota es de un **Refugio**, se respondan todas las preguntas del formulario aplicable; si es de un **Rescatista**, se envíe una `notaInteres`.

**Máquina de estados (RN-01)** – [GestorMaquinaEstados.js](src/control/GestorMaquinaEstados.js):

```
Pendiente ──► En entrevista ──► Aprobada
                           └──► Rechazada
```

- No hay retrocesos; `Aprobada` y `Rechazada` son estados finales.
- Para pasar a *En entrevista* es obligatorio indicar la `fechaEntrevista`.
- Al **aprobar**, las demás solicitudes abiertas de la misma mascota se rechazan automáticamente.
- Solo quien publicó la mascota puede cambiar el estado (`PATCH /api/solicitudes/:id/estado`).

**Alerta RF-04:** si el adoptante tiene al menos una devolución previa (`historial_devoluciones ≥ 1`), el evaluador ve una advertencia al revisar la solicitud.

### 4.5 Archivos subidos

[UploadService.js](src/servicios/UploadService.js) guarda los archivos en `public/uploads/` con un nombre aleatorio y los sirve en `/uploads/<archivo>`.
- Fotos: `.jpg`, `.png`, `.webp` · Documentos: `.pdf`, `.png`, `.jpg`
- Máximo **5 MB** por archivo; se valida la extensión y el tipo MIME.
- Si la petición falla, los archivos que alcanzaron a subirse se eliminan.

### 4.6 Integridad en la base de datos

Además de las validaciones del backend, MySQL aplica:
- **Claves foráneas** con `ON DELETE CASCADE`.
- **Restricciones `CHECK`** (por ejemplo, que `preguntas_json` sea un arreglo no vacío).
- **Triggers** que impiden: que publique alguien que no sea Refugio o Rescatista, crear formularios fuera del rol Refugio o para mascotas ajenas, y que soliciten adoptantes sin requisitos o para mascotas no disponibles.

### 4.7 Manejo de errores

Los controladores lanzan `ErrorHttp(status, mensaje)` y el middleware `manejadorErrores` responde con JSON `{ "error": "..." }` y el código correspondiente (400, 401, 403, 404, 409, 415, 422). Cualquier error no controlado se responde como **500 – Error interno del servidor**.

---

## 5. Referencia de la API

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/salud` | Público | Comprueba que el servidor responde |
| POST | `/api/auth/register` | Público | Registro (multipart, documentos opcionales) |
| POST | `/api/auth/login` | Público | Inicio de sesión → JWT |
| GET | `/api/auth/perfil` | Autenticado | Datos del usuario de la sesión |
| GET | `/api/catalogos` | Público | Opciones de filtro |
| GET | `/api/mascotas` | Público | Listado con filtros |
| GET | `/api/mascotas/:id` | Público | Ficha de una mascota |
| POST | `/api/mascotas` | Refugio, Rescatista | Publicar mascota (multipart, campo `foto`) |
| POST | `/api/formularios` | Refugio | Crear formulario (`preguntas_json`, `id_mascota?`, `incluir_preguntas_generales?`) |
| GET | `/api/formularios/mios` | Refugio | Formularios del refugio |
| POST | `/api/solicitudes` | Adoptante | Crear solicitud |
| GET | `/api/solicitudes` | Autenticado | Adoptante: las suyas · Evaluador: las recibidas (`?estado=` opcional) |
| GET | `/api/solicitudes/:id` | Autenticado | Detalle (incluye la alerta RF-04 para el evaluador) |
| GET | `/api/solicitudes/:id/historial-devoluciones` | Refugio, Rescatista | Historial de devoluciones del adoptante |
| PATCH | `/api/solicitudes/:id/estado` | Refugio, Rescatista | Cambiar estado (`estado`, `fechaEntrevista?`, `observacionesEvaluador?`) |

---

## 6. Problemas frecuentes

| Síntoma | Causa probable / solución |
|---|---|
| `No se pudo conectar a MySQL` | El servicio MySQL no está encendido o las credenciales del `.env` no coinciden |
| `Unknown database 'BD_Adopcion_Mascotas'` | Falta ejecutar `database/schema_y_seed.sql` |
| "Error interno del servidor" al guardar algo nuevo | La base es de una versión anterior: aplica las migraciones de `database/` o recrea la base |
| Error de login / `JWT_SECRET no esta definido` | Falta `JWT_SECRET` en el `.env` |
| `'mysql' no se reconoce como un comando` | El cliente `mysql` no está en el PATH: usa MySQL Workbench (opción A) |
| La interfaz se ve sin estilos | No hay conexión a internet para cargar Bootstrap desde el CDN |
| `EADDRINUSE` al iniciar | El puerto 3000 está ocupado: cambia `PORT` en el `.env` |
