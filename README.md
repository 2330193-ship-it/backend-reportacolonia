# Backend de ReportaColonia

API REST del proyecto **ReportaColonia** (Examen Extraordinario): app de
reportes ciudadanos con dos roles. El **ciudadano** crea reportes con foto
y ubicación GPS; el **personal municipal** los revisa desde la web y cambia
su estado (recibido → en proceso → resuelto); cada cambio genera una
**notificación** para el ciudadano.

**Stack:** Node.js + Express + MySQL (mysql2) + JWT (jsonwebtoken) +
bcryptjs. Sin TypeScript: JavaScript simple y comentado.

## Estructura

```
backend-reportacolonia/
├── package.json
├── .env.example          # Plantilla de variables de entorno
├── .gitignore
├── sql/
│   └── init.sql          # Tablas, categorías y cuentas de prueba
└── src/
    ├── index.js          # Arranque del servidor
    ├── db.js             # Conexión a MySQL (pool)
    ├── middleware/
    │   └── auth.js       # Verificación de JWT y de rol
    └── routes/
        ├── auth.js           # Registro e inicio de sesión
        ├── categorias.js     # Lista de categorías
        ├── reportes.js       # Crear, listar, detalle, cambio de estado
        └── notificaciones.js # Consultar y marcar como leídas
```

## Endpoints

Todas las respuestas son JSON. Los errores salen como `{ "error": "mensaje" }`.
Salvo registro y login, todas las rutas piden el token en el encabezado
`Authorization: Bearer <token>`.

| Método | Ruta | Descripción | Rol |
|---|---|---|---|
| POST | `/auth/registro` | Crea una cuenta (`nombre`, `correo`, `contrasena`, `rol` opcional, `telefono` opcional) | Público |
| POST | `/auth/login` | Inicia sesión y devuelve token + datos del usuario | Ambos |
| GET | `/categorias` | Lista las categorías de reporte | Ambos |
| POST | `/reportes` | Crea un reporte (`titulo`, `categoria_id`, `latitud`, `longitud`, `descripcion` y `foto_base64` opcionales) | Ciudadano |
| GET | `/reportes/mis-reportes` | Reportes del ciudadano en sesión | Ciudadano |
| GET | `/reportes` | Todos los reportes; filtros `?estado=` y `?categoria_id=` | Municipal |
| GET | `/reportes/:id` | Detalle de un reporte | Dueño o municipal |
| PATCH | `/reportes/:id/estado` | Cambia el estado y crea la notificación | Municipal |
| GET | `/notificaciones` | Notificaciones propias + conteo `no_leidas` | Ambos |
| PATCH | `/notificaciones/:id/leer` | Marca una notificación como leída | Ambos |

## Cuentas de prueba

Vienen creadas en `sql/init.sql`, listas para la demostración:

| Rol | Correo | Contraseña |
|---|---|---|
| Ciudadano | `ciudadano@reportacolonia.mx` | `demo1234` |
| Personal municipal | `municipal@reportacolonia.mx` | `demo1234` |

## Paso 1: subir el código a GitHub

1. Crea tu cuenta en [github.com](https://github.com) si aún no tienes.
2. Crea un repositorio nuevo, por ejemplo `backend-reportacolonia`
   (sin README, sin .gitignore: ya vienen en esta carpeta).
3. En tu computadora, dentro de esta carpeta, ejecuta:

   ```bash
   git init
   git add .
   git commit -m "Backend de ReportaColonia: API REST con Express y MySQL"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/backend-reportacolonia.git
   git push -u origin main
   ```

   El `.gitignore` ya excluye `node_modules` y el archivo `.env`, así que
   las credenciales nunca se suben. Haz commits por avance con mensajes
   claros, no un solo commit al final.

## Paso 2: desplegar en Railway

1. Crea tu cuenta en [railway.app](https://railway.app) (puedes entrar con
   tu cuenta de GitHub) y crea un proyecto nuevo.
2. Agrega el servicio de **MySQL**: botón *New* → *Database* → *Add MySQL*.
3. Crea las tablas: abre el servicio MySQL, pestaña *Query* (o *Data*),
   pega todo el contenido de `sql/init.sql` y ejecútalo. Deben quedar las
   tablas `usuarios`, `categorias`, `reportes` y `notificaciones`, las
   5 categorías y las 2 cuentas de prueba.
4. Agrega el backend: botón *New* → *GitHub Repo* y elige el repositorio
   `backend-reportacolonia`. Railway detecta Node.js y arranca con
   `npm start`.
5. Conecta las variables: en el servicio del backend, pestaña *Variables*,
   agrega las referencias al servicio MySQL (Railway las sugiere al
   escribir `${{`): `MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`,
   `MYSQLPASSWORD` y `MYSQLDATABASE`. El código también acepta los nombres
   `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`.
6. Agrega la variable `JWT_SECRET` con un valor largo y secreto que solo
   tú conozcas. **No uses el valor de ejemplo**: con ese valor cualquiera
   podría falsificar tokens. La variable `PORT` no se configura: Railway
   la asigna solo.
7. Genera la URL pública: en el servicio del backend, pestaña *Settings*
   → *Networking* → *Generate Domain*. Esa URL (algo como
   `https://backend-reportacolonia-production.up.railway.app`) es la que
   usa la app para consumir la API.

## Paso 3: probar los endpoints

Cambia `TU-URL` por tu dominio de Railway. Primero, que el servicio vive:

```bash
curl https://TU-URL/
# {"ok":true,"servicio":"ReportaColonia API","version":"1.0.0"}
```

Inicia sesión con la cuenta ciudadana y guarda el `token` de la respuesta:

```bash
curl -X POST https://TU-URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"ciudadano@reportacolonia.mx","contrasena":"demo1234"}'
```

Con ese token, lista las categorías y crea un reporte:

```bash
curl https://TU-URL/categorias -H "Authorization: Bearer TU-TOKEN"

curl -X POST https://TU-URL/reportes \
  -H "Authorization: Bearer TU-TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"titulo":"Bache grande","descripcion":"Frente a la tienda","categoria_id":1,"latitud":20.0841,"longitud":-98.3699}'
```

Inicia sesión como municipal, revisa la lista y cambia el estado del
reporte (usa el `id` que devolvió el paso anterior). Al cambiarlo se crea
la notificación para el ciudadano:

```bash
curl -X POST https://TU-URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"municipal@reportacolonia.mx","contrasena":"demo1234"}'

curl "https://TU-URL/reportes?estado=recibido" -H "Authorization: Bearer TOKEN-MUNICIPAL"

curl -X PATCH https://TU-URL/reportes/1/estado \
  -H "Authorization: Bearer TOKEN-MUNICIPAL" \
  -H "Content-Type: application/json" \
  -d '{"estado":"en_proceso"}'
```

De vuelta con el token del ciudadano, revisa sus notificaciones:

```bash
curl https://TU-URL/notificaciones -H "Authorization: Bearer TU-TOKEN"
```

También puedes probar todo esto en Postman o Insomnia con las mismas
rutas, encabezados y cuerpos JSON.

## Desarrollo local (opcional)

Si quieres correrlo en tu computadora antes de desplegar:

1. Instala Node.js 18 o superior y MySQL.
2. Ejecuta `sql/init.sql` en tu MySQL local (descomenta las dos primeras
   líneas del archivo para crear la base `reportacolonia`).
3. Copia `.env.example` como `.env` y pon tus datos de conexión.
4. `npm install` y luego `npm start`. La API queda en
   `http://localhost:3000`.

## Notas

- La foto del reporte viaja en el cuerpo JSON como `foto_base64` y se
  guarda en la columna `foto_url` como data URI, lista para mostrarse en
  la app. Por eso el límite de JSON es de 10 MB.
- Las contraseñas se guardan con hash bcrypt; nunca en texto plano.
- El token JWT vence a los 7 días e incluye el `id` y el `rol`, que es
  como el backend sabe qué puede hacer cada quien.
