const test = require('node:test');
const assert = require('node:assert');
const { CONFIG, evaluar, rankingBase, rankingPropuesto } = require('../services/talento');
const { FECHA, JUGADORES } = require('./fixtures/talento');

const evaluarTodos = (js = JUGADORES) => evaluar(js, { fecha: FECHA });
const por = (res, id) => res.find((r) => r.id === id);

test('es determinista y registra la versión del modelo', () => {
  const a = evaluarTodos(), b = evaluarTodos();
  assert.deepStrictEqual(a, b);
  assert.ok(a.every((r) => r.modelo === CONFIG.version));
});

test('muestra pequeña: 2 goles en 40 minutos no lidera ni entra al ranking consolidado', () => {
  const r = evaluarTodos();
  const loor = por(r, 5);
  assert.strictEqual(loor.estado, 'provisional');
  assert.ok(loor.ajuste_muestra.goles90_aj < loor.ajuste_muestra.goles90_obs / 2, 'la tasa ajustada se acerca a la media del grupo');
  assert.ok(!rankingPropuesto(r).some((x) => x.id === 5));
  assert.ok(loor.limitaciones.some((l) => l.includes('provisional')));
});

test('un defensa destacado supera a delanteros con más goles; el método base no lo ve', () => {
  const r = evaluarTodos();
  const propuesto = rankingPropuesto(r).map((x) => x.id);
  const base = rankingBase(JUGADORES).map((x) => x.id);
  assert.ok(propuesto.indexOf(13) < 5, 'Henry Salazar (DFC) en el top 5 del método propuesto');
  assert.ok(propuesto.indexOf(13) < propuesto.indexOf(2), 'y por delante del máximo goleador (Joel Cevallos)');
  assert.ok(base.indexOf(13) > 5, 'con solo goles, el defensa queda lejos');
  assert.strictEqual(base[0], 2); // el base pone primero al máximo goleador
  assert.notStrictEqual(propuesto[0], base[0]);
});

test('15 vs 21 años con el mismo rendimiento: la edad solo suma un bono acotado', () => {
  const clon = (id, nacimiento) => ({ ...JUGADORES[0], id, nombre: `Clon ${id}`, nacimiento });
  const r = evaluarTodos([...JUGADORES, clon(101, '2011-11-02'), clon(102, '2006-01-01')]);
  const joven = por(r, 101), mayor = por(r, 102);
  assert.strictEqual(joven.edad, 15);
  assert.strictEqual(mayor.edad, 21);
  assert.strictEqual(joven.rendimiento, mayor.rendimiento);
  assert.ok(Math.abs(joven.indice - mayor.indice - joven.bono_juventud) <= 0.11, 'la diferencia es el bono (salvo redondeo)');
  assert.ok(joven.bono_juventud <= CONFIG.bonoJuventudMax && mayor.bono_juventud === 0);
});

test('mayor de 21 años: muestra rendimiento pero no índice ni potencial', () => {
  const castro = por(evaluarTodos(), 4);
  assert.strictEqual(castro.edad, 23);
  assert.ok(castro.rendimiento != null);
  assert.strictEqual(castro.indice, null);
  assert.strictEqual(castro.potencial, null);
});

test('datos incompletos: lo desconocido no cuenta como cero', () => {
  const r = evaluarTodos();
  assert.strictEqual(por(r, 20).estado, 'insuficiente'); // sin goles, asistencias ni atributos
  // con atributos pero sin estadísticas: se evalúa solo con lo que hay y baja la confianza
  const parcial = evaluarTodos([...JUGADORES, { ...JUGADORES[0], id: 103, goles: null, asistencias: null, amarillas: null, rojas: null }]);
  const p = por(parcial, 103), completo = por(parcial, 1);
  assert.ok(p.faltantes.includes('produccion') && p.faltantes.includes('disciplina'));
  assert.ok(!p.componentes.some((c) => c.componente === 'produccion'));
  assert.ok(Math.abs(p.componentes.reduce((s, c) => s + c.peso_efectivo, 0) - 1) < 0.01, 'los pesos se redistribuyen');
  assert.ok(p.confianza.valor < completo.confianza.valor);
});

test('porteros: evaluación insuficiente por falta de métricas propias', () => {
  const cuji = por(evaluarTodos(), 19);
  assert.strictEqual(cuji.estado, 'insuficiente');
  assert.match(cuji.motivo_estado, /portero/);
});

test('grupo pequeño: usa escala absoluta y menor confianza', () => {
  const pocos = JUGADORES.filter((x) => ['DC', 'EI', 'ED'].includes(x.posicion) && x.id !== 5).slice(0, 3);
  const r = evaluar(pocos, { fecha: FECHA });
  assert.ok(r.every((x) => x.normalizacion === 'absoluta'));
  assert.ok(r[0].limitaciones.some((l) => l.includes('Grupo comparable pequeño')));
  assert.ok(r[0].confianza.valor < por(evaluarTodos(), r[0].id).confianza.valor);
});

test('cada evaluación explica sus componentes y suma lo mismo que el rendimiento', () => {
  for (const r of evaluarTodos().filter((x) => x.rendimiento != null)) {
    const suma = r.componentes.reduce((s, c) => s + c.aporte, 0);
    assert.ok(Math.abs(suma - r.rendimiento) < 0.6, `${r.nombre}: ${suma} vs ${r.rendimiento}`);
    assert.ok(r.confianza && r.comparacion && Array.isArray(r.limitaciones));
  }
});

test('potencial: dentro de 0–99, con rango y sin tocar nada oculto', () => {
  for (const r of evaluarTodos().filter((x) => x.potencial)) {
    assert.ok(r.potencial.minimo <= r.potencial.central && r.potencial.central <= r.potencial.maximo);
    assert.ok(r.potencial.minimo >= 0 && r.potencial.maximo <= 99);
  }
  // el motor nunca lee un campo "potencial_real": aunque exista en el dato de entrada, no cambia nada
  const espia = JUGADORES.map((x) => ({ ...x, potencial_real: 99 }));
  assert.deepStrictEqual(evaluar(espia, { fecha: FECHA }), evaluarTodos());
});

test('sensibilidad: cambiar los pesos ±20 % mantiene a la mayoría del top 5', () => {
  const top = (cfg) => rankingPropuesto(evaluar(JUGADORES, { fecha: FECHA, config: cfg })).slice(0, 5).map((x) => x.id);
  const referencia = top(CONFIG);
  for (const f of [0.8, 1.2]) {
    const cfg = JSON.parse(JSON.stringify(CONFIG));
    for (const g of Object.keys(cfg.pesos)) cfg.pesos[g].produccion *= f;
    const t = top(cfg);
    assert.ok(t.filter((id) => referencia.includes(id)).length >= 3, `con produccion×${f}: ${t} vs ${referencia}`);
  }
});
