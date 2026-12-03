# Editor de carruseles — requisito de flexibilidad

Solicitud del usuario, 3 de diciembre de 2026: poder añadir diapositivas cuando haga falta.

El editor incluye un botón visible «Añadir diapositiva» dentro del carrusel actual. No fijar el número de diapositivas por plantilla ni exigir modificar código para ampliar una agenda. Las diapositivas añadidas deben guardarse como parte del carrusel y conservar su orden al volver a abrirlo y al exportarlo. Las plantillas proporcionan un punto de partida; no limitan la cantidad de contenido.

Estado: implementado. El editor guarda las diapositivas y su orden en Supabase; permite añadir, duplicar, ordenar, quitar y exportar PNG/ZIP. No fija cantidad por plantilla; aplica límites prácticos de tamaño. Ver `EDITOR-CARRUSELES.md`.
