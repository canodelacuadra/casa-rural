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
