// Ruta de categorías de reporte (Bache, Alumbrado, Basura, etc.).
// La app la usa para llenar el selector al crear un reporte.

const express = require('express');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');

const router = express.Router();

// GET /categorias — lista todas las categorías. Requiere token.
router.get('/', verificarToken, async (req, res) => {
  try {
    const [categorias] = await pool.query(
      'SELECT id, nombre, descripcion FROM categorias ORDER BY id'
    );
    return res.json(categorias);
  } catch (error) {
    console.error('Error en GET /categorias:', error);
    return res.status(500).json({ error: 'Error del servidor al listar categorías' });
  }
});

module.exports = router;
