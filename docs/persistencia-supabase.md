# Persistencia Supabase Para AI Radar

Este documento define el diseno versionado para persistir snapshots diarios de
AI Radar en Supabase sin reemplazar todavia el flujo local basado en JSON.

## Estado Actual

El repositorio conserva snapshots reproducibles en
`snapshots/daily/YYYY-MM-DD.json` y valida su forma con
`data/contracts/daily-signals.schema.json`. Ese contrato sigue siendo la fuente
local de intercambio para generar, auditar, consultar y reconstruir senales.

Existe una primera ruta server-side bajo `api/`:

- `GET /api/snapshots`: lista fechas disponibles desde Supabase.
- `GET /api/snapshots/:date`: devuelve el `raw_snapshot` persistido.
- `POST /api/snapshots`: valida contrato y persiste snapshots cuando la
  escritura real esta habilitada.

Tambien existe la migracion
`supabase/migrations/20260622000000_create_airadar_persistence.sql`.
Cualquier creacion de proyecto, instalacion de dependencias, aplicacion de
migraciones o insercion de datos reales sigue requiriendo aprobacion expresa.

## Proyecto Supabase

Usar un proyecto Supabase de desarrollo dedicado para AI Radar antes de tocar
produccion.

Registrar estos datos cuando el proyecto exista:

- `project_ref`: `ttwklqfvkguevmckjfsw` para el proyecto de desarrollo
  observado durante la prueba E2E del 2026-06-22.
- Region: `us-west-2`.
- Owner responsable: pendiente.
- Entorno: desarrollo.

Politica: no usar produccion para pruebas, migraciones iniciales ni cargas
historicas. Validar primero el flujo con `AIRADAR_DRY_RUN=true`.

## Variables De Entorno

Usar variables server-side y no confirmarlas en Git:

- `SUPABASE_URL`: URL del proyecto Supabase.
- `SUPABASE_SERVICE_ROLE_KEY`: clave privada solo para API server-side, nunca
  para frontend, snapshots, logs ni respuestas.
- `SUPABASE_ANON_KEY`: solo si mas adelante hay lectura publica controlada.
- `AIRADAR_PERSISTENCE_ENABLED=true|false`: habilita o deshabilita escritura.
- `AIRADAR_DRY_RUN=true|false`: ejecuta validacion sin insertar filas.
- `AIRADAR_ENV=development|production`: bloquea operaciones de riesgo fuera del
  entorno esperado.

Default seguro: `AIRADAR_PERSISTENCE_ENABLED=false`,
`AIRADAR_DRY_RUN=true` y `AIRADAR_ENV=development`.

## Modelo De Datos

Tablas minimas propuestas:

### `airadar_snapshots`

- `id uuid primary key default gen_random_uuid()`
- `snapshot_date date not null unique`
- `contract_version text not null`
- `generated_at timestamptz not null`
- `query text not null`
- `selection_criteria jsonb not null`
- `source_fallback jsonb not null`
- `raw_snapshot jsonb not null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

### `airadar_signals`

- `id uuid primary key default gen_random_uuid()`
- `snapshot_id uuid not null references airadar_snapshots(id) on delete cascade`
- `signal_slug text not null`
- `title text not null`
- `category text not null`
- `status text not null`
- `evidence_strength text not null`
- `impact_level text not null`
- `action text not null`
- `evidence jsonb not null`
- `impact jsonb not null`
- `raw_signal jsonb not null`
- `created_at timestamptz not null default now()`

Crear constraint unico `(snapshot_id, signal_slug)` para hacer idempotente el
guardado de senales de un mismo dia.

### `airadar_signal_sources`

- `id uuid primary key default gen_random_uuid()`
- `signal_id uuid not null references airadar_signals(id) on delete cascade`
- `name text not null`
- `url text not null`
- `source_type text not null`
- `created_at timestamptz not null default now()`

Crear constraint unico `(signal_id, url)` para impedir fuentes duplicadas en una
senal.

### `airadar_validation_runs`

- `id uuid primary key default gen_random_uuid()`
- `snapshot_id uuid references airadar_snapshots(id) on delete set null`
- `verdict text not null`
- `audit_output jsonb not null`
- `created_at timestamptz not null default now()`

## Seguridad Supabase

Mantener la escritura en una API server-side. No escribir directamente a
Supabase desde un agente si existe la API.

Como las tablas estarian en el esquema `public`, habilitar RLS en todas antes de
exponerlas mediante Data API. No conceder acceso a `anon` ni `authenticated`
hasta definir un modelo de lectura concreto. Si se agregan vistas, usar
`security_invoker` cuando aplique o mantenerlas fuera de esquemas expuestos.

La clave `service_role` solo puede vivir en entorno server-side. Nunca usar
variables con prefijo publico para esa clave.

## API Server-Side

Endpoints implementados bajo `api/`:

- `POST /api/snapshots`: valida el contrato JSON y guarda el snapshot, las
  senales y las fuentes en Supabase. `AIRADAR_DRY_RUN` es `true` por defecto.
- `GET /api/snapshots`: devuelve fechas persistidas.
- `GET /api/snapshots/:date`: devuelve el `raw_snapshot` persistido.

Errores esperados:

- `400 contract_invalid`: el JSON no cumple
  `data/contracts/daily-signals.schema.json`.
- `409 snapshot_duplicate`: ya existe un snapshot para `snapshot_date`.
- `409 signal_duplicate`: se repite `signal_slug` dentro del snapshot.
- `409 source_duplicate`: se repite una URL de fuente para una senal.
- `422 audit_failed`: la auditoria no permite publicar la senal como
  confirmada.
- `503 persistence_disabled`: `AIRADAR_PERSISTENCE_ENABLED` no esta activo.
- `503 credentials_missing`: faltan credenciales server-side.
- `502 supabase_error`: Supabase rechazo la operacion.

## Skills Afectadas

`skills/guardar-senales-airadar` gobierna solicitudes de guardar, persistir,
sincronizar o publicar snapshots de AI Radar.

`skills/ai-radar-daily-news` debe limitarse a buscar, contrastar y generar el
snapshot reproducible. Cuando el usuario pida guardado server-side, debe delegar
a `guardar-senales-airadar`.

`skills/consult-ai-radar-signals` sigue consultando snapshots JSON locales hasta
que exista un comando o API de lectura desde Supabase.

## Validacion

Antes de guardar:

1. Validar JSON contra `data/contracts/daily-signals.schema.json`.
2. Exigir `contractVersion: "1.0.0"` y `sourceFallback` en nuevas
   persistencias. La API lo valida mediante `src/snapshot-contract.js`; el
   contrato JSON conserva compatibilidad de lectura con snapshots historicos.
3. Ejecutar auditoria con `verify-ai-news-sources`; si existe un archivo
   compatible, usar `scripts/audit_snapshot.py <snapshot.json> --strict`.
4. Ejecutar `python -m unittest discover -s test -p "test_*.py" -v` para no
   romper la consulta local.

Cuando exista API, probar:

- Snapshot valido.
- Snapshot invalido.
- Fuente duplicada.
- Reintento del mismo dia.
- `AIRADAR_DRY_RUN=true`.
- Credenciales ausentes.

En Supabase, confirmar que indices y constraints impiden duplicados por
`snapshot_date`, `(snapshot_id, signal_slug)` y `(signal_id, url)`.

Nota 2026: Supabase cambio el comportamiento de exposicion automatica de tablas
en el Data API. La migracion incluye `grant` explicitos para `service_role` y
mantiene RLS habilitado en las tablas de `public`.

## Aprobaciones Requeridas

Pedir aprobacion antes de:

- Conectar el plugin Supabase al proyecto correcto.
- Crear un proyecto Supabase de desarrollo.
- Aplicar migraciones SQL.
- Instalar dependencias Node como `@supabase/supabase-js`.
- Insertar snapshots reales o sincronizar datos historicos.

## Riesgos

- Exposicion accidental de `SUPABASE_SERVICE_ROLE_KEY`.
- Divergencia entre snapshots JSON y filas normalizadas.
- Duplicados por reintentos de guardado.
- Senales publicadas como `confirmed` sin certificacion suficiente.
- Acoplar busqueda y persistencia de forma que sea dificil probarlas por
  separado.

Mitigacion por defecto: desarrollo primero, dry-run activo, API server-side como
unica ruta de escritura y JSON local como respaldo reproducible.
