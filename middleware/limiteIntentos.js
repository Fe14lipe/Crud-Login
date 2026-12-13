// Limita intentos fallidos de inicio de sesión (en memoria: sirve para un solo servidor; con varios habría que usar la BD o Redis).
function crearLimitador({ max = 5, ventanaMs = 15 * 60 * 1000, ahora = Date.now } = {}) {
  const fallos = new Map(); // clave -> [marcas de tiempo]
  const vigentes = (clave) => {
    const desde = ahora() - ventanaMs;
    const v = (fallos.get(clave) || []).filter((t) => t > desde);
    v.length ? fallos.set(clave, v) : fallos.delete(clave);
    return v;
  };
  return {
    bloqueado: (clave) => vigentes(clave).length >= max,
    fallo: (clave) => { fallos.set(clave, [...vigentes(clave), ahora()]); },
    exito: (clave) => { fallos.delete(clave); },
    restantes: (clave) => Math.max(0, max - vigentes(clave).length),
  };
}
module.exports = { crearLimitador };
