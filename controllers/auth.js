// CONTROLLER: registro, inicio de sesión, ojeadores verificados y vínculo cuenta-jugador
const Usuario = require('../models/usuarios');
const Auditoria = require('../models/auditoria');
const { hashear, verificar, validarClave } = require('../services/password');
const { crearLimitador } = require('../middleware/limiteIntentos');

const limitador = crearLimitador({ max: 5, ventanaMs: 15 * 60 * 1000 });
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const idValido = (v) => (/^\d{1,9}$/.test(String(v)) ? Number(v) : null);
const regenerar = (req) => new Promise((ok, mal) => req.session.regenerate((e) => (e ? mal(e) : ok())));
let hashFalso; // para gastar el mismo tiempo cuando el correo no existe (evita adivinar qué correos están registrados)

async function iniciarSesion(req, u) {
  await regenerar(req); // id de sesión nuevo: evita fijación de sesión
  req.session.uid = u.id;
  req.session.rol = u.rol;
  if (u.rol === 'admin') req.session.user = u.email; // el panel anterior (rutas /api/streams, etc.) solo lo usa el administrador
}

exports.registro = async (req, res) => {
  const email = String(req.body.email ?? '').trim().toLowerCase();
  const nombre = String(req.body.nombre ?? '').trim();
  const { password, rol } = req.body;
  const club = String(req.body.club ?? '').trim().slice(0, 80);
  if (!EMAIL.test(email) || email.length > 120) return res.status(400).json({ error: 'Correo inválido' });
  if (nombre.length < 2 || nombre.length > 80) return res.status(400).json({ error: 'El nombre debe tener entre 2 y 80 caracteres' });
  if (!['jugador', 'ojeador'].includes(rol)) return res.status(400).json({ error: 'El rol debe ser jugador u ojeador' }); // un admin nunca se crea por aquí
  const errClave = validarClave(password, email);
  if (errClave) return res.status(400).json({ error: errClave });
  try {
    const id = await Usuario.crear({ email, nombre, rol, hash: await hashear(password), club });
    await iniciarSesion(req, { id, rol, email });
    await Auditoria.registrar(req, 'registro', 'usuario', id, { rol });
    res.status(201).json(await Usuario.porId(id));
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Ya existe una cuenta con ese correo' });
    throw e;
  }
};

exports.login = async (req, res) => {
  const email = String(req.body.email ?? '').trim().toLowerCase();
  const clave = String(req.body.password ?? '');
  const llave = `${req.ip}|${email}`;
  if (limitador.bloqueado(llave)) return res.status(429).json({ error: 'Demasiados intentos. Intenta de nuevo en unos minutos' });
  const u = email ? await Usuario.porEmail(email) : null;
  hashFalso ??= await hashear('contraseña-que-nadie-usa');
  const ok = await verificar(clave, u ? u.password_hash : hashFalso);
  if (!u || !ok) {
    limitador.fallo(llave);
    await Auditoria.registrar(req, 'login_fallido', 'usuario', u?.id ?? null, { email });
    return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
  }
  if (u.estado !== 'activo') return res.status(403).json({ error: 'La cuenta está suspendida' });
  limitador.exito(llave);
  await Usuario.registrarLogin(u.id);
  await iniciarSesion(req, u);
  await Auditoria.registrar(req, 'login', 'usuario', u.id);
  res.json(await Usuario.porId(u.id));
};

exports.logout = (req, res) => req.session.destroy(() => res.json({ ok: true }));

exports.yo = async (req, res) => {
  const u = await Usuario.porId(req.session.uid);
  if (!u || u.estado !== 'activo') return req.session.destroy(() => res.status(401).json({ error: 'No autenticado' }));
  res.json(u);
};

// --- Ojeadores: la vinculación con un club NO es oficial hasta que un administrador la verifica ---
exports.ojeadores = async (req, res) => {
  const v = req.query.verificacion;
  if (v && !['sin_verificar', 'verificado', 'rechazado'].includes(v)) return res.status(400).json({ error: 'Filtro inválido' });
  res.json(await Usuario.ojeadores(v));
};

exports.verificarOjeador = async (req, res) => {
  const id = idValido(req.params.id);
  const { decision } = req.body;
  const nota = String(req.body.nota ?? '').trim().slice(0, 200) || null;
  if (!id) return res.status(400).json({ error: 'Id inválido' });
  if (!['verificado', 'rechazado'].includes(decision)) return res.status(400).json({ error: 'La decisión debe ser verificado o rechazado' });
  const r = await Usuario.resolverOjeador(id, decision, req.session.uid, nota);
  if (!r) return res.status(404).json({ error: 'El ojeador no existe' });
  await Auditoria.registrar(req, 'ojeador_' + decision, 'usuario', id, { nota });
  res.json({ ok: true });
};

// --- Vínculo cuenta <-> jugador importado: lo pide el jugador y lo aprueba un administrador ---
exports.pedirVinculo = async (req, res) => {
  const jugadorId = idValido(req.body.jugador_id);
  const mensaje = String(req.body.mensaje ?? '').trim().slice(0, 300) || null;
  if (!jugadorId) return res.status(400).json({ error: 'Selecciona un jugador válido' });
  if ((await Usuario.porId(req.session.uid)).jugador_id) return res.status(409).json({ error: 'Tu cuenta ya está vinculada a un perfil' });
  try {
    const filas = await Usuario.crearSolicitud(req.session.uid, jugadorId, mensaje);
    if (!filas.length) return res.status(409).json({ error: 'Ese perfil no existe o ya tiene una cuenta vinculada' });
    await Auditoria.registrar(req, 'vinculo_solicitado', 'jugador', jugadorId);
    res.status(201).json({ ok: true, id: filas[0].id });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Ya tienes una solicitud pendiente' });
    throw e;
  }
};

exports.misVinculos = async (req, res) => res.json(await Usuario.solicitudesDe(req.session.uid));
exports.vinculos = async (req, res) => res.json(await Usuario.solicitudes(req.query.estado));

exports.resolverVinculo = async (req, res) => {
  const id = idValido(req.params.id);
  const { decision } = req.body;
  if (!id) return res.status(400).json({ error: 'Id inválido' });
  if (!['aprobada', 'rechazada'].includes(decision)) return res.status(400).json({ error: 'La decisión debe ser aprobada o rechazada' });
  const r = await Usuario.resolverSolicitud(id, decision, req.session.uid);
  if (r.error) return res.status(r.status).json({ error: r.error });
  await Auditoria.registrar(req, 'vinculo_' + decision, 'jugador', r.solicitud.jugador_id, { cuenta: r.solicitud.usuario_id });
  res.json({ ok: true });
};

// Datos privados del propio jugador (la cédula completa solo la ve su dueño o un administrador)
exports.misDatos = async (req, res) => res.json(await Usuario.datosPrivadosJugador(idValido(req.params.id)));

exports.auditoria = async (req, res) => res.json(await require('../models/auditoria').recientes(Number(req.query.limite) || 50));

exports._limitador = limitador; // solo para pruebas
exports.duenoDeJugador = (req) => (idValido(req.params.id) ? Usuario.duenoDeJugador(idValido(req.params.id)) : undefined);
