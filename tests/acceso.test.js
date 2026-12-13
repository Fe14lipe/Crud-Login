const test = require('node:test');
const assert = require('node:assert');
const express = require('express');

// Monta solo las rutas de páginas con una sesión simulada (sin base de datos)
async function pedir(ruta, sesion = {}) {
  const app = express();
  app.use((req, res, next) => { req.session = sesion; next(); });
  app.use(require('../routes/paginas'));
  const srv = app.listen(0);
  try {
    const r = await fetch(`http://127.0.0.1:${srv.address().port}${ruta}`, { redirect: 'manual' });
    return { estado: r.status, destino: r.headers.get('location'), html: await r.text() };
  } finally { srv.close(); }
}

test('sin sesión: / ofrece el torneo público y el ingreso de ojeador, sin contraseñas ni administración visible', async () => {
  const r = await pedir('/');
  assert.strictEqual(r.estado, 200);
  assert.ok(r.html.includes('href="/torneo"') && r.html.includes('href="/ojeador/acceso"'));
  assert.ok(!/password|futbolista/i.test(r.html));
  assert.ok(!/href="\/admin/.test(r.html)); // solo el atajo de cuatro clics
  assert.strictEqual((await pedir('/torneo')).estado, 200);
  for (const vieja of ['/futbolista', '/futbolista/registro', '/futbolista/acceso']) assert.strictEqual((await pedir(vieja)).destino, '/torneo');
});

test('cada panel solo abre para su rol', async () => {
  const sesiones = { ojeador: { uid: 2, rol: 'ojeador' }, admin: { user: 'admin' } };
  const paneles = { ojeador: '/ojeador', admin: '/admin' };
  for (const [rol, sesion] of Object.entries(sesiones)) {
    assert.strictEqual((await pedir('/', sesion)).destino, paneles[rol]);
    for (const [dueno, ruta] of Object.entries(paneles)) {
      assert.strictEqual((await pedir(ruta, sesion)).estado, dueno === rol ? 200 : 302, `${rol} en ${ruta}`);
    }
  }
  assert.strictEqual((await pedir('/', { uid: 1, rol: 'jugador' })).estado, 200); // cuentas antiguas de futbolista: ven la bienvenida
  for (const ruta of ['/admin', '/admin/gestion', '/admin/cuentas']) assert.strictEqual((await pedir(ruta, sesiones.ojeador)).estado, 302);
  assert.strictEqual((await pedir('/admin/gestion')).destino, '/admin/login');
});
