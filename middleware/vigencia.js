// En cada petición con cuenta se comprueba en la base que la sesión siga valiendo: cuenta activa,
// contraseña sin restablecer desde que inició, rol y correo verificado al día.
// ponytail: una consulta por petición autenticada; cachear unos segundos si llega a pesar.
const Usuario = require('../models/usuarios');

module.exports = async (req, res, next) => {
  if (!req.session.uid) return next();
  try {
    const v = await Usuario.vigencia(req.session.uid);
    if (!v || v.estado !== 'activo' || v.sesion_version !== req.session.version) return req.session.regenerate(next);
    req.session.rol = v.rol;
    req.session.correoOk = v.email_verificado;
    next();
  } catch (e) { next(e); }
};
