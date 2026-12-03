# Solicitudes por ministerio

Ejecución aprobada por «adelante» el 3 de diciembre de 2026.

1. Añadir recepción pública con enlace individual en fragmento `#solicitud=TOKEN`; no cargar directorio ni datos de sesión desde esta ruta. Ministerio fijado por el enlace; fecha, hora, actividad, lugar y contacto obligatorios. Conservar campos obligatorios extra de la configuración.
2. Gestión de enlaces sólo para administradores: generar/rotar, copiar y revocar. El token sólo se ve tras generarlo; metadatos sin token en la lectura normal. Caducidad del servidor y desactivación del ministerio siguen siendo autoridad.
3. Bandeja privada paginada para equipo activo: filtros por ministerio (desplegable) y estado, detalle, aprobar/rechazar y volver a pendiente. Comparar estado esperado para evitar sobrescribir una revisión concurrente y registrar autor/fecha de la última revisión.
4. RPC de recepción con clave UUID de idempotencia: un reintento no duplica solicitud ni outbox. No cambiar la RPC anterior ni exponer tablas a anónimos. Prueba PostgreSQL local antes de migrar; luego piloto SQL transaccional y HTTP anónimo real en Escuela Sabática.
5. Pruebas DOM de formularios, revocación, errores, navegación y aislamiento tras logout. Revisión independiente y corrección. Publicar sólo web/ en el mismo sitio gratuito. Conservar credenciales y enlaces piloto fuera de Git.

Sin fotografías en formulario público, directorio de participantes, correo enviado, automatizaciones ni nuevos servicios de pago en esta fase. La notificación sigue pending hasta configurar transporte. El mensaje de éxito sólo confirma recepción y revisión pendiente.

## Resultado

Pruebas locales: 28 casos de interfaz/dominio y suite PostgreSQL aprobadas. Prueba SQL transaccional remota aprobada. Revisiones guardan autor/fecha con control de concurrencia, y la recepción pública evita duplicados ante reintentos. No hay lectura pública de solicitudes ni acceso al directorio en el formulario.
