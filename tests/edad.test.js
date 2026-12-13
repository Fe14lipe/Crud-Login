const test = require('node:test');
const assert = require('node:assert');
const { edadEn } = require('../services/edad');

test('la edad se calcula en la fecha dada, no con la fecha actual', () => {
  assert.strictEqual(edadEn('2011-11-02', '2027-06-30'), 15);
  assert.strictEqual(edadEn('2011-11-02', '2027-11-02'), 16); // el día del cumpleaños ya cuenta
  assert.strictEqual(edadEn('2011-11-02', '2027-11-01'), 15); // la víspera todavía no
});

test('cumpleaños de 29 de febrero en años no bisiestos', () => {
  assert.strictEqual(edadEn('2008-02-29', '2027-02-28'), 18);
  assert.strictEqual(edadEn('2008-02-29', '2027-03-01'), 19);
  assert.strictEqual(edadEn('2008-02-29', '2028-02-29'), 20);
});

test('rechaza fechas inválidas, inexistentes o anteriores al nacimiento', () => {
  assert.throws(() => edadEn('2010-13-01', '2027-01-01'));
  assert.throws(() => edadEn('2010-02-30', '2027-01-01'));
  assert.throws(() => edadEn('no es fecha', '2027-01-01'));
  assert.throws(() => edadEn('2010-01-01', '2009-12-31'));
});
