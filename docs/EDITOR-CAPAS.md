# Editor visual — etapa 1

Autorizado por «vamos con el paso que sigue» tras el análisis. Mantener datos privados, Supabase/Netlify Free y no llamadas de IA por interacción.

Modelo scene version1: fondo y hasta100 elementos independientes: texto, logo, fotografía privada y figura. Coordenadas1080×1440, orden de capas, identificadores, visibilidad, bloqueo y opacidad. Textos con tamaño, color, peso, cursiva, alineación, mayúsculas/minúsculas. Mover con puntero o coordenadas, cambiar tamaño con tirador o medidas, duplicar/quitar, traer delante/enviar detrás y alinear al lienzo. Historial local de50 cambios para deshacer/rehacer. No guías dentro de las imágenes exportadas.

Conversión explícita de diapositivas anteriores a capas conservando el original hasta guardar. Vista previa y exportación usan el mismo modelo/renderizador. Fotografías sólo por UUID; sin URLs privadas en JSON. Avisar de fotos faltantes y texto fuera de caja antes de exportar. Guardado atómico por revisión y clave de reintento, autorización comprobada en base.

Implementación: layers.js (dominio), layer-renderer.js (dibujo), layer-editor.js (interacción), migración0004 y contratos de guardado. Integrar la fototeca pendiente0003 y corregir incidencias antes de publicar. Pruebas de dominio/DOM/SQL, revisión independiente, navegador con datos ficticios, migraciones remotas, publicación y respaldo GitHub. Conservar carruseles anteriores.

Esta etapa no incluye fuentes locales, degradados, máscaras de fondo, PSD/AI ni sincronización Adobe. Se incorporarán en las etapas siguientes sobre esta estructura.
