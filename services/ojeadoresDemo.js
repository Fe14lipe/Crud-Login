// Genera ojeadores FICTICIOS (uno por club) de forma reproducible: misma semilla = mismos perfiles.
// No son empleados, representantes ni personas avaladas por ningún club. Cualquier parecido con personas reales es casual.
const { crearRng } = require('./rng');
const liga = require('../config/liga');

const SEMILLA = 'ojeadores-demo-v1';
const ETIQUETA = 'Ojeador ficticio — cuenta de demostración';
const NOMBRES = ['Iván', 'Marcelo', 'Rodrigo', 'Fernando', 'Gustavo', 'Héctor', 'Patricio', 'Ricardo', 'Mauricio', 'Esteban', 'Sergio', 'Alejandro', 'Néstor', 'Raúl', 'Orlando', 'Édgar', 'Lorena', 'Verónica', 'Paola', 'Gabriela'];
const APELLIDOS = ['Esparra', 'Montalvo', 'Villagómez', 'Cárdenas', 'Altamirano', 'Benavides', 'Quiroz', 'Zambrano', 'Espinel', 'Arévalo', 'Bolaños', 'Carrión', 'Guerrón', 'Meneses', 'Samaniego', 'Terán', 'Valarezo', 'Yépez', 'Paredes', 'Almeida'];
const CARGOS = ['Ojeador de captación', 'Coordinador de scouting', 'Analista de talento juvenil', 'Ojeador regional', 'Responsable de cantera', 'Ojeador de divisiones menores'];
// Intereses: grupos de posición (POR, DEF, MED, DEL) y rangos de edad
const INTERESES = [
  { posiciones: ['DEL'], etiqueta: 'delanteros y extremos', rango: [15, 21] },
  { posiciones: ['DEL'], etiqueta: 'delanteros', rango: [15, 18] },
  { posiciones: ['MED'], etiqueta: 'mediocampistas', rango: [16, 20] },
  { posiciones: ['MED', 'DEL'], etiqueta: 'mediocampistas ofensivos y delanteros', rango: [16, 21] },
  { posiciones: ['DEF'], etiqueta: 'defensas centrales y laterales', rango: [15, 20] },
  { posiciones: ['DEF', 'MED'], etiqueta: 'defensas y volantes', rango: [16, 21] },
  { posiciones: ['POR'], etiqueta: 'arqueros', rango: [15, 20] },
];

const sinTildes = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

function generar(clubes, semilla = SEMILLA) {
  const rng = crearRng(semilla);
  const usados = new Set(), correos = new Set();
  return clubes.map((club, i) => {
    let nombre, apellido;
    do { nombre = rng.elegir(NOMBRES); apellido = rng.elegir(APELLIDOS); } while (usados.has(`${nombre} ${apellido}`));
    usados.add(`${nombre} ${apellido}`);
    const edad = rng.entero(29, 58);
    const experiencia = rng.entero(2, edad - 22);            // coherente con la edad: se empieza a trabajar a los 22 como pronto
    const interes = rng.elegir(INTERESES);
    let correo = `${sinTildes(nombre)}.${sinTildes(apellido)}@example.com`;
    if (correos.has(correo)) correo = `${sinTildes(nombre)}.${sinTildes(apellido)}${i + 1}@example.com`;
    correos.add(correo);
    const cargo = rng.elegir(CARGOS);
    return {
      club, nombre: `${nombre} ${apellido}`, edad, experiencia, cargo, correo,
      descripcion: `${ETIQUETA}. ${cargo} de demostración asignado al club «${club}» solo para esta simulación; no representa a ningún club real.`,
      posiciones: interes.posiciones, interes: interes.etiqueta, edadMin: interes.rango[0], edadMax: interes.rango[1],
      zona: liga.nombre, acreditacion: `DEMO-OJ-${String(i + 1).padStart(3, '0')}`,
    };
  });
}

module.exports = { generar, ETIQUETA, SEMILLA };
