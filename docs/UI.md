# Inicio de sesión y ministerios

Implementación autorizada por «adelante» después de activar ambas cuentas. Conservar Supabase, Netlify, US$0, español, móvil/escritorio y modos claro/oscuro.

## Entrega

Aplicación estática con SDK oficial Supabase empaquetado. Clave publicable exclusivamente. Login por correo/contraseña; sin registro público ni recuperación de contraseña ficticia mientras SMTP está pendiente. Comprobar usuario y pertenencia activa antes de cargar ministerios. Datos personales sólo dentro de sesión autorizada, sin datos de equipo incrustados en archivos públicos.

Panel con selector desplegable de ministerios y estado en URL; listado, responsables, alta/edición, activar/desactivar, restaurar archivo y eliminar/archivar mediante remove_ministry. Confirmación explícita para eliminación. No generar enlaces de formularios aún: no hay pantalla receptora publicada en esta fase.

Sesión: SDK oficial, refresco automático; invalidar vistas y solicitudes antiguas al salir. RLS mantiene autoridad. Mutaciones comprueban respuesta real antes de anunciar resultado. No guardar ministerios ni contraseñas en almacenamiento del navegador. Preferencia de tema sí se guarda.

Diseño: pantalla de trabajo, sin cifras ficticias. Logotipo original local, tipografía del sistema y superficies neutras con acento petróleo propuesto para interfaz (no se atribuye como paleta oficial). Tabla en escritorio y filas apiladas en móvil; controles de 44 px. Usar logo original blanco sobre superficie oscura, sin alterarlo.

## Plan de ejecución y comprobación

1. Escribir pruebas fallidas de validación, filtros y aislamiento de sesión; implementar dominio/servicio/UI.
2. Empaquetar dependencias; cabeceras CSP/noindex/no-referrer. Publicar sólo web/; .private, fotografías y pruebas quedan fuera.
3. Verificar controles DOM, estados vacío/error, login fallido, sesión externa rechazada, alta/edición/archivo con respuestas controladas, y cierre de sesión durante carga.
4. Probar límites API anónima contra Supabase real; comprobar escritorio/móvil con navegador disponible. No afirmar login real sin contraseña del usuario.
5. Revisar, guardar código y desplegar en un sitio Netlify nuevo y gratuito. Si la conexión no permite despliegue, preparar todo y utilizar el panel autorizado; no cambiar de proveedor ni habilitar servicios de pago.

Actualización solicitada el 3 de diciembre: seleccionar ministerios registrados sin escribir. El selector usa identificadores estables y se actualiza al crear, renombrar o eliminar. Sólo se escribe el nombre al crear un ministerio nuevo o renombrarlo.
