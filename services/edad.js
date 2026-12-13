// Edad cumplida EN UNA FECHA dada (fecha de evaluación o del partido), no con la fecha actual.
// Las fechas son cadenas ISO "AAAA-MM-DD". Quien nace un 29 de febrero cumple el 1 de marzo en años no bisiestos.
function validar(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
  if (!m) throw new Error(`Fecha inválida: ${iso}`);
  const [y, mo, d] = m.slice(1).map(Number);
  const f = new Date(Date.UTC(y, mo - 1, d));
  if (f.getUTCFullYear() !== y || f.getUTCMonth() !== mo - 1 || f.getUTCDate() !== d) throw new Error(`Fecha inexistente: ${iso}`);
  return [y, mo, d];
}

function edadEn(nacimiento, fecha) {
  const [by, bm, bd] = validar(nacimiento);
  const [y, m, d] = validar(fecha);
  if (fecha < nacimiento) throw new Error('La fecha es anterior al nacimiento');
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

module.exports = { edadEn };
