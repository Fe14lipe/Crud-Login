const test = require('node:test');
const assert = require('node:assert');
const { hashear, verificar, validarClave } = require('../services/password');
const { crearLimitador } = require('../middleware/limiteIntentos');
const { requiereRol, requiereSesion, soloPropietario } = require('../middleware/auth');
const { verificarOrigen } = require('../middleware/origen');

// Respuesta falsa para probar middleware sin servidor
const res = () => { const r = { codigo: null, cuerpo: null, status(c) { r.codigo = c; return r; }, json(b) { r.cuerpo = b; return r; } }; return r; };
const ejecutar = async (mw, req) => { const r = res(); let paso = false; await mw(req, r, () => { paso = true; }); return { r, paso }; };

test('contraseñas: scrypt con sal propia, sin guardar la clave', async () => {
  const a = await hashear('Clave-De-Prueba-1'), b = await hashear('Clave-De-Prueba-1');
  assert.notStrictEqual(a, b, 'sal distinta en cada hash');
  assert.ok(a.startsWith('scrypt$') && !a.includes('Clave-De-Prueba-1'));
  assert.ok(await verificar('Clave-De-Prueba-1', a));
  assert.ok(!(await verificar('otra-clave-cualquiera', a)));
  assert.ok(!(await verificar('x', 'formato-roto')));
});

test('política de contraseñas', () => {
  assert.ok(validarClave('corta'));
  assert.ok(validarClave('a'.repeat(129)));
  assert.ok(validarClave('juan@correo.com', 'JUAN@correo.com'));
  assert.strictEqual(validarClave('una-clave-larga-1', 'juan@correo.com'), null);
});

test('limitador: bloquea tras 5 fallos y se libera con el tiempo o con un acceso correcto', () => {
  let t = 0;
  const l = crearLimitador({ max: 5, ventanaMs: 1000, ahora: () => t });
  for (let i = 0; i < 4; i++) l.fallo('a');
  assert.ok(!l.bloqueado('a'));
  l.fallo('a');
  assert.ok(l.bloqueado('a'));
  assert.ok(!l.bloqueado('b'), 'otra clave no se ve afectada');
  t = 1001;
  assert.ok(!l.bloqueado('a'), 'pasada la ventana se libera');
  for (let i = 0; i < 5; i++) l.fallo('c');
  l.exito('c');
  assert.ok(!l.bloqueado('c'));
});

test('roles: sin sesión 401, rol incorrecto 403, rol correcto pasa', async () => {
  const solo = requiereRol('admin');
  assert.strictEqual((await ejecutar(solo, { session: {} })).r.codigo, 401);
  assert.strictEqual((await ejecutar(solo, { session: { uid: 2, rol: 'jugador' } })).r.codigo, 403);
  assert.strictEqual((await ejecutar(solo, { session: { uid: 2, rol: 'ojeador' } })).r.codigo, 403);
  assert.ok((await ejecutar(solo, { session: { uid: 1, rol: 'admin' } })).paso);
  assert.ok((await ejecutar(requiereRol('jugador', 'ojeador'), { session: { uid: 3, rol: 'ojeador' } })).paso);
  assert.strictEqual((await ejecutar(requiereSesion, { session: {} })).r.codigo, 401);
});

test('propiedad: solo el dueño o un admin; cambiar el id en la URL no abre datos ajenos', async () => {
  const duenos = { 10: 7, 11: -1 }; // jugador 10 es de la cuenta 7; el 11 no tiene cuenta
  const guardia = soloPropietario((req) => duenos[req.params.id]);
  const como = (uid, rol, id) => ejecutar(guardia, { session: { uid, rol }, params: { id } });
  assert.ok((await como(7, 'jugador', '10')).paso, 'el dueño entra');
  const ajeno = await como(8, 'jugador', '10');
  assert.ok(!ajeno.paso && ajeno.r.codigo === 404, 'otro jugador recibe 404, no 403');
  assert.ok(!(await como(9, 'ojeador', '10')).paso, 'un ojeador tampoco');
  assert.ok((await como(1, 'admin', '10')).paso, 'el admin entra');
  assert.ok(!(await como(7, 'jugador', '11')).paso, 'un perfil sin cuenta solo lo ve el admin');
  assert.strictEqual((await como(7, 'jugador', '999')).r.codigo, 404, 'recurso inexistente');
  assert.strictEqual((await ejecutar(guardia, { session: {}, params: { id: '10' } })).r.codigo, 401);
});

test('CSRF: se rechaza un POST de otro origen y se permite el del mismo sitio', async () => {
  const req = (metodo, origin, host = 'peloteros.app') => ({ method: metodo, get: (h) => ({ origin, host }[h.toLowerCase()]) });
  assert.strictEqual((await ejecutar(verificarOrigen, req('POST', 'https://malo.com'))).r.codigo, 403);
  assert.strictEqual((await ejecutar(verificarOrigen, req('POST', 'basura'))).r.codigo, 403);
  assert.ok((await ejecutar(verificarOrigen, req('POST', 'https://peloteros.app'))).paso);
  assert.ok((await ejecutar(verificarOrigen, req('GET', 'https://malo.com'))).paso, 'GET no modifica datos');
  assert.ok((await ejecutar(verificarOrigen, req('POST', undefined))).paso, 'sin Origin (herramientas) pasa');
});
