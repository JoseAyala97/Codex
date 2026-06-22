create extension if not exists pgcrypto;

create table if not exists public.airadar_snapshots (
  id uuid primary key default gen_random_uuid(),
  snapshot_date date not null unique,
  contract_version text not null,
  generated_at timestamptz not null,
  query text not null,
  selection_criteria jsonb not null,
  source_fallback jsonb not null,
  raw_snapshot jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.airadar_signals (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid not null references public.airadar_snapshots(id) on delete cascade,
  signal_slug text not null,
  title text not null,
  category text not null,
  status text not null,
  evidence_strength text not null,
  impact_level text not null,
  action text not null,
  evidence jsonb not null,
  impact jsonb not null,
  raw_signal jsonb not null,
  created_at timestamptz not null default now(),
  constraint airadar_signals_snapshot_slug_key unique (snapshot_id, signal_slug)
);

create table if not exists public.airadar_signal_sources (
  id uuid primary key default gen_random_uuid(),
  signal_id uuid not null references public.airadar_signals(id) on delete cascade,
  name text not null,
  url text not null,
  source_type text not null,
  created_at timestamptz not null default now(),
  constraint airadar_signal_sources_signal_url_key unique (signal_id, url)
);

create table if not exists public.airadar_validation_runs (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid references public.airadar_snapshots(id) on delete set null,
  verdict text not null,
  audit_output jsonb not null,
  created_at timestamptz not null default now()
);

create or replace function public.airadar_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists airadar_snapshots_set_updated_at on public.airadar_snapshots;
create trigger airadar_snapshots_set_updated_at
before update on public.airadar_snapshots
for each row
execute function public.airadar_set_updated_at();

alter table public.airadar_snapshots enable row level security;
alter table public.airadar_signals enable row level security;
alter table public.airadar_signal_sources enable row level security;
alter table public.airadar_validation_runs enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on public.airadar_snapshots to service_role;
grant select, insert, update, delete on public.airadar_signals to service_role;
grant select, insert, update, delete on public.airadar_signal_sources to service_role;
grant select, insert, update, delete on public.airadar_validation_runs to service_role;
grant execute on function public.airadar_set_updated_at() to service_role;

create index if not exists airadar_signals_snapshot_id_idx
  on public.airadar_signals(snapshot_id);

create index if not exists airadar_signal_sources_signal_id_idx
  on public.airadar_signal_sources(signal_id);
