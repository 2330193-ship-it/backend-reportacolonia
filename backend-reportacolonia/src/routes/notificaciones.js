// Rutas de notificaciones.
// Las notificaciones las crea el backend cuando el personal municipal
// cambia el estado de un reporte (ver PATCH /reportes/:id/estado).
// Aquí el usuario solo las consulta y las marca como leídas.

const express = require('express');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');

const router = express.Router();

// GET /notificaciones — notificaciones del usuario en sesión,
// recientes primero, con el conteo de no leídas para el distintivo
// (badge) de la app.
router.get('/', verificarToken, async (req, res) => {
  try {
    const [notificaciones] = await pool.query(
      `SELECT id, reporte_id, mensaje, leida, fecha
         FROM notificaciones
        WHERE usuario_id = ?
        ORDER BY fecha DESC, id DESC`,
      [req.usuario.id]
    );

    const noLeidas = notificaciones.filter((n) => !n.leida).length;
    return res.json({ notificaciones, no_leidas: noLeidas });
  } catch (error) {
    console.error('Error en GET /notificaciones:', error);
    return res.status(500).json({ error: 'Error del servidor al listar notificaciones' });
  }
});

// PATCH /notificaciones/:id/leer — marca una notificación como leída.
// Solo se puede marcar una notificación propia.
router.patch('/:id/leer', verificarToken, async (req, res) => {
  try {
    const [resultado] = await pool.query(
      'UPDATE notificaciones SET leida = TRUE WHERE id = ? AND usuario_id = ?',
      [req.params.id, req.usuario.id]
    );

    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: 'Notificación no encontrada' });
    }
    return res.json({ ok: true, mensaje: 'Notificación marcada como leída' });
  } catch (error) {
    console.error('Error en PATCH /notificaciones/:id/leer:', error);
    return res.status(500).json({ error: 'Error del servidor al marcar la notificación' });
  }
});

module.exports = router;
