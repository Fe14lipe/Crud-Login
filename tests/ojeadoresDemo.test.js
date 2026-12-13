const test = require('node:test');
const assert = require('node:assert/strict');
const { generar } = require('../services/ojeadoresDemo');
const clubes = require('../config/clubes');

test('hay 16 clubes y un ojeador ficticio por club', () => {
  const o = generar(clubes);
  assert.equal(clubes.length, 16);
  assert.deepEqual(o.map((x) => x.club), clubes);
});

test('es reproducible con la misma semilla y distinto con otra', () => {
  assert.deepEqual(generar(clubes), generar(clubes));
  assert.notDeepEqual(generar(clubes), generar(clubes, 'otra-semilla'));
});

test('perfiles coherentes: experiencia acorde con la edad, correos example.com únicos, acreditación DEMO', () => {
  const o = generar(clubes);
  for (const x of o) {
    assert.ok(x.experiencia >= 0 && x.experiencia <= x.edad - 22, `${x.nombre}: experiencia incoherente`);
    assert.ok(x.edadMin <= x.edadMax);
    assert.match(x.correo, /@example\.com$/);
    assert.match(x.acreditacion, /^DEMO-OJ-\d{3}$/);
    assert.ok(x.posiciones.every((p) => ['POR', 'DEF', 'MED', 'DEL'].includes(p)));
  }
  assert.equal(new Set(o.map((x) => x.correo)).size, 16);
  assert.equal(new Set(o.map((x) => x.nombre)).size, 16);
});
