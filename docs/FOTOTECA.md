# Fototeca privada y plantillas de carrusel

Continuación autorizada de las funciones pendientes. Se conserva Supabase/Netlify Free y el editor existente.

## Diseño
Registrar participantes (expositor, adorador, agrupación) con nombre y título profesional opcional. Subir JPEG/PNG/WebP desde el equipo autenticado, hasta 5 MiB; preparar una copia máxima 1600 px en el navegador para quitar metadatos y reducir transferencia. No se cargan originales automáticamente ni se añaden fotografías a la publicación estática.

La alternativa elegida por implementación es usar el bucket privado existente y descargar con la sesión del equipo. Se descartan URLs públicas; frente a enlaces firmados se prefieren blobs temporales en memoria, revocados al salir. Cada archivo usa UUID y se registra tras confirmar su existencia. Los reintentos reutilizan identificador y archivo. Si la carga queda incierta se ofrece reintentar; nunca se anuncia éxito sin registrar la foto. No se sobrescriben ni eliminan objetos usados por carruseles.

Fototeca permite seleccionar un participante y sus fotos. El editor elige una foto desde esa misma lista, guarda sólo photo_id y muestra el resultado. Dos plantillas adicionales: texto centrado y retrato con imagen completa, sin recortar caras. Conservar el diseño editorial existente como predeterminado y el logotipo original. La foto debe cargar para exportar: fallo visible, sin omitirla silenciosamente. Los datos de contacto de solicitudes nunca se copian.

## Plan de ejecución
- [x] Probar validación de referencia y plantillas, selección y limpieza de recursos; añadir regresiones primero.
- [x] Migrar carousel_slides con layout/photo_id, lectura y guardado compatibles; registrar fotos por RPC con verificación de Storage; probar permisos y reintento en PostgreSQL local.
- [x] Implementar servicio de participantes/fotos y preparación de imágenes; interfaz Fototeca con listas paginadas, alta/edición y carga con reintento estable.
- [x] Integrar selección de fotos, plantillas y carga autenticada en vista previa/exportación; cancelar respuestas tardías al salir.
- [x] Revisar independientemente y verificar navegador con fotos sintéticas, PNG y ZIP; aplicar y probar base remota sin datos de prueba persistentes.
- [x] Publicar sólo web, verificar versión y permisos, respaldar código en GitHub.

Correo y generación creativa asistida siguen como integraciones separadas: requieren proveedor/transporte gratuito configurado; no se solicitan secretos ni se envían mensajes en esta fase.
