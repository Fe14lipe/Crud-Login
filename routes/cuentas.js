// RUTAS: autenticación, ojeadores verificados, vínculos y auditoría (cada ruta declara quién puede usarla)
const express = require('express');
const A = require('../controllers/auth');
const { requiereSesion, requiereRol, soloPropietario } = require('../middleware/auth');

const router = express.Router();
// Express 4 no captura errores async: se pasan al manejador central
const w = (fn) => (req, res, next) => fn(req, res, next).catch(next);

router.post('/auth/registro', w(A.registro));
router.post('/auth/login', w(A.login));
router.post('/auth/logout', A.logout);
router.get('/auth/me', requiereSesion, w(A.yo));

router.post('/vinculos', requiereRol('jugador'), w(A.pedirVinculo));
router.get('/vinculos/mias', requiereRol('jugador'), w(A.misVinculos));
router.get('/jugadores/:id/mis-datos', soloPropietario(A.duenoDeJugador), w(A.misDatos));

router.get('/admin/ojeadores', requiereRol('admin'), w(A.ojeadores));
router.post('/admin/ojeadores/:id/verificar', requiereRol('admin'), w(A.verificarOjeador));
router.get('/admin/vinculos', requiereRol('admin'), w(A.vinculos));
router.post('/admin/vinculos/:id/resolver', requiereRol('admin'), w(A.resolverVinculo));
router.get('/admin/auditoria', requiereRol('admin'), w(A.auditoria));

module.exports = router;
