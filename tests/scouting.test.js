const test = require('node:test');
const assert = require('node:assert/strict');
const { crearMundo } = require('../services/mundo');
const sim = require('../services/simulador');
const scouting = require('../services/scouting');

const temporada = sim.simularTemporada(crearMundo({ semilla: 'demo' }));

test('guardar y recargar entre jornadas (como en la base) no cambia el resultado', () => {
  let m = crearMundo({ semilla: 'demo' });
  while (m.jornadaActual < m.calendario.length) {
    m = JSON.parse(JSON.stringify(m));
    sim.simularJornada(m, m.jornadaActual + 1);
  }
  assert.deepEqual(scouting.jugadores(m), scouting.jugadores(temporada));
  assert.deepEqual(scouting.alertas(m), scouting.alertas(temporada));
});

test('nada de lo que ve el ojeador incluye datos internos ni potencial latente', () => {
  const salida = JSON.stringify([scouting.jugadores(temporada), scouting.detalle(temporada, 3), scouting.alertas(temporada)]);
  assert.doesNotMatch(salida, /"(interno|latente|fatiga|forma|nacimiento|semilla)"/);
});

test('alertas: sin duplicados, con motivo, solo para jugadores con índice', () => {
  const a = scouting.alertas(temporada);
  assert.ok(a.length > 0);
  assert.equal(new Set(a.map((x) => `${x.jugador_id}|${x.tipo}`)).size, a.length);
  assert.ok(a.every((x) => x.motivo && x.indice != null && x.desde_jornada >= 1));
  const destacadas = new Set(a.filter((x) => x.tipo === 'promesa_destacada').map((x) => x.jugador_id));
  assert.ok(a.filter((x) => x.tipo === 'para_observar').every((x) => !destacadas.has(x.jugador_id)));
});

test('sin jornadas jugadas no hay alertas', () => {
  assert.deepEqual(scouting.alertas(crearMundo({ semilla: 'demo' })), []);
});

test('el detalle trae la evolución por jornada y sus goles acumulados cuadran', () => {
  const d = scouting.detalle(temporada, scouting.jugadores(temporada)[0].id);
  assert.equal(d.evolucion.length, temporada.calendario.length);
  assert.equal(d.evolucion.at(-1).goles, d.estadisticas.goles);
  assert.equal(scouting.detalle(temporada, 9999), null);
});
