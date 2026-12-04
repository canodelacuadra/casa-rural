const form = document.getElementById("form-reserva");
const selectHabitacion = document.getElementById("habitacion");
const mensaje = document.getElementById("mensaje");

// Rellenar el selector con las habitaciones de la API
try {
  const respuesta = await fetch("/api/habitaciones");
  const habitaciones = await respuesta.json();
  selectHabitacion.innerHTML = habitaciones
    .map(h => `<option value="${h.id}">${h.nombre}</option>`)
    .join("");
} catch (err) {
  mostrar("No se pudieron cargar las habitaciones.", "error");
}

// Comprobar disponibilidad
document.getElementById("btn-disponibilidad").addEventListener("click", async () => {
  const params = parametrosFechas();
  if (!params) return;

  const url = `/api/reservas/disponibilidad?habitacion_id=${params.habitacion_id}&entrada=${params.fecha_entrada}&salida=${params.fecha_salida}`;
  try {
    const respuesta = await fetch(url);
    const datos = await respuesta.json();
    if (!respuesta.ok) return mostrar(datos.error ?? "No se pudo comprobar.", "error");
    mostrar(datos.disponible
      ? "Habitación disponible en esas fechas."
      : "Habitación NO disponible en esas fechas.", datos.disponible ? "ok" : "error");
  } catch {
    mostrar("Error de conexión.", "error");
  }
});

// Enviar la solicitud (POST con JSON)
form.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  const datos = {
    habitacion_id: Number(form.habitacion_id.value),
    nombre_cliente: form.nombre_cliente.value.trim(),
    email: form.email.value.trim(),
    fecha_entrada: form.fecha_entrada.value,
    fecha_salida: form.fecha_salida.value
  };

  try {
    const respuesta = await fetch("/api/reservas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos)
    });
    const resultado = await respuesta.json();

    if (!respuesta.ok) return mostrar(resultado.error ?? "No se pudo enviar.", "error");

    // Una solicitud recibida NO significa que la reserva esté confirmada
    mostrar("Solicitud recibida correctamente. Queda pendiente de confirmación.", "ok");
    form.reset();
  } catch {
    mostrar("Error de conexión.", "error");
  }
});

function parametrosFechas() {
  const fecha_entrada = form.fecha_entrada.value;
  const fecha_salida = form.fecha_salida.value;
  if (!fecha_entrada || !fecha_salida) { mostrar("Indica las fechas.", "error"); return null; }
  if (fecha_salida <= fecha_entrada) { mostrar("La salida debe ser posterior a la entrada.", "error"); return null; }
  return { habitacion_id: Number(form.habitacion_id.value), fecha_entrada, fecha_salida };
}

function mostrar(texto, tipo) {
  mensaje.textContent = texto;
  mensaje.className = `mensaje ${tipo}`;
  mensaje.hidden = false;
}
