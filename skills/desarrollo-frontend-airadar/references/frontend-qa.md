# Frontend QA Checklist

Usar esta checklist antes de entregar cambios frontend de AI Radar.

## Datos

- Confirmar si la UI consume una API real existente o un fixture declarado.
- Validar que errores de carga muestran una recuperacion o mensaje accionable.
- Verificar estado vacio con cero senales o filtros sin resultados.
- Verificar datos parciales: senales sin fuente secundaria, sin accion o con
  evidencia baja no deben romper el layout.

## Estados

- Carga inicial.
- Exito con datos suficientes.
- Vacio.
- Error de red, parseo o contrato.
- Filtros activos sin resultados.
- Actualizacion o refresco si existe control para ello.

## Responsive

- Capturar desktop ancho.
- Capturar mobile estrecho.
- Revisar que no haya scroll horizontal accidental.
- Confirmar que tablas, listas, filtros y botones siguen siendo utilizables.
- Confirmar que texto largo de fuentes, titulos y URLs no se encima.

## Accesibilidad

- Navegar controles principales con teclado.
- Confirmar foco visible.
- Usar labels o `aria-label` para inputs y botones iconicos.
- Mantener orden logico de encabezados.
- Usar texto alternativo en imagenes informativas.
- No depender solo del color para comunicar estados.

## Consola Limpia

- Abrir DevTools o usar automatizacion de navegador para capturar errores.
- Corregir errores JavaScript, recursos 404 y promesas rechazadas.
- Investigar advertencias relevantes de accesibilidad, mixed content o APIs
  deprecadas cuando sean accionables.
- Reportar advertencias restantes si dependen de herramientas externas.

## Capturas

- Guardar o adjuntar capturas de desktop y mobile cuando la herramienta lo
  permita.
- Las capturas son evidencia de validacion; no confirmarlas en Git salvo que el
  usuario lo pida o el repositorio ya use snapshots visuales versionados.
- Si una captura revela layout roto, iterar antes de responder.
