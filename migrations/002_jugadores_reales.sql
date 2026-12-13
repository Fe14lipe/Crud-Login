-- Etapa 2: jugadores REALES importados. Lo que no se conoce queda en NULL ("sin evaluar"), nunca en 0 ni inventado.
-- Idempotente. Requiere la tabla `jugadores` (db/peloteros.sql).

ALTER TABLE jugadores ALTER COLUMN cedula DROP NOT NULL;
ALTER TABLE jugadores ALTER COLUMN edad   DROP NOT NULL;
ALTER TABLE jugadores ALTER COLUMN ritmo  DROP NOT NULL;
ALTER TABLE jugadores ALTER COLUMN tiro   DROP NOT NULL;
ALTER TABLE jugadores ALTER COLUMN pase   DROP NOT NULL;

-- La liga solo publica la posición general (Arquero, Defensa, Mediocampista, Delantero): se admite sin inventar la específica
ALTER TABLE jugadores DROP CONSTRAINT IF EXISTS jugadores_posicion_check;
ALTER TABLE jugadores ADD CONSTRAINT jugadores_posicion_check
  CHECK (posicion IN ('POR', 'DFC', 'LD', 'LI', 'MCD', 'MC', 'MCO', 'ED', 'EI', 'DC', 'DEF', 'MED', 'DEL'));

-- Procedencia de cada perfil: no se mezclan reales, manuales, de demostración y simulados
CREATE TABLE IF NOT EXISTS importaciones (
  id        SERIAL PRIMARY KEY,
  fuente    VARCHAR(120) NOT NULL,
  archivo   VARCHAR(200),
  total     INT NOT NULL DEFAULT 0,
  nota      VARCHAR(300),
  creado_en TIMESTAMP NOT NULL DEFAULT now()
);

ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS origen VARCHAR(12) NOT NULL DEFAULT 'demostracion';
ALTER TABLE jugadores DROP CONSTRAINT IF EXISTS jugadores_origen_check;
ALTER TABLE jugadores ADD CONSTRAINT jugadores_origen_check CHECK (origen IN ('importado', 'manual', 'demostracion', 'simulado'));
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS codigo_liga    INT;            -- código que la liga publica para el jugador
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS etiqueta_liga  VARCHAR(3);     -- JUV / FOR tal como figura en la liga (significado sin confirmar)
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS estado_liga    VARCHAR(10);
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS revisar        BOOLEAN NOT NULL DEFAULT false; -- la lectura automática del nombre es dudosa
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS importacion_id INT REFERENCES importaciones(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS jugadores_codigo_liga_uq ON jugadores (codigo_liga) WHERE codigo_liga IS NOT NULL;
