// MODEL: convocatorias y postulaciones
const db = require('./db');

const q = async (sql, params) => (await db.query(sql, params)).rows;
const HOY = "(now() AT TIME ZONE 'America/Guayaquil')::date";

const SELECT = `
  SELECT c.id, c.equipo_id, e.nombre AS equipo, c.posicion, c.edad_min, c.edad_max,
         c.peso_ritmo, c.peso_tiro, c.peso_pase, c.cupos, to_char(c.cierra, 'YYYY-MM-DD') AS cierra,
         (NOT c.cerrada AND c.cupos > 0 AND c.cierra >= ${HOY}) AS abierta
  FROM convocatorias c JOIN equipos e ON e.id = c.equipo_id`;

// Lo que necesita el match (sin la cédula: no hace falta aquí)
const JUGADORES = `
  SELECT j.id, j.nombre, j.posicion, j.edad, j.ritmo, j.tiro, j.pase, j.disponible, j.equipo_id, e.nombre AS equipo
  FROM jugadores j JOIN equipos e ON e.id = j.equipo_id`;

exports.listar = () => q(`${SELECT} ORDER BY abierta DESC, c.cierra, c.id`);
exports.obtener = async (id) => (await q(`${SELECT} WHERE c.id = $1`, [id]))[0];
exports.jugadores = () => q(JUGADORES);

exports.postulaciones = (id) => q(
  `SELECT p.id, p.jugador_id, p.estado, p.puntaje::float AS puntaje, p.nota, j.nombre, j.posicion, e.nombre AS equipo
   FROM postulaciones p JOIN jugadores j ON j.id = p.jugador_id JOIN equipos e ON e.id = j.equipo_id
   WHERE p.convocatoria_id = $1 ORDER BY p.puntaje DESC, j.nombre`, [id]);

const COLS = ['equipo_id', 'posicion', 'edad_min', 'edad_max', 'peso_ritmo', 'peso_tiro', 'peso_pase', 'cupos', 'cierra'];
exports.crear = async (d) => (await q(
  `INSERT INTO convocatorias (${COLS}) VALUES (${COLS.map((_, i) => `$${i + 1}`)}) RETURNING id`, COLS.map((c) => d[c])))[0];

exports.cerrar = (id) => q('UPDATE convocatorias SET cerrada = true WHERE id = $1 RETURNING id', [id]);

exports.invitar = (convocatoriaId, jugadorId, puntaje) => q(
  'INSERT INTO postulaciones (convocatoria_id, jugador_id, puntaje) VALUES ($1,$2,$3)', [convocatoriaId, jugadorId, puntaje]);

// Cambio de estado en UNA transacción: bloquea las filas para que dos fichajes a la vez no gasten el mismo cupo.
// decidir(postulacion, convocatoria) devuelve un mensaje de error o null si el paso está permitido.
exports.avanzar = async (postulacionId, nuevo, nota, decidir) => {
  const cliente = await db.connect();
  try {
    await cliente.query('BEGIN');
    const una = async (sql, params) => (await cliente.query(sql, params)).rows[0];
    const p = await una('SELECT * FROM postulaciones WHERE id = $1 FOR UPDATE', [postulacionId]);
    if (!p) { await cliente.query('ROLLBACK'); return { status: 404, error: 'La postulación no existe' }; }
    const c = await una(`${SELECT} WHERE c.id = $1 FOR UPDATE OF c`, [p.convocatoria_id]);
    const j = await una('SELECT equipo_id, disponible FROM jugadores WHERE id = $1 FOR UPDATE', [p.jugador_id]);
    const error = decidir(p, c, j);
    if (error) { await cliente.query('ROLLBACK'); return { status: 409, error }; }

    await cliente.query('UPDATE postulaciones SET estado = $1, nota = COALESCE($2, nota), actualizado_en = now() WHERE id = $3', [nuevo, nota, p.id]);
    if (nuevo === 'fichado') {
      await cliente.query('UPDATE jugadores SET equipo_id = $1, disponible = false WHERE id = $2', [c.equipo_id, p.jugador_id]);
      await cliente.query('UPDATE convocatorias SET cupos = cupos - 1 WHERE id = $1', [c.id]);
      // El fichado sale de las demás convocatorias (no hay doble fichaje)
      await cliente.query(
        `UPDATE postulaciones SET estado = 'descartado', nota = 'Fichado por otro equipo', actualizado_en = now()
         WHERE jugador_id = $1 AND id <> $2 AND estado IN ('invitado','prueba')`, [p.jugador_id, p.id]);
    }
    await cliente.query('COMMIT');
    return { status: 200 };
  } catch (e) {
    await cliente.query('ROLLBACK');
    throw e;
  } finally {
    cliente.release();
  }
};
