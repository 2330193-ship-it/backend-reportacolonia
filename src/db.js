// Conexión a MySQL con un pool de conexiones (mysql2 con promesas).
// Las credenciales salen de variables de entorno, nunca del código.
//
// En Railway el servicio de MySQL expone MYSQLHOST, MYSQLPORT,
// MYSQLUSER, MYSQLPASSWORD y MYSQLDATABASE. En local se usan los
// nombres DB_HOST, DB_PORT, etc. (ver .env.example). Se aceptan ambos.

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || process.env.MYSQLHOST || 'localhost',
  port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
  user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
  password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || '',
  database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'reportacolonia',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// El pool es "perezoso": no se conecta hasta la primera consulta,
// así el servidor puede arrancar aunque MySQL todavía no responda.
module.exports = pool;
