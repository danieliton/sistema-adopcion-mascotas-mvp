-- =====================================================================
--  BD_Adopcion_Mascotas  -  Esquema + datos semilla (MySQL 8.0.16+)
--  CUN-1: Gestion de Solicitud de Adopcion (perros y gatos)
--
--  Ejecucion:  mysql -u root -p < database/schema_y_seed.sql
--  Contrasena de TODOS los usuarios semilla: "password"
--  (hash bcrypt $2y$10$..., compatible con bcrypt / bcryptjs / password_verify)
-- =====================================================================

SET NAMES utf8mb4;
SET time_zone = '-05:00';

DROP DATABASE IF EXISTS BD_Adopcion_Mascotas;
CREATE DATABASE BD_Adopcion_Mascotas
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE BD_Adopcion_Mascotas;

-- ---------------------------------------------------------------------
-- 1. USUARIOS (Adoptante / Refugio / Rescatista)
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
  id_usuario                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre_completo               VARCHAR(150) NOT NULL,
  correo                        VARCHAR(150) NOT NULL,
  password_hash                 VARCHAR(255) NOT NULL,
  rol                           ENUM('Adoptante','Refugio','Rescatista') NOT NULL,
  edad                          TINYINT UNSIGNED NULL,
  cedula                        VARCHAR(20)  NULL,
  whatsapp                      VARCHAR(20)  NULL,
  ubicacion                     VARCHAR(150) NULL,
  descripcion_publica           TEXT         NULL,
  doc_cedula_url                VARCHAR(255) NULL,
  doc_adicional_url             VARCHAR(255) NULL,
  respuestas_compromiso_json    JSON         NULL,
  requisitos_minimos_completos  BOOLEAN      NOT NULL DEFAULT FALSE,
  historial_devoluciones        INT UNSIGNED NOT NULL DEFAULT 0,
  fecha_registro                DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT pk_usuarios PRIMARY KEY (id_usuario),
  CONSTRAINT uq_usuarios_correo UNIQUE (correo),
  CONSTRAINT uq_usuarios_cedula UNIQUE (cedula),

  -- WhatsApp obligatorio para Rescatista
  CONSTRAINT chk_usuarios_whatsapp_rescatista
    CHECK (rol <> 'Rescatista' OR (whatsapp IS NOT NULL AND TRIM(whatsapp) <> '')),

  -- Requisitos minimos solo pueden estar en TRUE si existen cedula,
  -- documento adicional y respuestas de compromiso
  CONSTRAINT chk_usuarios_requisitos_minimos
    CHECK (requisitos_minimos_completos = FALSE OR (
           doc_cedula_url IS NOT NULL
       AND doc_adicional_url IS NOT NULL
       AND respuestas_compromiso_json IS NOT NULL)),

  CONSTRAINT chk_usuarios_edad CHECK (edad IS NULL OR edad >= 18)
) ENGINE=InnoDB;

CREATE INDEX idx_usuarios_rol ON usuarios (rol);

-- ---------------------------------------------------------------------
-- 2. CATALOGOS_FILTROS (opciones predeterminadas + agregadas al publicar)
-- ---------------------------------------------------------------------
CREATE TABLE catalogos_filtros (
  id_opcion   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  categoria   ENUM('especie_raza','edad','tamano') NOT NULL,
  valor       VARCHAR(100) NOT NULL,

  CONSTRAINT pk_catalogos_filtros PRIMARY KEY (id_opcion),
  CONSTRAINT uq_catalogos_filtros_valor UNIQUE (valor)
) ENGINE=InnoDB;

CREATE INDEX idx_catalogos_categoria ON catalogos_filtros (categoria);

-- ---------------------------------------------------------------------
-- 3. MASCOTAS
--    especie_raza / edad / tamano referencian catalogos_filtros.valor,
--    asi los filtros siempre corresponden a opciones existentes.
-- ---------------------------------------------------------------------
CREATE TABLE mascotas (
  id_mascota                      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_publicador                   INT UNSIGNED NOT NULL,
  nombre                          VARCHAR(150) NOT NULL,
  especie_raza                    VARCHAR(100) NOT NULL,
  edad                            VARCHAR(100) NOT NULL,
  tamano                          VARCHAR(100) NOT NULL,
  tiene_condiciones_especiales    BOOLEAN      NOT NULL DEFAULT FALSE,
  detalle_condiciones_especiales  TEXT         NULL,
  descripcion                     TEXT         NULL,
  foto_url                        VARCHAR(255) NOT NULL,
  estado                          ENUM('Disponible','Adoptada') NOT NULL DEFAULT 'Disponible',
  fecha_publicacion               DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT pk_mascotas PRIMARY KEY (id_mascota),

  CONSTRAINT fk_mascotas_publicador
    FOREIGN KEY (id_publicador) REFERENCES usuarios (id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_mascotas_especie_raza
    FOREIGN KEY (especie_raza) REFERENCES catalogos_filtros (valor)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_mascotas_edad
    FOREIGN KEY (edad) REFERENCES catalogos_filtros (valor)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_mascotas_tamano
    FOREIGN KEY (tamano) REFERENCES catalogos_filtros (valor)
    ON UPDATE CASCADE ON DELETE RESTRICT,

  -- Si tiene condiciones especiales, debe describirlas
  CONSTRAINT chk_mascotas_condiciones
    CHECK (tiene_condiciones_especiales = FALSE OR
           (detalle_condiciones_especiales IS NOT NULL AND TRIM(detalle_condiciones_especiales) <> ''))
) ENGINE=InnoDB;

CREATE INDEX idx_mascotas_estado  ON mascotas (estado);
CREATE INDEX idx_mascotas_filtros ON mascotas (especie_raza, edad, tamano);

-- ---------------------------------------------------------------------
-- 4. FORMULARIOS_REFUGIO (preguntas abiertas dinamicas)
--    id_mascota NULL  -> formulario general del refugio
--    id_mascota <> NULL -> formulario especifico de esa mascota
--    incluye_preguntas_generales = TRUE -> formulario especifico al que, al
--      crearlo, se le copiaron al inicio las preguntas del general vigente
--      (solo aplica a especificos; lo valida FormularioController, porque
--      MySQL no permite CHECK sobre id_mascota al tener FK con CASCADE)
-- ---------------------------------------------------------------------
CREATE TABLE formularios_refugio (
  id_formulario                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_refugio                   INT UNSIGNED NOT NULL,
  id_mascota                   INT UNSIGNED NULL,
  preguntas_json               JSON NOT NULL,
  incluye_preguntas_generales  BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_creacion               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT pk_formularios_refugio PRIMARY KEY (id_formulario),

  CONSTRAINT fk_formularios_refugio
    FOREIGN KEY (id_refugio) REFERENCES usuarios (id_usuario)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_formularios_mascota
    FOREIGN KEY (id_mascota) REFERENCES mascotas (id_mascota)
    ON UPDATE CASCADE ON DELETE CASCADE,

  CONSTRAINT chk_formularios_preguntas_array
    CHECK (JSON_TYPE(preguntas_json) = 'ARRAY' AND JSON_LENGTH(preguntas_json) > 0)
) ENGINE=InnoDB;

CREATE INDEX idx_formularios_refugio_mascota ON formularios_refugio (id_refugio, id_mascota);

-- ---------------------------------------------------------------------
-- 5. SOLICITUDES_ADOPCION
-- ---------------------------------------------------------------------
CREATE TABLE solicitudes_adopcion (
  id_solicitud                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_adoptante                INT UNSIGNED NOT NULL,
  id_mascota                  INT UNSIGNED NOT NULL,
  fecha_solicitud             DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado                      ENUM('Pendiente','En entrevista','Aprobada','Rechazada')
                              NOT NULL DEFAULT 'Pendiente',
  respuestas_formulario_json  JSON         NULL,   -- mascotas de Refugio
  nota_interes                TEXT         NULL,   -- mascotas de Rescatista
  fecha_entrevista            VARCHAR(100) NULL,
  observaciones_evaluador     TEXT         NULL,

  CONSTRAINT pk_solicitudes_adopcion PRIMARY KEY (id_solicitud),
  -- Un adoptante no puede duplicar solicitud para la misma mascota
  CONSTRAINT uq_solicitud_adoptante_mascota UNIQUE (id_adoptante, id_mascota),

  CONSTRAINT fk_solicitudes_adoptante
    FOREIGN KEY (id_adoptante) REFERENCES usuarios (id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_solicitudes_mascota
    FOREIGN KEY (id_mascota) REFERENCES mascotas (id_mascota)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE INDEX idx_solicitudes_mascota_estado ON solicitudes_adopcion (id_mascota, estado);

-- ---------------------------------------------------------------------
-- TRIGGERS DE INTEGRIDAD DE NEGOCIO (roles y requisitos)
-- ---------------------------------------------------------------------
DELIMITER $$

-- Solo Refugio o Rescatista pueden publicar mascotas
CREATE TRIGGER trg_mascotas_bi_publicador
BEFORE INSERT ON mascotas FOR EACH ROW
BEGIN
  IF (SELECT rol FROM usuarios WHERE id_usuario = NEW.id_publicador) NOT IN ('Refugio','Rescatista') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Solo usuarios con rol Refugio o Rescatista pueden publicar mascotas.';
  END IF;
END$$

-- Formularios: el duenio debe ser Refugio y, si aplica a una mascota, debe ser suya
CREATE TRIGGER trg_formularios_bi_refugio
BEFORE INSERT ON formularios_refugio FOR EACH ROW
BEGIN
  IF (SELECT rol FROM usuarios WHERE id_usuario = NEW.id_refugio) <> 'Refugio' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Solo usuarios con rol Refugio pueden definir formularios.';
  END IF;
  IF NEW.id_mascota IS NOT NULL AND
     (SELECT id_publicador FROM mascotas WHERE id_mascota = NEW.id_mascota) <> NEW.id_refugio THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'La mascota del formulario no pertenece a este refugio.';
  END IF;
END$$

-- Solicitudes: adoptante valido, con requisitos completos y mascota disponible
CREATE TRIGGER trg_solicitudes_bi_validar
BEFORE INSERT ON solicitudes_adopcion FOR EACH ROW
BEGIN
  DECLARE v_rol VARCHAR(20);
  DECLARE v_req BOOLEAN;
  DECLARE v_estado_mascota VARCHAR(20);

  SELECT rol, requisitos_minimos_completos INTO v_rol, v_req
    FROM usuarios WHERE id_usuario = NEW.id_adoptante;

  IF v_rol <> 'Adoptante' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Solo usuarios con rol Adoptante pueden enviar solicitudes.';
  END IF;
  IF v_req = FALSE THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'El adoptante no ha completado los requisitos minimos de registro.';
  END IF;

  SELECT estado INTO v_estado_mascota FROM mascotas WHERE id_mascota = NEW.id_mascota;
  IF v_estado_mascota <> 'Disponible' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'La mascota no esta disponible para adopcion.';
  END IF;
END$$

-- Al aprobar una solicitud la mascota pasa a 'Adoptada'
CREATE TRIGGER trg_solicitudes_au_aprobada
AFTER UPDATE ON solicitudes_adopcion FOR EACH ROW
BEGIN
  IF NEW.estado = 'Aprobada' AND OLD.estado <> 'Aprobada' THEN
    UPDATE mascotas SET estado = 'Adoptada' WHERE id_mascota = NEW.id_mascota;
  END IF;
END$$

DELIMITER ;

-- =====================================================================
--  DATOS SEMILLA (MOCKUPS)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Usuarios  (ids 1-7)
-- ---------------------------------------------------------------------
INSERT INTO usuarios
  (id_usuario, nombre_completo, correo, password_hash, rol, edad, cedula, whatsapp, ubicacion,
   descripcion_publica, doc_cedula_url, doc_adicional_url, respuestas_compromiso_json,
   requisitos_minimos_completos, historial_devoluciones)
VALUES
-- Refugios
(1, 'Refugio Huellas Cartagena', 'contacto@huellascartagena.org',
 '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
 'Refugio', NULL, '900123456-1', '+573001112233', 'Cartagena, Bolívar',
 'Refugio sin ánimo de lucro con más de 10 años rescatando perros y gatos en Cartagena. Todas nuestras mascotas se entregan vacunadas y esterilizadas.',
 '/mockups/cedula_ejemplo.png', '/mockups/doc_legal_refugio.pdf',
 JSON_OBJECT(
   'cuenta_con_registro_legal', 'Sí',
   'realiza_seguimiento_post_adopcion', 'Sí, durante 6 meses',
   'entrega_mascotas_esterilizadas', 'Sí'),
 TRUE, 0),

(2, 'Fundación Patitas Seguras', 'adopciones@patitasseguras.org',
 '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
 'Refugio', NULL, '900654321-7', '+573104445566', 'Barranquilla, Atlántico',
 'Fundación dedicada a la rehabilitación de perros y gatos con necesidades especiales.',
 '/mockups/cedula_ejemplo.png', '/mockups/doc_legal_refugio.pdf',
 JSON_OBJECT(
   'cuenta_con_registro_legal', 'Sí',
   'realiza_seguimiento_post_adopcion', 'Sí, durante 12 meses',
   'entrega_mascotas_esterilizadas', 'Sí'),
 TRUE, 0),

-- Rescatistas
(3, 'Carlos Mendoza', 'carlos.mendoza@example.com',
 '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
 'Rescatista', 34, '1047382910', '+573012223344', 'Cartagena, Bolívar',
 'Rescatista independiente. Rescato principalmente perros en situación de calle en el sector de Bazurto.',
 '/mockups/cedula_ejemplo.png', '/mockups/certificado_salud_ejemplo.pdf',
 JSON_OBJECT(
   'mascotas_con_valoracion_veterinaria', 'Sí, todas',
   'acepta_visita_de_verificacion', 'Sí',
   'tiempo_de_hogar_temporal', 'Hasta encontrar adoptante'),
 TRUE, 0),

(4, 'Laura Gómez', 'laura.gomez@example.com',
 '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
 'Rescatista', 29, '1143928475', '+573156667788', 'Turbaco, Bolívar',
 'Rescatista de gatos. Brindo hogar de paso y acompañamiento a los adoptantes.',
 '/mockups/cedula_ejemplo.png', '/mockups/certificado_salud_ejemplo.pdf',
 JSON_OBJECT(
   'mascotas_con_valoracion_veterinaria', 'Sí, todas',
   'acepta_visita_de_verificacion', 'Sí',
   'tiempo_de_hogar_temporal', 'Máximo 3 meses'),
 TRUE, 0),

-- Adoptantes
-- (a) Requisitos completos, sin devoluciones
(5, 'Andrea Torres', 'andrea.torres@example.com',
 '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
 'Adoptante', 27, '1050963214', '+573208889900', 'Cartagena, Bolívar',
 'Amante de los animales, vivo en casa con patio.',
 '/mockups/cedula_ejemplo.png', '/mockups/certificado_salud_ejemplo.pdf',
 JSON_OBJECT(
   'tipo_vivienda', 'Casa con patio',
   'vivienda_propia_o_permiso', 'Sí',
   'horas_sola_al_dia', 'Menos de 4 horas',
   'acepta_esterilizacion_y_vacunas', 'Sí',
   'acepta_seguimiento_post_adopcion', 'Sí'),
 TRUE, 0),

-- (b) Requisitos completos, con 2 devoluciones (alerta RF-04)
(6, 'Luis Pérez', 'luis.perez@example.com',
 '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
 'Adoptante', 41, '73145826', '+573119990011', 'Cartagena, Bolívar',
 'Busco un compañero para mi familia.',
 '/mockups/cedula_ejemplo.png', '/mockups/certificado_salud_ejemplo.pdf',
 JSON_OBJECT(
   'tipo_vivienda', 'Apartamento',
   'vivienda_propia_o_permiso', 'Sí',
   'horas_sola_al_dia', 'Entre 4 y 8 horas',
   'acepta_esterilizacion_y_vacunas', 'Sí',
   'acepta_seguimiento_post_adopcion', 'Sí'),
 TRUE, 2),

-- (c) Registro incompleto: sin documento adicional ni respuestas
(7, 'Sofía Castro', 'sofia.castro@example.com',
 '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
 'Adoptante', 22, '1001234567', NULL, 'Santa Marta, Magdalena',
 NULL,
 '/mockups/cedula_ejemplo.png', NULL, NULL,
 FALSE, 0);

-- ---------------------------------------------------------------------
-- Catalogo de filtros (opciones iniciales)
-- ---------------------------------------------------------------------
INSERT INTO catalogos_filtros (categoria, valor) VALUES
('especie_raza', 'Perro Mestizo'),
('especie_raza', 'Perro Pitbull'),
('especie_raza', 'Perro Labrador'),
('especie_raza', 'Perro Criollo'),
('especie_raza', 'Gato Siames'),
('especie_raza', 'Gato Mestizo'),
('especie_raza', 'Gato Persa'),
('edad',         'Recién nacido'),
('edad',         'Cachorro'),
('edad',         'Joven'),
('edad',         'Adulto'),
('edad',         'Senior'),
('tamano',       'Pequeño'),
('tamano',       'Mediano'),
('tamano',       'Grande');

-- ---------------------------------------------------------------------
-- Mascotas (ids 1-6)
-- ---------------------------------------------------------------------
INSERT INTO mascotas
  (id_mascota, id_publicador, nombre, especie_raza, edad, tamano,
   tiene_condiciones_especiales, detalle_condiciones_especiales, descripcion, foto_url, estado)
VALUES
(1, 1, 'Gato Siames amarillo Recién nacido', 'Gato Siames', 'Recién nacido', 'Pequeño',
 FALSE, NULL,
 'Gatito encontrado junto a su camada. Juguetón, ya come solo y usa arenero.',
 '/mockups/gato1.jpg', 'Disponible'),

(2, 1, 'Rocky - Pitbull adulto', 'Perro Pitbull', 'Adulto', 'Grande',
 TRUE, 'Displasia de cadera leve; requiere suplemento articular diario y paseos moderados.',
 'Perro noble y tranquilo, excelente con niños. Esterilizado y vacunado.',
 '/mockups/perro1.jpg', 'Disponible'),

(3, 2, 'Luna - Gata persa joven', 'Gato Persa', 'Joven', 'Pequeño',
 TRUE, 'Ceguera parcial en el ojo izquierdo; se adapta bien a espacios interiores.',
 'Gata cariñosa y tranquila, ideal para apartamento.',
 '/mockups/gato2.jpg', 'Disponible'),

(4, 2, 'Max - Labrador cachorro', 'Perro Labrador', 'Cachorro', 'Mediano',
 FALSE, NULL,
 'Cachorro muy enérgico, necesita espacio y familia activa.',
 '/mockups/perro2.jpg', 'Disponible'),

(5, 3, 'Canela - Perrita criolla joven', 'Perro Criollo', 'Joven', 'Mediano',
 FALSE, NULL,
 'Rescatada en Bazurto. Sociable con otros perros, vacunada y desparasitada.',
 '/mockups/perro3.jpg', 'Disponible'),

(6, 4, 'Michi - Gato mestizo adulto', 'Gato Mestizo', 'Adulto', 'Pequeño',
 TRUE, 'Diagnóstico de FIV positivo; debe ser el único gato del hogar y tener controles veterinarios semestrales.',
 'Gato muy afectuoso que busca un hogar tranquilo.',
 '/mockups/gato3.jpg', 'Disponible');

-- ---------------------------------------------------------------------
-- Formularios dinamicos de los refugios (preguntas abiertas)
-- ---------------------------------------------------------------------
INSERT INTO formularios_refugio (id_refugio, id_mascota, preguntas_json) VALUES
-- Formulario general - Refugio Huellas Cartagena
(1, NULL, JSON_ARRAY(
  '¿Por qué desea adoptar una mascota en este momento?',
  'Describa el espacio donde vivirá la mascota.',
  '¿Quién se hará cargo de la mascota cuando usted viaje?',
  '¿Ha tenido mascotas antes? ¿Qué pasó con ellas?'
)),
-- Formulario especifico - Rocky (condicion especial)
(1, 2, JSON_ARRAY(
  '¿Está dispuesto a costear el suplemento articular mensual de Rocky?',
  '¿Su vivienda tiene escaleras? Describa cómo se movería Rocky en ella.',
  '¿Tiene experiencia con perros de raza grande?'
)),
-- Formulario general - Fundación Patitas Seguras
(2, NULL, JSON_ARRAY(
  'Cuéntenos sobre su rutina diaria y el tiempo que dedicaría a la mascota.',
  '¿Todos los miembros de su hogar están de acuerdo con la adopción?',
  '¿Cómo manejaría un problema de comportamiento o una enfermedad de la mascota?'
));

-- ---------------------------------------------------------------------
-- Solicitudes iniciales en estado 'Pendiente'
-- ---------------------------------------------------------------------
INSERT INTO solicitudes_adopcion
  (id_adoptante, id_mascota, estado, respuestas_formulario_json, nota_interes)
VALUES
-- Andrea Torres -> Rocky (Refugio Huellas Cartagena): responde formulario
(5, 2, 'Pendiente',
 JSON_ARRAY(
   JSON_OBJECT('pregunta', '¿Está dispuesto a costear el suplemento articular mensual de Rocky?',
               'respuesta', 'Sí, ya consulté el costo con mi veterinario y está dentro de mi presupuesto.'),
   JSON_OBJECT('pregunta', '¿Su vivienda tiene escaleras? Describa cómo se movería Rocky en ella.',
               'respuesta', 'Es una casa de un solo piso con patio amplio, sin escaleras.'),
   JSON_OBJECT('pregunta', '¿Tiene experiencia con perros de raza grande?',
               'respuesta', 'Sí, tuve un pastor alemán durante 11 años.')
 ),
 NULL),

-- Luis Perez (2 devoluciones, alerta RF-04) -> Canela (Rescatista Carlos Mendoza): nota de interes
(6, 5, 'Pendiente',
 NULL,
 'Hola Carlos, me interesa mucho adoptar a Canela. Tengo experiencia con perros y disponibilidad los fines de semana para conocerla.');

-- =====================================================================
--  Fin del script
-- =====================================================================
