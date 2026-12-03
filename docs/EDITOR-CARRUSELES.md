# Editor persistente de carruseles

Implementación autorizada por «adelante» tras solicitar «Añadir diapositiva».

- Sección privada Carruseles, accesible al equipo activo. Crear, reabrir y guardar carruseles con cantidad variable de diapositivas; no fijar su número por plantilla.
- Botón «Añadir diapositiva» siempre visible en edición; elegir portada, actividad, libre o cierre, editar título/texto/pie y una paleta de interfaz propuesta. Ordenar, duplicar y quitar con confirmación, manteniendo al menos una diapositiva.
- Guardado atómico de documento y orden en Supabase. RLS y RPC con revisión esperada contra conflictos; clave de guardado para reintentos. Sin datos personales incrustados en el sitio ni guardados en localStorage.
- Vista previa y exportación PNG 1080 × 1440 desde el mismo renderizador. ZIP con todas las imágenes en su orden. Si el texto no cabe, avisar y pedir dividirlo en otra diapositiva; no recortarlo silenciosamente.
- Poder copiar título, fecha/hora y lugar de una solicitud aprobada; no trasladar automáticamente correos ni nombres de contacto a imágenes destinadas a publicación.
- Avisar de cambios sin guardar al salir del editor. Cerrar sesión siempre borra la vista privada.

Plan: pruebas de dominio/DOM y migración PostgreSQL local; implementar y verificar renderer/ZIP; aplicar migración sólo después de pruebas; comprobar autorización y persistencia remotas con datos sintéticos transaccionales; revisión independiente; publicar en el mismo Netlify Free y guardar fuente en GitHub. Sin nuevo servicio de pago, generación de imágenes, envío de correos ni fototeca en esta entrega.

El límite técnico de tamaño de guardado es 1 MiB de JSON, no un número de diapositivas impuesto por plantilla. Es un editor de texto y composición; las fotografías privadas y la producción creativa asistida quedan para otra integración.
