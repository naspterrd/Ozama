# OZAMA STUDIO — Infraestructura

Solicitud de ejecución: implementar la arquitectura Supabase/PostgreSQL previamente aprobada. No reabrir decisiones de plataforma ni solicitar secretos.

1. Probar migraciones en PostgreSQL local aislado, con contratos mínimos de Auth y Storage; probar RLS con roles anon, authenticated y administrador.
2. Crear ministerios editables, equipo, directorio, solicitudes, formularios revocables, fototeca privada y cola de notificaciones. Las eliminaciones con historial archivan.
3. Sembrar los 22 ministerios; separar nombres/correos iniciales en un archivo local excluido del repositorio. No crear contraseñas ni enviar invitaciones sin configurar Auth.
4. Preparar repositorio y guía de aplicación/verificación. Sin Supabase conectado: entregar SQL y pasos concretos; no afirmar despliegue ni entrega de correo.

Decisiones de implementación: ambos integrantes iniciales tendrán administración; enlaces con token de alta entropía, sólo se guarda su hash. Formularios públicos de envío, sin lectura pública de directorio/fotos. Campos mínimos provisionales: título, fecha/hora con zona, lugar, nombre y correo del solicitante; los administradores pueden añadir campos obligatorios. Adjuntos públicos quedan para una siguiente integración con validación de carga; fototeca disponible al equipo autenticado. Notificaciones quedan en cola hasta conectar un transporte gratuito. No asociar el sitio Netlify de otro producto.

Verificación: ministerios=22, envío válido/incompleto, revocación, inactivo, anon sin lectura, usuario externo sin acceso, equipo sin escalamiento, administración y archivo con historial, Storage privado. Pruebas locales no prueban una instancia Supabase real.
