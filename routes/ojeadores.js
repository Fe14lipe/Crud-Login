// RUTAS del ojeador: perfil y preferencias para cualquier ojeador; el resto exige cuenta VERIFICADA
const express = require('express');
const O = require('../controllers/ojeadores');
const { requiereRol } = require('../middleware/auth');

const router = express.Router();
const w = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const soloOjeador = requiereRol('ojeador');

router.get('/ojeador/perfil', soloOjeador, w(O.perfil));
router.put('/ojeador/preferencias', soloOjeador, w(O.preferencias));

router.get('/ojeador/equipos', soloOjeador, O.requiereVerificado, w(O.equipos));
router.get('/ojeador/jugadores', soloOjeador, O.requiereVerificado, w(O.buscar));
router.get('/ojeador/jugadores/:id', soloOjeador, O.requiereVerificado, w(O.jugador));
router.get('/ojeador/seguimiento', soloOjeador, O.requiereVerificado, w(O.seguimiento));
router.post('/ojeador/seguimiento/:id', soloOjeador, O.requiereVerificado, w(O.seguir));
router.delete('/ojeador/seguimiento/:id', soloOjeador, O.requiereVerificado, w(O.dejar));

module.exports = router;
