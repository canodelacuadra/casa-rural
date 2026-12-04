// Mostrar las habitaciones recuperadas de la API
const contenedor = document.getElementById("lista-habitaciones");

// Imágenes por habitación (WebP propias); si no hay, se oculta con onerror
const IMG_HAB = {
  1: "/img/habitacion-casa-rural.webp",   // Habitación Doble
  2: "/img/interio-casa-rural.webp"        // Casa Entera
};

try {
  const respuesta = await fetch("/api/habitaciones");
  if (!respuesta.ok) throw new Error("Error al cargar habitaciones");
  const habitaciones = await respuesta.json();

  if (habitaciones.length === 0) {
    contenedor.textContent = "No hay habitaciones disponibles.";
  } else {
    contenedor.innerHTML = habitaciones.map(h => {
      const img = IMG_HAB[h.id] ?? `/img/hab-${h.id}.webp`;
      return `
      <article class="card">
        <img src="${img}" alt="${escapar(h.nombre)}" loading="lazy" width="600" height="450"
             onerror="this.style.display='none'">
        <h3>${escapar(h.nombre)}</h3>
        <p>${escapar(h.descripcion ?? "")}</p>
        <p class="precio">${h.precio_noche} €/noche</p>
        <p>Capacidad: ${h.capacidad} persona(s)</p>
        <a href="/reservas.html">Solicitar reserva</a>
      </article>`;
    }).join("");
  }
} catch (err) {
  contenedor.innerHTML = `<p class="error">No se pudieron cargar las habitaciones.</p>`;
  console.error(err);
}

// Evitar inyección HTML con datos que vienen de la API
function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}
