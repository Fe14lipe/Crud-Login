const test = require('node:test');
const assert = require('node:assert');
const { cedulaValida } = require('../controllers/cedula');

// Referencia: algoritmo módulo 10 para personas naturales (provincia 01-24, tercer dígito 0-5).
// Solo valida el FORMATO y el dígito verificador: no comprueba identidad ni existencia ante el Registro Civil.
test('acepta una cédula con dígito verificador correcto', () => {
  assert.ok(cedulaValida('1710034065'));
});

test('rechaza formato, provincia, tercer dígito o verificador incorrectos', () => {
  for (const mala of ['1710034066', '171003406', '17100340655', 'abcdefghij', '9910034065', '1790034065', '', null]) {
    assert.ok(!cedulaValida(mala), `debió rechazar ${mala}`);
  }
});
