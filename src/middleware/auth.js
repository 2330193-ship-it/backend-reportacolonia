// Middleware de autenticación con JWT.
//
// El cliente manda el token en el encabezado:
//   Authorization: Bearer <token>
// Si el token es válido, los datos del usuario quedan en req.usuario
// como { id, rol } para que las rutas sepan quién está pidiendo.

const jwt = require('jsonwebtoken');

// En Railway hay que definir JWT_SECRET con un valor largo y secreto.
// El valor por defecto solo sirve para probar en local.
const JWT_SECRET = process.env.JWT_SECRET || 'secreto-solo-para-desarrollo-local';

function verificarToken(req, res, next) {
  const encabezado = req.headers.authorization || '';
  const token = encabezado.startsWith('Bearer ') ? encabezado.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Falta el token de sesión' });
  }

  try {
    const datos = jwt.verify(token, JWT_SECRET);
    req.usuario = { id: datos.id, rol: datos.rol };
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Token inválido o vencido' });
  }
}

// Middleware para limitar una ruta a un rol, por ejemplo:
//   router.patch('/:id/estado', verificarToken, requireRol('municipal'), ...)
function requireRol(rol) {
  return (req, res, next) => {
    if (!req.usuario || req.usuario.rol !== rol) {
      return res.status(403).json({ error: 'No tienes permiso para esta acción' });
    }
    return next();
  };
}

module.exports = { verificarToken, requireRol, JWT_SECRET };
