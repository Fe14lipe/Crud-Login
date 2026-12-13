-- Etapa 4: escenario SIMULADO (jugadores ficticios), totalmente separado de las tablas oficiales (jugadores, equipos).
-- El mundo del simulador se guarda completo como JSONB: es el mismo objeto que usa services/simulador.js.
-- Contiene datos internos (potencial latente): NUNCA se devuelve tal cual por la API. Idempotente.

CREATE TABLE IF NOT EXISTS sim_escenarios (
  id             SERIAL PRIMARY KEY,
  nombre         VARCHAR(40) NOT NULL UNIQUE,
  semilla        VARCHAR(40) NOT NULL,
  jornada        INT NOT NULL DEFAULT 0 CHECK (jornada >= 0),
  mundo          JSONB NOT NULL,
  actualizado_en TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sim_seguimiento (
  usuario_id   INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  escenario_id INT NOT NULL REFERENCES sim_escenarios(id) ON DELETE CASCADE,
  jugador_id   INT NOT NULL,   -- id dentro del mundo simulado (no es jugadores.id)
  creado_en    TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY (usuario_id, escenario_id, jugador_id)
);
