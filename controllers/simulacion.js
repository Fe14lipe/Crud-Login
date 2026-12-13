// CONTROLLER: escenario simulado para ojeadores verificados. Todo lo que sale de aquí es FICTICIO y observable.
const Sim = require('../models/simulacion');
const Ojeador = require('../models/ojeadores');
const Auditoria = require('../models/auditoria');
const scouting = require('../services/scouting');
const { resumen } = require('../services/simulador');
const liga = require('../config/liga');

const idValido = (v) => (/^\d{1,6}$/.test(String(v)) ? Number(v) : null);

// Coincidencia con las preferencias del ojeador (posición y rango de edad)
const coincide = (p, j) => (p.posiciones ?? []).includes(j.grupo)
  && (p.interes_edad_min == null || j.edad >= p.interes_edad_min) && (p.interes_edad_max == null || j.edad <= p.interes_edad_max);

exports.estado = async (req, res) => {
  const [e, p] = await Promise.all([Sim.cargar(), Ojeador.perfil(req.session.uid)]);
  const base = { etiqueta: liga.etiquetaSimulado, liga: liga.nombre, puede_avanzar: !!p.es_demo };
  if (!e || e.jornada === 0) return res.json({ ...base, jornada: 0, total: e?.mundo.calendario.length ?? null, clasificacion: [], alertas: [], jugadores: [] });
  const seguidos = await Sim.seguidos(req.session.uid, e.id);
  const todos = scouting.jugadores(e.mundo).map((j) => ({ ...j, siguiendo: seguidos.has(j.id), coincide: coincide(p, j) }));
  const porId = new Map(todos.map((j) => [j.id, j]));
  res.json({
    ...base, jornada: e.jornada, total: e.mundo.calendario.length, fecha: e.mundo.historial.at(-1).fecha,
    clasificacion: resumen(e.mundo).clasificacion,
    // Alertas solo de jugadores que sigues o que encajan con tus preferencias
    alertas: scouting.alertas(e.mundo).map((a) => ({ ...a, siguiendo: seguidos.has(a.jugador_id), coincide: porId.get(a.jugador_id).coincide }))
      .filter((a) => a.siguiendo || a.coincide),
    jugadores: todos,
  });
};

exports.detalle = async (req, res) => {
  const id = idValido(req.params.id);
  const e = id && await Sim.cargar();
  const d = e && e.jornada > 0 && scouting.detalle(e.mundo, id);
  if (!d) return res.status(404).json({ error: 'El jugador no existe en el escenario' });
  res.json(d);
};

// Control del escenario de demostración: solo cuentas de demostración
exports.avanzar = async (req, res) => {
  const p = await Ojeador.perfil(req.session.uid);
  if (!p.es_demo) return res.status(403).json({ error: 'Solo las cuentas de demostración pueden avanzar el escenario' });
  const desde = Number(req.body.desde);
  if (!Number.isInteger(desde) || desde < 0) return res.status(400).json({ error: 'Falta la jornada actual' });
  const r = await Sim.avanzar(desde);
  if (!r.avanzo) return res.status(409).json({ error: r.jornada >= r.total ? 'La temporada simulada ya terminó' : 'El escenario ya avanzó; recarga la página', jornada: r.jornada });
  await Auditoria.registrar(req, 'sim_avanzar', 'escenario', r.jornada);
  res.json(r);
};

exports.seguir = async (req, res) => {
  const id = idValido(req.params.id);
  const e = id && await Sim.cargar();
  if (!e || !e.mundo.jugadores.some((j) => j.id === id)) return res.status(404).json({ error: 'El jugador no existe en el escenario' });
  await Sim.seguir(req.session.uid, e.id, id);
  res.json({ ok: true });
};

exports.dejar = async (req, res) => {
  const id = idValido(req.params.id);
  const e = id && await Sim.cargar();
  if (!e) return res.status(404).json({ error: 'El jugador no existe en el escenario' });
  await Sim.dejar(req.session.uid, e.id, id);
  res.json({ ok: true });
};
