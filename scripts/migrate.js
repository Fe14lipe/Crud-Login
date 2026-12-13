// Aplica las migraciones de /migrations en orden. Uso: npm run migrate
// Cada migración corre en una transacción y queda registrada en schema_migrations.
// Con --reaplicar vuelve a correr todas (son idempotentes); útil si recargaste db/peloteros.sql, que borra la tabla jugadores.
try { process.loadEnvFile(); } catch { /* sin .env */ }
const fs = require('fs');
const path = require('path');
const db = require('../models/db');

(async () => {
  const reaplicar = process.argv.includes('--reaplicar');
  const dir = path.join(__dirname, '..', 'migrations');
  const archivos = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (nombre TEXT PRIMARY KEY, aplicada_en TIMESTAMP NOT NULL DEFAULT now())');
  const hechas = new Set((await db.query('SELECT nombre FROM schema_migrations')).rows.map((r) => r.nombre));
  let n = 0;
  for (const f of archivos) {
    if (hechas.has(f) && !reaplicar) { console.log(`= ${f} (ya aplicada)`); continue; }
    const cliente = await db.connect();
    try {
      await cliente.query('BEGIN');
      await cliente.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      await cliente.query('INSERT INTO schema_migrations (nombre) VALUES ($1) ON CONFLICT (nombre) DO UPDATE SET aplicada_en = now()', [f]);
      await cliente.query('COMMIT');
      console.log(`+ ${f}`); n++;
    } catch (e) {
      await cliente.query('ROLLBACK');
      throw new Error(`${f}: ${e.message}`);
    } finally { cliente.release(); }
  }
  console.log(n ? `${n} migración(es) aplicada(s)` : 'Nada que aplicar');
})().catch((e) => { console.error('Error de migración:', e.message); process.exitCode = 1; }).finally(() => db.end());
