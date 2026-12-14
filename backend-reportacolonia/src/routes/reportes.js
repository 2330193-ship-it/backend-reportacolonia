// Rutas de reportes: el corazón de ReportaColonia.
// El ciudadano crea y consulta sus reportes; el personal municipal
// ve todos y cambia su estado, lo que genera la notificación.

const express = require('express');
const pool = require('../db');
const { verificarToken, requireRol } = require('../middleware/auth');

const router = express.Router();

const ESTADOS = ['recibido', 'en_proceso', 'resuelto'];

// Consulta base de un reporte ya con el nombre de su categoría y
// del ciudadano que lo creó, para no hacer consultas extra en la app.
const SELECT_REPORTE = `
  SELECT r.id, r.usuario_id, u.nombre AS ciudadano_nombre,
         r.categoria_id, c.nombre AS categoria_nombre,
         r.titulo, r.descripcion, r.foto_url,
         r.latitud, r.longitud, r.estado,
         r.fecha_creacion, r.fecha_actualizacion
    FROM reportes r
    JOIN categorias c ON c.id = r.categoria_id
    JOIN usuarios u ON u.id = r.usuario_id`;

// Mensaje de la notificación según el nuevo estado del reporte.
function mensajeNotificacion(estado, titulo) {
  if (estado === 'en_proceso') {
    return `Tu reporte "${titulo}" ya está en proceso de atención.`;
  }
  if (estado === 'resuelto') {
    return `Tu reporte "${titulo}" ya fue resuelto. Gracias por reportarlo.`;
  }
  return `Tu reporte "${titulo}" fue recibido y está en espera de atención.`;
}

// POST /reportes — crea un reporte. Solo ciudadano.
// Body: { titulo, descripcion?, categoria_id, latitud, longitud,
//         foto_base64? }
// La foto viaja en base64 y se guarda como data URI en foto_url.
router.post('/', verificarToken, requireRol('ciudadano'), async (req, res) => {
  const { titulo, descripcion, categoria_id, latitud, longitud, foto_base64 } =
    req.body || {};

  if (!titulo || !categoria_id || latitud === undefined || longitud === undefined) {
    return res.status(400).json({
      error: 'Título, categoría, latitud y longitud son obligatorios',
    });
  }

  // Si la app manda solo el base64, se le agrega el prefijo data URI
  // para que la imagen se pueda mostrar directo desde foto_url.
  let fotoUrl = null;
  if (foto_base64) {
    fotoUrl = String(foto_base64).startsWith('data:')
      ? String(foto_base64)
      : `data:image/jpeg;base64,${foto_base64}`;
  }

  try {
    const [resultado] = await pool.query(
      `INSERT INTO reportes
         (usuario_id, categoria_id, titulo, descripcion, foto_url, latitud, longitud)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.usuario.id, categoria_id, titulo, descripcion || null, fotoUrl, latitud, longitud]
    );

    const [filas] = await pool.query(`${SELECT_REPORTE} WHERE r.id = ?`, [
      resultado.insertId,
    ]);
    return res.status(201).json(filas[0]);
  } catch (error) {
    // categoria_id que no existe: la llave foránea lo rechaza.
    if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_NO_REFERENCED_ROW') {
      return res.status(400).json({ error: 'La categoría indicada no existe' });
    }
    console.error('Error en POST /reportes:', error);
    return res.status(500).json({ error: 'Error del servidor al crear el reporte' });
  }
});

// GET /reportes/mis-reportes — historial del ciudadano en sesión.
// Va antes de GET /:id para que Express no confunda la ruta.
router.get('/mis-reportes', verificarToken, requireRol('ciudadano'), async (req, res) => {
  try {
    const [reportes] = await pool.query(
      `${SELECT_REPORTE} WHERE r.usuario_id = ? ORDER BY r.fecha_creacion DESC`,
      [req.usuario.id]
    );
    return res.json(reportes);
  } catch (error) {
    console.error('Error en GET /reportes/mis-reportes:', error);
    return res.status(500).json({ error: 'Error del servidor al listar tus reportes' });
  }
});

// GET /reportes — todos los reportes. Solo personal municipal.
// Filtros opcionales: ?estado=recibido|en_proceso|resuelto
//                      ?categoria_id=1
router.get('/', verificarToken, requireRol('municipal'), async (req, res) => {
  const { estado } = req.query;
  const categoriaId = req.query.categoria_id || req.query.categoria;

  if (estado && !ESTADOS.includes(estado)) {
    return res.status(400).json({ error: 'Estado no válido' });
  }

  // Se arman las condiciones solo con los filtros que sí llegaron.
  const condiciones = [];
  const valores = [];
  if (estado) {
    condiciones.push('r.estado = ?');
    valores.push(estado);
  }
  if (categoriaId) {
    condiciones.push('r.categoria_id = ?');
    valores.push(categoriaId);
  }
  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

  try {
    const [reportes] = await pool.query(
      `${SELECT_REPORTE} ${donde} ORDER BY r.fecha_creacion DESC`,
      valores
    );
    return res.json(reportes);
  } catch (error) {
    console.error('Error en GET /reportes:', error);
    return res.status(500).json({ error: 'Error del servidor al listar reportes' });
  }
});

// GET /reportes/:id — detalle de un reporte.
// Lo puede ver el ciudadano dueño o el personal municipal.
router.get('/:id', verificarToken, async (req, res) => {
  try {
    const [filas] = await pool.query(`${SELECT_REPORTE} WHERE r.id = ?`, [req.params.id]);
    const reporte = filas[0];

    if (!reporte) {
      return res.status(404).json({ error: 'Reporte no encontrado' });
    }
    if (req.usuario.rol === 'ciudadano' && reporte.usuario_id !== req.usuario.id) {
      return res.status(403).json({ error: 'Ese reporte no es tuyo' });
    }
    return res.json(reporte);
  } catch (error) {
    console.error('Error en GET /reportes/:id:', error);
    return res.status(500).json({ error: 'Error del servidor al consultar el reporte' });
  }
});

// PATCH /reportes/:id/estado — cambia el estado. Solo municipal.
// Body: { estado: "recibido" | "en_proceso" | "resuelto" }
// Al guardar el cambio se crea la notificación para el ciudadano.
router.patch('/:id/estado', verificarToken, requireRol('municipal'), async (req, res) => {
  const { estado } = req.body || {};

  if (!ESTADOS.includes(estado)) {
    return res
      .status(400)
      .json({ error: 'El estado debe ser recibido, en_proceso o resuelto' });
  }

  try {
    const [filas] = await pool.query('SELECT * FROM reportes WHERE id = ?', [req.params.id]);
    const reporte = filas[0];
    if (!reporte) {
      return res.status(404).json({ error: 'Reporte no encontrado' });
    }

    await pool.query('UPDATE reportes SET estado = ? WHERE id = ?', [estado, req.params.id]);

    // La notificación es el aviso que el ciudadano ve en su app.
    await pool.query(
      'INSERT INTO notificaciones (usuario_id, reporte_id, mensaje) VALUES (?, ?, ?)',
      [reporte.usuario_id, reporte.id, mensajeNotificacion(estado, reporte.titulo)]
    );

    const [actualizado] = await pool.query(`${SELECT_REPORTE} WHERE r.id = ?`, [
      req.params.id,
    ]);
    return res.json(actualizado[0]);
  } catch (error) {
    console.error('Error en PATCH /reportes/:id/estado:', error);
    return res.status(500).json({ error: 'Error del servidor al cambiar el estado' });
  }
});

module.exports = router;
