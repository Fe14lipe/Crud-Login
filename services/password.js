// Contraseñas: scrypt (incluido en Node, sin dependencias) con sal aleatoria por usuario.
// Formato guardado: scrypt$N$r$p$sal(base64)$hash(base64)
const crypto = require('crypto');

const N = 16384, R = 8, P = 1, LARGO = 64;
const derivar = (clave, sal, n = N, r = R, p = P) => new Promise((ok, mal) =>
  crypto.scrypt(clave, sal, LARGO, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? mal(e) : ok(k))));

async function hashear(clave) {
  const sal = crypto.randomBytes(16);
  return `scrypt$${N}$${R}$${P}$${sal.toString('base64')}$${(await derivar(clave, sal)).toString('base64')}`;
}

async function verificar(clave, guardado) {
  const [alg, n, r, p, sal, hash] = String(guardado ?? '').split('$');
  if (alg !== 'scrypt' || !hash) return false;
  const esperado = Buffer.from(hash, 'base64');
  const obtenido = await derivar(clave, Buffer.from(sal, 'base64'), Number(n), Number(r), Number(p));
  return esperado.length === obtenido.length && crypto.timingSafeEqual(esperado, obtenido);
}

// Política mínima: 12 caracteres o más (frases, espacios y símbolos; hasta 128, sin truncar), distinta del correo
const validarClave = (clave, email = '') => {
  if (typeof clave !== 'string' || clave.length < 12) return 'La contraseña debe tener al menos 12 caracteres';
  if (clave.length > 128) return 'La contraseña es demasiado larga';
  if (clave.toLowerCase() === String(email).toLowerCase()) return 'La contraseña no puede ser igual al correo';
  return null;
};

module.exports = { hashear, verificar, validarClave };
