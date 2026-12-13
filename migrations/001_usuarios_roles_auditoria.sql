-- Etapa 1: usuarios con roles, verificación de ojeadores, vínculo cuenta-jugador y auditoría.
-- Idempotente: se puede ejecutar más de una vez. Requiere la tabla `jugadores` (db/peloteros.sql).

CREATE TABLE IF NOT EXISTS usuarios (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(120) NOT NULL,
  nombre        VARCHAR(80)  NOT NULL,
  rol           VARCHAR(10)  NOT NULL CHECK (rol IN ('jugador', 'ojeador', 'admin')),
  password_hash TEXT         NOT NULL,           -- scrypt con sal propia; nunca la contraseña
  estado        VARCHAR(12)  NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'suspendido')),
  creado_en     TIMESTAMP    NOT NULL DEFAULT now(),
  ultimo_login  TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_email_uq ON usuarios (lower(email));

-- Un ojeador puede decir que pertenece a un club, pero eso NO es oficial hasta que un administrador lo verifica.
CREATE TABLE IF NOT EXISTS perfiles_ojeador (
  usuario_id        INT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  club              VARCHAR(80),                 -- declarado por el usuario (texto libre hasta tener catálogo de clubes)
  verificacion      VARCHAR(14) NOT NULL DEFAULT 'sin_verificar' CHECK (verificacion IN ('sin_verificar', 'verificado', 'rechazado')),
  verificado_por    INT REFERENCES usuarios(id) ON DELETE SET NULL,
  verificado_en     TIMESTAMP,
  nota_verificacion VARCHAR(200)
);

-- Cuenta <-> perfil de jugador existente (los perfiles importados NO traen cuenta ni credenciales)
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS usuario_id INT UNIQUE REFERENCES usuarios(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS solicitudes_vinculo (
  id           SERIAL PRIMARY KEY,
  usuario_id   INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  jugador_id   INT NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  estado       VARCHAR(10) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  mensaje      VARCHAR(300),
  revisado_por INT REFERENCES usuarios(id) ON DELETE SET NULL,
  revisado_en  TIMESTAMP,
  creado_en    TIMESTAMP NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS solicitud_pendiente_por_usuario_uq ON solicitudes_vinculo (usuario_id) WHERE estado = 'pendiente';

CREATE TABLE IF NOT EXISTS auditoria (
  id         BIGSERIAL PRIMARY KEY,
  usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
  accion     VARCHAR(60) NOT NULL,
  entidad    VARCHAR(40),
  entidad_id INT,
  detalle    JSONB,
  ip         VARCHAR(45),
  creado_en  TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auditoria_fecha_idx ON auditoria (creado_en DESC);
CREATE INDEX IF NOT EXISTS auditoria_usuario_idx ON auditoria (usuario_id);
