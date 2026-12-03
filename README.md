# OZAMA STUDIO — Infraestructura

Base PostgreSQL para Supabase: 22 ministerios editables, equipo con roles, directorio reutilizable, formularios independientes, solicitudes, fototeca privada y cola de notificaciones. Idioma español; zona operativa America/Santo_Domingo.

**Estado al 3 de diciembre de 2026:** infraestructura Supabase aplicada, 22 ministerios y dos administradores activos. Aplicación de acceso y gestión de ministerios implementada: selección desplegable, alta, edición, responsables, disponibilidad, archivo/eliminación y modos claro/oscuro. Aplicación publicada y despliegue `ready` verificado en [ozama-studio.netlify.app](https://ozama-studio.netlify.app). Publicación manual; GitHub todavía no activa despliegues automáticos. Ya hay formularios individuales y bandeja de solicitudes con aprobación/rechazo. El editor de carruseles permite añadir, duplicar, ordenar y quitar diapositivas, guardar y exportar PNG/ZIP. El editor visual añade capas independientes y la fototeca privada está integrada. El transporte de correo sigue pendiente. Este repositorio no contiene datos de usuarios ni fotografías personales.

## Archivos

- `supabase/migrations/202612020001_core.sql`: tablas, RLS, funciones y bucket privado.
- `supabase/migrations/202612020002_ministries.sql`: listado inicial aprobado.
- `docs/VERIFICACION.md`: alcance y resultado de las pruebas remotas.
- `tests/remote-smoke.sql`: prueba transaccional para la instalación inicial, sin persistir datos de prueba.
- `tests/database.test.ts`: pruebas de permisos y comportamiento con contratos mínimos de Auth/Storage.
- `docs/CONFIGURACION.md`: instalación y verificaciones pendientes.

## Pruebas

Instalar Deno 2 y ejecutar `deno task test`. La primera ejecución descarga únicamente PGlite, fijado en la dependencia. Las pruebas no necesitan cuentas, claves ni servicios de pago. Los contratos de Auth/Storage de las pruebas no sustituyen una prueba real de login y carga HTTP en Supabase.

## Seguridad

Usuarios anónimos sólo ejecutan `get_ministry_form`, `submit_request` y `submit_activity_request` con un token vigente. No pueden leer tablas. Usuarios autenticados sin pertenencia activa tampoco pueden leer datos. Administradores gestionan equipo y ministerios; editores gestionan solicitudes y directorio. La pertenencia se consulta en la base, no en metadatos modificables del usuario.

El bucket `participant-photos` es privado: JPEG/PNG/WebP, hasta 5 MiB por archivo. Sólo equipo activo puede cargar/leer. Usar rutas UUID, sin nombres ni correos. Una URL firmada debe ser temporal (recomendación 60 segundos). No incluir `service_role` en el navegador.

Los enlaces contienen 64 caracteres aleatorios; sólo su hash SHA-256 se persiste. Caducan en 180 días y rotarlos revoca el anterior. No registrar tokens en analítica ni logs. En la futura interfaz usar el fragmento `/solicitud#TOKEN`, leerlo en el cliente y enviar por POST a RPC; no parámetros en URL ni rutas que lleguen al servidor. Aplicar Referrer-Policy: no-referrer. Límite por enlace: 100 solicitudes en 24 horas, serializado en base de datos. No equivale a una protección completa contra abuso; añadir desafío gratuito antes de abrir el piloto a gran escala.

El correo receptor está en un esquema privado; cada envío válido crea una entrada de outbox en la misma transacción. **En cola no significa correo entregado.** El transporte queda pendiente. Los formularios públicos todavía no aceptan fotografías; la carga de fototeca pertenece al equipo autenticado.

Los campos base obligatorios son título, fecha/hora con zona, lugar, nombre y correo de contacto. `form_links.required_fields` permite añadir campos obligatorios de texto por ministerio. Los participantes y fotos se reutilizan internamente sin publicar el directorio.

Las solicitudes conservan su ministerio de origen: no se pueden eliminar ni reasignar mediante la API, tampoco como administrador de aplicación. Para retirarlas de la agenda se usa el estado `archivada`. Una eliminación excepcional de datos debe hacerse por el propietario de base con un procedimiento revisado.

## Aplicación

Código en `src/`, publicación exclusivamente desde `web/`. `npm install && npm run build` con Node 22, o `deno install --allow-scripts=npm:esbuild && deno task build`. El archivo `web/assets/app.js` se genera y está excluido de Git. El cliente usa sólo una clave publicable; la autorización sigue en Supabase RLS.

Pruebas: `deno task test:ui` (60 pruebas) y `deno task test` (integración PostgreSQL local). Los roles reales de ambas cuentas ya fueron probados por SQL. El login con sus contraseñas y las operaciones HTTP autenticadas requieren una sesión del usuario; no se solicitaron ni leyeron contraseñas.

La interfaz permite elegir ministerios desde una lista. Escribir un nombre sólo se requiere para crear o renombrar un ministerio.

## Formularios de actividades

Administración: en Ministerios, Opciones → Enlace de solicitud. Generar, copiar, reemplazar o revocar; copiar es responsabilidad de quien administra y el token no puede recuperarse después de salir. El formulario usa un fragmento `#solicitud=...`, carga sólo el ministerio del enlace y permite enviar actividad, fecha/hora de Santo Domingo, lugar y contacto. Los datos de contacto se consultan únicamente en la bandeja privada.

Solicitudes: filtro desplegable por ministerio y estado, paginación de 25, detalle, aprobación, rechazo y reapertura. La revisión compara el estado esperado y registra autor/fecha. Los reintentos del formulario usan una clave de idempotencia para no duplicar solicitud ni notificación.

La migración `202612030001_requests.sql` añade esa recepción y revisión; no expone tablas a anónimos. No se enviaron correos.

## Carruseles

Entrar con cuenta del equipo → Carruseles → Nuevo carrusel → Añadir diapositiva. Editar título, contenido, pie, composición y paleta. Subir/Bajar cambia el orden; Duplicar crea otra diapositiva independiente. Guardar conserva todo en Supabase; al salir se avisa de cambios pendientes. Descargar imágenes ZIP exporta el conjunto, o descargar un PNG individual de 1080 × 1440. Un texto demasiado largo bloquea esa exportación con un aviso para dividirlo.

Copiar actividad aprobada permite elegir una solicitud desde una lista; sólo copia título, fecha/hora, lugar y nombre del ministerio. No incluye nombres ni correos de contacto. El editor actual usa composiciones tipográficas y el logotipo original; todavía no incluye fotografías ni generación creativa automática.

`202612030002_carousels.sql` agrega tablas privadas por RLS y RPC de lectura completa y guardado atómico con revisión y clave de reintento. `tests/remote-carousel-smoke.sql` verifica 1001 diapositivas sin truncar, permisos y conflicto concurrente, con rollback. No hay un número fijo de diapositivas; el documento tiene límite práctico de 1 MB y el ZIP de 100 MiB.

## Editor visual por capas — etapa 1

En Carruseles, abrir o crear una diapositiva y elegir **Editar libremente por capas**. La conversión conserva textos, fotografía y logo como elementos independientes. Añadir texto, figura, logo o fotografía de Fototeca; seleccionar en la lista o en el lienzo. Arrastrar para mover, usar el tirador para cambiar tamaño o introducir medidas. Flechas mueven1px; Mayús+flechas10px. Se puede ordenar, bloquear, ocultar, duplicar, quitar, alinear al lienzo, cambiar opacidad y fondo. Textos: color, tamaño, negrita, cursiva, alineación y mayúsculas/minúsculas. Deshacer/rehacer conserva hasta50 estados durante la edición; al descartar o reabrir comienza con la versión cargada.

Guardar carrusel conserva escenas completas en Supabase con el mismo control de revisión/reintento. No hay llamadas a ChatGPT por cada edición. Descargar PNG/ZIP usa el mismo modelo; avisa de fotos ausentes o texto que excede su caja horizontal o verticalmente. Hasta100 capas por diapositiva, límite de documento1MiB y sin número fijo de diapositivas. Las diapositivas anteriores siguen disponibles sin convertirlas.

Fototeca: registrar participante y cargar JPEG/PNG/WebP hasta5MiB; el navegador genera una copia de hasta1600px sin metadatos. Cada objeto usa UUID, es privado y se descarga mediante sesión; las URLs de memoria se liberan al salir. Los reintentos conservan archivo e identificador. Las imágenes no se publican en GitHub ni en web/. Los objetos registrados son inmutables y no se eliminan desde la interfaz para proteger diseños existentes.

Esta etapa no incluye importación de tipografías, guías arrastrables, degradados, quitar fondos, retoque de color, PSD/AI ni integración de escritorio Adobe. Estas funciones corresponden a las etapas siguientes.
