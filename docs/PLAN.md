# Peloteros: estado, brechas y plan por etapas

Última revisión: 12/12/2026. Este documento distingue **lo implementado**, **lo que requiere configuración** y **lo pendiente**.

## 1. Estado actual (antes de esta evolución)

| Área | Estado |
|---|---|
| Stack | Node 24 + Express 4 + PostgreSQL (`pg`), HTML/CSS/JS puro. MVC con `controllers/` y `models/`. |
| Cuentas | **Un solo usuario**, definido en `.env`, contraseña con MD5 (exigencia de la actividad anterior). Sin roles. |
| Datos | Ecuador con LigaPro (16 equipos de ejemplo) y Liga Barrial de Pomasqui (12 equipos, tabla y goleadores **importados** de la web de la liga). |
| Jugadores | 6 de demostración **ficticios**, con valoraciones ilustrativas y cédulas sintéticas. |
| Funcionalidad | CRUD de jugadores y streams, red social, convocatorias con match, “joven promesa” simple, informe del ojeador, invitación (simulada desde la sesión del administrador). |
| Pruebas | Antes: comprobaciones sueltas por archivo. Ahora: `npm test` (ver abajo). |

## 2. Diferencias frente a los requisitos

| Requisito | Situación |
|---|---|
| Tres roles reales con autenticación | ✅ **Etapa 1** (servidor). Falta la interfaz de registro/login por rol. |
| Autorización por rol y propiedad | ✅ Etapa 1, con pruebas. |
| Verificación de ojeadores | ✅ Etapa 1 (API). |
| Vincular cuenta a un perfil importado con revisión | ✅ Etapa 1 (API). |
| Auditoría | 🔶 Tabla y registro de las acciones de cuentas. Falta auditar el resto de operaciones sensibles. |
| Migraciones reproducibles | ✅ `npm run migrate` (la base original aún nace de `db/*.sql`; se irá moviendo a migraciones). |
| Algoritmo explicable | 🔶 **Motor implementado y probado** (`services/talento.js`); falta alimentarlo desde partidos y mostrarlo en la interfaz. |
| Modelo: temporadas, partidos, eventos, lesiones, historial de equipos | ⏳ Etapa 2. |
| Simulador de temporadas | ⏳ Etapa 3. |
| Comparador de 2 a 4 jugadores | ⏳ Etapa 4 (el comparador de **métodos** ya está documentado con datos de prueba). |
| Alertas para ojeadores | ⏳ Etapa 5. |
| Procesos de scouting con transiciones y permisos | 🔶 Existe el flujo de convocatorias (invitado → prueba → fichado/descartado); falta el modelo completo (Etapa 6). |
| Interfaz por rol, responsive, accesible | ⏳ Etapa 7. La actual es de un solo administrador. |
| Importación de jugadores | ⏳ Ver sección 5. |
| Diagrama entidad-relación | ⏳ Se genera al cerrar la Etapa 2. |

## 3. Arquitectura propuesta

```
routes/         → qué URL existe y quién puede usarla (middleware de rol)
controllers/    → validan la petición y devuelven la respuesta (delgados)
services/       → reglas de negocio PURAS, sin base de datos (edad, talento; luego simulador, calendario, alertas)
models/         → consultas SQL parametrizadas y transacciones
middleware/     → sesión, roles, propiedad del recurso, origen (CSRF), límite de intentos
migrations/     → cambios de esquema numerados e idempotentes
scripts/        → migrate, seed-demo, importadores
tests/          → pruebas con el ejecutor de Node (sin dependencias nuevas)
views/ public/  → interfaz
```

Decisión clave: la lógica que más importa (talento, calendario, simulación, alertas) vive en `services/` **sin tocar la base de datos**, para poder probarla de forma rápida y reproducible. Los controladores solo orquestan.

Sin dependencias nuevas: contraseñas con `scrypt` de Node, pruebas con `node:test`, CSRF con verificación de origen + cookie `SameSite=Lax`.

## 4. Fórmula inicial del algoritmo

Resumen: `índice = mín(100, rendimiento + bono_juventud)`, donde el rendimiento combina producción (normalizada por grupo de posición y ajustada en muestras pequeñas), regularidad, atributos evaluados y disciplina, y el bono de juventud va de 0 a 10 puntos. Detalle, pesos, ejemplo numérico y limitaciones: [ALGORITMO.md](ALGORITMO.md).

## 5. Decisiones abiertas

1. **“Pumas”.** No lo he importado ni asumido. ¿Es un equipo concreto de la Liga Barrial de Pomasqui o una referencia al barrio? Hasta confirmarlo, no se crea ninguna equivalencia.
2. **Fuente de la liga.** Ya se usa `pomasqui.sadcaftorneos.com` (equipos, posiciones y goleadores, vía script con control de errores). Esa web **no publica edades ni fechas de nacimiento**, así que los jugadores completos entrarán por **plantilla CSV** (Etapa 2) y los de demostración seguirán siendo ficticios.
3. **Menores.** Una puesta en producción real con jugadores de 15 a 17 años requiere revisar las obligaciones de protección de datos aplicables y el consentimiento de representantes. Este proyecto es académico y usa datos ficticios.

## 6. Plan por etapas

| Etapa | Contenido | Estado |
|---|---|---|
| 0 | Revisión, brechas, arquitectura y fórmula | ✅ |
| 1 | Migraciones, cuentas con roles, autenticación, autorización por rol y propiedad, verificación de ojeadores, vínculo cuenta–jugador, auditoría base, límite de intentos, CSRF por origen | ✅ servidor y pruebas · ⏳ interfaz |
| 2 | Modelo de competición (clubes, temporadas, inscripciones, historial de pertenencia, partidos, participaciones, eventos, lesiones, sanciones), plantilla CSV y diagrama ER | ⏳ |
| 3 | Calendario todos contra todos y simulador reproducible (Poisson, semilla), idempotente y consistente, con evolución de jugadores ([SIMULADOR.md](SIMULADOR.md)) | ✅ motor puro y probado (en memoria) · ⏳ guardarlo en PostgreSQL |
| 4 | Evaluación desde partidos guardados, ejecuciones versionadas, comparador de 2 a 4 jugadores, método base vs propuesto en la interfaz | 🔶 motor listo y alimentado por el simulador (historial por jornada) |
| 5 | Alertas sin duplicados con criterios por ojeador | ⏳ |
| 6 | Invitaciones a la cuenta real del jugador y procesos con transiciones, permisos e historial | ⏳ |
| 7 | Interfaz por rol, accesibilidad, estados de carga/vacío/error | ⏳ |
| 8 | Prueba de integración del recorrido completo, guion de demostración, diagrama ER | ⏳ |

Recorrido prioritario: autenticación y roles → perfiles y equipos → temporada y simulación → algoritmo → comparación → alertas → invitaciones.

## 7. Ampliación: experiencia de scouting durante la temporada

Alcance añadido: entrada pública con dos opciones (futbolista y ojeador), acceso de administrador en una ruta aparte, vinculación segura del futbolista, verificación manual del ojeador, observación progresiva y alertas explicadas. Escenario académico con la **“Liga Barrial de Pumas”** (nombre configurable en [`config/liga.js`](../config/liga.js), sin equipararla a ninguna liga real).

| # | Criterio de entrega | Estado |
|---|---|---|
| 1 | Entrada pública con futbolista y ojeador | ⏳ interfaz |
| 2 | Administrador por una ruta separada (`/admin/login`) | ⏳ interfaz · ✅ el rol admin no se puede registrar públicamente |
| 3 | Un ojeador no verificado no usa funciones protegidas | 🔶 estado verificado/no verificado ya existe; faltan los estados *pendiente, rechazado y suspendido* completos y aplicarlos a cada función |
| 4 | Conocer una cédula no basta para apropiarse de un perfil | 🔶 el vínculo exige aprobación del administrador; falta la entrada por cédula con invitación de un solo uso y sin revelar si existe |
| 5 | Temporada por jornadas o completa | ✅ motor (en memoria) · ⏳ API, base de datos e interfaz |
| 6 | Jugadores ficticios con evolución acotada | ✅ probado |
| 7 | Un ojeador descubre un jugador a partir de actuaciones | ⏳ falta el seguimiento por ojeador |
| 8 | Informes con evidencia creciente (descubierto, en seguimiento, observación parcial, informe completo) | ⏳ |
| 9 | Alertas que explican por qué (a observar, promesa destacada, en progresión) | ⏳ falta la dimensión temporal del algoritmo (ventanas, persistencia); el `historial` por jornada ya existe |
| 10 | Comparar jugadores y momentos de la temporada | ⏳ (el historial permite comparar momentos) |
| 11 | El jugador recibe y responde invitaciones desde su cuenta | ⏳ hoy se simula desde la sesión del administrador |
| 12 | Ningún endpoint revela atributos ocultos | ✅ en el motor: la vista observable no incluye `interno` ni el potencial latente (probado); ⏳ al construir la API |
| 13 | Reproducible con la misma semilla y configuración | ✅ probado |

Atributos, media por posición, evolución y simulación: [SIMULADOR.md](SIMULADOR.md). Los tres casos de demostración (promesa que pierde regularidad, mejora sostenida, pocos minutos con cifras llamativas) se construirán como **escenarios preparados y etiquetados**, no como resultados espontáneos.

## 8. Qué se probó

- `npm test`: **36 pruebas** (edad, cédula, talento, seguridad, calendario y simulador), todas pasando. Además, 120 temporadas simuladas (5120 partidos) sin ninguna inconsistencia.
- Recorrido por la API contra una base temporal: registro, login (también con mayúsculas en el correo), roles (401/403), verificación de ojeadores, vínculo cuenta–jugador, propiedad al cambiar el id en la URL (404), bloqueo tras 5 intentos fallidos (429), rechazo de POST desde otro origen (403) y auditoría sin contraseñas: **46 comprobaciones, 0 fallas**. Es una ejecución manual, aún no automatizada como prueba de integración (Etapa 8).
