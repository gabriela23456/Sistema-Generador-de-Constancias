-- Crear tabla de constancias
CREATE TABLE IF NOT EXISTS constancias (
    id VARCHAR(50) PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    curp VARCHAR(18) NOT NULL,
    correo VARCHAR(255) NOT NULL,
    curso VARCHAR(500) NOT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    fecha_emision DATETIME NOT NULL,
    orientacion ENUM('vertical', 'horizontal') DEFAULT 'vertical',
    posicion_x INT DEFAULT 100,
    posicion_y INT DEFAULT 100,
    imagen_fondo TEXT,
    qr_code TEXT,
    validation_url VARCHAR(500),
    estado ENUM('activa', 'revocada') DEFAULT 'activa',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_curp (curp),
    INDEX idx_estado (estado),
    INDEX idx_fecha_emision (fecha_emision),
    INDEX idx_curso (curso(100))
);

-- Crear tabla de logs de constancias para auditoría
CREATE TABLE IF NOT EXISTS constancias_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    constancia_id VARCHAR(50) NOT NULL,
    accion ENUM('creada', 'actualizada', 'revocada', 'reactivada', 'descargada', 'validada') NOT NULL,
    usuario_id INT,
    detalles JSON,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (constancia_id) REFERENCES constancias(id) ON DELETE CASCADE,
    INDEX idx_constancia_id (constancia_id),
    INDEX idx_accion (accion),
    INDEX idx_created_at (created_at)
);

-- Crear tabla de plantillas de constancias
CREATE TABLE IF NOT EXISTS constancias_plantillas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    descripcion TEXT,
    tipo ENUM('curso', 'taller', 'capacitacion', 'evento') NOT NULL,
    plantilla_html TEXT,
    configuracion JSON,
    imagen_fondo TEXT,
    activa BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_tipo (tipo),
    INDEX idx_activa (activa)
);

-- Insertar plantilla por defecto
INSERT INTO constancias_plantillas (nombre, descripcion, tipo, plantilla_html, configuracion) VALUES 
('Plantilla Básica de Curso', 'Plantilla estándar para constancias de cursos', 'curso', 
'<div class="constancia">
    <h1>CONSTANCIA</h1>
    <p>Por medio de la presente se hace constar que:</p>
    <h2>{{nombre}}</h2>
    <p>CURP: {{curp}}</p>
    <p>Participó en el curso: <strong>{{curso}}</strong></p>
    <p>Del {{fecha_inicio}} al {{fecha_fin}}</p>
    <p>Con una duración de {{duracion}} horas</p>
    <p>Se extiende la presente constancia para los fines que al interesado convengan.</p>
    <p>Emitida el {{fecha_emision}}</p>
</div>',
'{"margenes": {"superior": 50, "inferior": 50, "izquierdo": 50, "derecho": 50}, "fuente": {"tamaño": 12, "familia": "Arial"}, "colores": {"texto": "#000000", "titulo": "#2c3e50"}}');

-- Crear tabla de configuraciones del sistema
CREATE TABLE IF NOT EXISTS constancias_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    clave VARCHAR(100) NOT NULL UNIQUE,
    valor TEXT,
    descripcion TEXT,
    tipo ENUM('string', 'number', 'boolean', 'json') DEFAULT 'string',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insertar configuraciones por defecto
INSERT INTO constancias_config (clave, valor, descripcion, tipo) VALUES 
('qr_size', '200', 'Tamaño del código QR en píxeles', 'number'),
('qr_margin', '2', 'Margen del código QR', 'number'),
('default_orientation', 'vertical', 'Orientación por defecto de las constancias', 'string'),
('max_file_size', '10485760', 'Tamaño máximo de archivo en bytes (10MB)', 'number'),
('allowed_image_formats', '["jpg", "jpeg", "png", "webp"]', 'Formatos de imagen permitidos', 'json'),
('validation_url_base', 'https://promette.example.com/validate', 'URL base para validación de constancias', 'string'),
('auto_generate_qr', 'true', 'Generar automáticamente código QR', 'boolean'),
('require_image_background', 'false', 'Requerir imagen de fondo', 'boolean');

-- Crear vista para estadísticas de constancias
CREATE VIEW vista_estadisticas_constancias AS
SELECT 
    DATE(fecha_emision) as fecha,
    COUNT(*) as total_constancias,
    COUNT(CASE WHEN estado = 'activa' THEN 1 END) as constancias_activas,
    COUNT(CASE WHEN estado = 'revocada' THEN 1 END) as constancias_revocadas,
    COUNT(DISTINCT curp) as participantes_unicos,
    COUNT(DISTINCT curso) as cursos_diferentes
FROM constancias 
GROUP BY DATE(fecha_emision)
ORDER BY fecha DESC;

-- Crear procedimiento almacenado para limpiar constancias antiguas
DELIMITER //
CREATE PROCEDURE LimpiarConstanciasAntiguas(IN dias_antiguedad INT)
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Mover constancias antiguas a tabla de respaldo (opcional)
    -- INSERT INTO constancias_backup SELECT * FROM constancias WHERE fecha_emision < DATE_SUB(NOW(), INTERVAL dias_antiguedad DAY);
    
    -- Eliminar constancias antiguas
    DELETE FROM constancias WHERE fecha_emision < DATE_SUB(NOW(), INTERVAL dias_antiguedad DAY);
    
    COMMIT;
    
    SELECT ROW_COUNT() as constancias_eliminadas;
END //
DELIMITER ;

-- Crear trigger para actualizar updated_at automáticamente
DELIMITER //
CREATE TRIGGER tr_constancias_updated_at
    BEFORE UPDATE ON constancias
    FOR EACH ROW
BEGIN
    SET NEW.updated_at = CURRENT_TIMESTAMP;
END //
DELIMITER ;

-- Crear trigger para registrar logs automáticamente
DELIMITER //
CREATE TRIGGER tr_constancias_log_after_insert
    AFTER INSERT ON constancias
    FOR EACH ROW
BEGIN
    INSERT INTO constancias_logs (constancia_id, accion, detalles)
    VALUES (NEW.id, 'creada', JSON_OBJECT('nombre', NEW.nombre, 'curso', NEW.curso));
END //
DELIMITER ;

DELIMITER //
CREATE TRIGGER tr_constancias_log_after_update
    AFTER UPDATE ON constancias
    FOR EACH ROW
BEGIN
    DECLARE accion_log VARCHAR(20);
    
    IF OLD.estado != NEW.estado THEN
        IF NEW.estado = 'revocada' THEN
            SET accion_log = 'revocada';
        ELSEIF NEW.estado = 'activa' THEN
            SET accion_log = 'reactivada';
        END IF;
    ELSE
        SET accion_log = 'actualizada';
    END IF;
    
    INSERT INTO constancias_logs (constancia_id, accion, detalles)
    VALUES (NEW.id, accion_log, JSON_OBJECT('cambios', JSON_OBJECT('estado_anterior', OLD.estado, 'estado_nuevo', NEW.estado)));
END //
DELIMITER ;







