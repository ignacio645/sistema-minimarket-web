-- Esquema inicial. Cada tabla de datos lleva negocio_id y las relaciones son COMPUESTAS
-- (id, negocio_id): la base de datos misma impide mezclar datos de dos minimarkets.

CREATE TABLE negocios (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre     TEXT NOT NULL,
  ciudad     TEXT,
  activo     INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
  creado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE usuarios (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  negocio_id         INTEGER NOT NULL REFERENCES negocios(id),
  nombre             TEXT NOT NULL,
  email              TEXT NOT NULL UNIQUE COLLATE NOCASE,
  rol                TEXT NOT NULL CHECK (rol IN ('DUENO','VENDEDOR')),
  password_hash      TEXT NOT NULL,
  activo             INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
  intentos_fallidos  INTEGER NOT NULL DEFAULT 0,
  bloqueado_hasta    TEXT,
  creado_en          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (id, negocio_id)
);
CREATE INDEX ix_usuarios_negocio ON usuarios (negocio_id, rol);

CREATE TABLE sesiones (
  token_hash   TEXT PRIMARY KEY,
  usuario_id   INTEGER NOT NULL,
  negocio_id   INTEGER NOT NULL,
  rol          TEXT NOT NULL CHECK (rol IN ('DUENO','VENDEDOR')),
  csrf_token   TEXT NOT NULL,
  creada_en    TEXT NOT NULL,
  ultimo_uso   TEXT NOT NULL,
  expira_en    TEXT NOT NULL,
  ip           TEXT,
  user_agent   TEXT,
  FOREIGN KEY (usuario_id, negocio_id) REFERENCES usuarios (id, negocio_id) ON DELETE CASCADE
);
CREATE INDEX ix_sesiones_usuario ON sesiones (usuario_id);

CREATE TABLE productos (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  negocio_id      INTEGER NOT NULL REFERENCES negocios(id),
  codigo          TEXT NOT NULL,
  nombre          TEXT NOT NULL,
  categoria       TEXT,
  stock           INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_minimo    INTEGER NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  costo           INTEGER NOT NULL CHECK (costo > 0),
  margen_pct      REAL    NOT NULL CHECK (margen_pct >= 0 AND margen_pct <= 500),
  precio_venta    INTEGER NOT NULL CHECK (precio_venta > 0),
  activo          INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
  creado_en       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  actualizado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (negocio_id, codigo),
  UNIQUE (id, negocio_id)
);
CREATE INDEX ix_productos_negocio_nombre ON productos (negocio_id, nombre);

CREATE TABLE movimientos (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  negocio_id       INTEGER NOT NULL,
  producto_id      INTEGER NOT NULL,
  usuario_id       INTEGER NOT NULL,
  tipo             TEXT NOT NULL CHECK (tipo IN ('ENTRADA','VENTA','MERMA')),
  cantidad         INTEGER NOT NULL CHECK (cantidad > 0),
  stock_antes      INTEGER NOT NULL CHECK (stock_antes >= 0),
  stock_despues    INTEGER NOT NULL CHECK (stock_despues >= 0),
  precio_unitario  INTEGER,
  nota             TEXT,
  creado_en        TEXT NOT NULL,
  FOREIGN KEY (producto_id, negocio_id) REFERENCES productos (id, negocio_id),
  FOREIGN KEY (usuario_id,  negocio_id) REFERENCES usuarios  (id, negocio_id)
);
CREATE INDEX ix_mov_negocio_fecha ON movimientos (negocio_id, creado_en);
CREATE INDEX ix_mov_producto ON movimientos (negocio_id, producto_id);

CREATE TABLE historial_precios (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  negocio_id    INTEGER NOT NULL,
  producto_id   INTEGER NOT NULL,
  usuario_id    INTEGER NOT NULL,
  precio_antes  INTEGER NOT NULL CHECK (precio_antes > 0),
  precio_nuevo  INTEGER NOT NULL CHECK (precio_nuevo > 0),
  costo_nuevo   INTEGER NOT NULL CHECK (costo_nuevo > 0),
  margen_nuevo  REAL    NOT NULL CHECK (margen_nuevo >= 0),
  cambiado_en   TEXT NOT NULL,
  FOREIGN KEY (producto_id, negocio_id) REFERENCES productos (id, negocio_id),
  FOREIGN KEY (usuario_id,  negocio_id) REFERENCES usuarios  (id, negocio_id)
);
CREATE INDEX ix_hist_producto ON historial_precios (negocio_id, producto_id, cambiado_en);

CREATE TABLE auditoria (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  negocio_id  INTEGER,
  usuario_id  INTEGER,
  evento      TEXT NOT NULL,
  detalle     TEXT,
  ip          TEXT,
  creado_en   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX ix_auditoria_negocio ON auditoria (negocio_id, creado_en);
