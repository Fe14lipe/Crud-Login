// MODEL: cuentas, verificación de ojeadores y vínculos cuenta-jugador (consultas siempre parametrizadas)
const db = require('./db');

const q = async (sql, params) => (await db.query(sql, params)).rows;

exports.porEmail = async (email) => (await q('SELECT * FROM usuarios WHERE lower(email) = lower($1)', [email]))[0];

// Datos de la propia cuenta: nunca incluye password_hash
exports.porId = async (id) => (await q(
  `SELECT u.id, u.email, u.nombre, u.rol, u.estado, u.email_verificado, to_char(u.fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento,
          po.club, po.verificacion, j.id AS jugador_id
   FROM usuarios u LEFT JOIN perfiles_ojeador po ON po.usuario_id = u.id LEFT JOIN jugadores j ON j.usuario_id = u.id
   WHERE u.id = $1`, [id]))[0];

// Lo mínimo para saber si una sesión sigue valiendo
exports.vigencia = async (id) => (await q('SELECT rol, estado, sesion_version, email_verificado FROM usuarios WHERE id = $1', [id]))[0];

// Cuenta + perfil del rol en UNA transacción. `emailVerificado` solo lo usan los scripts de demostración.
exports.crear = async (d) => {
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    const { rows: [u] } = await c.query(
      `INSERT INTO usuarios (email, nombre, rol, password_hash, nombres, apellidos, fecha_nacimiento, terminos_version, terminos_aceptados_en, email_verificado)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::text, CASE WHEN $8::text IS NULL THEN NULL ELSE now() END, $9) RETURNING id`,
      [d.email, d.nombre ?? `${d.nombres} ${d.apellidos}`, d.rol, d.hash, d.nombres ?? null, d.apellidos ?? null, d.fechaNacimiento ?? null, d.terminos ?? null, !!d.emailVerificado]);
    if (d.rol === 'ojeador') {
      await c.query(
        `INSERT INTO perfiles_ojeador (usuario_id, club, club_id, edad, experiencia_anios, cargo, zona, posiciones, interes_edad_min, interes_edad_max, formacion, acreditacion, entidad_emisora, evidencia)
         VALUES ($1, COALESCE((SELECT nombre FROM clubes WHERE id = $2), $3::text), $2, $4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [u.id, d.clubId ?? null, d.organizacion || d.club || null, d.edad ?? null, d.experiencia ?? null, d.cargo || null, d.zona || null, d.posiciones ?? [],
          d.edadMin ?? null, d.edadMax ?? null, d.formacion || null, d.acreditacion || null, d.entidadEmisora || null, d.evidencia || null]);
    }
    await c.query('COMMIT');
    return u.id;
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
};

exports.registrarLogin = (id) => q('UPDATE usuarios SET ultimo_login = now() WHERE id = $1', [id]);
exports.marcarVerificado = (id) => q('UPDATE usuarios SET email_verificado = true WHERE id = $1', [id]);
// Cambiar la contraseña cierra las sesiones abiertas (sesion_version) y prueba la posesión del correo
exports.cambiarClave = (id, hash) => q('UPDATE usuarios SET password_hash = $2, sesion_version = sesion_version + 1, email_verificado = true WHERE id = $1', [id, hash]);

exports.clubes = () => q('SELECT id, nombre FROM clubes ORDER BY nombre');

exports.ojeadores = (verificacion) => q(
  `SELECT u.id, u.email, u.nombre, u.estado, u.email_verificado, po.club, po.verificacion, po.verificado_en, po.nota_verificacion, po.cargo, po.zona,
          po.experiencia_anios, po.formacion, po.acreditacion, po.entidad_emisora, po.evidencia, po.es_demo,
          COALESCE(date_part('year', age(u.fecha_nacimiento))::int, po.edad) AS edad
   FROM perfiles_ojeador po JOIN usuarios u ON u.id = po.usuario_id
   WHERE ($1::text IS NULL OR po.verificacion = $1) ORDER BY u.id`, [verificacion || null]);

exports.resolverOjeador = async (id, decision, adminId, nota) => (await q(
  `UPDATE perfiles_ojeador SET verificacion = $2, verificado_por = $3, verificado_en = now(), nota_verificacion = $4
   WHERE usuario_id = $1 RETURNING usuario_id`, [id, decision, adminId, nota]))[0];

// Dueño (cuenta) de un perfil de jugador: undefined = no existe; -1 = existe pero sin cuenta vinculada
exports.duenoDeJugador = async (jugadorId) => {
  const f = (await q('SELECT usuario_id FROM jugadores WHERE id = $1', [jugadorId]))[0];
  return f ? (f.usuario_id ?? -1) : undefined;
};

exports.datosPrivadosJugador = async (jugadorId) => (await q(
  `SELECT j.id, j.nombre, j.cedula, j.edad, j.posicion, j.equipo_id, e.nombre AS equipo, j.codigo_liga
   FROM jugadores j LEFT JOIN equipos e ON e.id = j.equipo_id WHERE j.id = $1`, [jugadorId]))[0];

exports.solicitudes = (estado) => q(
  `SELECT s.id, s.estado, s.creado_en, u.email, u.nombre AS cuenta, u.email_verificado, to_char(u.fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento,
          date_part('year', age(u.fecha_nacimiento))::int AS edad, s.tipo_identificador, s.identificador, e.nombre AS equipo_declarado,
          s.representante_nombre, s.representante_correo, s.representante_relacion,
          j.id AS jugador_id, j.nombre AS jugador, pe.nombre AS jugador_equipo, (j.usuario_id IS NOT NULL) AS ya_vinculado
   FROM solicitudes_vinculo s JOIN usuarios u ON u.id = s.usuario_id LEFT JOIN jugadores j ON j.id = s.jugador_id
   LEFT JOIN equipos e ON e.id = s.equipo_id LEFT JOIN equipos pe ON pe.id = j.equipo_id
   WHERE ($1::text IS NULL OR s.estado = $1) ORDER BY s.id`, [estado || null]);

// Aprobar vincula la cuenta al jugador en UNA transacción: nunca dos cuentas al mismo perfil.
// `jugadorId` lo indica el administrador cuando la solicitud no coincidió con ningún perfil.
exports.resolverSolicitud = async (id, decision, adminId, { jugadorId, consentimiento } = {}) => {
  const c = await db.connect();
  const fallar = async (status, error) => { await c.query('ROLLBACK'); return { status, error }; };
  try {
    await c.query('BEGIN');
    const { rows: [s] } = await c.query(
      `SELECT s.*, u.email_verificado, date_part('year', age(u.fecha_nacimiento))::int AS edad
       FROM solicitudes_vinculo s JOIN usuarios u ON u.id = s.usuario_id WHERE s.id = $1 FOR UPDATE OF s`, [id]);
    if (!s) return await fallar(404, 'La solicitud no existe');
    if (s.estado !== 'pendiente') return await fallar(409, 'La solicitud ya fue resuelta');
    if (decision === 'aprobada') {
      s.jugador_id = jugadorId ?? s.jugador_id;
      if (!s.jugador_id) return await fallar(400, 'Indica a qué perfil de jugador corresponde');
      if (!s.email_verificado) return await fallar(409, 'La cuenta todavía no verificó su correo');
      if (s.edad !== null && s.edad < 18 && !consentimiento) return await fallar(400, 'Es menor de edad: confirma el consentimiento del representante');
      const { rowCount } = await c.query('UPDATE jugadores SET usuario_id = $1 WHERE id = $2 AND usuario_id IS NULL', [s.usuario_id, s.jugador_id]);
      if (!rowCount) return await fallar(409, 'Ese perfil no existe o ya está vinculado a otra cuenta');
    }
    await c.query('UPDATE solicitudes_vinculo SET estado = $1, jugador_id = $2, revisado_por = $3, revisado_en = now() WHERE id = $4', [decision, s.jugador_id, adminId, id]);
    await c.query('COMMIT');
    return { status: 200, solicitud: s };
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
};
