// MODEL: cuentas, verificación de ojeadores y vínculos cuenta-jugador (consultas siempre parametrizadas)
const db = require('./db');

const q = async (sql, params) => (await db.query(sql, params)).rows;

exports.porEmail = async (email) => (await q('SELECT * FROM usuarios WHERE lower(email) = lower($1)', [email]))[0];

// Datos públicos de la cuenta: nunca incluye password_hash
exports.porId = async (id) => (await q(
  `SELECT u.id, u.email, u.nombre, u.rol, u.estado, po.club, po.verificacion, j.id AS jugador_id
   FROM usuarios u LEFT JOIN perfiles_ojeador po ON po.usuario_id = u.id LEFT JOIN jugadores j ON j.usuario_id = u.id
   WHERE u.id = $1`, [id]))[0];

exports.crear = async ({ email, nombre, rol, hash, club }) => {
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    const { rows: [u] } = await c.query(
      'INSERT INTO usuarios (email, nombre, rol, password_hash) VALUES ($1,$2,$3,$4) RETURNING id', [email, nombre, rol, hash]);
    if (rol === 'ojeador') await c.query('INSERT INTO perfiles_ojeador (usuario_id, club) VALUES ($1,$2)', [u.id, club || null]);
    await c.query('COMMIT');
    return u.id;
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
};

exports.registrarLogin = (id) => q('UPDATE usuarios SET ultimo_login = now() WHERE id = $1', [id]);

exports.ojeadores = (verificacion) => q(
  `SELECT u.id, u.email, u.nombre, u.estado, po.club, po.verificacion, po.verificado_en, po.nota_verificacion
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
  'SELECT id, nombre, cedula, edad, posicion, equipo_id FROM jugadores WHERE id = $1', [jugadorId]))[0];

exports.crearSolicitud = (usuarioId, jugadorId, mensaje) => q(
  `INSERT INTO solicitudes_vinculo (usuario_id, jugador_id, mensaje)
   SELECT $1, j.id, $3 FROM jugadores j WHERE j.id = $2 AND j.usuario_id IS NULL RETURNING id`, [usuarioId, jugadorId, mensaje]);

exports.solicitudesDe = (usuarioId) => q(
  `SELECT s.id, s.estado, s.mensaje, s.creado_en, j.nombre AS jugador FROM solicitudes_vinculo s
   JOIN jugadores j ON j.id = s.jugador_id WHERE s.usuario_id = $1 ORDER BY s.id DESC`, [usuarioId]);

exports.solicitudes = (estado) => q(
  `SELECT s.id, s.estado, s.mensaje, s.creado_en, u.email, u.nombre AS cuenta, j.id AS jugador_id, j.nombre AS jugador
   FROM solicitudes_vinculo s JOIN usuarios u ON u.id = s.usuario_id JOIN jugadores j ON j.id = s.jugador_id
   WHERE ($1::text IS NULL OR s.estado = $1) ORDER BY s.id`, [estado || null]);

// Aprobar vincula la cuenta al jugador en UNA transacción: nunca dos cuentas al mismo perfil
exports.resolverSolicitud = async (id, decision, adminId) => {
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    const { rows: [s] } = await c.query('SELECT * FROM solicitudes_vinculo WHERE id = $1 FOR UPDATE', [id]);
    if (!s) { await c.query('ROLLBACK'); return { status: 404, error: 'La solicitud no existe' }; }
    if (s.estado !== 'pendiente') { await c.query('ROLLBACK'); return { status: 409, error: 'La solicitud ya fue resuelta' }; }
    if (decision === 'aprobada') {
      const { rowCount } = await c.query('UPDATE jugadores SET usuario_id = $1 WHERE id = $2 AND usuario_id IS NULL', [s.usuario_id, s.jugador_id]);
      if (!rowCount) { await c.query('ROLLBACK'); return { status: 409, error: 'Ese perfil ya está vinculado a otra cuenta' }; }
    }
    await c.query('UPDATE solicitudes_vinculo SET estado = $1, revisado_por = $2, revisado_en = now() WHERE id = $3', [decision, adminId, id]);
    await c.query('COMMIT');
    return { status: 200, solicitud: s };
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
};
