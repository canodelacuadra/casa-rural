export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    // Estado de la aplicación
    if (pathname === "/api/estado") {
      return Response.json({ aplicacion: "Casa Rural", estado: "Funcionando" });
    }

    // ---------- HABITACIONES ----------

    // GET /api/habitaciones
    if (pathname === "/api/habitaciones" && method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT * FROM habitaciones ORDER BY id"
      ).all();
      return Response.json(results);
    }

    // GET /api/habitaciones/:id
    const matchHab = pathname.match(/^\/api\/habitaciones\/(\d+)$/);
    if (matchHab && method === "GET") {
      const id = Number(matchHab[1]);
      const habitacion = await env.DB.prepare(
        "SELECT * FROM habitaciones WHERE id = ?"
      ).bind(id).first();
      if (!habitacion) return jsonError("Habitación no encontrada", 404);
      return Response.json(habitacion);
    }

    // ---------- RESERVAS ----------

    // GET /api/reservas/disponibilidad?habitacion_id=&entrada=&salida=
    if (pathname === "/api/reservas/disponibilidad" && method === "GET") {
      const habitacionId = Number(url.searchParams.get("habitacion_id"));
      const entrada = url.searchParams.get("entrada");
      const salida = url.searchParams.get("salida");

      if (!Number.isInteger(habitacionId) || habitacionId <= 0)
        return jsonError("habitacion_id no válido", 400);
      if (!isFechaISO(entrada) || !isFechaISO(salida))
        return jsonError("Fechas no válidas (AAAA-MM-DD)", 400);
      if (salida <= entrada)
        return jsonError("fecha de salida debe ser posterior a la entrada", 400);

      const habitacion = await env.DB.prepare(
        "SELECT id FROM habitaciones WHERE id = ?"
      ).bind(habitacionId).first();
      if (!habitacion) return jsonError("Habitación no encontrada", 404);

      const solapadas = await contarSolapadas(env.DB, habitacionId, entrada, salida);
      return Response.json({ habitacion_id: habitacionId, entrada, salida, disponible: solapadas === 0, reservas_solapadas: solapadas });
    }

    // POST /api/reservas
    if (pathname === "/api/reservas" && method === "POST") {
      let datos;
      try {
        datos = await request.json();
      } catch {
        return jsonError("Cuerpo JSON no válido", 400);
      }

      const { habitacion_id, nombre_cliente, email, fecha_entrada, fecha_salida } = datos ?? {};
      const habitacionId = Number(habitacion_id);

      if (!Number.isInteger(habitacionId) || habitacionId <= 0)
        return jsonError("habitacion_id no válido", 400);
      if (typeof nombre_cliente !== "string" || nombre_cliente.trim().length < 2)
        return jsonError("nombre_cliente no válido", 400);
      if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return jsonError("email no válido", 400);
      if (!isFechaISO(fecha_entrada) || !isFechaISO(fecha_salida))
        return jsonError("Fechas no válidas (AAAA-MM-DD)", 400);
      if (fecha_salida <= fecha_entrada)
        return jsonError("fecha_salida debe ser posterior a fecha_entrada", 400);

      const habitacion = await env.DB.prepare(
        "SELECT id FROM habitaciones WHERE id = ?"
      ).bind(habitacionId).first();
      if (!habitacion) return jsonError("Habitación no encontrada", 404);

      // Evitar reservas duplicadas / solapadas
      const solapadas = await contarSolapadas(env.DB, habitacionId, fecha_entrada, fecha_salida);
      if (solapadas > 0)
        return jsonError("Habitación no disponible en esas fechas", 409);

      const { meta } = await env.DB.prepare(
        `INSERT INTO reservas (habitacion_id, nombre_cliente, email, fecha_entrada, fecha_salida, estado)
         VALUES (?, ?, ?, ?, ?, 'pendiente')`
      ).bind(habitacionId, nombre_cliente.trim(), email.trim(), fecha_entrada, fecha_salida).run();

      const creada = await env.DB.prepare("SELECT * FROM reservas WHERE id = ?")
        .bind(meta.last_row_id).first();

      // Solicitud recibida; NO implica reserva confirmada
      return Response.json(creada, { status: 201 });
    }

    // ---------- ADMINISTRACIÓN (requiere autenticación; se amplía en Fase 7) ----------

    if (pathname === "/api/reservas" || /^\/api\/reservas\/\d+$/.test(pathname)) {
      if (!esAdmin(request, env)) return jsonError("No autorizado", 401);
    }

    // GET /api/reservas
    if (pathname === "/api/reservas" && method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT * FROM reservas ORDER BY fecha_entrada DESC, id DESC"
      ).all();
      return Response.json(results);
    }

    // PATCH /api/reservas/:id  { estado }
    const matchReserva = pathname.match(/^\/api\/reservas\/(\d+)$/);
    if (matchReserva && method === "PATCH") {
      const id = Number(matchReserva[1]);
      let datos;
      try { datos = await request.json(); } catch { return jsonError("Cuerpo JSON no válido", 400); }

      const estado = datos?.estado;
      if (!["pendiente", "confirmada", "cancelada"].includes(estado))
        return jsonError("estado no válido", 400);

      const reserva = await env.DB.prepare("SELECT * FROM reservas WHERE id = ?").bind(id).first();
      if (!reserva) return jsonError("Reserva no encontrada", 404);

      // Al confirmar, comprobar de nuevo la disponibilidad (excluyendo esta reserva)
      if (estado === "confirmada") {
        const row = await env.DB.prepare(
          `SELECT COUNT(*) AS n FROM reservas
           WHERE habitacion_id = ? AND estado IN ('pendiente','confirmada')
             AND id != ? AND fecha_entrada < ? AND fecha_salida > ?`
        ).bind(reserva.habitacion_id, id, reserva.fecha_salida, reserva.fecha_entrada).first();
        if (row.n > 0) return jsonError("Habitación no disponible en esas fechas", 409);
      }

      await env.DB.prepare("UPDATE reservas SET estado = ? WHERE id = ?").bind(estado, id).run();
      const actualizada = await env.DB.prepare("SELECT * FROM reservas WHERE id = ?").bind(id).first();
      return Response.json(actualizada);
    }

    // DELETE /api/reservas/:id
    if (matchReserva && method === "DELETE") {
      const id = Number(matchReserva[1]);
      const { meta } = await env.DB.prepare("DELETE FROM reservas WHERE id = ?").bind(id).run();
      if (meta.changes === 0) return jsonError("Reserva no encontrada", 404);
      return Response.json({ eliminada: true, id });
    }

    if (pathname.startsWith("/api/")) return jsonError("Ruta no encontrada", 404);

    // Resto: archivos estáticos
    return env.ASSETS.fetch(request);
  }
};

// Cuenta reservas activas que se solapan con [entrada, salida)
// Solapamiento: entrada_nueva < salida_existente Y salida_nueva > entrada_existente
async function contarSolapadas(db, habitacionId, entrada, salida, excluirId = null) {
  let sql = `SELECT COUNT(*) AS n FROM reservas
             WHERE habitacion_id = ? AND estado IN ('pendiente','confirmada')
               AND fecha_entrada < ? AND fecha_salida > ?`;
  const params = [habitacionId, salida, entrada];
  if (excluirId != null) { sql += " AND id != ?"; params.push(excluirId); }
  const row = await db.prepare(sql).bind(...params).first();
  return row?.n ?? 0;
}

function isFechaISO(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function jsonError(mensaje, status) {
  return Response.json({ error: mensaje }, { status });
}

function esAdmin(request, env) {
  if (!env.ADMIN_TOKEN) return false;
  const auth = request.headers.get("Authorization") ?? "";
  return auth === `Bearer ${env.ADMIN_TOKEN}`;
}
