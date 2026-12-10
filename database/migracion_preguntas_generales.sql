-- =====================================================================
--  Migracion: formularios especificos que incluyen las preguntas generales
--  Para bases ya creadas con una version anterior de schema_y_seed.sql
--  (si vuelves a ejecutar schema_y_seed.sql completo no hace falta).
--
--  Ejecucion:  mysql -u root -p < database/migracion_preguntas_generales.sql
-- =====================================================================

USE BD_Adopcion_Mascotas;

ALTER TABLE formularios_refugio
  ADD COLUMN incluye_preguntas_generales BOOLEAN NOT NULL DEFAULT FALSE
  AFTER preguntas_json;
