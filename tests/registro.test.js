const test = require('node:test');
const assert = require('node:assert');
const V = require('../services/validaciones');
const { validarClave } = require('../services/password');

const base = { email: ' Ana.Ruiz+liga@sub.example.com ', password: 'una frase larga 2026', confirmacion: 'una frase larga 2026', nombres: ' María  José ', apellidos: "O'Brien-Peña", terminos: true };
const ojeador = { ...base, rol: 'ojeador', fecha_nacimiento: '1990-05-10', experiencia: '4', cargo: 'Ojeador', zona: 'Quito', posiciones: ['DEL'], edad_min: '15', edad_max: '21' };
const malos = (d) => Object.keys(V.registro(d).campos);

test('registro válido: normaliza nombres y correo sin tocar la contraseña', () => {
  const { datos, campos } = V.registro(ojeador);
  assert.deepStrictEqual(campos, {});
  assert.strictEqual(datos.nombres, 'María José');
  assert.strictEqual(datos.email, 'ana.ruiz+liga@sub.example.com');
  assert.strictEqual(datos.password, base.password);
});

test('registro: campos inválidos se señalan uno por uno', () => {
  assert.deepStrictEqual(malos({ ...ojeador, nombres: 'Ana3', apellidos: 'Ruiz\n' }), ['nombres', 'apellidos']);
  assert.deepStrictEqual(malos({ ...ojeador, email: 'sin-arroba' }), ['email']);
  assert.deepStrictEqual(malos({ ...ojeador, confirmacion: 'otra' }), ['confirmacion']);
  assert.deepStrictEqual(malos({ ...ojeador, terminos: 'true' }), ['terminos']);
  assert.ok(malos({ ...ojeador, fecha_nacimiento: '2999-01-01' }).includes('fecha_nacimiento'));
  assert.deepStrictEqual(malos({ ...ojeador, experiencia: '30' }), ['experiencia']);
  assert.deepStrictEqual(malos({ ...ojeador, posiciones: ['XXX'], edad_min: '30' }), ['posiciones', 'edad_min']);
  assert.deepStrictEqual(malos({ ...ojeador, acreditacion: '123' }), ['entidad_emisora']);
});

test('solo los ojeadores crean cuenta: ni futbolistas ni administradores', () => {
  assert.deepStrictEqual(malos({ ...ojeador, rol: 'jugador' }), ['rol']);
  assert.deepStrictEqual(malos({ ...ojeador, rol: 'admin' }), ['rol']);
});

test('contraseña: mínimo 12, admite 64 o más', () => {
  assert.ok(validarClave('once-chars.'));
  assert.strictEqual(validarClave('doce caracte'), null);
  assert.strictEqual(validarClave('a'.repeat(64)), null);
});
