// ALGORITMO "joven promesa" (sin BD, para poder probarlo)
// puntaje = media ponderada según la posición + bono por juventud (máximo 99). Solo hasta 21 años.
const EDAD_MAX = 21;
const BONO_POR_ANIO = 1.5; // por cada año por debajo de 22

// Cuánto importa cada atributo según la posición: [ritmo, tiro, pase], suman 10
const PESOS = {
  POR: [4, 1, 5], DFC: [5, 1, 4], LD: [5, 1, 4], LI: [5, 1, 4], MCD: [3, 2, 5],
  MC: [2, 3, 5], MCO: [2, 4, 4], ED: [5, 3, 2], EI: [5, 3, 2], DC: [3, 5, 2],
};

const redondear = (n) => Math.round(n * 10 + 1e-9) / 10;

// Devuelve { puntaje, base, bono } o null si ya no es "joven"
function promesa(j) {
  // sin edad, sin atributos o con posición general (importados de la liga) no hay evaluación: "sin evaluar", nunca ceros
  if (j.edad == null || j.edad > EDAD_MAX || !PESOS[j.posicion] || [j.ritmo, j.tiro, j.pase].some((v) => v == null)) return null;
  const [r, t, p] = PESOS[j.posicion];
  const base = redondear((j.ritmo * r + j.tiro * t + j.pase * p) / 10);
  const bono = (EDAD_MAX + 1 - j.edad) * BONO_POR_ANIO;
  return { puntaje: Math.min(99, redondear(base + bono)), base, bono };
}

module.exports = { promesa, PESOS };

// Comprobación rápida: node controllers/promesa.js
if (require.main === module) {
  const assert = require('assert');
  const j = (posicion, edad, ritmo, tiro, pase) => ({ posicion, edad, ritmo, tiro, pase });
  assert.deepStrictEqual(promesa(j('DC', 18, 88, 84, 76)), { puntaje: 89.6, base: 83.6, bono: 6 });
  assert.deepStrictEqual(promesa(j('MC', 17, 78, 75, 89)), { puntaje: 90.1, base: 82.6, bono: 7.5 });
  assert.strictEqual(promesa(j('DC', 22, 99, 99, 99)), null, 'mayor de 21 no es promesa');
  assert.strictEqual(promesa(j('DC', 14, 99, 99, 99)).puntaje, 99, 'tope 99');
  console.log('promesa.js OK');
}
