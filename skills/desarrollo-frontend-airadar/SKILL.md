---
name: desarrollo-frontend-airadar
description: Desarrollar, revisar o mejorar interfaces frontend de AI Radar con HTML, CSS y JavaScript sin frameworks salvo adopcion explicita del repositorio. Usar cuando la tarea implique dashboard, UI, componentes, estados visuales, consumo de datos, fixtures, responsive design, accesibilidad, pruebas visuales, capturas, consola del navegador o validacion de una experiencia frontend de AI Radar.
---

# Desarrollo Frontend AI Radar

Construir frontend de AI Radar con datos verificables, estados completos y
validacion visual reproducible. No inventar APIs, datos, comandos ni servicios:
usar APIs reales descubiertas en el repositorio o fixtures declarados.

## Flujo

1. Inspeccionar el repositorio antes de implementar. Confirmar si existen
   `public/`, `src/`, `api/`, `data/`, `snapshots/`, `package.json`, tests o
   scripts versionados relevantes.
2. Definir la fuente de datos antes de disenar la UI:
   - Usar API real solo si existe endpoint versionado o contrato claro.
   - Usar fixtures locales solo si estan declarados en `data/`, `snapshots/` o
     un archivo nuevo con formato estable y proposito evidente.
   - Si faltan datos, crear fixtures minimos y explicitos; documentar el
     contrato en el codigo o en una referencia versionada cercana.
3. Implementar con JavaScript, HTML y CSS sin frameworks, salvo que el
   repositorio ya haya adoptado otro stack. Mantener dominio y UI separados
   cuando exista logica reutilizable.
4. Cubrir estados de experiencia: carga, vacio, exito, error, datos parciales
   y actualizacion/refresco cuando aplique.
5. Verificar responsive, accesibilidad, consola limpia y capturas antes de
   terminar. Leer `references/frontend-qa.md` para la checklist obligatoria.
6. Reportar en la respuesta final que fuente de datos se uso, que estados se
   implementaron y que validaciones se ejecutaron.

## Reglas De Datos

- Exigir una de estas dos rutas: API real existente o fixture declarado.
- No simular `fetch('/api/...')` si el endpoint no existe.
- No ocultar datos hardcodeados dentro de componentes cuando representen
  senales, metricas o fuentes de AI Radar; moverlos a fixtures o contratos.
- Mantener nombres de campos estables y en ingles para JSON.
- Mostrar claramente estados `confirmed`, `partially-confirmed`, `announced`,
  `reported` y `watch` cuando la UI presente senales.
- Tratar fechas relativas como inestables; mostrar fechas absolutas en la UI
  cuando haya riesgo de confusion.

## Reglas De Interfaz

- Crear la experiencia usable como primera pantalla; evitar landing pages si el
  usuario pidio dashboard, app, herramienta o vista operativa.
- Priorizar densidad legible para analisis de senales: filtros, ranking,
  evidencia, fuente, impacto, accion y estado deben poder escanearse rapido.
- Implementar estados visuales reales, no solo textos placeholder.
- Usar controles semanticos: botones para acciones, inputs para filtros,
  enlaces para navegacion externa, tablas o listas estructuradas cuando mejoren
  comparacion.
- Mantener foco visible, contraste suficiente, labels accesibles y soporte de
  teclado para controles interactivos.
- Evitar que textos, tarjetas, botones o paneles se encimen en mobile o desktop.

## Validacion Obligatoria

Antes de finalizar una tarea frontend:

1. Ejecutar los comandos versionados disponibles para tests o validacion. No
   inventar comandos; si no existen, decirlo.
2. Abrir la UI en navegador o servidor local cuando aplique.
3. Revisar consola del navegador y corregir errores o advertencias evitables.
4. Tomar capturas al menos en desktop y mobile. Guardarlas como evidencia local
   temporal o describir donde quedaron si la herramienta las genera.
5. Probar estados principales usando fixtures, mocks declarados o rutas reales.
6. Incluir en la respuesta final la validacion hecha y cualquier brecha.

## Recursos

- `references/frontend-qa.md`: checklist de validacion visual, responsive,
  accesibilidad, consola limpia y capturas. Leerla antes de cerrar cualquier
  tarea frontend visible.
