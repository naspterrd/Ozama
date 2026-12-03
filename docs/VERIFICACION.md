# Verificación de infraestructura — 2 de diciembre de 2026

Proyecto creado en organización OZAMA STUDIO con costo de creación confirmado en US$0/mes. Estado ACTIVE_HEALTHY y PostgreSQL 17.12. Ningún sitio Netlify desplegado ni servicio de pago activado.

## Confirmado en la instancia real

- Migraciones `ozama_core` y `ozama_initial_ministries` registradas.
- 22 ministerios; 9 tablas de aplicación con RLS habilitado.
- Receptor almacenado en `private.settings`, sin acceso anónimo.
- Bucket `participant-photos`: privado; 5 MiB; JPEG, PNG, WebP.
- Anónimo sin lectura de tablas personales; usuario autenticado externo sin datos ni administración.
- Formulario sólo con token válido; campos obligatorios exigidos; revocación efectiva.
- Solicitud válida y outbox pending creadas atómicamente durante prueba.
- Prohibición de borrar solicitudes o cambiar su ministerio de origen.
- Todos los datos temporales de prueba revertidos; base sin solicitudes ni tokens de prueba.

La prueba `tests/remote-smoke.sql` usa los roles PostgreSQL reales anon/authenticated en una transacción de la conexión de administración. No es una prueba HTTP del frontend ni un inicio de sesión Auth. Se ejecutó sólo en la instalación vacía inicial; no repetir sobre ministerios/enlaces que ya hayan sido administrados sin adaptar la preparación.

## Pendiente

Crear los dos usuarios iniciales en Authentication y aplicar `.private/provision_initial.sql` para vincularlos al equipo. Actualmente Auth y equipo tienen 0 usuarios. Los datos personales de provisión nunca se publican en este repositorio.

Probar login real, sesión del administrador/editor y cargas mediante Storage API. No se cargaron fotografías reales. Las pruebas locales de equipo/admin usan contratos mínimos Auth/Storage; las pruebas remotas sólo comprueban anonimato y usuario externo hasta disponer de usuarios reales.

No se publicaron formularios web, ni se generaron enlaces reales para distribución, ni se configuró envío de correo. La cola no prueba recepción en bandeja. Los 22 formularios pueden habilitarse con `rotate_form_link` cuando exista un administrador autenticado y el frontend.

## Avisos revisados de Supabase

Los chequeos de seguridad, rendimiento y salud terminaron; no reportaron hallazgos críticos. Quedan avisos sobre funciones con privilegios controlados accesibles a anónimos/autenticados: los dos puntos de formulario requieren token, y las operaciones administrativas comprueban pertenencia y rol dentro de la función. Son accesos intencionales; no se cambió a SECURITY INVOKER porque impediría la recepción sin exponer tablas. Referencias: [funciones anónimas](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) y [funciones autenticadas](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).

Hay también [políticas de lectura superpuestas](https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies) en tres tablas: lectura de equipo y gestión de administrador. Es un aviso de rendimiento; ambas rutas exigen pertenencia activa. No se afirma que el informe esté libre de advertencias.

## Actualización del 3 de diciembre

Ambos usuarios iniciales existen en Auth, están confirmados y quedaron vinculados como administradores activos. Se verificaron sus permisos SQL reales, incluida una prueba temporal de editor sin escalamiento, con rollback.

Frontend: 14 pruebas de dominio/DOM aprobadas; validan rechazo sin sesión, cuenta externa, errores de acceso, formularios, XSS como texto, rol editor, cargas tardías y carrera de logout, foco tras confirmar y selección de ministerio por identificador sin escribir. La lista desplegable se actualiza tras crear un ministerio. Compilación aprobada; paquete web revisado sin contactos iniciales ni credenciales privilegiadas. Sólo se publica `web/`.

Revisión visual del acceso en escritorio 1280×800 y móvil 390×844, claro/oscuro. Login real con contraseña todavía pendiente; no afirmar piloto completo ni carga real de fotografías ni entrega SMTP.

Publicación final: Netlify reportó `ready` en producción, sitio https://ozama-studio.netlify.app. La versión publicada incluye el selector desplegable solicitado. Despliegue manual por API con sesión CLI existente, sin mostrar ni guardar credenciales. No está enlazado aún el despliegue automático desde GitHub.

## Fase de solicitudes completada

Migración activity_request_workflow aplicada en Supabase. 29 pruebas de dominio/DOM y la suite PostgreSQL local aprobadas. La revisión independiente encontró una página que quedaba vacía al aprobar el último pendiente; se corrigió con prueba que primero falló y luego pasó. También se comprobaron pérdida de conexión en formularios, rotación incierta y desmontaje de bandeja al cerrar sesión.

`tests/remote-requests.sql` pasó en PostgreSQL real: recepción/reintento único, separación anónima, aprobación/rechazo/reapertura con autor y fecha, rechazo de revisión concurrente y revocación. Todos sus datos se revirtieron. El piloto HTTP anónimo de Escuela Sabática comprueba endpoint real y reintento idempotente; sus datos sintéticos se eliminan de forma acotada al recibo generado. El enlace piloto queda privado, nunca en Git.

La interfaz de directorio/fotografías y el transporte de correo siguen pendientes. La outbox permanece pending; un recibo sólo confirma que la solicitud quedó registrada para revisión.

## Editor de carruseles — 3 de diciembre de 2026

Migración `carousel_editor` aplicada. Suite PostgreSQL local y 39 pruebas de dominio/DOM aprobadas. Revisión independiente detectó lectura truncada a 1000 diapositivas y ajuste del pie que omitía el tamaño mínimo: ambos corregidos con regresiones.

La prueba remota `remote-carousel-smoke.sql` pasó: guardado/reintento idempotente, recuperación ordenada de 1001 diapositivas mediante JSON escalar, rechazo de revisión obsoleta, escritura directa, lectura/guardado de usuario externo y anónimo. Datos sintéticos revertidos. Las solicitudes existentes se preservan.

Prueba local del editor con datos ficticios en navegador: añadir, editar, guardar, vista previa y controles de exportación. El exportador real generó un PNG y un ZIP que se inspeccionaron: cada PNG mide 1080 × 1440; el ZIP conserva nombre/orden y supera verificación CRC. Móvil 390 px sin desbordamiento horizontal. La prueba local no sustituye un recorrido de guardado HTTP con la sesión real del usuario.

Advisors revisados: avisos de funciones privilegiadas son accesos intencionales con comprobación de pertenencia/token dentro del cuerpo. Las dos tablas privadas sin políticas deniegan acceso por diseño. Sigue desactivada la comprobación de contraseñas filtradas; no se cambió el plan ni se activaron servicios de pago. El directorio/fotografía y la entrega de correo continúan pendientes.

## Fototeca y capas — etapa 1

60 pruebas de dominio/DOM y suite PostgreSQL local aprobadas. Nuevas migraciones: private_photo_library y visual_layer_editor. Escena versionada con validación estricta de propiedades, coordenadas, colores, IDs y referencias privadas; lectura/guardado conserva capas y control de concurrencia. Las diapositivas anteriores aceptan escena nula.

Revisión independiente corrigió: reintento de Storage400 Asset Already Exists, invalidación de fotos retenidas al recorrer el catálogo, controles de diapositivas omitidos en modo capas, desborde horizontal no detectado y recuperación de cambios descartados por Deshacer. Pruebas de regresión confirmadas.

Navegador local con datos ficticios: registrar participante, seleccionar archivo PNG, preparar copia, elegir foto desde lista, convertir a capas, editar texto y alineación/tamaño, arrastrar/redimensionar, guardar y reabrir. Exportador real produjo PNG1080×1440 y ZIP con CRC válido. Vista móvil390px sin desbordamiento horizontal. Las fotos permanecen completas, sin recortar. La prueba local usa API ficticia y no sustituye la carga HTTP autenticada real de Storage; esa comprobación requiere sesión del usuario. No se solicitaron ni leyeron contraseñas.

Prueba remota `tests/remote-layers-smoke.sql`: PASS en Supabase. Conserva escena, orden, coordenadas y opacidad; verifica reintento único, revisión obsoleta, propiedades desconocidas, permisos y rechazo de registro sin archivo. Se revirtieron todos los registros ficticios. Ningún objeto de Storage se insertó o eliminó mediante SQL.
