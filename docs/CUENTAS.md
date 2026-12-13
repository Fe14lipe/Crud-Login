# Cuentas, registro y correo

## Preparar la base
`npm install` y `npm run migrate` (aplica `005_registro_verificacion.sql` y `006_portal_solicitudes.sql`; las cuentas que ya existían quedan verificadas).

## Correo
Sin proveedor configurado **no se envía ningún correo**: cada mensaje queda como `.txt` en `correo-local/` (fuera de Git). Abre el más reciente y copia el enlace.

Para envío real (Resend): `RESEND_API_KEY`, `MAIL_FROM` (remitente de un dominio verificado) y `APP_URL` (base de los enlaces; en Render se usa `RENDER_EXTERNAL_URL` si falta).

## Tres áreas
- **Portal público** (`/torneo`, sin cuenta): equipos, plantillas, tabla y goleadores de la liga real; calendario, fichas y estadísticas de la temporada **simulada**, siempre rotulada. Sin cédulas, correos, nacimientos ni datos internos; la edad solo se publica si es de un adulto.
- **Ojeador** (`/ojeador`): requiere cuenta aprobada. Informes, comparación, seguimiento, observaciones privadas, alertas y solicitudes de observación.
- **Administrador** (`/admin/login`; atajo: cuatro clics seguidos en el logo de la bienvenida): `/admin`, `/admin/cuentas` y `/admin/gestion` (solicitudes, representantes, simulación, parámetros, auditoría).

Los futbolistas no tienen cuenta ni registro. Las cuentas y solicitudes de vínculo creadas antes se conservan.

## Portal y escudos
Las secciones son `/torneo#equipos`, `#posiciones`, `#goleadores`, etc.; con el prefijo `sim/` muestran la temporada simulada. Cada equipo guarda su escudo en `equipos.logo` (migración `007`); las imágenes web están en `public/img/logos/` y los originales en `logos_equipos/`. Los equipos sin escudo (los ficticios) muestran sus iniciales.

## Datos de la liga real
`npm run importar:partidos` trae calendario, resultados y fichas (vocalías) y actualiza tabla y goleadores. Se puede repetir tras cada jornada; no toca jugadores, equipos ni cuentas. No se importan fotos, informes escritos ni sanciones.

## Observaciones
Estados: registrada → en gestión → visita coordinada → observación realizada → cerrada (se puede cerrar en cualquier momento). La aplicación no envía mensajes al equipo ni cambia al jugador de equipo.

## Reglas
- Contraseña: 12 a 128 caracteres; se guarda con scrypt.
- Enlaces de un solo uso: verificación 24 h, contraseña 1 h; en la base solo está su hash.
- Restablecer la contraseña cierra las sesiones abiertas.
- Ojeadores: pendiente, verificado, rechazado, suspendido. Solo "verificado" usa las funciones de scouting.

## Cuentas de demostración (`npm run seed:demo` y `npm run seed:ojeadores`)
| Correo | Estado |
|---|---|
| `admin@peloteros.demo` | Administrador |
| `ivan.arevalo@example.com` | Ojeador verificado |
| `ojeador@peloteros.demo` | Ojeador pendiente |
| `ojeador-rechazado@peloteros.demo` | Ojeador rechazado |
| `ojeador-suspendido@peloteros.demo` | Ojeador suspendido |
| `correo-pendiente@peloteros.demo` | Correo sin verificar |

La contraseña es la de `DEMO_PASSWORD` (en `seed:demo`, si no se define, se genera una y se imprime una vez).

## Pendiente
- Revisión legal de los términos y del tratamiento de datos de menores antes de producción.
- La evidencia del ojeador es texto o enlace; no se suben archivos.
