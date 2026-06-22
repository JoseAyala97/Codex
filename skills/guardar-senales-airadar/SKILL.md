---
name: guardar-senales-airadar
description: Guardar, persistir, sincronizar o publicar senales de AI Radar desde snapshots JSON diarios hacia la API server-side de persistencia. Usar cuando el usuario pida guardar senales, persistir un radar diario, sincronizar snapshots con Supabase, publicar senales auditadas o probar dry-run de persistencia.
---

# Guardar Senales AI Radar

Persistir snapshots diarios de AI Radar sin saltarse el contrato local, la
auditoria de fuentes ni la API server-side.

## Flujo

1. Localizar la raiz del repositorio AI Radar que contiene
   `data/contracts/daily-signals.schema.json` y `snapshots/daily/`.
2. Identificar el snapshot solicitado. Si el usuario no indica fecha, usar el
   snapshot diario mas reciente.
3. Leer el JSON completo y validar que sea parseable.
4. Validar el snapshot contra `data/contracts/daily-signals.schema.json`.
5. Exigir para nuevas persistencias:
   - `contractVersion: "1.0.0"`;
   - `sourceFallback`;
   - `signals[].id` como slug estable;
   - fuentes con `name`, `url` y `sourceType`.
6. Ejecutar `$verify-ai-news-sources` antes de publicar o guardar como
   confirmado. No marcar ni aceptar `confirmed` si la certificacion no alcanza.
7. Si existe `scripts/audit_snapshot.py`, ejecutar:

```powershell
python scripts/audit_snapshot.py snapshots/daily/YYYY-MM-DD.json --strict
```

8. Respetar `AIRADAR_DRY_RUN=true` como default seguro. En dry-run, validar y
   reportar lo que se guardaria sin llamar a Supabase.
9. Si existe una API server-side, guardar solo mediante esa API. En este repo,
   usar `POST /api/snapshots` y conservar `AIRADAR_DRY_RUN=true` salvo que el
   usuario apruebe escritura real. No insertar directamente en Supabase desde el
   agente.
10. Registrar el resultado: fecha, cantidad de senales, veredicto de auditoria,
    dry-run o persistencia real, y errores explicitos si los hay.

## API Server-Side

Cuando exista `api/`, usar estos contratos:

- `POST /api/snapshots`: recibe un snapshot completo, valida contrato, ejecuta
  auditoria y persiste snapshot, senales y fuentes.
- `GET /api/snapshots/:date`: devuelve el snapshot reconstruido o el
  `raw_snapshot` persistido.

Esperar y reportar errores con codigos claros:

- `contract_invalid`;
- `snapshot_duplicate`;
- `signal_duplicate`;
- `source_duplicate`;
- `audit_failed`;
- `persistence_disabled`;
- `credentials_missing`;
- `supabase_error`.

## Supabase

Requerir aprobacion antes de conectar un proyecto, crear un proyecto de
desarrollo, aplicar migraciones, instalar dependencias o insertar datos reales.

Usar `SUPABASE_SERVICE_ROLE_KEY` solo en server-side. Nunca colocar esa clave en
frontend, snapshots, logs, respuestas ni variables publicas.

Si no existe API server-side, detener la persistencia real y devolver un plan de
implementacion o un dry-run validado. No escribir directamente en tablas como
atajo.

## Compatibilidad Local

Mantener `snapshots/daily/YYYY-MM-DD.json` como respaldo reproducible. Despues de
cambios de persistencia, ejecutar:

```powershell
python -m unittest discover -s test -p "test_*.py" -v
```

Si el comando falla, comunicar el error concreto y no asumir que Supabase esta
sincronizado.
