// Crea cuentas de DEMOSTRACIÓN (admin y ojeadores en distintos estados) con datos ficticios. Uso: npm run seed:demo
// La contraseña sale de DEMO_PASSWORD; si no existe se genera una al azar y se imprime UNA vez. Nunca se guarda en el repositorio.
// No toca perfiles importados: el jugador de demostración se vincula al primer perfil de demostración sin cuenta.
try { process.loadEnvFile(); } catch { /* sin .env */ }
if (process.env.NODE_ENV === 'production' && !process.env.DEMO_PASSWORD) { console.error('En producción define DEMO_PASSWORD o no cargues cuentas de demostración'); process.exit(1); }
const crypto = require('crypto');
const db = require('../models/db');
const Usuario = require('../models/usuarios');
const { hashear } = require('../services/password');

(async () => {
  const clave = process.env.DEMO_PASSWORD || crypto.randomBytes(9).toString('base64url');
  const hash = await hashear(clave);
  // Una cuenta por estado, para probar a mano
  const cuentas = [
    { email: 'admin@peloteros.demo', nombre: 'Administrador Demo', rol: 'admin' },
    { email: 'ojeador@peloteros.demo', nombre: 'Ojeador Demo', rol: 'ojeador', club: 'Club de demostración (sin verificar)' },
    { email: 'ojeador-rechazado@peloteros.demo', nombre: 'Ojeador Rechazado Demo', rol: 'ojeador', estadoVerificacion: 'rechazado' },
    { email: 'ojeador-suspendido@peloteros.demo', nombre: 'Ojeador Suspendido Demo', rol: 'ojeador', estadoVerificacion: 'suspendido' },
    { email: 'correo-pendiente@peloteros.demo', nombre: 'Correo Pendiente Demo', rol: 'ojeador', sinVerificar: true },
  ];
  for (const c of cuentas) {
    if (await Usuario.porEmail(c.email)) { console.log(`= ${c.email} (ya existe, no se modifica)`); continue; }
    const id = await Usuario.crear({ ...c, hash, emailVerificado: !c.sinVerificar });
    if (c.estadoVerificacion) await Usuario.resolverOjeador(id, c.estadoVerificacion, null, 'Estado de demostración');
    console.log(`+ ${c.email} (${c.rol})`);
  }
  console.log(process.env.DEMO_PASSWORD ? 'Contraseña: la de DEMO_PASSWORD' : `Contraseña de demostración (anótala, no se vuelve a mostrar): ${clave}`);
})().catch((e) => { console.error('Error:', e.message); process.exitCode = 1; }).finally(() => db.end());
