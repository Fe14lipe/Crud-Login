// Jugadores FICTICIOS para probar y demostrar el motor de talento. Ninguno es una persona real.
const FECHA = '2027-06-30';
const MINUTOS_EQUIPO = 1800; // 20 partidos de 90'

const j = (id, nombre, posicion, nacimiento, minutos, goles, asistencias, amarillas, rojas, atributos = null) => ({
  id, nombre, posicion, nacimiento, minutos, titularidades: Math.round(minutos / 90), goles, asistencias, amarillas, rojas,
  minutos_equipo: MINUTOS_EQUIPO, atributos,
});

const JUGADORES = [
  // Delanteros (grupo DEL)
  j(1, 'Edison Guamán', 'DC', '2011-11-02', 1350, 14, 5, 2, 0, { ritmo: 82, tiro: 85, pase: 70 }),  // 15 años
  j(2, 'Joel Cevallos', 'DC', '2006-02-10', 1620, 16, 4, 3, 0, { ritmo: 80, tiro: 84, pase: 72 }),  // 21 años
  j(3, 'Bryan Tapia', 'EI', '2008-03-15', 1200, 8, 7, 1, 0, { ritmo: 85, tiro: 74, pase: 78 }),
  j(4, 'Dylan Castro', 'ED', '2004-01-20', 1500, 12, 6, 4, 1, { ritmo: 79, tiro: 80, pase: 75 }),    // 23 años
  j(5, 'Kevin Loor', 'DC', '2009-09-09', 40, 2, 0, 0, 0, { ritmo: 70, tiro: 72, pase: 60 }),        // 40 minutos, 2 goles
  j(6, 'Marlon Vera', 'DC', '2009-05-01', 900, 6, 2, 1, 0, { ritmo: 75, tiro: 77, pase: 66 }),
  // Mediocampistas (grupo MED)
  j(7, 'Nicolás Paz', 'MC', '2010-04-12', 1500, 3, 9, 2, 0, { ritmo: 74, tiro: 70, pase: 86 }),
  j(8, 'Anthony Mora', 'MCO', '2007-02-11', 1300, 7, 10, 1, 0, { ritmo: 76, tiro: 80, pase: 84 }),
  j(9, 'Luis Pinto', 'MCD', '2005-07-08', 1700, 1, 2, 6, 1, { ritmo: 68, tiro: 60, pase: 78 }),
  j(10, 'Diego Soria', 'MC', '2008-08-30', 1100, 2, 5, 3, 0, { ritmo: 72, tiro: 68, pase: 79 }),
  j(11, 'Carlos Yánez', 'MC', '2006-06-29', 1400, 4, 4, 2, 0, { ritmo: 73, tiro: 71, pase: 77 }),
  j(12, 'Fabián Ruiz', 'MCD', '2011-01-05', 800, 0, 3, 1, 0, { ritmo: 70, tiro: 55, pase: 76 }),
  // Defensas (grupo DEF)
  j(13, 'Henry Salazar', 'DFC', '2008-10-10', 1700, 1, 1, 2, 0, { ritmo: 82, tiro: 50, pase: 74 }),
  j(14, 'Jorge Ante', 'DFC', '2003-03-03', 1650, 0, 1, 5, 0, { ritmo: 70, tiro: 48, pase: 68 }),
  j(15, 'Pedro Lema', 'LD', '2007-12-12', 1500, 1, 3, 3, 0, { ritmo: 80, tiro: 55, pase: 70 }),
  j(16, 'Iván Cobo', 'LI', '2005-05-05', 1400, 0, 2, 4, 1, { ritmo: 74, tiro: 50, pase: 66 }),
  j(17, 'Wilmer Páez', 'DFC', '2009-02-02', 1000, 0, 0, 1, 0, { ritmo: 72, tiro: 45, pase: 70 }),
  j(18, 'Santiago Rea', 'LD', '2010-06-01', 900, 0, 1, 0, 0, { ritmo: 78, tiro: 52, pase: 69 }),
  // Casos especiales
  j(19, 'Alex Cuji', 'POR', '2009-01-15', 1800, 0, 0, 0, 0, null),                                  // portero
  { id: 20, nombre: 'Sin Datos', posicion: 'DC', nacimiento: '2009-03-03', minutos: 600, titularidades: 7, goles: null, asistencias: null,
    amarillas: null, rojas: null, minutos_equipo: MINUTOS_EQUIPO, atributos: null },                  // datos incompletos
];

module.exports = { FECHA, JUGADORES };
