// CONTROLLER: informe del ojeador. Junta la "joven promesa" con el match de las convocatorias.
const Jugador = require('../models/jugadores');
const Convocatoria = require('../models/convocatorias');
const { promesa, PESOS } = require('./promesa');
const { evaluar, AFINES } = require('./match');

const veredicto = (p) => (!p ? 'Jugador consolidado' : p.puntaje >= 88 ? 'Promesa de élite: invitar a prueba'
  : p.puntaje >= 80 ? 'Seguir de cerca' : 'En desarrollo');

exports.informe = async (req, res) => {
  const id = /^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : null;
  const jugadores = await Jugador.listar(req.session.user);
  const j = jugadores.find((x) => x.id === id);
  if (!j) return res.status(404).json({ error: 'El jugador no existe' });

  // Puesto entre las promesas (mismo orden que el inicio)
  const ranking = jugadores.filter((x) => promesa(x))
    .sort((a, b) => promesa(b).puntaje - promesa(a).puntaje || a.edad - b.edad || a.nombre.localeCompare(b.nombre));
  const puesto = ranking.findIndex((x) => x.id === id) + 1;

  // Convocatorias abiertas en las que encaja
  const encajes = [];
  for (const c of await Convocatoria.listar()) {
    const invitado = (await Convocatoria.postulaciones(c.id)).find((p) => p.jugador_id === id);
    const match = c.abierta && evaluar(c, j);
    if (invitado || match) {
      encajes.push({
        id: c.id, equipo: c.equipo, posicion: c.posicion, cierra: c.cierra, edad_min: c.edad_min, edad_max: c.edad_max,
        puntaje: invitado?.puntaje ?? match.puntaje, estado: invitado?.estado ?? null, postulacion_id: invitado?.id ?? null,
      });
    }
  }

  const atributos = [['Ritmo', j.ritmo], ['Tiro', j.tiro], ['Pase', j.pase]];
  const orden = [...atributos].sort((a, b) => b[1] - a[1]);
  const p = promesa(j);
  const { cedula, ...jugador } = j; // la cédula (dato sensible) no sale en el informe
  res.json({
    jugador: { ...jugador, promesa: p }, pesos: PESOS[j.posicion], puesto: puesto || null, total: ranking.length,
    veredicto: veredicto(p), fuerte: orden[0][0], mejorar: orden[2][0], encajes, afines: AFINES[j.posicion],
    siguiente: puesto ? ranking[puesto % ranking.length].id : ranking[0]?.id ?? null,
  });
};
