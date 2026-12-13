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
| 3 | Calendario todos contra todos y simulador reproducible (Poisson, semilla), idempotente y consistente | ⏳ |
| 4 | Evaluación desde partidos guardados, ejecuciones versionadas, comparador de 2 a 4 jugadores, método base vs propuesto en la interfaz | 🔶 motor listo |
| 5 | Alertas sin duplicados con criterios por ojeador | ⏳ |
| 6 | Invitaciones a la cuenta real del jugador y procesos con transiciones, permisos e historial | ⏳ |
| 7 | Interfaz por rol, accesibilidad, estados de carga/vacío/error | ⏳ |
| 8 | Prueba de integración del recorrido completo, guion de demostración, diagrama ER | ⏳ |

Recorrido prioritario: autenticación y roles → perfiles y equipos → temporada y simulación → algoritmo → comparación → alertas → invitaciones.

## 7. Qué se probó en esta etapa

- `npm test`: **22 pruebas** (edad, cédula, talento, seguridad), todas pasando.
- Recorrido por la API contra una base temporal: registro, login (también con mayúsculas en el correo), roles (401/403), verificación de ojeadores, vínculo cuenta–jugador, propiedad al cambiar el id en la URL (404), bloqueo tras 5 intentos fallidos (429), rechazo de POST desde otro origen (403) y auditoría sin contraseñas: **46 comprobaciones, 0 fallas**. Es una ejecución manual, aún no automatizada como prueba de integración (Etapa 8).
