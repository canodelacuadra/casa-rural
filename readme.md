# Casa Rural — Aplicación de reservas con Cloudflare

**Proyecto didáctico Full Stack | IFCD0210**

📖 **Guía paso a paso original (sin perder nada): [guia-paso-a-paso.md](guia-paso-a-paso.md)**

> Este README es la documentación definitiva del proyecto. La guía original de construcción sigue intacta en `guia-paso-a-paso.md`.

Aplicación web para gestionar solicitudes de reserva de una casa rural. Zona pública (presentación, habitaciones, disponibilidad, formulario, confirmación de recepción) + zona privada (login, listado, confirmar, cancelar, consulta de fechas). **Sin pagos online ni envío automático de correos. Datos ficticios. Sin información personal real. Plan gratuito de Cloudflare; sin tarjeta; sin dominio propio (subdominio `*.workers.dev`).**

- Producción: https://casa-rural.canodelacuadra.workers.dev
- Repo: https://github.com/canodelacuadra/casa-rural

## Arquitectura

Un único **Cloudflare Worker** sirve los **archivos estáticos** (`public/`, Workers Static Assets, binding `ASSETS`) y la **API REST** (`/api/*`, `run_worker_first`). La API usa **Cloudflare D1** (SQLite) con binding `DB`. Admin protegido por sesiones en D1.

```text
VISITANTE → Cloudflare Worker → Frontend (HTML/CSS/JS) + API REST → D1
```

## Tecnologías

HTML5, CSS3, JavaScript (ES modules), Git, GitHub, **Cloudflare Workers**, **Workers Static Assets**, **Cloudflare D1**, **Wrangler**, Node.js/npm. Seguridad: PBKDF2, cookies `HttpOnly`, consultas parametrizadas, **Turnstile** (opcional), WAF + rate limiting (Cloudflare). VS Code recomendado.

## Estructura de carpetas

```text
casa-rural/
├── public/                # assets estáticos
│   ├── index.html
│   ├── habitaciones.html
│   ├── reservas.html
│   ├── admin.html         # zona privada
│   ├── css/estilos.css
│   ├── img/               # imágenes (SVG original sin regalías; o fotos royalty-free)
│   │   ├── casa-rural.webp
│   │   ├── habitacion-casa-rural.webp
│   │   └── interio-casa-rural.webp
│   └── js/app.js, reservas.js, admin.js
├── src/index.js           # Worker + API REST
├── migrations/            # migraciones D1
│   ├── 0001_create_initial_schema.sql
│   └── 0002_add_sesiones.sql
├── scripts/hash-password.mjs   # generar hash PBKDF2 del admin
├── wrangler.jsonc
├── package.json / package-lock.json
├── .gitignore             # node_modules/, .wrangler/, .dev.vars
├── .dev.vars              # secretos locales (NO se sube a Git)
├── readme.md
└── guia-paso-a-paso.md    # guía didáctica original
```

## Instalación

Requisitos: Node.js + npm, Git, cuenta Cloudflare (plan Free, correo verificado), Wrangler.

```bash
git clone https://github.com/canodelacuadra/casa-rural.git
cd casa-rural
npm install
npx wrangler login
```

## Configuración de Cloudflare

`wrangler.jsonc`: `name`, `main: src/index.js`, `compatibility_date`, `assets` (`directory ./public`, `binding ASSETS`, `run_worker_first ["/api/*"]`), `d1_databases` (`binding DB`, `database_name`, `database_id`, `migrations_dir migrations`).

Crear/vincular base de datos:

```bash
npx wrangler d1 create casa-rural-db --location=weur   # copiar database_id a wrangler.jsonc
```

## Variables y secretos

**Nunca** subir claves. `database_id` no es secreto. Secretos con `npx wrangler secret put`; local en `.dev.vars` (gitignored).

| Nombre | Tipo | Uso |
|---|---|---|
| `DB` | binding D1 | base de datos |
| `ASSETS` | binding assets | archivos estáticos |
| `ADMIN_USER` | secreto | usuario admin |
| `ADMIN_PASSWORD_HASH` | secreto | hash PBKDF2 (no texto plano); `node scripts/hash-password.mjs "contraseña"` |
| `TURNSTILE_SECRET_KEY` | secreto opcional | Cloudflare Turnstile en login |
| (sitio Turnstile) | público opcional | `data-sitekey` en `admin.html` |

```bash
npx wrangler secret put ADMIN_USER
npx wrangler secret put ADMIN_PASSWORD_HASH
npx wrangler secret put TURNSTILE_SECRET_KEY   # opcional

# Credenciales admin
npx wrangler secret put ADMIN_USER             # p.ej. admin
node scripts/hash-password.mjs "tu-contraseña" # imprime hash PBKDF2...
npx wrangler secret put ADMIN_PASSWORD_HASH    # ...que se guarda como secreto (no texto plano)
```

## Endpoints de la API

**Públicos**
- `GET /api/estado`
- `GET /api/habitaciones` · `GET /api/habitaciones/:id`
- `GET /api/reservas/disponibilidad?habitacion_id=&entrada=&salida=` (`AAAA-MM-DD`, salida>entrada) → `disponible`, `reservas_solapadas`
- `POST /api/reservas` `{habitacion_id,nombre_cliente,email,fecha_entrada,fecha_salida}` → **201 pendiente** (solicitud recibida ≠ confirmada); `400/404/409`

**Admin** (sesión; `401` sin auth; servidor valida, no solo JS)
- `POST /api/admin/login` `{user,password,turnstile_token?}` → cookie `HttpOnly` `sesion`
- `POST /api/admin/logout`
- `GET /api/reservas`
- `PATCH /api/reservas/:id` `{estado: pendiente|confirmada|cancelada}` (re-comprueba disponibilidad al confirmar; `409`)
- `DELETE /api/reservas/:id`

**Anti-solapamiento** (activas `pendiente/confirmada`): `entrada_nueva < salida_existente AND salida_nueva > entrada_existente`. `POST` inserta **atómicamente** (`INSERT…SELECT…WHERE NOT EXISTS`); al confirmar se re-comprueba excluyendo la reserva; D1 serializa escrituras. **Validación server-side** + consultas parametrizadas (anti inyección SQL).

## Estructura de la base de datos (D1)

```sql
habitaciones(id INTEGER PK AUTOINCREMENT, nombre TEXT NOT NULL, descripcion TEXT,
             precio_noche REAL NOT NULL, capacidad INTEGER NOT NULL)

reservas(id INTEGER PK AUTOINCREMENT, habitacion_id INTEGER NOT NULL,
         nombre_cliente TEXT NOT NULL, email TEXT NOT NULL,
         fecha_entrada TEXT NOT NULL, fecha_salida TEXT NOT NULL,
         estado TEXT NOT NULL DEFAULT 'pendiente'
           CHECK(estado IN ('pendiente','confirmada','cancelada')),
         FOREIGN KEY(habitacion_id) REFERENCES habitaciones(id),
         CHECK(fecha_salida > fecha_entrada))
-- índice idx_reservas_fechas(habitacion_id, fecha_entrada, fecha_salida, estado)

sesiones(token TEXT PK, creada TEXT NOT NULL DEFAULT (datetime('now')), expira TEXT NOT NULL)
```
D1 también crea `d1_migrations`. Índices/FK/CHECK en la migración `0001`. Fechas ISO `AAAA-MM-DD`.

## Procedimiento de despliegue

```bash
# 1) código
git add . ; git commit -m "Descripción del cambio" ; git push      # PowerShell: ';' no '&&'
# 2) publicar
npx wrangler deploy            # o: npx wrangler versions upload + versions deploy
```

**Separar código y datos:** los cambios de **estructura de D1** van aparte del `deploy`, en **migraciones** (nunca editar la BD a mano):

```bash
npx wrangler d1 migrations create casa-rural-db nombre_cambio
# editar migrations/NNNN_*.sql
npx wrangler d1 migrations apply casa-rural-db --local
npx wrangler d1 migrations apply casa-rural-db --remote     # tras verificar en local
npx wrangler deploy
```

Desarrollo local: `npx wrangler dev` (`http://localhost:8787`, BD local + `.dev.vars`); inspeccionar logs con `npx wrangler tail`. Backups/export D1 (`npx wrangler d1 export`) recomendado antes de migraciones destructivas.

**Seguridad adicional (estudiar):** WAF (reglas administradas + propias, bloqueo de países/IPs), rate limiting (esp. `/api/admin/login` y `POST /api/reservas`), HTTPS forzado, gestión de secretos, Turnstile, mínimo privilegio en tokens. No exponer rutas privadas ni datos de reservas públicamente.

## Limitaciones conocidas

- No se implementan pagos online ni envío automático de correos.
- Disponibilidad = no solapamiento; no hay "holds" temporales ni checkout.
- Cancelación = `estado='cancelada'`; `DELETE` elimina la solicitud.
- Rate limiting no implementado en código; se delega a Cloudflare (WAF/Rate Limiting).
- Turnstile opcional; widget en frontend por añadir; WAF requiere activación en el panel.
- Admin: un solo usuario vía secretos (no tabla de usuarios/roles); sesiones en D1.
- Sesiones sin renovación/rotación; sin CSRF token adicional (`SameSite=Strict`).
- CSP no añadido. Datos ficticios; sin información personal real.
- `compatibility_date` y límites (Workers Free, D1 Free) revisar con documentación vigente.

## Lista de comprobación

- [x] Cuenta gratuita de Cloudflare creada
- [x] Entorno de desarrollo preparado (Node/npm/Git/Wrangler)
- [x] Repositorio GitHub creado (`casa-rural`)
- [x] Primera web HTML publicada
- [x] Primer Worker funcionando
- [x] Wrangler conectado a Cloudflare
- [x] Base de datos D1 creada
- [x] Tablas y relaciones implementadas
- [x] API REST funcionando
- [x] Frontend conectado a la API
- [x] Formulario de reservas funcionando
- [x] Comprobación de disponibilidad implementada
- [x] Panel de administración protegido
- [x] Seguridad básica revisada
- [x] Aplicación publicada y documentada
- [ ] (Opcional) Turnstile + rate limiting + WAF configurados en producción
- [ ] (Opcional) Backups D1 / `d1 export` verificado

## Documentación oficial

Cloudflare Developers · Workers · Workers Static Assets · Wrangler · Cloudflare D1 · D1 Getting Started · Workers Free Plan Limits · D1 Limits · Turnstile · WAF · Rate Limiting.
Base: https://developers.cloudflare.com/

---

Guía original paso a paso: **[guia-paso-a-paso.md](guia-paso-a-paso.md)**

