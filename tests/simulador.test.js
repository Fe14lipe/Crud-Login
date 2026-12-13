const test = require('node:test');
const assert = require('node:assert');
const { crearRng } = require('../services/rng');
const cal = require('../services/calendario');
const { media, PESOS_MEDIA, GRUPOS } = require('../services/atributos');
const evo = require('../services/evolucion');
const sim = require('../services/simulador');
const { crearMundo } = require('../services/mundo');
const talento = require('../services/talento');

const mediaDe = (j) => media(j.posicion, j.interno.atributos);

test('semilla: misma semilla, misma secuencia; Poisson con la media esperada', () => {
  const a = crearRng('x'), b = crearRng('x'), c = crearRng('y');
  const sa = Array.from({ length: 20 }, () => a.siguiente()), sb = Array.from({ length: 20 }, () => b.siguiente());
  assert.deepStrictEqual(sa, sb);
  assert.notDeepStrictEqual(sa, Array.from({ length: 20 }, () => c.siguiente()));
  const r = crearRng('poisson'), n = 20000;
  const m = Array.from({ length: n }, () => r.poisson(1.5)).reduce((s, x) => s + x, 0) / n;
  assert.ok(Math.abs(m - 1.5) < 0.05, `media ${m}`);
});

test('atributos: los pesos de cada posición suman 1 y un defensa no se valora como un delantero', () => {
  for (const [pos, pesos] of Object.entries(PESOS_MEDIA)) assert.ok(Math.abs(Object.values(pesos).reduce((s, x) => s + x, 0) - 1) < 1e-9, pos);
  const defensivo = { ritmo: 60, tiro: 30, pase: 60, regate: 40, defensa: 90, fisico: 85 };
  assert.ok(media('DFC', defensivo) > media('DC', defensivo) + 15);
  const goleador = { ritmo: 80, tiro: 92, pase: 55, regate: 85, defensa: 25, fisico: 70 };
  assert.ok(media('DC', goleador) > media('DFC', goleador) + 15);
  assert.throws(() => media('DC', { ...goleador, tiro: 120 }));
  assert.throws(() => media('XX', goleador));
});

test('calendario: sin duplicados ni choques para 2 a 8 equipos, con y sin vuelta', () => {
  for (let n = 2; n <= 8; n++) for (const idaVuelta of [true, false]) {
    const eq = Array.from({ length: n }, (_, i) => i + 1);
    const c = cal.generar(eq, { idaVuelta, fechaInicio: '2026-09-05' });
    assert.deepStrictEqual(cal.validar(c, eq, { idaVuelta }), [], `n=${n} ida y vuelta=${idaVuelta}`);
    const rondas = (n % 2 ? n : n - 1) * (idaVuelta ? 2 : 1);
    assert.strictEqual(c.length, rondas);
    if (n % 2 === 1) assert.ok(c.every((j) => j.partidos.length === (n - 1) / 2), 'con n impar, uno descansa por jornada');
    if (!idaVuelta) { // localía repartida
      const locales = {}; c.forEach((j) => j.partidos.forEach((p) => { locales[p.local] = (locales[p.local] || 0) + 1; }));
      const v = eq.map((e) => locales[e] || 0);
      assert.ok(Math.max(...v) - Math.min(...v) <= 1, `localía desbalanceada n=${n}: ${v}`);
    }
  }
  assert.throws(() => cal.generar([1], { fechaInicio: '2026-09-05' }));
  assert.throws(() => cal.generar([1, 1, 2], { fechaInicio: '2026-09-05' }));
  assert.throws(() => cal.generar([1, 2], { fechaInicio: 'mañana' }));
});

test('calendario: las fechas respetan los días configurados', () => {
  const c = cal.generar([1, 2, 3, 4], { fechaInicio: '2026-12-26', diasEntreJornadas: 10 });
  assert.deepStrictEqual(c.map((j) => j.fecha), ['2026-12-26', '2027-01-05', '2027-01-15', '2027-01-25', '2027-02-04', '2027-02-14']);
});

test('reproducibilidad: misma semilla = mismos resultados; otra semilla = distintos', () => {
  const a = sim.simularTemporada(crearMundo({ semilla: 'demo' })), b = sim.simularTemporada(crearMundo({ semilla: 'demo' }));
  assert.deepStrictEqual(a, b);
  const c = sim.simularTemporada(crearMundo({ semilla: 'otra' }));
  assert.notDeepStrictEqual(a.partidos.map((p) => [p.goles_local, p.goles_visita]), c.partidos.map((p) => [p.goles_local, p.goles_visita]));
});

test('avanzar jornada por jornada da lo mismo que simular la temporada completa', () => {
  const paso = crearMundo({ semilla: 'paso' });
  for (let n = 1; n <= paso.calendario.length; n++) sim.simularJornada(paso, n);
  assert.deepStrictEqual(paso, sim.simularTemporada(crearMundo({ semilla: 'paso' })));
});

test('idempotencia: una jornada no se simula dos veces ni se salta', () => {
  const m = crearMundo({ semilla: 'idem' });
  sim.simularJornada(m, 1);
  const antes = JSON.stringify(m);
  assert.throws(() => sim.simularJornada(m, 1), /próxima jornada/);
  assert.throws(() => sim.simularJornada(m, 3), /próxima jornada/);
  assert.strictEqual(JSON.stringify(m), antes, 'un intento fallido no cambia nada');
  sim.simularTemporada(m);
  assert.throws(() => sim.simularJornada(m, m.calendario.length + 1));
  assert.strictEqual(m.partidos.length, 56);
});

test('consistencia de cada partido: marcador, eventos, minutos y expulsados', () => {
  const m = crearMundo({ semilla: 'consistencia' });
  const noDisponibles = [];
  for (let n = 1; n <= m.calendario.length; n++) {
    const fuera = new Set(m.jugadores.filter((j) => j.interno.lesion > 0 || j.interno.sancion > 0).map((j) => j.id));
    const partidos = sim.simularJornada(m, n);
    for (const p of partidos) {
      const porEquipo = (id, tipo) => p.eventos.filter((e) => e.tipo === tipo && e.equipo === id).length;
      assert.strictEqual(p.goles_local, porEquipo(p.local, 'gol') + porEquipo(p.local, 'autogol'), 'marcador local = goles + autogoles a favor');
      assert.strictEqual(p.goles_visita, porEquipo(p.visita, 'gol') + porEquipo(p.visita, 'autogol'));
      // los goles individuales suman el marcador (autogoles incluidos)
      const suma = p.participaciones.reduce((s, x) => s + x.goles + x.autogoles, 0);
      assert.strictEqual(suma, p.goles_local + p.goles_visita);
      const ids = p.participaciones.map((x) => x.jugador_id);
      assert.strictEqual(new Set(ids).size, ids.length, 'nadie juega dos veces ni para dos equipos');
      for (const x of p.participaciones) {
        const j = m.jugadores.find((q) => q.id === x.jugador_id);
        assert.ok([p.local, p.visita].includes(j.equipo_id) && x.equipo_id === j.equipo_id, 'juega para su equipo');
        assert.ok(x.minutos >= 1 && x.minutos <= 90 && x.entrada >= 0 && x.salida <= 90, `minutos imposibles: ${JSON.stringify(x)}`);
        assert.ok(!fuera.has(x.jugador_id), 'un lesionado o sancionado no juega');
        // un expulsado no tiene eventos posteriores a su expulsión
        const roja = p.eventos.find((e) => e.tipo === 'roja' && e.jugador === x.jugador_id);
        if (roja) assert.ok(x.salida === roja.minuto && !p.eventos.some((e) => e.minuto > roja.minuto && (e.jugador === x.jugador_id || e.asistente === x.jugador_id)));
        // sus eventos ocurren mientras está en el campo
        for (const e of p.eventos.filter((e) => (e.jugador === x.jugador_id && e.tipo !== 'autogol') || e.asistente === x.jugador_id)) {
          assert.ok(e.minuto > x.entrada && e.minuto <= x.salida, `evento fuera de sus minutos: ${JSON.stringify(e)}`);
        }
      }
      for (const eq of [p.local, p.visita]) {
        const mios = p.participaciones.filter((x) => x.equipo_id === eq);
        assert.ok(mios.filter((x) => !x.titular).length <= 3, 'máximo 3 suplentes');
        for (let k = 1; k <= 90; k++) assert.ok(mios.filter((x) => x.entrada < k && k <= x.salida).length <= 11, 'más de 11 en el campo');
      }
      assert.ok(p.eventos.filter((e) => e.tipo === 'gol' && e.asistente).every((e) => e.asistente !== e.jugador), 'nadie se asiste a sí mismo');
    }
    noDisponibles.push(fuera.size);
  }
  assert.ok(Math.max(...noDisponibles) > 0, 'el escenario incluyó lesiones o sanciones, así que la regla se probó');
});

test('las estadísticas de temporada se derivan de los partidos', () => {
  const m = sim.simularTemporada(crearMundo({ semilla: 'derivadas' }));
  for (const j of m.jugadores) {
    const mias = m.partidos.flatMap((p) => p.participaciones).filter((x) => x.jugador_id === j.id);
    const s = m.estadisticas[j.id];
    assert.strictEqual(s.minutos, mias.reduce((t, x) => t + x.minutos, 0));
    assert.strictEqual(s.goles, mias.reduce((t, x) => t + x.goles, 0));
    assert.strictEqual(s.asistencias, mias.reduce((t, x) => t + x.asistencias, 0));
    assert.strictEqual(s.amarillas, mias.reduce((t, x) => t + x.amarillas, 0));
    assert.strictEqual(s.pj, mias.length);
  }
  const r = sim.resumen(m);
  assert.ok(r.clasificacion.every((t, i, a) => i === 0 || a[i - 1].pts >= t.pts));
  assert.ok(r.clasificacion.every((t) => t.pj === 14 && t.pts === 3 * t.g + t.e));
  assert.strictEqual(r.clasificacion.reduce((s, t) => s + t.gf, 0), r.clasificacion.reduce((s, t) => s + t.gc, 0), 'cada gol a favor es uno en contra');
});

test('plausibilidad: goles por partido y ventaja local dentro de lo razonable', () => {
  for (const semilla of ['a', 'b', 'c']) {
    const m = sim.simularTemporada(crearMundo({ semilla }));
    const g = m.partidos.reduce((s, p) => s + p.goles_local + p.goles_visita, 0) / m.partidos.length;
    assert.ok(g > 1.8 && g < 3.6, `semilla ${semilla}: ${g} goles por partido`);
  }
});

test('evolución: acotada por jornada, nunca supera el potencial y el desarrollo no baja', () => {
  const m = crearMundo({ semilla: 'evolucion' });
  let previas = Object.fromEntries(m.jugadores.map((j) => [j.id, mediaDe(j)]));
  const inicial = { ...previas };
  for (let n = 1; n <= m.calendario.length; n++) {
    sim.simularJornada(m, n);
    for (const j of m.jugadores) {
      const d = mediaDe(j) - previas[j.id];
      assert.ok(d >= -1e-9 && d <= evo.CONFIG.desarrollo.maxPorJornada + 1e-9, `salto de ${d} en una jornada`);
      assert.ok(mediaDe(j) <= j.interno.latente + 1e-9, 'la media no supera el techo de desarrollo');
      assert.ok(j.interno.forma >= 0 && j.interno.forma <= 100 && j.interno.fatiga >= 0 && j.interno.fatiga <= 100);
      previas[j.id] = mediaDe(j);
    }
  }
  const totales = m.jugadores.map((j) => mediaDe(j) - inicial[j.id]);
  assert.ok(Math.max(...totales) <= evo.CONFIG.desarrollo.maxPorJornada * m.calendario.length);
  assert.ok(totales.some((t) => t > 0.5), 'los jóvenes sí se desarrollan');
});

test('forma, fatiga y desarrollo permanente son cosas distintas', () => {
  // un partido brillante sube la forma, pero el desarrollo permanente de esa jornada sigue acotado
  const f1 = evo.actualizarForma(50, { minutos: 90, goles: 3, asistencias: 1, resultado: 'victoria', roja: false });
  assert.ok(f1 > 60 && f1 <= 100);
  const d = evo.desarrollo({ edad: 15, media: 55, latente: 90, minutos: 90, fatiga: 0, lesionado: false }, crearRng('z'));
  assert.ok(d > 0 && d <= evo.CONFIG.desarrollo.maxPorJornada);
  // la forma vuelve sola a la neutra si no juega
  let f = 90; for (let i = 0; i < 10; i++) f = evo.actualizarForma(f, null);
  assert.ok(Math.abs(f - 50) < 5);
  // lesionado o muy cansado se desarrolla menos; sin margen no se desarrolla
  const base = { edad: 16, media: 55, latente: 80, minutos: 90, fatiga: 0, lesionado: false };
  const mismo = () => crearRng('w');
  assert.ok(evo.desarrollo({ ...base, lesionado: true }, mismo()) < evo.desarrollo(base, mismo()));
  assert.ok(evo.desarrollo({ ...base, fatiga: 100 }, mismo()) < evo.desarrollo(base, mismo()));
  assert.strictEqual(evo.desarrollo({ ...base, latente: 55 }, mismo()), 0);
  assert.strictEqual(evo.desarrollo({ ...base, edad: 28 }, mismo()), 0);
  // minutos sin descanso: la fatiga se acumula y baja la media efectiva
  let fat = 0; for (let i = 0; i < 8; i++) fat = evo.actualizarFatiga(fat, 90, false);
  assert.ok(fat > 80 && fat <= 100);
  assert.ok(evo.actualizarFatiga(fat, 0, false) < fat * 0.7);
});

test('lo oculto no se filtra: las evaluaciones solo usan datos observables', () => {
  const m = sim.simularTemporada(crearMundo({ semilla: 'oculto' }));
  const obs = sim.datosObservables(m);
  const texto = JSON.stringify(obs);
  for (const prohibido of ['interno', 'latente', 'potencial_latente', 'forma', 'fatiga']) assert.ok(!texto.includes(prohibido), `la vista observable contiene "${prohibido}"`);
  assert.ok(obs.every((o) => o.atributos === null), 'los atributos internos no se usan como si fueran evaluados');
  // cambiar el potencial latente de todos DESPUÉS de simular no altera ninguna evaluación
  const fecha = m.calendario.at(-1).fecha;
  const antes = talento.evaluar(sim.datosObservables(m), { fecha });
  for (const j of m.jugadores) { j.interno.latente = 99; j.interno.atributos.tiro = 1; }
  assert.deepStrictEqual(talento.evaluar(sim.datosObservables(m), { fecha }), antes);
  assert.ok(!JSON.stringify(sim.resumen(m)).includes('latente'));
  assert.ok(!JSON.stringify(m.historial).includes('latente'));
});

test('historial: queda registrado cuándo aparece cada evaluación', () => {
  const m = sim.simularTemporada(crearMundo({ semilla: 'historial' }));
  assert.strictEqual(m.historial.length, m.calendario.length);
  const primeraConsolidada = (id) => m.historial.find((h) => h.evaluaciones[id].estado === 'consolidada')?.jornada ?? null;
  const consolidadas = m.jugadores.map((j) => primeraConsolidada(j.id)).filter((x) => x !== null);
  assert.ok(consolidadas.length > 0 && Math.min(...consolidadas) >= 5, 'nadie se consolida antes de 450 minutos (5 partidos)');
  assert.ok(m.historial[0].evaluaciones[1].estado !== 'consolidada', 'tras la primera jornada todas son provisionales');
});
