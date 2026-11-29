-- FormPeak – Apple Health / FitDays über einen iPhone-Kurzbefehl (docs/MASSNAHMEN.md S5).
-- Der Kurzbefehl schickt Ruhepuls, Schlaf, Gewicht (und HRV) mit einem persönlichen Token an
-- /api/health. Gespeichert wird nur der Hash des Tokens.

create table formpeak.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  -- SHA-256 des Tokens (hex); das Token selbst wird nur einmal angezeigt.
  token_hash text not null unique check (char_length(token_hash) = 64),
  name text not null default 'Apple Health' check (char_length(name) <= 40),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index api_tokens_user_idx on formpeak.api_tokens (user_id);
alter table formpeak.api_tokens enable row level security;
create policy api_tokens_owner on formpeak.api_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on formpeak.api_tokens to authenticated;
grant all on formpeak.api_tokens to service_role;

-- Werte aus Apple Health je Tag (Vorbelegung für den Check-in, Gewicht direkt in Körpermaße).
create table formpeak.health_samples (
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('resting_hr', 'sleep_hours', 'weight_kg', 'hrv_ms')),
  value numeric(6, 1) not null,
  source text not null default 'apple_health' check (char_length(source) <= 40),
  received_at timestamptz not null default now(),
  primary key (user_id, date, kind)
);
alter table formpeak.health_samples enable row level security;
create policy health_samples_owner on formpeak.health_samples for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on formpeak.health_samples to authenticated;
grant all on formpeak.health_samples to service_role;
