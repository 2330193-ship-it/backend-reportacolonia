-- ============================================================
-- ReportaColonia — creación de tablas y datos iniciales
-- Ejecutar una sola vez en el MySQL de Railway (pestaña Query
-- del servicio MySQL) o en tu MySQL local.
--
-- En Railway la base de datos ya existe (la crea el servicio),
-- así que ahí se ejecutan solo las tablas. Para MySQL local,
-- descomenta las dos líneas siguientes:
--
-- CREATE DATABASE IF NOT EXISTS reportacolonia;
-- USE reportacolonia;
-- ============================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  correo VARCHAR(120) NOT NULL UNIQUE,
  contrasena_hash VARCHAR(255) NOT NULL,
  rol ENUM('ciudadano','municipal') NOT NULL DEFAULT 'ciudadano',
  telefono VARCHAR(20),
  fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categorias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL UNIQUE,
  descripcion VARCHAR(200)
);

CREATE TABLE IF NOT EXISTS reportes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  categoria_id INT NOT NULL,
  titulo VARCHAR(120) NOT NULL,
  descripcion TEXT,
  -- La foto se guarda como data URI en base64, por eso la columna
  -- es MEDIUMTEXT y no VARCHAR: una foto no cabe en 255 caracteres.
  foto_url MEDIUMTEXT,
  latitud DECIMAL(10,7) NOT NULL,
  longitud DECIMAL(10,7) NOT NULL,
  estado ENUM('recibido','en_proceso','resuelto')
         NOT NULL DEFAULT 'recibido',
  fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
         ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  FOREIGN KEY (categoria_id) REFERENCES categorias(id)
);

CREATE TABLE IF NOT EXISTS notificaciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  reporte_id INT NOT NULL,
  mensaje VARCHAR(255) NOT NULL,
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  FOREIGN KEY (reporte_id) REFERENCES reportes(id)
);

-- Categorías iniciales del selector de la app.
INSERT IGNORE INTO categorias (nombre, descripcion) VALUES
  ('Bache', 'Daños en el pavimento de calles y avenidas'),
  ('Alumbrado', 'Luminarias apagadas o dañadas'),
  ('Basura', 'Acumulación de basura o escombro'),
  ('Fuga de agua', 'Fugas en la red de agua potable'),
  ('Otro', 'Cualquier otro problema de la colonia');

-- Cuentas de prueba para la demostración.
-- Contraseña de ambas: demo1234  (guardada como hash bcrypt,
-- nunca en texto plano). Cámbialas o bórralas al terminar.
INSERT IGNORE INTO usuarios (nombre, correo, contrasena_hash, rol, telefono) VALUES
  ('Ciudadano Demo', 'ciudadano@reportacolonia.mx',
   '$2a$10$/eacesGliSkV2jvl8XBLbetNGrKikum6UclBRQiaLGboXHqRzo2V.',
   'ciudadano', NULL),
  ('Personal Municipal', 'municipal@reportacolonia.mx',
   '$2a$10$/eacesGliSkV2jvl8XBLbetNGrKikum6UclBRQiaLGboXHqRzo2V.',
   'municipal', NULL);
