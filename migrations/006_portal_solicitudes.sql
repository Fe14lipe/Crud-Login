-- Etapa 6: alertas persistentes, observaciones privadas, representantes de equipo, solicitudes de observación y parámetros. Idempotente.

CREATE TABLE IF NOT EXISTS sim_alertas (
  id           BIGSERIAL PRIMARY KEY,
  usuario_id   INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  escenario_id INT NOT NULL REFERENCES sim_escenarios(id) ON DELETE CASCADE,
  jugador_id   INT NOT NULL,
  tipo         VARCHAR(20) NOT NULL,
  jornada      INT NOT NULL,          -- jornada en la que apareció la señal
  jugador      VARCHAR(80) NOT NULL,
  equipo       VARCHAR(80) NOT NULL,
  motivo       VARCHAR(300) NOT NULL,
  indice       NUMERIC(5,1),
  vista        BOOLEAN NOT NULL DEFAULT false,
  creado_en    TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE (usuario_id, escenario_id, jugador_id, tipo) -- impide duplicados
);

-- ambito: 'real' = jugadores.id; 'sim' = id dentro del escenario simulado
CREATE TABLE IF NOT EXISTS observaciones (
  id         SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  ambito     VARCHAR(4) NOT NULL CHECK (ambito IN ('real', 'sim')),
  jugador_id INT NOT NULL,
  texto      VARCHAR(600) NOT NULL,
  creado_en  TIMESTAMP NOT NULL DEFAULT now()
);

-- Los escribe el administrador: la aplicación no inventa nombres ni datos de contacto
CREATE TABLE IF NOT EXISTS representantes_equipo (
  id        SERIAL PRIMARY KEY,
  equipo_id INT NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
  nombre    VARCHAR(121) NOT NULL,
  cargo     VARCHAR(40) NOT NULL,
  contacto  VARCHAR(120),
  activo    BOOLEAN NOT NULL DEFAULT true,
  creado_en TIMESTAMP NOT NULL DEFAULT now()
);

-- Una solicitud de observación NUNCA cambia al jugador de equipo: solo registra la gestión
CREATE TABLE IF NOT EXISTS solicitudes_observacion (
  id              SERIAL PRIMARY KEY,
  usuario_id      INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  ambito          VARCHAR(4) NOT NULL CHECK (ambito IN ('real', 'sim')),
  equipo_id       INT NOT NULL,
  equipo          VARCHAR(80) NOT NULL,
  jugadores       JSONB NOT NULL,
  motivo          VARCHAR(200) NOT NULL,
  fecha_propuesta DATE NOT NULL,
  mensaje         VARCHAR(600),
  estado          VARCHAR(22) NOT NULL DEFAULT 'registrada'
                  CHECK (estado IN ('registrada', 'en_gestion', 'visita_coordinada', 'observacion_realizada', 'cerrada')),
  creado_en       TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS solicitud_eventos (
  id           BIGSERIAL PRIMARY KEY,
  solicitud_id INT NOT NULL REFERENCES solicitudes_observacion(id) ON DELETE CASCADE,
  estado       VARCHAR(22) NOT NULL,
  usuario_id   INT REFERENCES usuarios(id) ON DELETE SET NULL,
  actor        VARCHAR(121) NOT NULL,
  nota         VARCHAR(300),
  creado_en    TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS parametros (
  clave          VARCHAR(20) PRIMARY KEY,
  valor          JSONB NOT NULL,
  actualizado_en TIMESTAMP NOT NULL DEFAULT now()
);
