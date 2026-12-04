const ESTADOS = ["pendiente", "confirmada", "cancelada"];
const SESION_HORAS = 24;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    if (pathname === "/api/estado")
      return Response.json({ aplicacion: "Casa Rural", estado: "Funcionando" });

    // ---------- HABITACIONES ----------
    if (pathname === "/api/habitaciones" && method === "GET") {
      const { results } = await env.DB.prepare("SELECT * FROM habitaciones ORDER BY id").all();
      return Response.json(results);
    }
    const matchHab = pathname.match(/^\/api\/habitaciones\/(\d+)$/);
    if (matchHab && method === "GET") {
      const h = await env.DB.prepare("SELECT * FROM habitaciones WHERE id = ?").bind(Number(matchHab[1])).first();
      return h ? Response.json(h) : jsonError("Habitación no encontrada", 404);
    }

    // ---------- DISPONIBILIDAD ----------
    if (pathname === "/api/reservas/disponibilidad" && method === "GET") {
      const habitacionId = Number(url.searchParams.get("habitacion_id"));
      const entrada = url.searchParams.get("entrada");
      const salida = url.searchParams.get("salida");
      if (!Number.isInteger(habitacionId) || habitacionId <= 0) return jsonError("habitacion_id no válido", 400);
      if (!isFechaISO(entrada) || !isFechaISO(salida)) return jsonError("Fechas no válidas (AAAA-MM-DD)", 400);
      if (salida <= entrada) return jsonError("salida debe ser posterior a entrada", 400);
      if (!(await existeHabitacion(env.DB, habitacionId))) return jsonError("Habitación no encontrada", 404);
      const n = await contarSolapadas(env.DB, habitacionId, entrada, salida);
      return Response.json({ habitacion_id: habitacionId, entrada, salida, disponible: n === 0, reservas_solapadas: n });
    }

    // ---------- RESERVAS PÚBLICAS ----------
    if (pathname === "/api/reservas" && method === "POST") {
      let d;
      try { d = await request.json(); } catch { return jsonError("Cuerpo JSON no válido", 400); }
      const habitacionId = Number(d?.habitacion_id);
      const { nombre_cliente, email, fecha_entrada, fecha_salida } = d ?? {};

      if (!Number.isInteger(habitacionId) || habitacionId <= 0) return jsonError("habitacion_id no válido", 400);
      if (typeof nombre_cliente !== "string" || nombre_cliente.trim().length < 2) return jsonError("nombre_cliente no válido", 400);
      if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("email no válido", 400);
      if (!isFechaISO(fecha_entrada) || !isFechaISO(fecha_salida)) return jsonError("Fechas no válidas (AAAA-MM-DD)", 400);
      if (fecha_salida <= fecha_entrada) return jsonError("fecha_salida debe ser posterior a fecha_entrada", 400);
      if (!(await existeHabitacion(env.DB, habitacionId))) return jsonError("Habitación no encontrada", 404);

      // Inserción ATÓMICA anti-solapamiento (protege frente a operaciones simultáneas)
      const { meta } = await env.DB.prepare(
        `INSERT INTO reservas (habitacion_id, nombre_cliente, email, fecha_entrada, fecha_salida, estado)
         SELECT ?, ?, ?, ?, ?, 'pendiente'
         WHERE NOT EXISTS (
           SELECT 1 FROM reservas
           WHERE habitacion_id = ? AND estado IN ('pendiente','confirmada')
             AND fecha_entrada < ? AND fecha_salida > ?
         )`
      ).bind(habitacionId, nombre_cliente.trim(), email.trim(), fecha_entrada, fecha_salida,
             habitacionId, fecha_salida, fecha_entrada).run();

      if (meta.changes !== 1) return jsonError("Habitación no disponible en esas fechas", 409);
      const creada = await env.DB.prepare("SELECT * FROM reservas WHERE id = ?").bind(meta.last_row_id).first();
      return Response.json(creada, { status: 201 }); // pendiente, no confirmada
    }

    // ---------- ADMINISTRACIÓN: login / logout ----------
    if (pathname === "/api/admin/login" && method === "POST") {
      // Protección frente a abuso (además de WAF/rate-limiting de Cloudflare)
      let d;
      try { d = await request.json(); } catch { return jsonError("Cuerpo JSON no válido", 400); }

      // Cloudflare Turnstile (opcional): si hay secreto, se verifica el token
      if (env.TURNSTILE_SECRET_KEY && !(await verificarTurnstile(env.TURNSTILE_SECRET_KEY, d?.turnstile_token, request)))
        return jsonError("Verificación Turnstile fallida", 403);

      const okUsuario = env.ADMIN_USER && d?.user === env.ADMIN_USER;
      const okPassword = await verificarPassword(d?.password ?? "", env.ADMIN_PASSWORD_HASH ?? "");
      if (!okUsuario || !okPassword) return jsonError("Credenciales no válidas", 401);

      const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
      const expira = new Date(Date.now() + SESION_HORAS * 3600e3).toISOString();
      await env.DB.prepare("INSERT INTO sesiones (token, expira) VALUES (?, ?)").bind(token, expira).run();

      return Response.json({ ok: true }, { headers: { "Set-Cookie": cookieSesion(token, SESION_HORAS * 3600) } });
    }

    if (pathname === "/api/admin/logout" && method === "POST") {
      const token = leerCookie(request, "sesion");
      if (token) await env.DB.prepare("DELETE FROM sesiones WHERE token = ?").bind(token).run();
      return Response.json({ ok: true }, { headers: { "Set-Cookie": cookieSesion("", 0) } });
    }

    // ---------- ADMINISTRACIÓN PROTEGIDA ----------
    const matchReserva = pathname.match(/^\/api\/reservas\/(\d+)$/);
    const esRutaAdminReservas = (pathname === "/api/reservas" && method === "GET") ||
      (matchReserva && (method === "PATCH" || method === "DELETE"));

    if (esRutaAdminReservas) {
      // Autorización en el SERVIDOR, no solo en el frontend
      if (!(await sesionValida(env.DB, request))) return jsonError("No autorizado", 401);
    }

    if (pathname === "/api/reservas" && method === "GET") {
      const { results } = await env.DB.prepare("SELECT * FROM reservas ORDER BY fecha_entrada DESC, id DESC").all();
      return Response.json(results);
    }

    if (matchReserva && method === "PATCH") {
      const id = Number(matchReserva[1]);
      let d;
      try { d = await request.json(); } catch { return jsonError("Cuerpo JSON no válido", 400); }
      if (!ESTADOS.includes(d?.estado)) return jsonError("estado no válido", 400);

      const reserva = await env.DB.prepare("SELECT * FROM reservas WHERE id = ?").bind(id).first();
      if (!reserva) return jsonError("Reserva no encontrada", 404);

      if (d.estado === "confirmada") {
        // Re-comprobar disponibilidad al confirmar, excluyendo esta reserva
        const n = await contarSolapadas(env.DB, reserva.habitacion_id, reserva.fecha_entrada, reserva.fecha_salida, id);
        if (n > 0) return jsonError("Habitación no disponible en esas fechas", 409);
      }

      await env.DB.prepare("UPDATE reservas SET estado = ? WHERE id = ?").bind(d.estado, id).run();
      const actualizada = await env.DB.prepare("SELECT * FROM reservas WHERE id = ?").bind(id).first();
      return Response.json(actualizada);
    }

    if (matchReserva && method === "DELETE") {
      const id = Number(matchReserva[1]);
      const { meta } = await env.DB.prepare("DELETE FROM reservas WHERE id = ?").bind(id).run();
      return meta.changes === 0 ? jsonError("Reserva no encontrada", 404) : Response.json({ eliminada: true, id });
    }

    if (pathname.startsWith("/api/")) return jsonError("Ruta no encontrada", 404);
    return env.ASSETS.fetch(request);
  }
};

// ---------- helpers ----------
async function existeHabitacion(db, id) {
  return !!(await db.prepare("SELECT id FROM habitaciones WHERE id = ?").bind(id).first());
}

async function contarSolapadas(db, habitacionId, entrada, salida, excluirId = null) {
  let sql = `SELECT COUNT(*) AS n FROM reservas
             WHERE habitacion_id = ? AND estado IN ('pendiente','confirmada')
               AND fecha_entrada < ? AND fecha_salida > ?`;
  const p = [habitacionId, salida, entrada];
  if (excluirId != null) { sql += " AND id != ?"; p.push(excluirId); }
  return (await db.prepare(sql).bind(...p).first())?.n ?? 0;
}

function isFechaISO(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function jsonError(mensaje, status) { return Response.json({ error: mensaje }, { status }); }

// --- sesiones ---
async function sesionValida(db, request) {
  const token = leerCookie(request, "sesion");
  if (!token) return false;
  const row = await db.prepare("SELECT expira FROM sesiones WHERE token = ?").bind(token).first();
  if (!row) return false;
  if (new Date(row.expira) <= new Date()) { await db.prepare("DELETE FROM sesiones WHERE token = ?").bind(token).run(); return false; }
  return true;
}
function cookieSesion(valor, maxAge) {
  return `sesion=${valor}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}
function leerCookie(request, nombre) {
  const m = (request.headers.get("Cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${nombre}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

// --- contraseña (PBKDF2, hash seguro; nunca texto plano) ---
async function verificarPassword(password, hash) {
  const partes = (hash ?? "").split("$");
  if (partes.length !== 4 || partes[0] !== "pbkdf2") return false;
  const iterations = Number(partes[1]);
  const salt = Uint8Array.from(atob(partes[2]), c => c.charCodeAt(0));
  const esperado = atob(partes[3]);
  const keyMaterial = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, keyMaterial, 256);
  const obtenido = String.fromCharCode(...new Uint8Array(bits));
  return obtenido.length === esperado.length && obtenido.split("").every((c, i) => c === esperado[i]);
}

// --- Cloudflare Turnstile (opcional) ---
async function verificarTurnstile(secret, token, request) {
  if (!token) return false;
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  form.append("remoteip", request.headers.get("CF-Connecting-IP") ?? "");
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  return (await r.json()).success === true;
}

function base64url(buf) {
  return btoa(String.fromCharCode(...buf)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
