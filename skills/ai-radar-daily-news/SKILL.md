---
name: ai-radar-daily-news
description: Buscar noticias recientes de inteligencia artificial, contrastarlas y convertirlas en senales estructuradas de AI Radar con fuentes, evidencia, impacto, accion y estado. Usar cuando el usuario pida noticias, novedades, lanzamientos, tendencias o un radar diario de IA; usar cuando pida generar, actualizar o resumir esas noticias como JSON diario. Si pide guardar, persistir, sincronizar o publicar senales, delegar la persistencia a guardar-senales-airadar.
---

# AI Radar Daily News

Convertir noticias recientes de IA en senales accionables, trazables y
reproducibles.

## Preparar fuentes

Consultar Notion antes de buscar noticias:

1. Buscar la base de datos `AI Radar Sources` y consultar su data source. Si la
   integracion MCP no permite leer filas activas, usar
   `python scripts/sync-sources.py --output config/sources.json` con
   `NOTION_API_KEY` y `NOTION_DATABASE_ID` cuando existan.
2. Leer las filas con `Status` igual a `Activa`. Exigir `Source`, `Type` y
   `URL`; conservar `Notes` y `Last Reviewed` cuando existan.
3. Normalizar y escribir `config/sources.json` como cache usando este formato:

```json
{
  "version": 1,
  "generated_at": "YYYY-MM-DDTHH:MM:SSZ",
  "source": {
    "kind": "notion",
    "database": "AI Radar Sources",
    "database_url": "https://...",
    "data_source_url": "collection://..."
  },
  "sources": [
    {
      "name": "Nombre",
      "type": "Fuente oficial",
      "url": "https://...",
      "notes": "Uso esperado",
      "last_reviewed": "YYYY-MM-DD"
    }
  ]
}
```

Ordenar `sources` por `type` y `name`. Crear `config/` si no existe. El cache
es local y no debe confirmarse en Git.

Si Notion no responde, su esquema no es utilizable o no devuelve fuentes
activas, continuar con un `config/sources.json` parseable que contenga al menos
una fuente. Si tampoco existe un cache utilizable, hacer descubrimiento abierto
en internet. En ambos casos incluir en la respuesta:

- `source_fallback.used: true`;
- `source_fallback.reason`;
- `source_fallback.cache_generated_at`, si se uso cache.

Cuando Notion responda correctamente, reportar `source_fallback.used: false`.
Al persistir un snapshot, guardar el mismo estado como `sourceFallback` para
respetar la convencion camelCase del contrato.

## Distribuir busqueda

1. Agrupar las fuentes activas por `type`.
2. Crear un subagent por cada grupo no vacio y entregarle solo las fuentes de
   ese grupo, la consulta y la fecha de corte.
3. Ejecutar los subagents en paralelo cuando las herramientas disponibles lo
   permitan.
4. Pedir a cada subagent candidatos con URL, fecha, hechos observados y
   limitaciones. No permitir que marque una senal como confirmada.
5. Consolidar, deduplicar y certificar los candidatos en el agente principal.

Usar los grupos para sus fortalezas:

- `Fuente oficial`: anuncios y documentacion primaria.
- `Repo tecnico`: releases, commits, issues y cambios verificables.
- `Comunidad`: senales tempranas que requieren contraste.
- `Medio secundario`: corroboracion y contexto independiente.

## Flujo

1. Preparar las fuentes y distribuir la busqueda por subagent.
2. Buscar informacion reciente usando fechas absolutas y priorizando hechos
   publicados o actualizados en los ultimos dias.
3. Seleccionar cinco noticias, salvo que el usuario indique otra cantidad.
   Priorizar impacto, evidencia verificable, novedad y accionabilidad.
4. Deduplicar coberturas del mismo hecho y agruparlas como una sola senal.
5. Aplicar `$verify-ai-news-sources` a cada senal antes de presentarla o
   guardarla.
6. Contrastar cada senal con al menos una fuente primaria autentica y una
   fuente independiente. Si no existen ambas, no marcarla como `confirmed`.
7. Separar hechos confirmados de afirmaciones del proveedor, rumores y
   analisis.
8. Incluir enlaces, veredicto de certificacion, inferencias y
   `source_fallback`.

## Estados

- `confirmed`: existe evidencia primaria suficiente y corroboracion.
- `partially-confirmed`: el hecho central esta corroborado, pero faltan validar
  afirmaciones relevantes.
- `announced`: existe anuncio verificable, pero su ejecucion o disponibilidad
  sigue pendiente.
- `reported`: existe cobertura creible sin confirmacion primaria suficiente.
- `watch`: senal temprana que requiere seguimiento.

## Fortaleza De Evidencia

- `high`: fuente primaria y corroboracion independiente.
- `medium`: varias fuentes coincidentes, pero faltan pruebas primarias o
  validacion independiente.
- `low`: una fuente, cobertura indirecta o afirmaciones no verificadas.

## Persistencia

Este skill genera snapshots reproducibles; no debe escribir en Supabase ni en
otra persistencia server-side.

Cuando el usuario pida generar o actualizar el JSON local:

1. Inspeccionar primero el repositorio y reutilizar el contrato existente.
2. Si no existe, crear un JSON Schema versionado que exija fecha, consulta,
   criterios, senales y `sourceFallback`.
3. Guardar el contrato en `data/contracts/daily-signals.schema.json`, salvo que
   el repositorio establezca otra convencion.
4. Guardar el resultado en `snapshots/daily/YYYY-MM-DD.json`.
5. Validar que el JSON sea parseable y que cada senal cumpla los campos
   obligatorios.
6. Exigir `sourceFallback` y campos compatibles con `contractVersion: "1.0.0"`
   para nuevos snapshots.

Cuando el usuario pida guardar, persistir, sincronizar o publicar senales,
delegar a `$guardar-senales-airadar`. La persistencia real debe pasar por API
server-side y auditoria; no insertar directamente en Supabase desde este skill.

## Formato De Respuesta

Presentar primero las senales en espanol claro. Mantener los nombres de campos
del contrato en ingles cuando se escriba JSON. Indicar la fecha exacta de
corte, el estado de `source_fallback` y cualquier limitacion importante.
