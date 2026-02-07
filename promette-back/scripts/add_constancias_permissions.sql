-- Script para agregar permisos de Constancias
USE promette_dev;

-- Verificar si ya existen permisos de constancias
SELECT * FROM ct_accion WHERE nombre LIKE '%Constancia%' OR nombre LIKE '%constancia%';

-- Insertar permisos de constancias si no existen
INSERT IGNORE INTO ct_accion (nombre, descripcion, activo, created_at, updated_at) VALUES
('Constancias:view_constancias', 'Ver módulo de constancias', 1, NOW(), NOW()),
('Constancias:create_constancias', 'Crear constancias', 1, NOW(), NOW()),
('Constancias:edit_constancias', 'Editar constancias', 1, NOW(), NOW()),
('Constancias:delete_constancias', 'Eliminar constancias', 1, NOW(), NOW());

-- Verificar que se insertaron correctamente
SELECT * FROM ct_accion WHERE nombre LIKE '%Constancia%' OR nombre LIKE '%constancia%';






