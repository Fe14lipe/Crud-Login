# Datos: procedencia, privacidad e importación

## Tipos de datos (columna `jugadores.origen`)

| Origen | Qué es | Ejemplo |
|---|---|---|
| `importado` | Personas reales leídas de la web de la liga (capturas + OCR) | Las nóminas de los 12 equipos de la categoría MAXIMA |
| `manual` | Registrado por un administrador desde la aplicación | Un jugador nuevo con su cédula validada |
| `demostracion` | Ficticio, para probar la interfaz | Jugadores de ejemplo |
| `simulado` | Ficticio, creado por el simulador | Los jugadores de `services/mundo.js` |

Las evaluaciones del algoritmo y las estadísticas simuladas **nunca se mezclan** con las oficiales: el simulador trabaja con su propio mundo ficticio.

## Qué trae la nómina importada

Solo lo que la liga publica en la nómina: **nombre, código de la liga, posición general (arquero, defensa, mediocampista, delantero), etiqueta (JUV/FOR) y estado**. No hay edad, cédula, foto ni estadísticas, y **no se inventan**: quedan vacías y la aplicación las muestra como **“sin evaluar”** (nunca como cero). Esos jugadores no tienen índice de promesa ni entran como candidatos de una convocatoria hasta que haya datos.

- `disponible = false` hasta que el jugador reclame su perfil: no consta que quiera ser observado.
- `revisar = true` en las filas donde la lectura automática del nombre es dudosa (en la tabla de Admin aparece con ⚠).
- El significado de las etiquetas JUV y FOR no está confirmado.
- La importación **no crea cuentas ni credenciales**. Para vincular una cuenta a un perfil existe el flujo con aprobación del administrador (`/api/vinculos`).

## Cómo se importó

1. Las capturas están en un documento de Word (fuera de Git).
2. Se leyeron con el OCR de Windows, ampliando las imágenes 2,5 veces y reconstruyendo cada fila con las coordenadas de las palabras.
3. Resultado: 414 jugadores en 12 equipos, sin códigos repetidos. 39 filas se marcaron para revisión y 7 no tienen el estado legible.
4. El archivo `datos-reales/jugadores.csv` **no se sube a Git** (está en `.gitignore`, igual que los respaldos y los documentos `.docx`).

> La lectura por OCR puede tener errores. Los nombres con `revisar = 1` hay que comprobarlos contra la web de la liga antes de usarlos en algo oficial.

## Comandos

```bash
npm run migrate                                     # aplica migrations/ (incluye 002: jugadores reales)
node scripts/importar-nomina.js --reemplazar-demostracion   # carga datos-reales/jugadores.csv y quita los jugadores de demostración
node scripts/importar-nomina.js                     # repetir es seguro: actualiza por código de la liga, no duplica
```

Para otra base (por ejemplo Render), con su `DATABASE_URL`:

```bash
DATABASE_URL="postgresql://..." npm run migrate
DATABASE_URL="postgresql://..." node scripts/importar-nomina.js --reemplazar-demostracion
```

Antes de cualquier borrado conviene guardar un respaldo con `pg_dump` (se guardó uno en `datos-reales/`).

## Privacidad

- Los nombres son de personas reales (algunas pueden ser menores). El repositorio **no** contiene la nómina importada ni las fotos del documento original.
- `db/liga.sql` (anterior a esta importación) incluye 19 goleadores reales de la web de la liga. Si el repositorio es público, conviene quitarlos o hacerlo privado.
- Cargar la nómina en una base alojada en internet la publica en esa base: hacerlo es una decisión de quien administra el proyecto. Una puesta en producción real con menores requiere revisar las obligaciones de protección de datos aplicables.
- Los datos importados se muestran dentro de la aplicación solo a usuarios con sesión.

## Clubes y ojeadores ficticios (demostración)

- `config/clubes.js` es una lista de configuración (16 clubes) dada por el autor. No afirma campeones, posiciones ni participación oficial. Los **clubes** (tabla `clubes`) son distintos de los **equipos barriales** (tabla `equipos`) donde juegan los futbolistas.
- `npm run seed:ojeadores` crea un ojeador ficticio por club con una semilla fija (`services/ojeadoresDemo.js`): mismos perfiles en cada ejecución, correos `@example.com`, acreditación `DEMO-OJ-001`…`016` (declarada, no es una licencia oficial) y estado *verificado* solo de demostración. Repetirlo no duplica ni modifica cuentas existentes.
- Todas muestran la etiqueta «Ojeador ficticio — cuenta de demostración». No representan a ningún club ni persona real.
- Acceso en desarrollo: entrar en `/ojeador/acceso` con el correo del ojeador (por ejemplo `ivan.arevalo@example.com`) y la contraseña de desarrollo que imprime el script (o `DEMO_PASSWORD` si la defines). En producción el script exige `DEMO_PASSWORD`.
- Permisos: perfil y preferencias para cualquier ojeador; búsqueda, seguimiento y (más adelante) invitaciones solo con cuenta *verificada*. Ve nombre, equipo, posición y evaluación; nunca cédula, código interno ni cuenta vinculada. Un jugador sin edad o sin atributos aparece como «sin evaluar».

Un jugador registrado o editado desde la aplicación queda como `manual`: la importación ya no lo sobrescribe ni se borra como demostración.
