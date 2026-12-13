// Defensa CSRF sin tokens: la cookie es SameSite=Lax y, además, las peticiones que modifican datos
// deben venir del mismo origen (cabecera Origin igual al Host). Sin cabecera Origin (curl, pruebas) se permite:
// el riesgo CSRF solo existe en navegadores, que siempre la envían en peticiones POST entre sitios.
const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);

function verificarOrigen(req, res, next) {
  if (METODOS_SEGUROS.has(req.method)) return next();
  const origen = req.get('origin');
  if (!origen) return next();
  let host;
  try { host = new URL(origen).host; } catch { return res.status(403).json({ error: 'Origen no permitido' }); }
  if (host !== req.get('host')) return res.status(403).json({ error: 'Origen no permitido' });
  next();
}

module.exports = { verificarOrigen };
