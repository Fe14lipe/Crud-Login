// CONTROLLER del core: reglas de negocio de convocatorias (todo se valida en el back-end)
const Convocatoria = require('../models/convocatorias');
const { POSICIONES, evaluar, ranking } = require('./match');

// Caminos permitidos: invitado -> prueba | descartado (el jugador rechaza); prueba -> fichado | descartado
const PASOS = { invitado: ['prueba', 'descartado'], prueba: ['fichado', 'descartado'], fichado: [], descartado: [] };

const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' }).format(new Date());
const idValido = (v) => (/^\d{1,9}$/.test(String(v)) ? Number(v) : null);
const entre = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

function validar(b) {
  const num = (v) => (/^\d+$/.test(String(v ?? '').trim()) ? Number(v) : NaN);
  const d = {
    equipo_id: num(b.equipo_id), posicion: b.posicion, edad_min: num(b.edad_min), edad_max: num(b.edad_max),
    peso_ritmo: num(b.peso_ritmo), peso_tiro: num(b.peso_tiro), peso_pase: num(b.peso_pase),
    cupos: num(b.cupos), cierra: String(b.cierra ?? ''),
  };
  if (!entre(d.equipo_id, 1, 2147483647)) return { error: 'Selecciona un equipo válido' };
  if (!POSICIONES.includes(d.posicion)) return { error: 'Posición inválida' };
  if (!entre(d.edad_min, 14, 60) || !entre(d.edad_max, 14, 60) || d.edad_min > d.edad_max) return { error: 'Rango de edad inválido (14 a 60, mínimo <= máximo)' };
  for (const k of ['peso_ritmo', 'peso_tiro', 'peso_pase']) if (!entre(d[k], 0, 10)) return { error: 'Los pesos van de 0 a 10' };
  if (d.peso_ritmo + d.peso_tiro + d.peso_pase === 0) return { error: 'Al menos un peso debe ser mayor que 0' };
  if (!entre(d.cupos, 1, 20)) return { error: 'Los cupos van de 1 a 20' };
  const fecha = new Date(`${d.cierra}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.cierra) || Number.isNaN(fecha.getTime()) || !fecha.toISOString().startsWith(d.cierra)) return { error: 'Fecha de cierre inválida' };
  if (d.cierra < hoy()) return { error: 'La fecha de cierre no puede estar en el pasado' };
  return { datos: d };
}

exports.listar = async (req, res) => res.json(await Convocatoria.listar());

// Detalle: ranking de candidatos todavía no invitados + postulaciones
exports.detalle = async (req, res) => {
  const id = idValido(req.params.id);
  const c = id && await Convocatoria.obtener(id);
  if (!c) return res.status(404).json({ error: 'La convocatoria no existe' });
  const [jugadores, postulaciones] = await Promise.all([Convocatoria.jugadores(), Convocatoria.postulaciones(id)]);
  const invitados = new Set(postulaciones.map((p) => p.jugador_id));
  const candidatos = c.abierta ? ranking(c, jugadores).filter((j) => !invitados.has(j.id)) : [];
  res.json({ convocatoria: c, candidatos, postulaciones });
};

exports.crear = async (req, res) => {
  const { error, datos } = validar(req.body);
  if (error) return res.status(400).json({ error });
  try { res.status(201).json(await Convocatoria.crear(datos)); }
  catch (e) {
    if (e.code === '23503') return res.status(400).json({ error: 'El equipo seleccionado no existe' });
    throw e;
  }
};

exports.cerrar = async (req, res) => {
  const id = idValido(req.params.id);
  const filas = id ? await Convocatoria.cerrar(id) : [];
  filas.length ? res.json({ ok: true }) : res.status(404).json({ error: 'La convocatoria no existe' });
};

exports.invitar = async (req, res) => {
  const id = idValido(req.params.id);
  const jugadorId = idValido(req.body.jugador_id);
  const c = id && await Convocatoria.obtener(id);
  if (!c) return res.status(404).json({ error: 'La convocatoria no existe' });
  if (!c.abierta) return res.status(409).json({ error: 'La convocatoria está cerrada' });
  const jugador = (await Convocatoria.jugadores()).find((j) => j.id === jugadorId);
  const match = jugador && evaluar(c, jugador); // el puntaje lo calcula el servidor, nunca llega del navegador
  if (!match) return res.status(400).json({ error: 'Ese jugador no cumple los requisitos de la convocatoria' });
  try { await Convocatoria.invitar(id, jugadorId, match.puntaje); res.status(201).json({ ok: true }); }
  catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Ese jugador ya fue invitado' });
    throw e;
  }
};

exports.avanzar = async (req, res) => {
  const id = idValido(req.params.id);
  const nuevo = req.body.estado;
  const nota = String(req.body.nota ?? '').trim() || null;
  if (!id) return res.status(400).json({ error: 'Id inválido' });
  if (!Object.hasOwn(PASOS, nuevo)) return res.status(400).json({ error: 'Estado inválido' });
  if (nota && nota.length > 200) return res.status(400).json({ error: 'La nota admite hasta 200 caracteres' });
  const r = await Convocatoria.avanzar(id, nuevo, nota, (p, c, j) => {
    if (!PASOS[p.estado].includes(nuevo)) return `No se puede pasar de "${p.estado}" a "${nuevo}"`;
    if (nuevo === 'descartado') return null; // descartar siempre se permite
    if (!c.abierta) return 'La convocatoria está cerrada o sin cupos';
    if (!j.disponible || j.equipo_id === c.equipo_id) return 'El jugador ya no está disponible';
    return null;
  });
  r.error ? res.status(r.status).json({ error: r.error }) : res.json({ ok: true });
};
