// CORE: match de talento. Filtra candidatos, puntúa y ordena (sin BD, para poder probarlo).
const POSICIONES = ['POR', 'DFC', 'LD', 'LI', 'MCD', 'MC', 'MCO', 'ED', 'EI', 'DC'];

// Posiciones afines a la que se busca (puntúan al 80 %)
const AFINES = {
  POR: [], DFC: ['LD', 'LI', 'MCD'], LD: ['LI', 'DFC', 'ED'], LI: ['LD', 'DFC', 'EI'], MCD: ['MC', 'DFC'],
  MC: ['MCD', 'MCO'], MCO: ['MC', 'DC', 'ED', 'EI'], ED: ['EI', 'DC', 'MCO'], EI: ['ED', 'DC', 'MCO'], DC: ['ED', 'EI', 'MCO'],
};
const FACTOR_AFIN = 0.8;

const factorPosicion = (buscada, jugador) => (jugador === buscada ? 1 : AFINES[buscada].includes(jugador) ? FACTOR_AFIN : 0);

// Devuelve { puntaje, base, factor } o null si el jugador queda fuera
function evaluar(c, j) {
  if (j.edad == null || [j.ritmo, j.tiro, j.pase].some((v) => v == null)) return null; // sin datos no hay match (no se tratan como cero)
  const factor = factorPosicion(c.posicion, j.posicion);
  if (!j.disponible || j.equipo_id === c.equipo_id || j.edad < c.edad_min || j.edad > c.edad_max || !factor) return null;
  const base = (j.ritmo * c.peso_ritmo + j.tiro * c.peso_tiro + j.pase * c.peso_pase)
    / (c.peso_ritmo + c.peso_tiro + c.peso_pase);
  const redondear = (n) => Math.round(n * 10 + 1e-9) / 10;
  return { puntaje: redondear(base * factor), base: redondear(base), factor };
}

const ranking = (c, jugadores) => jugadores
  .map((j) => ({ ...j, ...evaluar(c, j) }))
  .filter((j) => j.puntaje !== undefined)
  .sort((a, b) => b.puntaje - a.puntaje || a.nombre.localeCompare(b.nombre));

module.exports = { POSICIONES, AFINES, evaluar, ranking };

// Comprobación rápida: node controllers/match.js
if (require.main === module) {
  const assert = require('assert');
  const c = { equipo_id: 2, posicion: 'DC', edad_min: 17, edad_max: 21, peso_ritmo: 3, peso_tiro: 5, peso_pase: 2 };
  const j = (nombre, equipo_id, posicion, edad, ritmo, tiro, pase, disponible = true) =>
    ({ nombre, equipo_id, posicion, edad, ritmo, tiro, pase, disponible });
  const r = ranking(c, [
    j('Dylan', 5, 'MCO', 18, 80, 83, 86), j('Mateo', 1, 'DC', 18, 88, 84, 76),
    j('Johan', 2, 'EI', 19, 92, 78, 81),   // ya es del club
    j('Nicolas', 3, 'MC', 17, 78, 75, 89), // posición no afín
    j('Mayor', 1, 'DC', 22, 90, 90, 90), j('Ocupado', 1, 'DC', 19, 90, 90, 90, false),
  ]);
  assert.deepStrictEqual(r.map((x) => [x.nombre, x.puntaje]), [['Mateo', 83.6], ['Dylan', 66.2]]);
  console.log('match.js OK');
}
