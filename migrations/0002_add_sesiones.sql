-- Sesiones de administración (token aleatorio, no se guarda la contraseña)
CREATE TABLE sesiones (
  token TEXT PRIMARY KEY,
  creada TEXT NOT NULL DEFAULT (datetime('now')),
  expira TEXT NOT NULL
);
