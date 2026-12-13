// Genera un MUNDO ficticio y reproducible: equipos, jugadores con atributos internos y potencial latente oculto, y calendario.
// Todo es inventado: los nombres son combinaciones al azar y cualquier parecido con personas reales es casual.
const { crearRng } = require('./rng');
const { media, PESOS_MEDIA, atributosDe } = require('./atributos');
const { generar, sumarDias } = require('./calendario');
const { nuevaEstadistica } = require('./simulador');
const liga = require('../config/liga');

const NOMBRES = ['Edison', 'Joel', 'Bryan', 'Kevin', 'Dylan', 'Marlon', 'Anthony', 'Luis', 'Diego', 'Carlos', 'Fabián', 'Henry', 'Jorge', 'Pedro', 'Iván', 'Wilmer', 'Santiago', 'Alex', 'Mateo', 'Nicolás', 'Jhon', 'Cristian', 'Esteban', 'Darwin', 'Byron', 'Washington', 'Patricio', 'Andrés'];
const APELLIDOS = ['Guamán', 'Cevallos', 'Tapia', 'Loor', 'Castro', 'Vera', 'Mora', 'Pinto', 'Soria', 'Yánez', 'Ruiz', 'Salazar', 'Ante', 'Lema', 'Cobo', 'Páez', 'Rea', 'Cuji', 'Paz', 'Quishpe', 'Chiluisa', 'Tipán', 'Pillajo', 'Toapanta', 'Almeida', 'Villacís', 'Naranjo', 'Proaño'];
const CLUBES = ['Los Galácticos', 'Real Barrio', 'Atlético Quebrada', 'Deportivo Loma', 'Unión del Valle', 'Sporting Cantera', 'Juventud Norte', 'Estrella Roja'];
// 20 jugadores: 2 porteros, 7 defensas, 6 medios, 5 delanteros
const PLANTILLA = ['POR', 'POR', 'DFC', 'DFC', 'DFC', 'LD', 'LD', 'LI', 'LI', 'MCD', 'MCD', 'MC', 'MC', 'MCO', 'MCO', 'ED', 'EI', 'DC', 'DC', 'DC'];

const acotar = (n, a, b) => Math.min(b, Math.max(a, n));

function crearMundo({ semilla = 'demo', equipos = 8, fechaInicio = '2026-09-05', idaVuelta = true, diasEntreJornadas = 7 } = {}) {
  if (!Number.isInteger(equipos) || equipos < 2 || equipos > CLUBES.length) throw new Error(`Equipos: entre 2 y ${CLUBES.length}`);
  const rng = crearRng(`${semilla}|mundo`);
  const eq = CLUBES.slice(0, equipos).map((nombre, i) => ({ id: i + 1, nombre, nivel: rng.entre(48, 64) }));
  const jugadores = [];
  const usados = new Set();
  for (const e of eq) {
    for (const posicion of PLANTILLA) {
      const edad = rng.entero(15, 23);
      let nombre; do { nombre = `${rng.elegir(NOMBRES)} ${rng.elegir(APELLIDOS)}`; } while (usados.has(nombre)); usados.add(nombre);
      const base = e.nivel + rng.normal() * 5 + (edad - 19) * 1.2;
      const pesos = PESOS_MEDIA[posicion];
      const atributos = Object.fromEntries(atributosDe(posicion).map((k) => [k, Math.round(acotar(base + (pesos[k] - 1 / 6) * 70 + rng.normal() * 6, 20, 95))]));
      const m = media(posicion, atributos);
      // Potencial latente OCULTO: techo de desarrollo del simulador. Más margen cuanto más joven. No es una predicción sobre nadie.
      const latente = Math.min(99, m + rng.entre(0, 26) * Math.max(0, (24 - edad) / 9));
      jugadores.push({
        id: jugadores.length + 1, nombre, posicion, equipo_id: e.id, ficticio: true,
        nacimiento: sumarDias(fechaInicio, -Math.floor(edad * 365.25 + rng.entero(0, 364))),
        interno: { atributos, latente, forma: 50, fatiga: 0, lesion: 0, sancion: 0, amarillas_acum: 0 },
      });
    }
  }
  return {
    version: 1, liga: { nombre: liga.nombre, ficticia: true }, semilla: String(semilla), fechaInicio, idaVuelta,
    equipos: eq.map(({ id, nombre }) => ({ id, nombre })), jugadores,
    calendario: generar(eq.map((e) => e.id), { idaVuelta, fechaInicio, diasEntreJornadas }),
    jornadaActual: 0, estadisticas: Object.fromEntries(jugadores.map((j) => [j.id, nuevaEstadistica()])),
    jornadasJugadas: {}, partidos: [], historial: [],
  };
}

module.exports = { crearMundo };
