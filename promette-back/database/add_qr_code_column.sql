-- Agregar columna qr_code a la tabla dt_constancia_detalle
ALTER TABLE dt_constancia_detalle 
ADD COLUMN qr_code TEXT NULL AFTER qr_url;

