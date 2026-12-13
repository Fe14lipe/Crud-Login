// Lectura de las páginas públicas de la liga (funciones puras: reciben HTML y devuelven datos).
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const ETAPA = '(Primera Etapa|Segunda Etapa)';

const entidades = (s) => s.replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&ordm;/g, 'º');
// HTML -> texto plano separado por "|"
const texto = (html) => entidades(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|'))
  .replace(/\s+/g, ' ').replace(/(\s*\|\s*)+/g, '|');

// "Domingo - Noviembre 22, 2026" -> "2026-11-22"
function fecha(s) {
  const m = /(\p{L}+) (\d{1,2}), (\d{4})/u.exec(s ?? '');
  const mes = m && MESES.indexOf(m[1]) + 1;
  return mes ? `${m[3]}-${String(mes).padStart(2, '0')}-${m[2].padStart(2, '0')}` : null;
}

// Fixture: todos los cruces programados, por etapa y fecha
function fixture(html) {
  const partes = texto(html).split('|');
  const salida = [];
  let etapa = null, numero = null;
  partes.forEach((p, i) => {
    if (/^(Primera|Segunda) Etapa$/.test(p)) etapa = p;
    else if (/^Fecha \d+$/.test(p)) numero = Number(p.slice(6));
    else if (p === 'vs' && etapa && numero) salida.push({ etapa, numero, local: partes[i - 1], visita: partes[i + 1] });
  });
  return salida;
}

// Resultados: marcador y número de partido (para abrir su ficha)
function resultados(html) {
  const salida = [];
  const bloques = html.split(new RegExp(`${ETAPA}[^<]{0,40}?Fecha (\\d+)\\s*</h2>`));
  for (let i = 1; i < bloques.length; i += 3) {
    for (const tarjeta of bloques[i + 2].split('class="m-match-card"').slice(1)) {
      const url = /href="\.\.\/(partido\/(\d+)\/[^"]+)"/.exec(tarjeta);
      const t = texto(`<a ${tarjeta.split('</a>')[0]}>`).split('|').filter(Boolean);
      const m = t.findIndex((x) => /^\d+ (—|&mdash;) \d+$/.test(x));
      if (!url || m < 0) continue;
      const [gl, gv] = t[m].match(/\d+/g).map(Number);
      // antes del marcador: nombre y sigla del local; después: nombre del visitante
      salida.push({ etapa: bloques[i], numero: Number(bloques[i + 1]), id: Number(url[2]), url: url[1], local: t[m - 2], visita: t[m + 1], golesLocal: gl, golesVisita: gv });
    }
  }
  return salida;
}

// Próxima fecha: día, hora y cancha de los partidos por jugar
function proxima(html) {
  const partes = texto(html).split('|');
  const salida = [];
  let dia = null, cancha = null;
  partes.forEach((p, i) => {
    if (fecha(p)) dia = fecha(p);
    else if (p.includes('Cancha:')) cancha = p.split('Cancha:')[1].trim();
    else if (p === 'VS') {
      const m = new RegExp(`${ETAPA} - Fecha (\\d+)`).exec(partes[i + 2] ?? '');
      if (m) salida.push({ etapa: m[1], numero: Number(m[2]), local: partes[i - 1], visita: partes[i + 1], fecha: dia, hora: partes[i - 2], cancha });
    }
  });
  return salida;
}

// Ficha (vocalía): fecha, hora, cancha y lo que hizo cada jugador. No se toman fotos ni los informes escritos.
function ficha(html) {
  const t = texto(html).split('|');
  const tras = (k) => { const i = t.indexOf(k); return i < 0 ? null : t[i + 1]; };
  const cuenta = (detalle, icono) => [...detalle.matchAll(new RegExp(`${icono}(?:\\s*x\\s*(\\d+))?`, 'gu'))].reduce((n, m) => n + Number(m[1] ?? 1), 0);
  const equipos = html.split('<table class="m-roster">').slice(1).map((bloque) => bloque.split('</table>')[0].split('<tr>').map((tr) => {
    const celdas = tr.split(/<td[^>]*>/).slice(1).map((c) => texto(c.split('</td>')[0]).split('|').map((x) => x.trim()).filter(Boolean));
    if (celdas.length < 3 || !/^\d+$/.test(celdas[0][0] ?? '')) return null;
    const detalle = celdas[2].join(' ');
    return { codigo: Number(celdas[0][0]), nombre: celdas[1][0], goles: cuenta(detalle, '⚽'), amarillas: cuenta(detalle, '🟨'), rojas: cuenta(detalle, '🟥') };
  }).filter(Boolean));
  return { fecha: fecha(tras('Fecha')), hora: tras('Hora'), cancha: tras('Cancha'), local: equipos[0] ?? [], visita: equipos[1] ?? [] };
}

module.exports = { texto, fecha, fixture, resultados, proxima, ficha };
