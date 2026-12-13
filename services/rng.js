// Generador pseudoaleatorio con SEMILLA: la misma semilla produce siempre la misma secuencia (mulberry32).
// Math.random() no se usa en el simulador porque no es reproducible.
function hash(texto) {
  let h = 1779033703 ^ texto.length;
  for (let i = 0; i < texto.length; i++) { h = Math.imul(h ^ texto.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function crearRng(semilla) {
  let a = hash(String(semilla));
  const siguiente = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    siguiente,
    entre: (min, max) => min + siguiente() * (max - min),
    entero: (min, max) => min + Math.floor(siguiente() * (max - min + 1)), // ambos incluidos
    elegir: (lista) => lista[Math.floor(siguiente() * lista.length)],
    prob: (p) => siguiente() < p,
    // Elige un elemento con probabilidad proporcional a su peso (los pesos no tienen que sumar 1)
    ponderado: (lista, peso) => {
      const pesos = lista.map(peso), total = pesos.reduce((s, x) => s + x, 0);
      if (!(total > 0)) return null;
      let u = siguiente() * total;
      for (let i = 0; i < lista.length; i++) { u -= pesos[i]; if (u < 0) return lista[i]; }
      return lista[lista.length - 1];
    },
    // Poisson (Knuth): apto para medias pequeñas como los goles por equipo
    poisson: (lambda) => { const L = Math.exp(-lambda); let k = 0, p = 1; do { k++; p *= siguiente(); } while (p > L); return k - 1; },
    // Normal aproximada (suma de 6 uniformes), media 0 y desviación ~1
    normal: () => { let s = 0; for (let i = 0; i < 6; i++) s += siguiente(); return (s - 3) / Math.sqrt(0.5); },
  };
  return r;
}

module.exports = { crearRng };
