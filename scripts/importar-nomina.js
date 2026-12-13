// Importa las nóminas de la liga desde un CSV LOCAL (datos de personas reales: no va a Git).
// Uso:  node scripts/importar-nomina.js [archivo.csv] [--reemplazar-demostracion]
// Columnas: equipo, codigo_liga, nombre, posicion_liga, grupo, etiqueta, estado_liga, revisar
// Es idempotente (por codigo_liga) y corre en una sola transacción. Para Render: DATABASE_URL=... node scripts/importar-nomina.js
// No crea cuentas ni credenciales. No inventa edad, cédula, atributos ni estadísticas: quedan en NULL ("sin evaluar").
try { process.loadEnvFile(); } catch { /* sin .env */ }
const fs = require('fs');
const path = require('path');
const db = require('../models/db');

function leerCsv(ruta) {
  const t = fs.readFileSync(ruta, 'utf8').replace(/^﻿/, '');
  const filas = []; let fila = [], campo = '', comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) { if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') comillas = false; else campo += c; }
    else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; fila.push(campo); campo = ''; if (fila.some((x) => x !== '')) filas.push(fila); fila = []; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  const [cab, ...datos] = filas;
  return datos.map((f) => Object.fromEntries(cab.map((c, i) => [c.trim(), (f[i] ?? '').trim()])));
}

(async () => {
  const args = process.argv.slice(2);
  const reemplazar = args.includes('--reemplazar-demostracion');
  const archivo = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(__dirname, '..', 'datos-reales', 'jugadores.csv'));
  const filas = leerCsv(archivo);
  const equipos = new Map((await db.query('SELECT id, nombre FROM equipos')).rows.map((e) => [e.nombre, e.id]));

  const errores = [];
  const GRUPOS = new Set(['POR', 'DEF', 'MED', 'DEL']);
  filas.forEach((f, i) => {
    if (!equipos.has(f.equipo)) errores.push(`fila ${i + 2}: equipo desconocido "${f.equipo}"`);
    if (!/^\d{3,5}$/.test(f.codigo_liga)) errores.push(`fila ${i + 2}: código inválido "${f.codigo_liga}"`);
    if (f.nombre.length < 3 || f.nombre.length > 80) errores.push(`fila ${i + 2}: nombre inválido`);
    if (!GRUPOS.has(f.grupo)) errores.push(`fila ${i + 2}: posición inválida "${f.grupo}"`);
  });
  const codigos = filas.map((f) => f.codigo_liga);
  if (new Set(codigos).size !== codigos.length) errores.push('hay códigos repetidos en el archivo');
  if (errores.length) { console.error('El archivo no es válido:\n' + errores.slice(0, 20).join('\n')); process.exitCode = 1; return; }

  const c = await db.connect();
  try {
    await c.query('BEGIN');
    let borrados = 0;
    if (reemplazar) borrados = (await c.query("DELETE FROM jugadores WHERE origen = 'demostracion'")).rowCount;
    const { rows: [imp] } = await c.query(
      'INSERT INTO importaciones (fuente, archivo, total, nota) VALUES ($1,$2,$3,$4) RETURNING id',
      ['Capturas de la web de la liga (categoría MAXIMA), leídas con OCR', path.basename(archivo), filas.length,
        'Solo nombre, código, posición general y etiqueta. Sin edad, cédula, atributos ni estadísticas.']);
    let nuevos = 0, actualizados = 0;
    for (const f of filas) {
      // disponible = false: no consta que el jugador quiera ser observado hasta que reclame su perfil
      const r = await c.query(
        `INSERT INTO jugadores (nombre, posicion, equipo_id, disponible, origen, codigo_liga, etiqueta_liga, estado_liga, revisar, importacion_id)
         VALUES ($1,$2,$3,false,'importado',$4,$5,$6,$7,$8)
         ON CONFLICT (codigo_liga) WHERE codigo_liga IS NOT NULL
         DO UPDATE SET nombre = EXCLUDED.nombre, posicion = EXCLUDED.posicion, equipo_id = EXCLUDED.equipo_id, etiqueta_liga = EXCLUDED.etiqueta_liga,
           estado_liga = EXCLUDED.estado_liga, revisar = EXCLUDED.revisar, importacion_id = EXCLUDED.importacion_id
         RETURNING (xmax = 0) AS nuevo`,
        [f.nombre, f.grupo, equipos.get(f.equipo), Number(f.codigo_liga), f.etiqueta || null, f.estado_liga || null, f.revisar === '1', imp.id]);
      r.rows[0].nuevo ? nuevos++ : actualizados++;
    }
    await c.query('COMMIT');
    console.log(`Importación ${imp.id}: ${nuevos} nuevos, ${actualizados} actualizados${reemplazar ? `, ${borrados} jugadores de demostración eliminados` : ''}.`);
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally { c.release(); }
})().catch((e) => { console.error('Error:', e.message); process.exitCode = 1; }).finally(() => db.end());
