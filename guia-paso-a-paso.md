# Casa Rural — Aplicación de reservas con Cloudflare

**Proyecto didáctico Full Stack | IFCD0210**

Construcción paso a paso de una aplicación web para gestionar las solicitudes de reserva de una casa rural utilizando servicios gratuitos de Cloudflare.

---

## 1. Objetivo del proyecto

Desarrollar una aplicación web que permita a los visitantes consultar las habitaciones de una casa rural y solicitar reservas.

El propietario podrá acceder a una zona privada para consultar y gestionar las solicitudes recibidas.

Durante el desarrollo aprenderemos a utilizar diferentes servicios de Cloudflare y a publicar una aplicación web completa en Internet.

### Funcionalidades previstas

**Zona pública**
- Página de presentación de la casa rural.
- Catálogo de habitaciones.
- Información sobre precios y capacidad.
- Consulta de disponibilidad.
- Formulario de solicitud de reserva.
- Confirmación de recepción de la solicitud.

**Zona privada**
- Acceso del administrador.
- Listado de reservas.
- Consulta de fechas.
- Confirmación de reservas.
- Cancelación de reservas.

**No se implementarán inicialmente pagos online ni envío automático de correos.**

---

## 2. Tecnologías y servicios

| Tecnología | Utilización |
|---|---|
| HTML5 | Estructura de la web |
| CSS3 | Diseño y presentación |
| JavaScript | Interactividad |
| Git | Control de versiones |
| GitHub | Repositorio del proyecto |
| Cloudflare Workers | Backend y API REST |
| Workers Static Assets | Publicación del frontend |
| Cloudflare D1 | Base de datos SQL |
| Wrangler | Herramienta de desarrollo y despliegue |
| VS Code | Entorno de desarrollo |

### Arquitectura

El proyecto utilizará un único Worker que servirá los archivos estáticos y atenderá las peticiones de la API.

La base de datos D1 estará vinculada al Worker.

```text
              VISITANTE
                  |
                  |
             INTERNET
                  |
                  v
          CLOUDFLARE WORKER
                  |
          +-------+-------+
          |               |
          v               v
      FRONTEND          API REST
      HTML/CSS/JS       JavaScript
          |               |
          |               v
          |          CLOUDFLARE D1
          |           BASE DE DATOS
          |               |
          +---------------+
```

---

## 3. Condiciones del proyecto

Trabajaremos exclusivamente con el plan gratuito de Cloudflare.

- Cada alumno tendrá su propia cuenta.
- No se introducirán tarjetas de crédito ni datos bancarios.
- No se contratarán dominios.
- Utilizaremos los subdominios gratuitos de Cloudflare.
- Utilizaremos datos ficticios.
- No almacenaremos información personal real.

**Importante:** si durante cualquier proceso aparece una solicitud de tarjeta o contratación de un servicio de pago, detendremos ese paso y revisaremos qué opción hemos seleccionado.

La cuenta de Cloudflare requiere registro y verificación del correo electrónico.

---

# FASE 1. Preparar el entorno

## 4. Crear nuestra cuenta de Cloudflare

1. Acceder a https://www.cloudflare.com/
2. Seleccionar la opción de registro.
3. Introducir un correo electrónico.
4. Crear una contraseña.
5. Verificar el correo electrónico recibido.
6. Acceder al panel de control.

Seleccionar y mantener el plan Free cuando corresponda.

No necesitamos añadir un dominio propio.

**Comprobación:**

- [ ] Tengo acceso al panel de Cloudflare.
- [ ] Mi cuenta utiliza el plan gratuito.
- [ ] No he introducido datos bancarios.
- [ ] Puedo acceder a Workers & Pages.

## 5. Preparar nuestro ordenador

Necesitamos:

- Visual Studio Code.
- Node.js y npm.
- Git.
- Git Bash.

Comprobar las instalaciones desde el terminal:

```bash
node -v
npm -v
git --version
```

Si los tres comandos muestran sus respectivas versiones, podemos continuar.

Documentación:

- https://nodejs.org/
- https://git-scm.com/
- https://code.visualstudio.com/

---

# FASE 2. Crear el proyecto

## 6. Crear nuestro repositorio en GitHub

Crear un repositorio llamado:

`casa-rural`

Recomendaciones:

- Utilizar un repositorio por alumno.
- Inicialmente puede ser público.
- Añadir un archivo README.md.
- No subir contraseñas ni claves privadas.

Clonar el repositorio o preparar una carpeta local para el proyecto.

## 7. Organizar las carpetas

Nuestra estructura inicial será:

```text
casa-rural/
│
├── public/
│   ├── index.html
│   ├── habitaciones.html
│   ├── reservas.html
│   │
│   ├── css/
│   │   └── estilos.css
│   │
│   └── js/
│       ├── app.js
│       └── reservas.js
│
├── src/
│   └── index.js
│
├── migrations/
│
├── wrangler.jsonc
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

**Responsabilidad de cada carpeta:**

- `public`: archivos que recibirán los visitantes.
- `src`: código JavaScript ejecutado en Cloudflare Workers.
- `migrations`: cambios y creación de tablas de la base de datos.
- `wrangler.jsonc`: configuración de Cloudflare.
- `README.md`: documentación del proyecto.

## 8. Inicializar el proyecto

Abrir la carpeta en VS Code.

Desde el terminal:

```bash
npm init -y
```

Instalar Wrangler:

```bash
npm install -D wrangler
```

Configurar el proyecto para trabajar con módulos ES:

```bash
npm pkg set type=module
```

Comprobar Wrangler:

```bash
npx wrangler --version
```

Wrangler es la herramienta oficial que utilizaremos para comunicarnos con Cloudflare desde el terminal.

---

# FASE 3. Publicar nuestra primera web

## 9. Crear la configuración de Cloudflare

Crear el archivo `wrangler.jsonc`:

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "casa-rural",
  "main": "src/index.js",
  "compatibility_date": "2026-12-04",

  "assets": {
    "directory": "./public",
    "binding": "ASSETS",
    "run_worker_first": [
      "/api/*"
    ]
  }
}
```

Esta configuración indica:

- Nombre de nuestro proyecto.
- Archivo principal del Worker.
- Carpeta donde están los archivos públicos.
- Nombre de la conexión interna a los archivos estáticos.
- Las peticiones `/api/` deben pasar primero por el Worker.

## 10. Crear nuestra primera página

Crear `public/index.html`.

Añadir una página sencilla de presentación:

```html
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport"
        content="width=device-width, initial-scale=1.0">

  <title>Casa Rural</title>
</head>
<body>

  <h1>Bienvenidos a nuestra casa rural</h1>

  <p>Un lugar para descansar y disfrutar
     de la naturaleza.</p>

</body>
</html>
```

> **Ampliación (Fase 6):** el `index.html` final añade `<nav>` con enlaces
> (Inicio / Habitaciones / Solicitar reserva / Administración), enlaza
> `/css/estilos.css` y muestra el catálogo con `<div id="lista-habitaciones">`
> + `<script src="/js/app.js" type="module">`. Ver `public/index.html`.

## 11. Crear nuestro primer Worker

Crear `src/index.js`:

```javascript
export default {
  async fetch(request, env) {

    const url = new URL(request.url);

    // Primera ruta de nuestra API
    if (url.pathname === "/api/estado") {
      return Response.json({
        aplicacion: "Casa Rural",
        estado: "Funcionando"
      });
    }

    // Para el resto de rutas servimos
    // los archivos estáticos.
    return env.ASSETS.fetch(request);
  }
};
```

Hemos creado dos comportamientos:

1. Si la petición llega a `/api/estado`, devolvemos JSON.
2. Si solicita una página, servimos los archivos estáticos.

## 12. Probar la aplicación localmente

Desde el terminal:

```bash
npx wrangler dev
```

Comprobar las direcciones que muestra el terminal.

Probar:

```text
http://localhost:8787/
```

Y:

```text
http://localhost:8787/api/estado
```

**Comprobación:**

- [ ] Se muestra la página HTML.
- [ ] La ruta `/api/estado` devuelve JSON.
- [ ] No aparecen errores en el terminal.

## 13. Conectar Wrangler con Cloudflare

Ejecutar:

```bash
npx wrangler login
```

Se abrirá el navegador para autorizar el acceso.

Después comprobar:

```bash
npx wrangler whoami
```

No debemos compartir ni subir los mecanismos de autenticación generados por Wrangler.

## 14. Publicar nuestra aplicación

Ejecutar:

```bash
npx wrangler deploy
```

Cloudflare publicará nuestro Worker y los archivos estáticos.

Obtendremos una dirección similar a:

```text
https://casa-rural.usuario.workers.dev
```

El nombre real dependerá del subdominio asignado a nuestra cuenta.

Comprobar:

- [ ] La página está disponible en Internet.
- [ ] La ruta `/api/estado` funciona.
- [ ] La conexión utiliza HTTPS.

**Primer resultado conseguido: tenemos una web publicada y una pequeña API funcionando en Cloudflare.**

---

# FASE 4. Crear nuestra base de datos D1

## 15. Crear una base de datos

Desde la carpeta del proyecto:

```bash
npx wrangler d1 create casa-rural-db --location=weur
```

Cloudflare devolverá información de la base de datos, incluido su identificador.

Guardar el identificador para configurar el proyecto.

No compartirlo innecesariamente ni confundirlo con una contraseña: el identificador no sustituye a los mecanismos de autenticación.

## 16. Vincular D1 al Worker

Actualizar `wrangler.jsonc` e incorporar la configuración:

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "casa-rural-db",
    "database_id": "SUSTITUIR_POR_EL_ID_REAL",
    "migrations_dir": "migrations"
  }
]
```

El identificador se obtiene del resultado del comando anterior.

El binding `DB` será el nombre que utilizaremos desde JavaScript para acceder a la base de datos.

## 17. Crear la primera migración

Ejecutar:

```bash
npx wrangler d1 migrations create casa-rural-db create_initial_schema
```

Se generará un archivo SQL dentro de `migrations/`.

En ese archivo crearemos las tablas.

### Tabla habitaciones

```sql
CREATE TABLE habitaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  precio_noche REAL NOT NULL,
  capacidad INTEGER NOT NULL
);
```

### Tabla reservas

```sql
CREATE TABLE reservas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  habitacion_id INTEGER NOT NULL,
  nombre_cliente TEXT NOT NULL,
  email TEXT NOT NULL,
  fecha_entrada TEXT NOT NULL,
  fecha_salida TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente',

  FOREIGN KEY (habitacion_id)
    REFERENCES habitaciones(id),

  CHECK (fecha_salida > fecha_entrada),

  CHECK (
    estado IN (
      'pendiente',
      'confirmada',
      'cancelada'
    )
  )
);
```

### Índice para las consultas de reservas

```sql
CREATE INDEX idx_reservas_fechas
ON reservas (
  habitacion_id,
  fecha_entrada,
  fecha_salida,
  estado
);
```

## 18. Aplicar las migraciones localmente

```bash
npx wrangler d1 migrations apply casa-rural-db --local
```

Comprobar la estructura de la base de datos.

## 19. Aplicar las migraciones en Cloudflare

Cuando la estructura esté comprobada:

```bash
npx wrangler d1 migrations apply casa-rural-db --remote
```

Comprobar que la base de datos remota tiene las tablas creadas.

**Comprobación:**

- [ ] La base de datos existe en Cloudflare.
- [ ] El Worker tiene configurado el binding DB.
- [ ] Las tablas se han creado localmente.
- [ ] Las tablas se han creado en la base remota.

---

# FASE 5. Construir nuestra API REST

## 20. Comprender las rutas

Nuestra API permitirá realizar operaciones sobre las habitaciones y reservas.

### Habitaciones

| Método | Endpoint | Acción |
|---|---|---|
| GET | `/api/habitaciones` | Listar habitaciones |
| GET | `/api/habitaciones/:id` | Consultar habitación |

### Reservas

| Método | Endpoint | Acción |
|---|---|---|
| GET | `/api/reservas/disponibilidad` | Consultar disponibilidad |
| POST | `/api/reservas` | Solicitar reserva |
| GET | `/api/reservas` | Consultar reservas |
| PATCH | `/api/reservas/:id` | Modificar estado |
| DELETE | `/api/reservas/:id` | Eliminar una solicitud |

Las rutas de administración deberán exigir autenticación y autorización.

No dejaremos accesibles públicamente los datos privados de las reservas.

## 21. Conectar JavaScript con D1

Desde nuestro Worker utilizaremos:

```javascript
const resultado = await env.DB
  .prepare("SELECT * FROM habitaciones")
  .all();

return Response.json(resultado.results);
```

Aprenderemos:

- `prepare()`: preparar una consulta SQL.
- `bind()`: proporcionar parámetros.
- `first()`: obtener un registro.
- `all()`: obtener varios registros.
- `run()`: ejecutar operaciones de escritura.

Utilizaremos consultas parametrizadas para evitar inyecciones SQL.

## 22. Probar nuestra API

Utilizaremos VS Code REST Client.

Ejemplos de peticiones:

```http
GET http://localhost:8787/api/habitaciones
```

```http
GET http://localhost:8787/api/reservas/disponibilidad?habitacion_id=1&entrada=2026-12-20&salida=2026-12-23
```

```http
POST http://localhost:8787/api/reservas
Content-Type: application/json

{
  "habitacion_id": 1,
  "nombre_cliente": "Cliente de prueba",
  "email": "cliente@example.com",
  "fecha_entrada": "2026-12-20",
  "fecha_salida": "2026-12-23"
}
```

Todas las fechas y datos serán ficticios.

**Importante:** la API deberá validar los datos, comprobar que la habitación existe y evitar reservas con fechas solapadas.

---

# FASE 6. Construir el frontend

## 23. Mostrar las habitaciones

Desde JavaScript utilizaremos `fetch()` para recuperar los datos de la API.

```javascript
const respuesta = await fetch(
  "/api/habitaciones"
);

const habitaciones = await respuesta.json();
```

Representaremos los resultados en el HTML.

### Imágenes sin regalías y mejora de interfaz

- **Imágenes royalty-free**: fuentes libres **Unsplash**, **Pexels**, **Pixabay** (licencia gratuita; revisar si exige atribución; Unsplash no la requiere pero se agradece; evitar personas identificables/logos). Descargar a `public/img/`, formato **WebP**, `alt`, `width/height`, `loading="lazy"`, responsive; servir desde Static Assets (no hotlink). **Alternativa sin copyright:** imágenes **originales** (dibujadas o generadas) — no hay que comprobar licencia.
- Este proyecto incluye **imágenes propias WebP sin regalías**: `img/casa-rural.webp` (hero inicio), `img/habitacion-casa-rural.webp` (Habitación Doble id 1), `img/interio-casa-rural.webp` (Casa Entera id 2). Foto por habitación + `onerror` la oculta si no existe. **Para usar fotos royalty-free reales:** sustituir esos archivos en `public/img/`, manteniendo `alt`.
- **UI** (`css/estilos.css`): paleta, tipografía, header/nav, **grid de cards** responsive, `:focus-visible`, estados, mobile-first, `prefers-reduced-motion`, contraste; `alt`, `label`, no color solo como info.

## 24. Crear el formulario de reservas

El formulario recogerá:

- Habitación.
- Nombre del cliente.
- Correo electrónico.
- Fecha de entrada.
- Fecha de salida.

Al enviar los datos utilizaremos `fetch()` con el método POST y un cuerpo JSON.

El servidor será siempre responsable de validar la información.

## 25. Mostrar el resultado

La interfaz informará al visitante de si la solicitud se ha recibido correctamente.

Una solicitud recibida no significa que la reserva esté confirmada.

---

# FASE 7. Administración y seguridad

## 26. Crear la zona privada

Construiremos un panel para el propietario.

Funciones:

- Inicio de sesión.
- Listado de solicitudes.
- Confirmación de reservas.
- Cancelación de reservas.
- Consulta de disponibilidad.

Utilizaremos contraseñas almacenadas mediante hash seguro y sesiones protegidas.

No almacenaremos contraseñas en texto plano ni confiaremos en controles de acceso implementados únicamente en JavaScript.

### Claves de administración (demo didáctica)

Para una **demo con datos ficticios** usaremos un administrador de prueba **claramente marcado**, pero **sin romper la seguridad**:

```bash
npx wrangler secret put ADMIN_USER             # p.ej. admin
node scripts/hash-password.mjs "contraseña"    # genera hash PBKDF2...
npx wrangler secret put ADMIN_PASSWORD_HASH    # ...que se guarda como secreto
npx wrangler secret put TURNSTILE_SECRET_KEY   # opcional (Cloudflare Turnstile)
```

- No `admin`/`admin` ni `1234`. No guardar la contraseña en texto plano, **no subirla a Git**, no ponerla en `public/`, `wrangler.jsonc`, `.dev.vars` commiteado ni en el frontend.
- Solo se almacena el **hash** (`pbkdf2$...`) en el secreto `ADMIN_PASSWORD_HASH`; la contraseña la elige el alumno. `ADMIN_USER` no es secreto. `database_id` de D1 **no es** una clave.
- `npx wrangler secret list` muestra **nombres**, no valores; **no se puede recuperar** un secreto, solo re-`wrangler secret put`.
- No hay "clave" en el JavaScript del frontend: tras `POST /api/admin/login` se crea sesión `sesion` **HttpOnly; Secure; SameSite=Strict** en D1 `sesiones`.
- **Para producción/alumnos:** cada cuenta sus propios secretos, contraseña distinta, rotación, **Turnstile + rate limiting + WAF**, sin datos personales reales.
- Panel: `/admin.html`. Local: `.dev.vars` (gitignored).
- Nota PowerShell: `curl -d '{...}'` mutila comillas; usar `Invoke-RestMethod` o `--data-binary @archivo.json`.

## 27. Evitar reservas duplicadas

La aplicación deberá comprobar los intervalos de fechas.

Dos reservas se solapan cuando:

```text
entrada_nueva < salida_existente

Y

salida_nueva > entrada_existente
```

La confirmación de una reserva deberá comprobar nuevamente la disponibilidad y protegerse frente a operaciones simultáneas.

## 28. Introducir protección adicional

Estudiaremos:

- Validación de datos.
- Protección frente a inyección SQL.
- Control de acceso.
- Cloudflare Turnstile.
- Rate limiting.
- WAF.
- HTTPS.
- Gestión de secretos.

No expondremos claves, tokens ni credenciales en el repositorio.

---

# FASE 8. Despliegue y documentación

## 29. Publicar los cambios

Cada vez que modifiquemos el proyecto y queramos actualizar la aplicación:

```bash
git add .
git commit -m "Descripción del cambio"
git push
```

Y desplegaremos mediante:

```bash
npx wrangler deploy
```

Los cambios de código y los cambios de estructura de D1 se gestionarán por separado.

## 30. Documentar el proyecto

El README definitivo deberá incluir:

- Descripción de la aplicación.
- Arquitectura.
- Tecnologías utilizadas.
- Estructura de carpetas.
- Instalación.
- Configuración de Cloudflare.
- Variables y secretos necesarios.
- Endpoints de la API.
- Estructura de la base de datos.
- Procedimiento de despliegue.
- Limitaciones conocidas.

---

# 9. Lista de comprobación del proyecto

- [ ] Cuenta gratuita de Cloudflare creada.
- [ ] Entorno de desarrollo preparado.
- [ ] Repositorio GitHub creado.
- [ ] Primera web HTML publicada.
- [ ] Primer Worker funcionando.
- [ ] Wrangler conectado a Cloudflare.
- [ ] Base de datos D1 creada.
- [ ] Tablas y relaciones implementadas.
- [ ] API REST funcionando.
- [ ] Frontend conectado a la API.
- [ ] Formulario de reservas funcionando.
- [ ] Comprobación de disponibilidad implementada.
- [ ] Panel de administración protegido.
- [ ] Seguridad básica revisada.
- [ ] Aplicación publicada y documentada.

---

# 10. Documentación oficial

- [Cloudflare Developers](https://developers.cloudflare.com/)
- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [Workers](https://developers.cloudflare.com/workers/)
- [Wrangler](https://developers.cloudflare.com/workers/wrangler/)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)
- [D1 Getting Started](https://developers.cloudflare.com/d1/get-started/)
- [Workers Free Plan Limits](https://developers.cloudflare.com/workers/platform/limits/)
- [D1 Limits](https://developers.cloudflare.com/d1/platform/limits/)

---

**Versión inicial del proyecto: 0.1**

Este documento es una guía progresiva de construcción. Cada fase debe probarse antes de continuar con la siguiente. Los comandos, configuración y límites se revisarán con la documentación oficial vigente de Cloudflare.
