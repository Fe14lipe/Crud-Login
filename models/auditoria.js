// MODEL: auditoría de operaciones sensibles. Un fallo al auditar se registra en consola y no tumba la petición.
const db = require('./db');

exports.registrar = async (req, accion, entidad = null, entidadId = null, detalle = null) => {
  try {
    await db.query(
      'INSERT INTO auditoria (usuario_id, accion, entidad, entidad_id, detalle, ip) VALUES ($1,$2,$3,$4,$5,$6)',
      [req.session?.uid ?? null, accion, entidad, entidadId, detalle ? JSON.stringify(detalle) : null, req.ip]);
  } catch (e) { console.error('No se pudo auditar:', accion, e.message); }
};

exports.recientes = async (limite = 50) => (await db.query(
  `SELECT a.id, a.accion, a.entidad, a.entidad_id, a.detalle, a.ip, a.creado_en, u.email
   FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario_id ORDER BY a.id DESC LIMIT $1`, [Math.min(200, Math.max(1, limite))])).rows;
