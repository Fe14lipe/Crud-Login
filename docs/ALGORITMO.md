# Algoritmo de jóvenes promesas (modelo 1.0.0)

Código: [`services/talento.js`](../services/talento.js) · Pruebas: [`tests/talento.test.js`](../tests/talento.test.js) · Datos de prueba: [`tests/fixtures/talento.js`](../tests/fixtures/talento.js) (jugadores **ficticios**).

> **No es inteligencia artificial entrenada ni una predicción validada.** Es una fórmula explícita y versionada. Los pesos y umbrales son **supuestos de diseño**, no resultados científicos. No existen resultados futuros etiquetados con los que medir precisión predictiva.

## Tres conceptos separados

| Concepto | Qué responde | Escala |
|---|---|---|
| **Rendimiento actual** | ¿Qué tan bien ha rendido según los registros? | 0–100 |
| **Índice de promesa** | ¿Qué tan destacado es un jugador *joven* (hasta 21 años) considerando rendimiento y edad? | 0–100 |
| **Potencial estimado** | Proyección ilustrativa del modelo, con rango de incertidumbre | 0–99 |

La **confianza en los datos** (0–1) es independiente de la puntuación deportiva: un jugador puede tener un índice alto con confianza baja.

## Variables y comparabilidad

Cada jugador se compara **solo con su grupo de posición** (así un delantero no supera a un defensa solo por marcar más goles):

| Grupo | Posiciones |
|---|---|
| DEL | DC, ED, EI |
| MED | MCD, MC, MCO |
| DEF | DFC, LD, LI |
| POR | POR → *evaluación insuficiente* (no hay métricas de portero: paradas, goles evitados) |

Datos de entrada, por temporada: minutos, titularidades, goles, asistencias, amarillas, rojas, minutos jugados por su equipo y atributos **evaluados por una persona** (ritmo, tiro, pase). Un dato desconocido es `null`, **nunca cero**.

## Componentes del rendimiento (cada uno de 0 a 100)

| Componente | Cálculo |
|---|---|
| **Producción** | `m_g × goles_ajustados/90 + m_a × asistencias_ajustadas/90`, normalizado dentro del grupo: `50 + 15 × z`, acotado a 0–100 |
| **Regularidad** | `minutos / minutos del equipo`, normalizado dentro del grupo igual que la producción (`50 + 15 × z`). Si no se normalizara, quienes casi siempre juegan por su puesto (como los defensas) quedarían arriba solo por jugar mucho: lo detectamos al simular una temporada y se corrigió |
| **Atributos** | promedio de ritmo, tiro y pase ponderado según la posición (DC: 3/5/2; MC: 2/3/5; DFC: 5/1/4…) |
| **Disciplina** | `100 − 20 × amarillas/90 − 60 × rojas/90`, mínimo 0 |

Pesos de cada componente en el rendimiento:

| Grupo | Producción | Regularidad | Atributos | Disciplina |
|---|---|---|---|---|
| DEL | 0,40 | 0,15 | 0,40 | 0,05 |
| MED | 0,30 | 0,20 | 0,45 | 0,05 |
| DEF | 0,10 | 0,30 | 0,55 | 0,05 |

Mezcla de la producción: DEL 70 % goles + 30 % asistencias; MED y DEF 40 % goles + 60 % asistencias.

**Datos faltantes.** Si falta un componente, se excluye y los pesos de los demás se **redistribuyen**; la confianza baja y se lista qué faltó. Si lo disponible pesa menos de 0,40 del total, la evaluación es *insuficiente*.

## Muestras pequeñas

1. **Ajuste hacia la media del grupo.** `tasa_ajustada = (90 × x + P × media_grupo) / (minutos + P)` con `P = 450`. Equivale a mezclar lo observado con 450 minutos “típicos” del grupo. El ajuste se muestra en el informe (`ajuste_muestra`).
2. **Umbral de consolidación.** Menos de **450 minutos** (5 partidos) → evaluación **provisional**, fuera del ranking consolidado. Menos de 90 minutos y sin atributos → *insuficiente*.
3. **Grupo pequeño o sin variación** (menos de 5 jugadores con minutos o desviación nula): en lugar de normalizar, se usa una escala absoluta de referencia (DEL 1,0 contribuciones/90 = 100; MED 0,6; DEF 0,25), con menor confianza y una advertencia visible.

> Limitación honesta: el ajuste **reduce** el efecto de una muestra pequeña, pero no lo elimina por completo (2 goles en 40 minutos siguen pareciendo mejores que el promedio). La protección principal es el umbral de consolidación.

## Índice de promesa

```
bono_juventud = 10 × (21 − edad) / 7        (0 a los 21 años, 10 a los 14; acotado)
índice        = mínimo(100, rendimiento + bono_juventud)
```

La edad se calcula **en la fecha de evaluación** ([`services/edad.js`](../services/edad.js)). Mayores de 21: se muestra el rendimiento, sin índice ni potencial. El bono máximo es 10 puntos, así que la edad no domina el rendimiento.

## Potencial estimado

```
margen    = 1,2 × máx(0, 23 − edad)
central   = mínimo(99, rendimiento + margen)
semiancho = 2 + 0,25 × máx(0, 23 − edad) + 5 × (1 − confianza)
rango     = [central − semiancho, central + semiancho]   (acotado a 0–99)
```

El rango es **heurístico**: no es un intervalo de confianza estadístico (no se estimó con datos). El modelo **nunca lee** un “potencial real” oculto de los jugadores simulados; hay una prueba que lo comprueba.

## Confianza

```
confianza = 0,5 × mín(1, minutos/900) + 0,3 × (peso de los datos disponibles) + 0,2 × (mín(1, jugadores del grupo/8) si se normalizó en grupo)
nivel     = baja (< 0,4) · media (< 0,7) · alta
```

## Ejemplo resuelto (datos ficticios)

**Edison Guamán**, delantero centro, 15 años, 1350 minutos de 1800 del equipo, 14 goles, 5 asistencias, 2 amarillas; atributos 82/85/70. Evaluación al 30/06/2027.

| Componente | Valor | Peso | Aporte |
|---|---|---|---|
| Producción (z ≈ +0,57 en su grupo → 50 + 15 × 0,57) | 58,5 | 0,40 | 23,4 |
| Regularidad (1350/1800 = 75 % de los minutos; normalizada en su grupo) | 59,3 | 0,15 | 8,9 |
| Atributos ((82×3 + 85×5 + 70×2)/10) | 81,1 | 0,40 | 32,4 |
| Disciplina (100 − 20 × 0,13) | 97,3 | 0,05 | 4,9 |
| **Rendimiento** | | | **69,6** |

- Bono de juventud: 10 × (21 − 15)/7 = **8,6** → **índice de promesa 78,2**.
- Potencial: margen 1,2 × 8 = 9,6 → central **79,2**; semiancho 2 + 2 + 0,25 = 4,3 → rango **75,0–83,5**.
- Confianza: 0,5 + 0,3 + 0,15 = **0,95 (alta)**.

> Edison Guamán, 15 años. Índice de promesa: 78,2/100. Potencial estimado por el modelo: 75–84/99. Confianza: alta. Destaca por sus atributos evaluados respecto a su posición.

## Método base vs método propuesto

Con los 20 jugadores ficticios de prueba:

| Puesto | Método base (solo goles) | Método propuesto (índice de promesa, consolidados) |
|---|---|---|
| 1 | Joel Cevallos (16 goles) | Edison Guamán (DC) 78,2 |
| 2 | Edison Guamán (14) | Anthony Mora (MCO) 75,8 |
| 3 | Dylan Castro (12) | Nicolás Paz (MC) 75,5 |
| 4 | Bryan Tapia (8) | **Henry Salazar** (DFC) 75,5 |
| 5 | Anthony Mora (7) | Pedro Lema (LD) 72,9 |

- El método base ignora posición, edad y minutos: **no ve** a los defensas (Henry Salazar y Pedro Lema, que están en el top 5 propuesto, quedan lejos del top 5 por goles) y mezcla a jóvenes con mayores de 21 (Dylan Castro, 23 años, no puede ser “promesa”). Joel Cevallos, líder en goles, tiene 21 años y baja al 6.º puesto propuesto.
- **Kevin Loor** (2 goles en 40 minutos = 4,5 goles/90) queda *provisional*: no entra al ranking consolidado.
- **15 vs 21 años** con el mismo rendimiento: el de 15 suma solo el bono (8,6 puntos), no lo reemplaza.

**Sensibilidad.** Se multiplicó por 0,8 y por 1,2 el peso de la producción, el de los atributos y el de la regularidad (seis variaciones). Edison Guamán se mantiene primero y los **mismos cinco jugadores** siguen en el top 5 en todos los casos; solo cambia el orden entre los puestos 2 a 4.

> Estos experimentos son **sintéticos**: muestran el comportamiento del modelo bajo los supuestos de los datos ficticios. No demuestran que detecte talento real.

## Limitaciones

- Los pesos, umbrales y el bono son supuestos de diseño, no calibrados con datos reales.
- Faltan métricas defensivas y de portero (despejes, duelos, paradas); por eso los defensas se evalúan sobre todo con atributos y regularidad.
- Los atributos los asigna una persona: dependen de su criterio.
- Una temporada es una muestra corta; la evolución entre temporadas aún no se modela.
- Estado: el motor está implementado y probado, pero **todavía no se alimenta desde partidos guardados en la base de datos** (llega con el simulador, etapas 2 y 3 de [PLAN.md](PLAN.md)).
