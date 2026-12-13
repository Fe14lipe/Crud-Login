// CALENDARIO todos contra todos (método del círculo). Con un número impar de equipos, uno descansa cada jornada.
// Fechas ISO "AAAA-MM-DD". Es una función pura: la misma entrada da siempre el mismo calendario.
const sumarDias = (iso, dias) => {
  const [y, m, d] = iso.split('-').map(Number);
  const f = new Date(Date.UTC(y, m - 1, d + dias));
  return f.toISOString().slice(0, 10);
};

function generar(equipos, { idaVuelta = true, fechaInicio, diasEntreJornadas = 7 } = {}) {
  if (!Array.isArray(equipos) || equipos.length < 2) throw new Error('Se necesitan al menos 2 equipos');
  if (new Set(equipos).size !== equipos.length) throw new Error('Hay equipos repetidos');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fechaInicio))) throw new Error('Falta la fecha de inicio (AAAA-MM-DD)');
  if (!Number.isInteger(diasEntreJornadas) || diasEntreJornadas < 1) throw new Error('Los días entre jornadas deben ser un entero positivo');

  // Se trabaja con posiciones 0..n-1; con número impar se añade una posición "fantasma" y quien le toque descansa
  const total = equipos.length, n = total % 2 ? total + 1 : total, rondas = n - 1;
  const ida = [];
  let rot = Array.from({ length: n }, (_, i) => i);
  for (let r = 0; r < rondas; r++) {
    const partidos = [];
    for (let i = 0; i < n / 2; i++) {
      const a = rot[i], b = rot[n - 1 - i];
      if (a >= total || b >= total) continue; // descanso
      // localía repartida (regla de Berger): en una sola vuelta la diferencia entre equipos es de 1 partido como máximo (0 si son impares)
      const aLocal = (a + b) % 2 === 0 ? a < b : a > b;
      partidos.push(aLocal ? { local: equipos[a], visita: equipos[b] } : { local: equipos[b], visita: equipos[a] });
    }
    ida.push(partidos);
    rot = [rot[0], rot[n - 1], ...rot.slice(1, n - 1)]; // el primero queda fijo y el resto gira
  }
  const todas = idaVuelta ? [...ida, ...ida.map((p) => p.map(({ local, visita }) => ({ local: visita, visita: local })))] : ida;
  return todas.map((partidos, i) => ({ numero: i + 1, fecha: sumarDias(fechaInicio, i * diasEntreJornadas), partidos }));
}

// Comprobación independiente del calendario (también la usan las pruebas)
function validar(calendario, equipos, { idaVuelta = true } = {}) {
  const errores = [];
  const vistos = new Map();
  let anterior = '';
  for (const j of calendario) {
    if (j.fecha <= anterior) errores.push(`La jornada ${j.numero} no es posterior a la anterior`);
    anterior = j.fecha;
    const juegan = new Set();
    for (const { local, visita } of j.partidos) {
      if (local === visita) errores.push(`Un equipo juega contra sí mismo (${local})`);
      for (const e of [local, visita]) {
        if (juegan.has(e)) errores.push(`El equipo ${e} juega dos veces en la jornada ${j.numero}`);
        juegan.add(e);
      }
      const k = `${local}>${visita}`;
      vistos.set(k, (vistos.get(k) || 0) + 1);
    }
  }
  for (const a of equipos) for (const b of equipos) {
    if (a === b) continue;
    const veces = vistos.get(`${a}>${b}`) || 0;
    if (idaVuelta ? veces !== 1 : veces + (vistos.get(`${b}>${a}`) || 0) !== 1) errores.push(`Cruce incorrecto ${a} vs ${b}: ${veces}`);
  }
  return errores;
}

module.exports = { generar, validar, sumarDias };
