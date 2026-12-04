-- Migration number: 0001 	 2026-12-04T00:00:00.000Z

CREATE TABLE habitaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  precio_noche REAL NOT NULL,
  capacidad INTEGER NOT NULL
);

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

CREATE INDEX idx_reservas_fechas
ON reservas (
  habitacion_id,
  fecha_entrada,
  fecha_salida,
  estado
);
