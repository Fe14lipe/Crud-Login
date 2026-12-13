-- Etapa 8: calendario, resultados y fichas de la liga real (los llena scripts/importar-partidos.js). Idempotente.

CREATE TABLE IF NOT EXISTS liga_partidos (
  id           SERIAL PRIMARY KEY,
  etapa        VARCHAR(20) NOT NULL,
  numero       INT NOT NULL,                 -- "Fecha N" de la etapa
  local_id     INT NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
  visita_id    INT NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
  fecha        DATE,
  hora         VARCHAR(8),
  cancha       VARCHAR(40),
  goles_local  INT,                          -- NULL = sin jugar o sin resultado publicado
  goles_visita INT,
  UNIQUE (etapa, numero, local_id, visita_id)
);

CREATE TABLE IF NOT EXISTS liga_partido_jugadores (
  partido_id INT NOT NULL REFERENCES liga_partidos(id) ON DELETE CASCADE,
  equipo_id  INT NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
  codigo     INT NOT NULL,                   -- código de la liga: nunca se publica
  nombre     VARCHAR(80) NOT NULL,
  goles      INT NOT NULL DEFAULT 0,
  amarillas  INT NOT NULL DEFAULT 0,
  rojas      INT NOT NULL DEFAULT 0,
  PRIMARY KEY (partido_id, equipo_id, codigo)
);
