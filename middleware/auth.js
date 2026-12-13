// Autenticación y autorización: por ROL y por PROPIEDAD del recurso. Se ejecuta siempre en el servidor.
const ROLES = ['jugador', 'ojeador', 'admin'];

const usuarioActual = (req) => (req.session?.uid ? { id: req.session.uid, rol: req.session.rol } : null);

// 401 si no hay sesión de cuenta
function requiereSesion(req, res, next) {
  if (usuarioActual(req)) return next();
  res.status(401).json({ error: 'No autenticado' });
}

// 403 si el rol no está permitido
const requiereRol = (...permitidos) => (req, res, next) => {
  const u = usuarioActual(req);
  if (!u) return res.status(401).json({ error: 'No autenticado' });
  if (!permitidos.includes(u.rol)) return res.status(403).json({ error: 'No tienes permiso para esta acción' });
  next();
};

// Propiedad: `cargarDueno(req)` devuelve el id de usuario dueño del recurso (o null si no existe).
// Pasa el dueño o un administrador. Un recurso ajeno responde 404 para no revelar que existe.
const soloPropietario = (cargarDueno) => async (req, res, next) => {
  try {
    const u = usuarioActual(req);
    if (!u) return res.status(401).json({ error: 'No autenticado' });
    const dueno = await cargarDueno(req);
    if (dueno === undefined || dueno === null) return res.status(404).json({ error: 'No existe' });
    if (u.rol === 'admin' || dueno === u.id) return next();
    res.status(404).json({ error: 'No existe' });
  } catch (e) { next(e); }
};

module.exports = { ROLES, usuarioActual, requiereSesion, requiereRol, soloPropietario };
