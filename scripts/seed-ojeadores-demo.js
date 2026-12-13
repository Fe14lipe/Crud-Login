// Crea el catálogo de clubes y 16 ojeadores FICTICIOS (uno por club). Reproducible e idempotente: no duplica ni pisa cuentas existentes.
// Uso: npm run seed:ojeadores     (la contraseña sale de DEMO_PASSWORD; en desarrollo, si no existe, se usa la de demostración)
try { process.loadEnvFile(); } catch { /* sin .env */ }
const db = require('../models/db');
const clubes = require('../config/clubes');
const { generar, ETIQUETA } = require('../services/ojeadoresDemo');
const { hashear } = require('../services/password');

const CLAVE_DESARROLLO = 'Demo-Peloteros-2026'; // solo para cuentas FICTICIAS en desarrollo; se rechaza en producción
(async () => {
  if (process.env.NODE_ENV === 'production' && !process.env.DEMO_PASSWORD) throw new Error('En producción define DEMO_PASSWORD o no cargues cuentas de demostración');
  const clave = process.env.DEMO_PASSWORD || CLAVE_DESARROLLO;
  const hash = await hashear(clave);

  for (const nombre of clubes) await db.query('INSERT INTO clubes (nombre) VALUES ($1) ON CONFLICT (nombre) DO NOTHING', [nombre]);
  const ids = new Map((await db.query('SELECT id, nombre FROM clubes')).rows.map((c) => [c.nombre, c.id]));

  let creados = 0;
  for (const o of generar(clubes)) {
    const c = await db.connect();
    try {
      await c.query('BEGIN');
      const { rows: [u] } = await c.query(
        `INSERT INTO usuarios (email, nombre, rol, password_hash) VALUES ($1,$2,'ojeador',$3) ON CONFLICT DO NOTHING RETURNING id`, [o.correo, o.nombre, hash]);
      if (!u) { await c.query('ROLLBACK'); console.log(`= ${o.correo} (ya existe, no se modifica)`); continue; }
      await c.query(
        `INSERT INTO perfiles_ojeador (usuario_id, club, club_id, edad, experiencia_anios, cargo, descripcion, posiciones, interes_edad_min, interes_edad_max,
           zona, es_demo, acreditacion, verificacion, verificado_en, nota_verificacion)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,$12,'verificado',now(),$13)`,
        [u.id, o.club, ids.get(o.club), o.edad, o.experiencia, o.cargo, o.descripcion, o.posiciones, o.edadMin, o.edadMax, o.zona, o.acreditacion,
          'Aprobación de demostración: no equivale a una verificación profesional real']);
      await c.query('COMMIT');
      creados++;
      console.log(`+ ${o.correo}  ${o.nombre}, ${o.edad} años, ${o.experiencia} de experiencia · ${o.club} · busca ${o.interes} de ${o.edadMin} a ${o.edadMax} · ${o.acreditacion}`);
    } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
  }
  console.log(`\n${ETIQUETA}. Clubes: ${clubes.length}. Cuentas nuevas: ${creados}.`);
  console.log(process.env.DEMO_PASSWORD ? 'Contraseña: la de DEMO_PASSWORD' : `Contraseña de desarrollo de las cuentas ficticias: ${CLAVE_DESARROLLO}`);
})().catch((e) => { console.error('Error:', e.message); process.exitCode = 1; }).finally(() => db.end());
