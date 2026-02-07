-- =========================================
-- Base de datos para módulo de constancias
-- Versión actualizada para compatibilidad completa
-- =========================================

-- Crear base de datos
CREATE DATABASE IF NOT EXISTS constancias;
USE constancias;

-- =========================================
-- Tabla: ct_usuario
-- =========================================
CREATE TABLE ct_usuario (
    id_ct_usuario BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombre TEXT NOT NULL,
    apellido_paterno TEXT,
    apellido_materno TEXT,
    curp VARCHAR(18) NOT NULL UNIQUE,
    correo VARCHAR(255) NOT NULL UNIQUE,
    fecha_in TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_up TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    id_ct_usuario_in BIGINT,
    id_ct_usuario_up BIGINT,
    estado SMALLINT DEFAULT 1,
    INDEX idx_curp (curp),
    INDEX idx_correo (correo)
);

-- =========================================
-- Tabla: dt_constancia
-- =========================================
CREATE TABLE dt_constancia (
    id_ct_constancia BIGINT AUTO_INCREMENT PRIMARY KEY,
    folio VARCHAR(50) NOT NULL UNIQUE,
    id_ct_usuario BIGINT NOT NULL,
    curso TEXT NOT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    fecha_emision DATE NOT NULL,
    orientacion ENUM('vertical', 'horizontal') DEFAULT 'vertical',
    posicion_x DECIMAL(5,2) DEFAULT 5.00,
    posicion_y DECIMAL(5,2) DEFAULT 5.00,
    imagen_fondo TEXT,
    qr_url TEXT,
    estado_constancia ENUM('activa', 'revocada') DEFAULT 'activa',
    fecha_in TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_up TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    id_ct_usuario_in BIGINT,
    id_ct_usuario_up BIGINT,
    estado SMALLINT DEFAULT 1,
    CONSTRAINT fk_constancia_usuario
        FOREIGN KEY (id_ct_usuario)
        REFERENCES ct_usuario(id_ct_usuario)
        ON DELETE CASCADE,
    INDEX idx_folio (folio),
    INDEX idx_estado (estado_constancia),
    INDEX idx_fecha_emision (fecha_emision)
);

-- =========================================
-- Tabla: dt_imagen
-- =========================================
CREATE TABLE dt_imagen (
    id_ct_imagen BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_ct_constancia BIGINT NOT NULL,
    imagen LONGBLOB,
    nombre_archivo VARCHAR(255),
    tipo_mime VARCHAR(100),
    tamaño_archivo BIGINT,
    fecha_in TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_up TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    id_ct_usuario_in BIGINT,
    id_ct_usuario_up BIGINT,
    estado SMALLINT DEFAULT 1,
    CONSTRAINT fk_imagen_constancia
        FOREIGN KEY (id_ct_constancia)
        REFERENCES dt_constancia(id_ct_constancia)
        ON DELETE CASCADE
);

-- =========================================
-- Tabla: rl_usuario_curso
-- =========================================
CREATE TABLE rl_usuario_curso (
    id_rl_usuario_curso BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_ct_usuario BIGINT NOT NULL,
    id_ct_constancia BIGINT NOT NULL,
    fecha_in TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_up TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    id_ct_usuario_in BIGINT,
    id_ct_usuario_up BIGINT,
    estado SMALLINT DEFAULT 1,
    CONSTRAINT fk_ruc_usuario
        FOREIGN KEY (id_ct_usuario)
        REFERENCES ct_usuario(id_ct_usuario)
        ON DELETE CASCADE,
    CONSTRAINT fk_ruc_constancia
        FOREIGN KEY (id_ct_constancia)
        REFERENCES dt_constancia(id_ct_constancia)
        ON DELETE CASCADE,
    UNIQUE KEY unique_usuario_constancia (id_ct_usuario, id_ct_constancia)
);

-- =========================================
-- Tabla: dt_logs_constancias (para auditoría)
-- =========================================
CREATE TABLE dt_logs_constancias (
    id_log BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_ct_constancia BIGINT,
    accion VARCHAR(50) NOT NULL,
    descripcion TEXT,
    datos_anteriores JSON,
    datos_nuevos JSON,
    ip_address VARCHAR(45),
    user_agent TEXT,
    fecha_accion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    id_ct_usuario_accion BIGINT,
    CONSTRAINT fk_log_constancia
        FOREIGN KEY (id_ct_constancia)
        REFERENCES dt_constancia(id_ct_constancia)
        ON DELETE SET NULL,
    INDEX idx_fecha_accion (fecha_accion),
    INDEX idx_accion (accion)
);

-- =========================================
-- Vista: vista_estadisticas_constancias
-- =========================================
CREATE VIEW vista_estadisticas_constancias AS
SELECT 
    DATE(fecha_emision) as fecha,
    COUNT(*) as total_constancias,
    SUM(CASE WHEN estado_constancia = 'activa' THEN 1 ELSE 0 END) as constancias_activas,
    SUM(CASE WHEN estado_constancia = 'revocada' THEN 1 ELSE 0 END) as constancias_revocadas,
    COUNT(DISTINCT id_ct_usuario) as usuarios_unicos
FROM dt_constancia 
WHERE estado = 1
GROUP BY DATE(fecha_emision)
ORDER BY fecha DESC;

-- =========================================
-- Procedimiento: GenerarFolioConstancia
-- =========================================
DELIMITER //
CREATE PROCEDURE GenerarFolioConstancia(OUT p_folio VARCHAR(50))
BEGIN
    DECLARE v_fecha VARCHAR(8);
    DECLARE v_contador INT DEFAULT 1;
    DECLARE v_folio VARCHAR(50);
    
    SET v_fecha = DATE_FORMAT(NOW(), '%Y%m%d');
    
    -- Generar folio único
    REPEAT
        SET v_folio = CONCAT('CONST-', v_fecha, '-', LPAD(v_contador, 6, '0'));
        SET v_contador = v_contador + 1;
    UNTIL NOT EXISTS (SELECT 1 FROM dt_constancia WHERE folio = v_folio) END REPEAT;
    
    SET p_folio = v_folio;
END //
DELIMITER ;

-- =========================================
-- Procedimiento: LimpiarConstanciasAntiguas
-- =========================================
DELIMITER //
CREATE PROCEDURE LimpiarConstanciasAntiguas(IN dias_antiguedad INT)
BEGIN
    DECLARE v_fecha_limite DATE;
    SET v_fecha_limite = DATE_SUB(CURDATE(), INTERVAL dias_antiguedad DAY);
    
    -- Marcar como inactivas las constancias antiguas
    UPDATE dt_constancia 
    SET estado = 0 
    WHERE fecha_emision < v_fecha_limite AND estado = 1;
    
    -- Registrar en logs
    INSERT INTO dt_logs_constancias (accion, descripcion, fecha_accion)
    VALUES ('limpieza', CONCAT('Constancias anteriores a ', v_fecha_limite, ' marcadas como inactivas'), NOW());
END //
DELIMITER ;

-- =========================================
-- Triggers para auditoría
-- =========================================

-- Trigger para INSERT en dt_constancia
DELIMITER //
CREATE TRIGGER tr_constancia_insert
AFTER INSERT ON dt_constancia
FOR EACH ROW
BEGIN
    INSERT INTO dt_logs_constancias (id_ct_constancia, accion, descripcion, datos_nuevos)
    VALUES (NEW.id_ct_constancia, 'crear', 'Constancia creada', 
            JSON_OBJECT('folio', NEW.folio, 'curso', NEW.curso, 'estado', NEW.estado_constancia));
END //
DELIMITER ;

-- Trigger para UPDATE en dt_constancia
DELIMITER //
CREATE TRIGGER tr_constancia_update
AFTER UPDATE ON dt_constancia
FOR EACH ROW
BEGIN
    INSERT INTO dt_logs_constancias (id_ct_constancia, accion, descripcion, datos_anteriores, datos_nuevos)
    VALUES (NEW.id_ct_constancia, 'actualizar', 'Constancia actualizada',
            JSON_OBJECT('folio', OLD.folio, 'estado', OLD.estado_constancia),
            JSON_OBJECT('folio', NEW.folio, 'estado', NEW.estado_constancia));
END //
DELIMITER ;

-- =========================================
-- Datos de ejemplo (opcional)
-- =========================================
INSERT INTO ct_usuario (nombre, apellido_paterno, apellido_materno, curp, correo) VALUES
('Juan', 'Pérez', 'García', 'PERJ800101HDFRRL01', 'juan.perez@ejemplo.com'),
('María', 'López', 'Martínez', 'LOPM850215MDFRRL02', 'maria.lopez@ejemplo.com');

-- =========================================
-- Índices adicionales para optimización
-- =========================================
CREATE INDEX idx_constancia_fecha_emision ON dt_constancia(fecha_emision);
CREATE INDEX idx_constancia_estado ON dt_constancia(estado_constancia);
CREATE INDEX idx_usuario_estado ON ct_usuario(estado);
CREATE INDEX idx_logs_fecha ON dt_logs_constancias(fecha_accion);
















