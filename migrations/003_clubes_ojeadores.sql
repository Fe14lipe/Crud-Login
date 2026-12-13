-- Etapa 3: catálogo de CLUBES (para ojeadores; distinto de los equipos barriales donde juegan los futbolistas),
-- perfil ampliado del ojeador y seguimiento de jugadores. Idempotente.

CREATE TABLE IF NOT EXISTS clubes (
  id        SERIAL PRIMARY KEY,
  nombre    VARCHAR(80) NOT NULL UNIQUE,
  fuente    VARCHAR(200) NOT NULL DEFAULT 'Lista de configuración del proyecto (demostración): no certifica participación oficial en ninguna temporada',
  creado_en TIMESTAMP NOT NULL DEFAULT now()
);

ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS club_id          INT REFERENCES clubes(id) ON DELETE SET NULL;
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS edad             INT CHECK (edad BETWEEN 18 AND 80);
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS experiencia_anios INT CHECK (experiencia_anios BETWEEN 0 AND 60);
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS cargo            VARCHAR(80);
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS descripcion      VARCHAR(300);
-- Grupos de posición que busca: arquero, defensa, mediocampista, delantero
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS posiciones       TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS interes_edad_min INT CHECK (interes_edad_min BETWEEN 14 AND 60);
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS interes_edad_max INT CHECK (interes_edad_max BETWEEN 14 AND 60);
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS zona             VARCHAR(80);
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS es_demo          BOOLEAN NOT NULL DEFAULT false;
-- Acreditación DECLARADA por el usuario: no es una licencia oficial ni se valida contra ninguna entidad
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS acreditacion     VARCHAR(40);

ALTER TABLE perfiles_ojeador DROP CONSTRAINT IF EXISTS perfiles_ojeador_posiciones_check;
ALTER TABLE perfiles_ojeador ADD CONSTRAINT perfiles_ojeador_posiciones_check CHECK (posiciones <@ ARRAY['POR', 'DEF', 'MED', 'DEL']::text[]);
ALTER TABLE perfiles_ojeador DROP CONSTRAINT IF EXISTS perfiles_ojeador_intereses_check;
ALTER TABLE perfiles_ojeador ADD CONSTRAINT perfiles_ojeador_intereses_check CHECK (interes_edad_min IS NULL OR interes_edad_max IS NULL OR interes_edad_min <= interes_edad_max);
-- La experiencia debe ser coherente con la edad (se empieza a trabajar a los 22 como pronto)
ALTER TABLE perfiles_ojeador DROP CONSTRAINT IF EXISTS perfiles_ojeador_experiencia_check;
ALTER TABLE perfiles_ojeador ADD CONSTRAINT perfiles_ojeador_experiencia_check CHECK (edad IS NULL OR experiencia_anios IS NULL OR experiencia_anios <= edad - 22);
-- Estados de verificación: sin_verificar (pendiente de revisión), verificado, rechazado y suspendido
ALTER TABLE perfiles_ojeador DROP CONSTRAINT IF EXISTS perfiles_ojeador_verificacion_check;
ALTER TABLE perfiles_ojeador ADD CONSTRAINT perfiles_ojeador_verificacion_check CHECK (verificacion IN ('sin_verificar', 'verificado', 'rechazado', 'suspendido'));

-- Nivel de conocimiento de cada relación ojeador-jugador (se alimenta con seguimiento real; no hay "visitas" que cuenten)
CREATE TABLE IF NOT EXISTS seguimiento_jugadores (
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  jugador_id INT NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  nivel      VARCHAR(20) NOT NULL DEFAULT 'en_seguimiento' CHECK (nivel IN ('descubierto', 'en_seguimiento', 'observacion_parcial', 'informe_completo')),
  creado_en  TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY (usuario_id, jugador_id)
);
CREATE INDEX IF NOT EXISTS seguimiento_jugador_idx ON seguimiento_jugadores (jugador_id);
