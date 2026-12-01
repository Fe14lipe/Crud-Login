-- Core: convocatorias con match de talento. Ejecutar DESPUÉS de db/peloteros.sql.
-- NO borra nada: se puede ejecutar sobre una base con datos y más de una vez.

CREATE TABLE IF NOT EXISTS convocatorias (
  id         SERIAL PRIMARY KEY,
  equipo_id  INT NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
  posicion   VARCHAR(3) NOT NULL CHECK (posicion IN ('POR','DFC','LD','LI','MCD','MC','MCO','ED','EI','DC')),
  edad_min   INT NOT NULL CHECK (edad_min BETWEEN 14 AND 60),
  edad_max   INT NOT NULL CHECK (edad_max BETWEEN 14 AND 60),
  peso_ritmo INT NOT NULL CHECK (peso_ritmo BETWEEN 0 AND 10),
  peso_tiro  INT NOT NULL CHECK (peso_tiro  BETWEEN 0 AND 10),
  peso_pase  INT NOT NULL CHECK (peso_pase  BETWEEN 0 AND 10),
  cupos      INT NOT NULL CHECK (cupos BETWEEN 0 AND 20), -- cupos que quedan
  cierra     DATE NOT NULL,
  cerrada    BOOLEAN NOT NULL DEFAULT false,
  creado_en  TIMESTAMP NOT NULL DEFAULT now(),
  CHECK (edad_min <= edad_max),
  CHECK (peso_ritmo + peso_tiro + peso_pase > 0)
);

CREATE TABLE IF NOT EXISTS postulaciones (
  id              SERIAL PRIMARY KEY,
  convocatoria_id INT NOT NULL REFERENCES convocatorias(id) ON DELETE CASCADE,
  jugador_id      INT NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  estado          VARCHAR(10) NOT NULL DEFAULT 'invitado' CHECK (estado IN ('invitado','prueba','fichado','descartado')),
  puntaje         NUMERIC(4,1) NOT NULL, -- puntaje del match al momento de invitar
  nota            VARCHAR(200),
  actualizado_en  TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE (convocatoria_id, jugador_id)   -- no se invita dos veces al mismo jugador
);

-- Convocatoria de ejemplo (solo si no hay ninguna)
INSERT INTO convocatorias (equipo_id, posicion, edad_min, edad_max, peso_ritmo, peso_tiro, peso_pase, cupos, cierra)
SELECT id, 'DC', 17, 21, 3, 5, 2, 1, CURRENT_DATE + 60 FROM equipos
WHERE nombre = 'Manabí F.C.' AND NOT EXISTS (SELECT 1 FROM convocatorias);
