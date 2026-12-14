// Punto de entrada del backend de ReportaColonia.
// Levanta Express, monta las rutas de la API y escucha en el puerto
// que asigne Railway (variable PORT) o en el 3000 en local.

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();

// CORS abierto para que la app móvil y la web puedan consumir la API.
app.use(cors());
// Límite amplio de JSON porque la foto del reporte viaja en base64.
app.use(express.json({ limit: '10mb' }));

// Ruta de salud: sirve para comprobar que el servicio está vivo
// (por ejemplo, al abrir la URL pública de Railway en el navegador).
app.get('/', (req, res) => {
  res.json({ ok: true, servicio: 'ReportaColonia API', version: '1.0.0' });
});

// Rutas de la API.
app.use('/auth', require('./routes/auth'));
app.use('/categorias', require('./routes/categorias'));
app.use('/reportes', require('./routes/reportes'));
app.use('/notificaciones', require('./routes/notificaciones'));

// Ruta no encontrada: siempre se responde JSON, nunca HTML.
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejador de errores: cualquier fallo inesperado sale como JSON.
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  // JSON mal formado en el cuerpo de la petición.
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido' });
  }
  console.error('Error no controlado:', error);
  return res.status(500).json({ error: 'Error interno del servidor' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`ReportaColonia API escuchando en el puerto ${PORT}`);

  // Prueba de conexión a MySQL solo como aviso en los registros:
  // si la base aún no responde, el servidor sigue vivo y la ruta
  // de salud contesta; las consultas fallarán hasta que MySQL esté.
  pool
    .query('SELECT 1')
    .then(() => console.log('Conexión a MySQL correcta'))
    .catch((error) =>
      console.warn('Aviso: MySQL no respondió al arrancar:', error.code || error.message)
    );
});
