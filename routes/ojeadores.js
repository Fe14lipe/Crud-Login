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

// Escenario SIMULADO (jugadores ficticios): separado de la liga real
const S = require('../controllers/simulacion');
router.get('/ojeador/simulacion', soloOjeador, O.requiereVerificado, w(S.estado));
router.post('/ojeador/simulacion/avanzar', soloOjeador, O.requiereVerificado, w(S.avanzar));
router.get('/ojeador/simulacion/jugadores/:id', soloOjeador, O.requiereVerificado, w(S.detalle));
router.post('/ojeador/simulacion/seguimiento/:id', soloOjeador, O.requiereVerificado, w(S.seguir));
router.delete('/ojeador/simulacion/seguimiento/:id', soloOjeador, O.requiereVerificado, w(S.dejar));

module.exports = router;
