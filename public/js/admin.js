const $ = (id) => document.getElementById(id);

// login
$("btn-login").addEventListener("click", async () => {
  const r = await fetch("/api/admin/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user: $("user").value, password: $("pass").value })
  });
  if (r.ok) { mostrarPanel(); } else { msg($("msg-login"), "Credenciales no válidas.", "error"); }
});

$("btn-logout").addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST" });
  $("panel").hidden = true; $("login").hidden = false;
});

async function mostrarPanel() { $("login").hidden = true; $("panel").hidden = false; await cargarReservas(); }

async function cargarReservas() {
  const r = await fetch("/api/reservas"); // si 401 -> no autorizado (servidor)
  if (r.status === 401) { $("panel").hidden = true; $("login").hidden = false; return; }
  const reservas = await r.json();
  $("lista").innerHTML = reservas.length ? reservas.map(htmlReserva).join("") : "<p>No hay solicitudes.</p>";
  document.querySelectorAll("[data-accion]").forEach(b => b.addEventListener("click", () => cambiar(b)));
}

function htmlReserva(r) {
  const btn = (accion, texto) => `<button data-accion="${accion}" data-id="${r.id}" class="secundario">${texto}</button>`;
  return `<article class="card">
    <strong>${esc(r.nombre_cliente)}</strong> — ${esc(r.email)}<br>
    Habitación ${r.habitacion_id}: ${r.fecha_entrada} → ${r.fecha_salida}<br>
    Estado: <strong>${r.estado}</strong>
    <div>
      ${r.estado !== "confirmada" ? btn("confirmar", "Confirmar") : ""}
      ${r.estado !== "cancelada" ? btn("cancelar", "Cancelar") : ""}
      ${btn("borrar", "Eliminar")}
    </div></article>`;
}

async function cambiar(b) {
  const id = b.dataset.id;
  if (b.dataset.accion === "borrar") {
    await fetch(`/api/reservas/${id}`, { method: "DELETE" });
  } else {
    const estado = b.dataset.accion === "confirmar" ? "confirmada" : "cancelada";
    const r = await fetch(`/api/reservas/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ estado }) });
    if (r.status === 409) alert("No se puede confirmar: habitación no disponible en esas fechas.");
  }
  await cargarReservas();
}

function msg(el, t, tipo) { el.textContent = t; el.className = `mensaje ${tipo}`; el.hidden = false; }
function esc(s) { const d = document.createElement("div"); d.textContent = s ?? ""; return d.innerHTML; }

// Si ya hay sesión activa, intentar cargar
fetch("/api/reservas").then(r => { if (r.ok) mostrarPanel(); }).catch(() => {});
