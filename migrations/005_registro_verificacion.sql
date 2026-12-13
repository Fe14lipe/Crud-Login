-- Etapa 5: registro completo, verificación de correo, recuperación de contraseña y solicitudes de vínculo. Idempotente.

DO $$ BEGIN
  -- Las cuentas que ya existían se consideran verificadas (solo la primera vez que se agrega la columna)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'usuarios' AND column_name = 'email_verificado') THEN
    ALTER TABLE usuarios ADD COLUMN email_verificado BOOLEAN NOT NULL DEFAULT false;
    UPDATE usuarios SET email_verificado = true;
  END IF;
END $$;

ALTER TABLE usuarios ALTER COLUMN nombre TYPE VARCHAR(121);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS nombres             VARCHAR(60);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS apellidos           VARCHAR(60);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS fecha_nacimiento    DATE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS terminos_version    VARCHAR(20);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS terminos_aceptados_en TIMESTAMP;
-- Sube al cambiar la contraseña: las sesiones con un número anterior dejan de valer
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS sesion_version      INT NOT NULL DEFAULT 0;

-- Enlaces de un solo uso. Solo se guarda el hash SHA-256 del token.
CREATE TABLE IF NOT EXISTS tokens_cuenta (
  id         BIGSERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo       VARCHAR(10) NOT NULL CHECK (tipo IN ('verificar', 'clave')),
  hash       CHAR(64) NOT NULL UNIQUE,
  expira_en  TIMESTAMP NOT NULL,
  usado_en   TIMESTAMP,
  creado_en  TIMESTAMP NOT NULL DEFAULT now()
);

-- Solicitud de vínculo: jugador_id queda en NULL si el identificador no coincide con ningún perfil (pide incorporación)
ALTER TABLE solicitudes_vinculo ALTER COLUMN jugador_id DROP NOT NULL;
ALTER TABLE solicitudes_vinculo ADD COLUMN IF NOT EXISTS tipo_identificador     VARCHAR(8);
ALTER TABLE solicitudes_vinculo ADD COLUMN IF NOT EXISTS identificador          VARCHAR(10);
ALTER TABLE solicitudes_vinculo ADD COLUMN IF NOT EXISTS equipo_id              INT REFERENCES equipos(id) ON DELETE SET NULL;
ALTER TABLE solicitudes_vinculo ADD COLUMN IF NOT EXISTS representante_nombre   VARCHAR(121);
ALTER TABLE solicitudes_vinculo ADD COLUMN IF NOT EXISTS representante_correo   VARCHAR(120);
ALTER TABLE solicitudes_vinculo ADD COLUMN IF NOT EXISTS representante_relacion VARCHAR(40);

ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS formacion       VARCHAR(200);
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS entidad_emisora VARCHAR(80);
ALTER TABLE perfiles_ojeador ADD COLUMN IF NOT EXISTS evidencia       VARCHAR(500); -- privada: solo la ve un administrador
ALTER TABLE perfiles_ojeador DROP CONSTRAINT IF EXISTS perfiles_ojeador_experiencia_check;
ALTER TABLE perfiles_ojeador ADD CONSTRAINT perfiles_ojeador_experiencia_check
  CHECK (edad IS NULL OR experiencia_anios IS NULL OR experiencia_anios <= GREATEST(edad - 18, 0));
