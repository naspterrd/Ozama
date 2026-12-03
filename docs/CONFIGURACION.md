# Configuración y prueba del piloto

## 1. Acceso y costo

Estado actual: Supabase conectado y proyecto `ozama-studio` operativo dentro de la organización OZAMA STUDIO en Free. Las cuatro migraciones y el receptor privado ya están aplicados; no volver a ejecutarlos. Usuarios Auth ya creados y vinculados como administradores; interfaz de login y ministerios implementada. Formularios, bandeja y editor de carruseles ya implementados; falta fototeca en interfaz y transporte de correo. Las instrucciones siguientes sirven para reproducir la instalación en otro proyecto.

Conectar Supabase desde el directorio de plugins de ChatGPT (no compartir contraseñas ni claves por chat). Elegir el proyecto dedicado OZAMA STUDIO o crearlo en una organización **Free**, desde el panel; guardar contraseña en un gestor. Antes de crear, confirmar los cupos gratuitos disponibles. No habilitar Pro, complementos, dominio personalizado ni funciones de imagen de pago.

Código en `naspterrd/Ozama` (público); sólo se publica `web/` en https://ozama-studio.netlify.app. Los datos iniciales están fuera de Git en `.private/`. Despliegue manual por API; aún no hay publicación automática desde GitHub. Plan gratuito sin cambios de suscripción.

Esta entrega no consume servicios remotos de pago. Los cupos gratuitos son límites, no una promesa de capacidad ilimitada. Supervisar almacenamiento, transferencia y uso desde los paneles. Si un límite se acerca, pausar cargas o servicio; no ampliar automáticamente.

## 2. Aplicar base

En un proyecto nuevo y dedicado, abrir SQL Editor como propietario:

1. Ejecutar `202612020001_core.sql` completo (transacción).
2. Ejecutar `202612020002_ministries.sql` completo (transacción).
3. Ejecutar después `202612030001_requests.sql` y `202612030002_carousels.sql`.
4. Si se usa CLI Supabase, vincular el proyecto en una terminal local autenticada y ejecutar `supabase db push` en vez de SQL Editor. Elegir **un** método. Estos archivos no se deben ejecutar dos veces; el CLI lleva historial.
5. Verificar que todos terminaron sin errores. No aplicarlos a una base ajena ni volver a ejecutar parcialmente una migración fallida.

## 3. Usuarios iniciales y correo

En Authentication, desactivar registro público para el piloto. Crear los dos usuarios ya aprobados desde el panel; entregar credenciales mediante gestor seguro o configurar recuperación con SMTP antes de invitar. No escribir directamente contraseñas en `auth.users`, no inventar identificadores y no marcar correos como verificados sin comprobarlos.

Ejecutar localmente el archivo excluido `.private/provision_initial.sql` en SQL Editor. Si falta alguno de los usuarios, la operación se revierte. Configura ambos como administradores y establece el correo receptor aprobado. Ese archivo nunca se sube a GitHub, Netlify ni a una carpeta pública. Para integrantes posteriores: crear usuario Auth y añadir `team_members` con su UUID desde una sesión administrativa; elegir `editor` o `admin`. Una futura interfaz debe llamar estas operaciones con la sesión del administrador, sin clave privilegiada en cliente.

La conexión actual no ofrece operaciones de administración de usuarios Auth. No se crearon cuentas Auth durante esta preparación. Los nombres/correos no están incluidos en las migraciones públicas. Para cambiar el receptor, el administrador llama `set_notification_email(p_email)`; aún no hay pantalla de administración.

## 4. Formularios por ministerio

Desde una sesión autenticada de administrador llamar `rotate_form_link(p_ministry_id)`. Devuelve el token **una sola vez**; copiarlo por canal privado. En la aplicación: Ministerios → Opciones → Enlace de solicitud. La ruta pública usa `#solicitud=TOKEN`, sin poner el token en una ruta o consulta enviada al servidor.

RPC anónimas:

- `get_ministry_form(p_token)`: devuelve sólo nombre del ministerio y campos obligatorios.
- `submit_activity_request(p_token, p_payload, p_submission_key)`: devuelve UUID de recepción, con reintento idempotente. `submit_request` queda como compatibilidad.

Ejemplo de payload sin datos reales:

```json
{"title":"Actividad piloto","starts_at":"2027-01-02T09:00:00-04:00","location":"Templo","contact_name":"Persona de prueba","contact_email":"pilot@example.test"}
```

Guardar campos extra como texto. Para añadir un campo obligatorio actualizar `form_links.required_fields` desde administración. Para revocar: establecer `revoked_at=now()` o rotar. Para desactivar: `ministries.active=false`. Para eliminar usar `remove_ministry(p_id)`: elimina sin historial, archiva con solicitudes. El identificador no cambia al renombrar. No publicar la tabla de enlaces.

## 5. Correo pendiente

Supabase Auth manda correos de autenticación, no notificaciones de nuevas solicitudes. La outbox requiere un worker/función con transporte configurado. El receptor Gmail no autoriza a enviar mensajes desde esa cuenta. Mantener las entradas `pending` hasta seleccionar un transporte gratuito y autorizar su conexión segura; no solicitar claves por chat. El worker futuro debe reclamar entradas, reintentar con límite, usar idempotencia y marcar `sent` sólo al confirmar aceptación del proveedor; una prueba de recepción en bandeja es necesaria antes de anunciar entrega.

## 6. Comprobación real (SQL verificado; login, cargas y correo pendientes)

Ejecutar en SQL Editor:

```sql
select count(*) from public.ministries; -- 22 antes de cambios administrativos
select tablename, rowsecurity from pg_tables where schemaname in ('public','private');
select tablename,policyname,roles,cmd from pg_policies where schemaname in ('public','storage');
select id,public,file_size_limit,allowed_mime_types from storage.buckets where id='participant-photos';
select count(*) from public.team_members where active; -- 2 tras provisión
select count(*) from private.settings; -- 1 tras provisión
```

Desde clientes independientes (no `service_role`):

1. Anónimo: leer ministerios/equipo/solicitudes/fotos debe fallar; formulario válido muestra únicamente nombre y campos.
2. Formulario incompleto no crea solicitud ni outbox; válido crea una de cada una.
3. Usuario externo autenticado no ve datos ni carga fotos; editor ve datos, pero no se promueve a administrador.
4. Administrador agrega, renombra, desactiva, reactiva y elimina ministerio vacío; uno con historial se archiva. Rotar enlace impide usar el anterior.
5. Subir JPEG menor de 5 MiB autenticado, leer con URL firmada temporal y confirmar que la URL pública no funciona. Archivo mayor/SVG rechazados. Registrar `photos.object_path` sólo tras una carga exitosa; eliminar objeto por Storage API, nunca borrando directamente `storage.objects`.
6. Salir de sesión/reiniciar y comprobar persistencia. Confirmar correo real sólo tras conectar transporte.

No declarar piloto listo hasta completar esta lista contra la instancia real.

## 7. Publicación y respaldo

Para reproducir en otro proyecto: crear sitio Netlify Free y usar la compilación de `netlify.toml` (`npm run build`, publicación `web`). Configurar URL Supabase y clave publicable únicamente; RLS es obligatoria incluso con esa clave. No publicar `.private/`, originales ni respaldos. Los secretos de backend se introducen en el panel seguro de funciones, no en variables expuestas al navegador. No activar Netlify Forms: las solicitudes pertenecen a Supabase.

Antes de publicar comprobar en Netlify el plan/cupos de la cuenta elegida; las conexiones duplicadas encontradas no autorizan elegir un sitio diferente. El sitio actual ya tiene aplicación y configuración verificada.

Respaldo gratuito manual: exportar PostgreSQL con CLI/pg_dump autenticado en terminal segura y descargar objetos por Storage API; guardar ambos cifrados fuera de Git y comprobar una restauración en entorno aislado. Un dump SQL no contiene los binarios de Storage. No se configuró respaldo automático ni recuperación a punto en el tiempo.
