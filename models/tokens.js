// MODEL: enlaces de un solo uso (verificar correo, restablecer contraseña). En la base solo está el hash.
const crypto = require('crypto');
const db = require('./db');

const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

// Invalida los anteriores del mismo tipo y devuelve el token en claro (solo viaja por correo)
exports.crear = async (usuarioId, tipo, minutos) => {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.query('UPDATE tokens_cuenta SET usado_en = now() WHERE usuario_id = $1 AND tipo = $2 AND usado_en IS NULL', [usuarioId, tipo]);
  await db.query(`INSERT INTO tokens_cuenta (usuario_id, tipo, hash, expira_en) VALUES ($1,$2,$3, now() + $4 * interval '1 minute')`, [usuarioId, tipo, hash(token), minutos]);
  return token;
};

// Atómico: dos peticiones con el mismo token no pueden usarlo dos veces. Devuelve el usuario o undefined.
exports.consumir = async (token, tipo) => (await db.query(
  `UPDATE tokens_cuenta SET usado_en = now() WHERE hash = $1 AND tipo = $2 AND usado_en IS NULL AND expira_en > now() RETURNING usuario_id`,
  [hash(token), tipo])).rows[0]?.usuario_id;
