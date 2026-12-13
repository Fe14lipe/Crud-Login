// MODEL: escenario simulado persistente. Avanzar es transaccional: dos peticiones a la vez no simulan dos veces la misma jornada.
const db = require('./db');
const { crearMundo } = require('../services/mundo');
const { simularJornada } = require('../services/simulador');
const Alertas = require('./alertas');

const NOMBRE = 'demo', SEMILLA = 'demo';

exports.cargar = async () => (await db.query('SELECT id, jornada, mundo FROM sim_escenarios WHERE nombre = $1', [NOMBRE])).rows[0] ?? null;

// `desde`: la jornada ya jugada que ve quien pide avanzar. Si ya no coincide, no se simula nada (idempotencia).
exports.avanzar = async (desde = null) => {
  await db.query('INSERT INTO sim_escenarios (nombre, semilla, mundo) VALUES ($1,$2,$3) ON CONFLICT (nombre) DO NOTHING',
    [NOMBRE, SEMILLA, JSON.stringify(crearMundo({ semilla: SEMILLA }))]);
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    const { rows: [e] } = await c.query('SELECT id, jornada, mundo FROM sim_escenarios WHERE nombre = $1 FOR UPDATE', [NOMBRE]);
    const total = e.mundo.calendario.length;
    if ((desde !== null && desde !== e.jornada) || e.jornada >= total) {
      await c.query('ROLLBACK');
      return { avanzo: false, jornada: e.jornada, total };
    }
    simularJornada(e.mundo, e.jornada + 1);
    await c.query('UPDATE sim_escenarios SET mundo = $2, jornada = $3, actualizado_en = now() WHERE id = $1', [e.id, JSON.stringify(e.mundo), e.mundo.jornadaActual]);
    await c.query('COMMIT');
    // Tras cada jornada: algoritmo de detección y alertas según las preferencias de cada ojeador (no duplica)
    const alertas = await Alertas.sincronizar({ id: e.id, jornada: e.mundo.jornadaActual, mundo: e.mundo });
    return { avanzo: true, jornada: e.mundo.jornadaActual, total, alertas };
  } catch (err) { await c.query('ROLLBACK'); throw err; } finally { c.release(); }
};

// Vuelve a la jornada 0 conservando los seguimientos (con la misma semilla son los mismos jugadores)
exports.reiniciar = async () => {
  const { rows: [e] } = await db.query('UPDATE sim_escenarios SET mundo = $2, jornada = 0, actualizado_en = now() WHERE nombre = $1 RETURNING id',
    [NOMBRE, JSON.stringify(crearMundo({ semilla: SEMILLA }))]);
  if (e) await Alertas.borrarDeEscenario(e.id); // las alertas describen jornadas que ya no existen
};

exports.seguidos = async (usuarioId, escenarioId) => new Set((await db.query(
  'SELECT jugador_id FROM sim_seguimiento WHERE usuario_id = $1 AND escenario_id = $2', [usuarioId, escenarioId])).rows.map((r) => r.jugador_id));

exports.seguir = (usuarioId, escenarioId, jugadorId) => db.query(
  'INSERT INTO sim_seguimiento (usuario_id, escenario_id, jugador_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [usuarioId, escenarioId, jugadorId]);

exports.dejar = (usuarioId, escenarioId, jugadorId) => db.query(
  'DELETE FROM sim_seguimiento WHERE usuario_id = $1 AND escenario_id = $2 AND jugador_id = $3', [usuarioId, escenarioId, jugadorId]);
