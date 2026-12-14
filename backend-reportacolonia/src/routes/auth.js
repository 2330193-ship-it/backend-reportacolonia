// Rutas de autenticación: registro e inicio de sesión.
// La contraseña nunca se guarda en texto plano: se guarda su hash
// con bcrypt y al iniciar sesión se compara contra ese hash.

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Crea el token JWT con el id y el rol del usuario (vence en 7 días).
function crearToken(usuario) {
  return jwt.sign({ id: usuario.id, rol: usuario.rol }, JWT_SECRET, {
    expiresIn: '7d',
  });
}

// Datos del usuario que sí se pueden mandar al cliente (sin el hash).
function usuarioPublico(usuario) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    correo: usuario.correo,
    rol: usuario.rol,
    telefono: usuario.telefono || null,
  };
}

// POST /auth/registro
// Body: { nombre, correo, contrasena, rol?, telefono? }
// El rol puede ser "ciudadano" (por defecto) o "municipal".
router.post('/registro', async (req, res) => {
  const { nombre, correo, contrasena, telefono } = req.body || {};
  const rol = req.body && req.body.rol ? req.body.rol : 'ciudadano';

  if (!nombre || !correo || !contrasena) {
    return res
      .status(400)
      .json({ error: 'Nombre, correo y contraseña son obligatorios' });
  }
  if (!['ciudadano', 'municipal'].includes(rol)) {
    return res.status(400).json({ error: 'El rol debe ser ciudadano o municipal' });
  }
  if (String(contrasena).length < 6) {
    return res
      .status(400)
      .json({ error: 'La contraseña debe tener al menos 6 caracteres' });
  }

  try {
    const contrasenaHash = await bcrypt.hash(String(contrasena), 10);
    const [resultado] = await pool.query(
      'INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, telefono) VALUES (?, ?, ?, ?, ?)',
      [nombre, correo, contrasenaHash, rol, telefono || null]
    );

    const usuario = { id: resultado.insertId, nombre, correo, rol, telefono };
    return res.status(201).json({ token: crearToken(usuario), usuario: usuarioPublico(usuario) });
  } catch (error) {
    // El correo es UNIQUE en la tabla: si ya existe, MySQL avisa aquí.
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Ya existe una cuenta con ese correo' });
    }
    console.error('Error en POST /auth/registro:', error);
    return res.status(500).json({ error: 'Error del servidor al registrar la cuenta' });
  }
});

// POST /auth/login
// Body: { correo, contrasena }
// Devuelve el token JWT y los datos del usuario.
router.post('/login', async (req, res) => {
  const { correo, contrasena } = req.body || {};

  if (!correo || !contrasena) {
    return res.status(400).json({ error: 'Correo y contraseña son obligatorios' });
  }

  try {
    const [filas] = await pool.query('SELECT * FROM usuarios WHERE correo = ?', [correo]);
    const usuario = filas[0];

    // Mismo mensaje si el correo no existe o la contraseña no coincide,
    // para no dar pistas de qué correos están registrados.
    if (!usuario || !(await bcrypt.compare(String(contrasena), usuario.contrasena_hash))) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
    }

    return res.json({ token: crearToken(usuario), usuario: usuarioPublico(usuario) });
  } catch (error) {
    console.error('Error en POST /auth/login:', error);
    return res.status(500).json({ error: 'Error del servidor al iniciar sesión' });
  }
});

module.exports = router;
