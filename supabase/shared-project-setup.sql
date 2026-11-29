-- FormPeak – Einrichtung im gemeinsamen Supabase-Projekt mit NinAI, in einem Durchlauf.
-- Erzeugt aus supabase/migrations/ (alle 18 Migrationen) für den SQL Editor.
-- Läuft ganz oder gar nicht. Danach weitere Migrationen mit scripts/db-push.mjs
-- oder einzeln im SQL Editor – plus Eintrag in formpeak.schema_migrations.

create schema if not exists formpeak;
create table if not exists formpeak.schema_migrations (
  version text primary key,
  name text not null,
  applied_at timestamptz not null default now()
);
revoke all on formpeak.schema_migrations from anon, authenticated;

-- ===========================================================================
-- 20261126000000_init
-- ===========================================================================
-- FormPeak – initiales Schema (Phase 1, Vorbereitung Phase 2/3).
-- Tabellen, Row Level Security und Hilfsfunktionen. Siehe SPEC.md › Datenmodell.
--
-- Alles liegt im Schema `formpeak`: Die Datenbank ist ein gemeinsames Supabase-Projekt mit
-- NinAI, dessen Tabellen in `public` liegen. Siehe README › Gemeinsames Supabase-Projekt.
--
-- Grundsatz: Jede Tabelle mit Nutzerdaten hat user_id und RLS nur für den Besitzer.
-- Der Admin sieht Profile und Einladungen, aber keine Gesundheitsdaten anderer Nutzer.

create schema if not exists formpeak;

-- ---------------------------------------------------------------------------
-- Profile, Rollen, Einladungen, Einwilligung
-- ---------------------------------------------------------------------------

create table formpeak.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  timezone text not null default 'Europe/Berlin',
  locale text not null default 'de' check (locale in ('de', 'en')),
  morning_reminder time not null default '07:30',
  evening_reminder time not null default '21:00',
  -- Einstellungen für Zusatzeinheiten (vom Nutzer frei einzugeben)
  available_weekdays smallint[] not null default '{1,2,3,4,5,6,0}'
    check (available_weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  time_budget_min smallint check (time_budget_min is null or time_budget_min between 5 and 240),
  equipment text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prüft, ob der angemeldete Nutzer Admin ist. SECURITY DEFINER, damit die Abfrage
-- nicht selbst an der RLS von profiles hängen bleibt.
create function formpeak.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from formpeak.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- FormPeak teilt sich das Supabase-Projekt mit NinAI und damit auch die Nutzerliste
-- (auth.users). Ein Konto gehört zu FormPeak, wenn app_metadata.apps 'formpeak' enthält.
-- Nur dann gibt es ein Profil – und ohne Profil kommt niemand in die App (getCurrentUser).
create function formpeak.has_app(meta jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(meta -> 'apps', '[]'::jsonb) ? 'formpeak';
$$;

-- Rolle nur aus app_metadata.formpeak_role (serverseitig gesetzt). Alles außer 'admin' ist 'user'.
-- Eigener Schlüssel, weil app_metadata.role zu NinAI gehört.
create function formpeak.role_from_app_metadata(meta jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when meta ->> 'formpeak_role' = 'admin' then 'admin' else 'user' end;
$$;

create function formpeak.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not formpeak.has_app(new.raw_app_meta_data) then
    return new;
  end if;
  insert into formpeak.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    formpeak.role_from_app_metadata(new.raw_app_meta_data)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Supabase Auth schreibt app_metadata erst nach dem INSERT (per UPDATE). Deshalb legt auch
-- dieser Trigger das Profil an, sobald 'formpeak' in apps steht (z. B. bei einem bestehenden
-- NinAI-Konto, das FormPeak dazubekommt), und überträgt Rollenänderungen.
create function formpeak.handle_user_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if formpeak.has_app(new.raw_app_meta_data) then
    insert into formpeak.profiles (id, display_name, role)
    values (
      new.id,
      coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
      formpeak.role_from_app_metadata(new.raw_app_meta_data)
    )
    on conflict (id) do update set role = excluded.role;
  end if;
  return new;
end;
$$;

-- Eindeutige Namen: NinAI hat eigene Trigger auf auth.users.
create trigger formpeak_on_auth_user_created
  after insert on auth.users
  for each row execute function formpeak.handle_new_user();

create trigger formpeak_on_auth_user_changed
  after update of raw_app_meta_data on auth.users
  for each row
  when (old.raw_app_meta_data is distinct from new.raw_app_meta_data)
  execute function formpeak.handle_user_role_change();

-- Rolle darf aus dem Client nicht geändert werden.
create function formpeak.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and current_user = 'authenticated' then
    raise exception 'role can only be changed via app_metadata';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_protect_role
  before update on formpeak.profiles
  for each row execute function formpeak.protect_profile_role();

create table formpeak.invitations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  email text,
  note text not null default '',
  created_by uuid references formpeak.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  redeemed_by uuid references formpeak.profiles (id) on delete set null,
  redeemed_at timestamptz
);

-- Einwilligung zur Verarbeitung von Gesundheitsdaten (Art. 9 DSGVO).
create table formpeak.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  kind text not null default 'health_data' check (kind in ('health_data')),
  version text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index consents_user_idx on formpeak.consents (user_id, kind);

-- Vorbereitung Trainer-Modus (Phase 3) – vorerst ungenutzt, keine Policies außer Admin.
create table formpeak.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid references formpeak.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table formpeak.team_members (
  team_id uuid not null references formpeak.teams (id) on delete cascade,
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  role text not null default 'player' check (role in ('player', 'coach')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table formpeak.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on formpeak.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- Kalender: Saisonphasen, Serien, Einheiten
-- ---------------------------------------------------------------------------

create table formpeak.season_phases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  kind text not null check (kind in ('preseason', 'season', 'break')),
  starts_on date not null,
  ends_on date not null,
  check (ends_on >= starts_on)
);
create index season_phases_user_idx on formpeak.season_phases (user_id, starts_on);

create table formpeak.fixture_series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  kind text not null check (kind in ('training', 'match')),
  title text not null default '',
  weekdays smallint[] not null check (
    cardinality(weekdays) > 0 and weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
  ),
  start_time time,
  duration_min smallint not null check (duration_min between 1 and 300),
  expected_intensity text not null default 'medium'
    check (expected_intensity in ('low', 'medium', 'high')),
  default_rpe smallint not null check (default_rpe between 0 and 10),
  valid_from date not null,
  valid_until date,
  season_phase_kind text check (season_phase_kind in ('preseason', 'season', 'break')),
  created_at timestamptz not null default now(),
  check (valid_until is null or valid_until >= valid_from)
);
create index fixture_series_user_idx on formpeak.fixture_series (user_id);

create table formpeak.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  date date not null,
  start_time time,
  type text not null check (
    type in ('training', 'match', 'gym', 'run_intervals', 'mobility', 'recovery')
  ),
  status text not null default 'planned' check (status in ('planned', 'done', 'cancelled')),
  -- Gesetzt bei Fußballterminen aus einer Serie; Einzeltermine (Pokal, Turnier) ohne Serie.
  series_id uuid references formpeak.fixture_series (id) on delete set null,
  -- Ursprüngliches Serien-Datum, wenn ein Termin verschoben wurde (verhindert Doppelung).
  series_date date,
  is_fixture boolean not null default false,
  expected_intensity text check (expected_intensity in ('low', 'medium', 'high')),
  gym_focus text check (gym_focus in ('lower', 'upper', 'full')),
  duration_min smallint not null check (duration_min between 0 and 600),
  target_rpe smallint check (target_rpe between 0 and 10),
  default_rpe smallint not null check (default_rpe between 0 and 10),
  rpe smallint check (rpe between 0 and 10),
  fatigue smallint check (fatigue between 1 and 5),
  match_minutes smallint check (match_minutes between 0 and 150),
  planned_by text not null default 'user' check (planned_by in ('user', 'rules', 'ai')),
  rationale text,
  against_recommendation boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, series_id, series_date),
  check (match_minutes is null or type = 'match'),
  check (gym_focus is null or type = 'gym'),
  check (is_fixture = (type in ('training', 'match')))
);
create index sessions_user_date_idx on formpeak.sessions (user_id, date);

-- ---------------------------------------------------------------------------
-- Check-ins und Schmerz
-- ---------------------------------------------------------------------------

create table formpeak.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('morning', 'evening')),
  -- Morgen
  sleep_hours numeric(3, 1) check (sleep_hours between 0 and 16),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  energy smallint check (energy between 1 and 5),
  soreness smallint check (soreness between 1 and 5),
  stress smallint check (stress between 1 and 5),
  -- 10-Sekunden-Zählung × 6
  resting_hr smallint check (resting_hr between 24 and 240),
  -- Abend
  daily_load smallint check (daily_load between 1 and 5),
  evening_stress smallint check (evening_stress between 1 and 5),
  evening_energy smallint check (evening_energy between 1 and 5),
  steps integer check (steps between 0 and 200000),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date, kind),
  unique (id, user_id),
  check (
    kind = 'evening' or (
      sleep_hours is not null and sleep_quality is not null and energy is not null
      and soreness is not null and stress is not null
    )
  ),
  check (
    kind = 'morning' or (
      daily_load is not null and evening_stress is not null and evening_energy is not null
    )
  )
);

create table formpeak.pain_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  date date not null,
  checkin_id uuid,
  session_id uuid,
  region text not null check (region in (
    'head_neck', 'shoulder', 'chest', 'abdomen', 'upper_back', 'lower_back',
    'elbow_upper_arm', 'wrist_hand', 'hip', 'groin', 'adductors', 'glutes',
    'thigh_front', 'thigh_back', 'knee', 'shin', 'calf', 'achilles', 'ankle', 'foot_heel'
  )),
  side text not null check (side in ('left', 'right', 'center')),
  intensity smallint not null check (intensity between 0 and 10),
  kind text not null default 'unclear' check (kind in ('muscle', 'joint', 'tendon', 'unclear')),
  swollen boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (checkin_id, user_id) references formpeak.checkins (id, user_id) on delete cascade,
  foreign key (session_id, user_id) references formpeak.sessions (id, user_id) on delete cascade,
  check ((checkin_id is null) <> (session_id is null))
);
create index pain_entries_user_date_idx on formpeak.pain_entries (user_id, date);

-- ---------------------------------------------------------------------------
-- Gym-Log
-- ---------------------------------------------------------------------------

create table formpeak.exercises (
  id uuid primary key default gen_random_uuid(),
  -- null = globale Bibliothek, sonst eigene Übung des Nutzers
  user_id uuid references formpeak.profiles (id) on delete cascade,
  name text not null,
  muscle_group text not null check (muscle_group in (
    'legs', 'posterior_chain', 'adductors', 'calves', 'core', 'chest', 'back', 'shoulders', 'arms', 'full_body'
  )),
  equipment text not null check (equipment in (
    'barbell', 'dumbbell', 'kettlebell', 'machine', 'cable', 'band', 'bodyweight', 'other'
  )),
  lower_body boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index exercises_global_name_idx on formpeak.exercises (lower(name)) where user_id is null;
create unique index exercises_user_name_idx on formpeak.exercises (user_id, lower(name)) where user_id is not null;

create table formpeak.session_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  session_id uuid not null,
  exercise_id uuid not null references formpeak.exercises (id) on delete restrict,
  position smallint not null check (position >= 0),
  -- Vorschlag (Progression / später KI)
  target_weight_kg numeric(5, 1),
  target_reps smallint,
  target_sets smallint,
  note text,
  unique (id, user_id),
  foreign key (session_id, user_id) references formpeak.sessions (id, user_id) on delete cascade
);
create index session_exercises_session_idx on formpeak.session_exercises (session_id, position);

create table formpeak.exercise_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  session_exercise_id uuid not null,
  position smallint not null check (position >= 0),
  -- kg in 0,5er-Schritten; bei Körpergewicht 0 oder Zusatzgewicht
  weight_kg numeric(5, 1) not null default 0 check (weight_kg >= 0 and weight_kg * 2 = round(weight_kg * 2)),
  reps smallint not null check (reps between 0 and 200),
  rir smallint check (rir between 0 and 4),
  set_type text not null default 'working' check (set_type in ('warmup', 'working')),
  created_at timestamptz not null default now(),
  foreign key (session_exercise_id, user_id)
    references formpeak.session_exercises (id, user_id) on delete cascade
);
create index exercise_sets_parent_idx on formpeak.exercise_sets (session_exercise_id, position);

-- ---------------------------------------------------------------------------
-- Berechnete Kennzahlen, Ziele, KI (Phase 2)
-- ---------------------------------------------------------------------------

create table formpeak.daily_metrics (
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  date date not null,
  day_load integer not null default 0,
  acute_load integer not null default 0,
  chronic_load numeric(8, 2) not null default 0,
  acwr numeric(4, 2),
  ewma_ratio numeric(4, 2),
  calibration_days_left smallint not null default 0,
  readiness smallint check (readiness between 0 and 100),
  light text not null check (light in ('grey', 'green', 'yellow', 'red')),
  reasons jsonb not null default '[]'::jsonb,
  pain_spots jsonb not null default '[]'::jsonb,
  computed_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table formpeak.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  type text not null check (type in ('endurance', 'speed', 'strength', 'prevention', 'comeback')),
  test_name text,
  baseline_value numeric,
  target_value numeric,
  unit text,
  target_date date,
  priority smallint not null default 1 check (priority between 1 and 3),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table formpeak.goal_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  goal_id uuid not null,
  date date not null,
  value numeric not null,
  note text,
  foreign key (goal_id, user_id) references formpeak.goals (id, user_id) on delete cascade
);

create table formpeak.ai_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  kind text not null check (kind in ('week', 'day', 'tips', 'month')),
  for_date date not null,
  prompt_version text not null,
  model text not null,
  context jsonb not null,
  response jsonb,
  validation jsonb,
  created_at timestamptz not null default now()
);
create index ai_plans_user_idx on formpeak.ai_plans (user_id, for_date desc);

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------

create function formpeak.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger sessions_touch before update on formpeak.sessions
  for each row execute function formpeak.touch_updated_at();
create trigger checkins_touch before update on formpeak.checkins
  for each row execute function formpeak.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table formpeak.profiles enable row level security;
alter table formpeak.invitations enable row level security;
alter table formpeak.consents enable row level security;
alter table formpeak.teams enable row level security;
alter table formpeak.team_members enable row level security;
alter table formpeak.push_subscriptions enable row level security;
alter table formpeak.season_phases enable row level security;
alter table formpeak.fixture_series enable row level security;
alter table formpeak.sessions enable row level security;
alter table formpeak.checkins enable row level security;
alter table formpeak.pain_entries enable row level security;
alter table formpeak.exercises enable row level security;
alter table formpeak.session_exercises enable row level security;
alter table formpeak.exercise_sets enable row level security;
alter table formpeak.daily_metrics enable row level security;
alter table formpeak.goals enable row level security;
alter table formpeak.goal_tests enable row level security;
alter table formpeak.ai_plans enable row level security;

-- Profile: eigenes Profil lesen/ändern; Admin liest alle Profile (keine Gesundheitsdaten).
create policy profiles_select on formpeak.profiles for select to authenticated
  using (id = (select auth.uid()) or (select formpeak.is_admin()));
create policy profiles_update on formpeak.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Einladungen: nur Admin. Eingelöst wird serverseitig mit dem Secret Key.
create policy invitations_admin on formpeak.invitations for all to authenticated
  using ((select formpeak.is_admin())) with check ((select formpeak.is_admin()));

-- Teams: vorerst nur Admin (Trainer-Modus folgt in Phase 3).
create policy teams_admin on formpeak.teams for all to authenticated
  using ((select formpeak.is_admin())) with check ((select formpeak.is_admin()));
create policy team_members_admin on formpeak.team_members for all to authenticated
  using ((select formpeak.is_admin())) with check ((select formpeak.is_admin()));

-- Übungen: globale Bibliothek für alle lesbar, eigene Übungen nur für den Besitzer.
create policy exercises_select on formpeak.exercises for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy exercises_insert on formpeak.exercises for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy exercises_update on formpeak.exercises for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy exercises_delete on formpeak.exercises for delete to authenticated
  using (user_id = (select auth.uid()));

-- Alle übrigen Nutzertabellen: nur der Besitzer, ohne Admin-Ausnahme.
do $$
declare
  t text;
begin
  foreach t in array array[
    'consents', 'push_subscriptions', 'season_phases', 'fixture_series', 'sessions',
    'checkins', 'pain_entries', 'session_exercises', 'exercise_sets', 'daily_metrics',
    'goals', 'goal_tests', 'ai_plans'
  ] loop
    execute format(
      'create policy %1$s_owner on formpeak.%1$s for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))',
      t
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rechte für die Data API (neuere Projekte vergeben sie nicht mehr automatisch).
-- Welche Zeilen jemand sieht, regelt RLS.
-- ---------------------------------------------------------------------------

grant usage on schema formpeak to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema formpeak to authenticated;
-- Profile werden per Trigger angelegt und nie aus dem Client gelöscht (Konto löschen läuft serverseitig).
revoke insert, delete on formpeak.profiles from authenticated;
-- ai_plans schreibt nur der Server mit dem Secret Key.
revoke insert, update, delete on formpeak.ai_plans from authenticated;
grant all on all tables in schema formpeak to service_role;
grant execute on function formpeak.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Startbibliothek: Übungen (global)
-- ---------------------------------------------------------------------------

insert into formpeak.exercises (name, muscle_group, equipment, lower_body) values
  -- Beine
  ('Kniebeuge (Back Squat)', 'legs', 'barbell', true),
  ('Frontkniebeuge', 'legs', 'barbell', true),
  ('Goblet Squat', 'legs', 'kettlebell', true),
  ('Bulgarian Split Squat', 'legs', 'dumbbell', true),
  ('Ausfallschritte (Lunges)', 'legs', 'dumbbell', true),
  ('Step-up', 'legs', 'dumbbell', true),
  ('Beinpresse', 'legs', 'machine', true),
  ('Beinstrecker', 'legs', 'machine', true),
  ('Spanish Squat', 'legs', 'band', true),
  ('Box Jump', 'legs', 'bodyweight', true),
  -- Hintere Kette
  ('Kreuzheben (Deadlift)', 'posterior_chain', 'barbell', true),
  ('Rumänisches Kreuzheben (RDL)', 'posterior_chain', 'barbell', true),
  ('Single-Leg RDL', 'posterior_chain', 'dumbbell', true),
  ('Hip Thrust', 'posterior_chain', 'barbell', true),
  ('Glute Bridge einbeinig', 'posterior_chain', 'bodyweight', true),
  ('Nordic Curl', 'posterior_chain', 'bodyweight', true),
  ('Beinbeuger (Leg Curl)', 'posterior_chain', 'machine', true),
  ('Kettlebell Swing', 'posterior_chain', 'kettlebell', true),
  -- Adduktoren, Waden
  ('Copenhagen Plank', 'adductors', 'bodyweight', true),
  ('Adduktoren-Maschine', 'adductors', 'machine', true),
  ('Wadenheben stehend', 'calves', 'machine', true),
  ('Wadenheben einbeinig', 'calves', 'bodyweight', true),
  ('Soleus-Wadenheben sitzend', 'calves', 'machine', true),
  -- Rumpf
  ('Plank', 'core', 'bodyweight', false),
  ('Seitstütz (Side Plank)', 'core', 'bodyweight', false),
  ('Pallof Press', 'core', 'cable', false),
  ('Dead Bug', 'core', 'bodyweight', false),
  ('Hanging Knee Raise', 'core', 'bodyweight', false),
  ('Rückenstrecker (Back Extension)', 'core', 'machine', false),
  -- Oberkörper
  ('Bankdrücken', 'chest', 'barbell', false),
  ('Kurzhantel-Bankdrücken', 'chest', 'dumbbell', false),
  ('Liegestütz', 'chest', 'bodyweight', false),
  ('Klimmzug', 'back', 'bodyweight', false),
  ('Latzug', 'back', 'cable', false),
  ('Rudern vorgebeugt', 'back', 'barbell', false),
  ('Kurzhantel-Rudern einarmig', 'back', 'dumbbell', false),
  ('Schulterdrücken', 'shoulders', 'dumbbell', false),
  ('Face Pull', 'shoulders', 'cable', false),
  ('Bizepscurl', 'arms', 'dumbbell', false),
  ('Trizepsdrücken am Kabel', 'arms', 'cable', false),
  -- Ganzkörper
  ('Farmer''s Walk', 'full_body', 'dumbbell', false),
  ('Medizinball-Wurf', 'full_body', 'other', false);

insert into formpeak.schema_migrations (version, name) values ('20261126000000', 'init');

-- ===========================================================================
-- 20261127000000_reminders
-- ===========================================================================
-- FormPeak – Push-Erinnerungen für Morgen- und Abend-Check-in.
--
-- Einmalig in Supabase (SQL Editor) die beiden Vault-Secrets anlegen, sonst tut der Job nichts:
--   select vault.create_secret('https://<deine-app>.vercel.app', 'formpeak_app_url');
--   select vault.create_secret('<JOBS_SECRET aus Vercel>', 'formpeak_jobs_secret');

-- Erinnerungen einzeln abschaltbar (Uhrzeiten stehen schon in profiles).
alter table formpeak.profiles
  add column push_morning boolean not null default true,
  add column push_evening boolean not null default true;

-- Verhindert doppelte Pushes (jede Erinnerung höchstens einmal pro Tag). Nur serverseitig.
create table formpeak.notification_log (
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  kind text not null,
  ref text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);
alter table formpeak.notification_log enable row level security;
grant all on formpeak.notification_log to service_role;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Ruft eine geschützte Job-Route der App auf (Authorization: Bearer JOBS_SECRET).
create function formpeak.call_job(p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'formpeak_app_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'formpeak_jobs_secret';

  if v_url is null or v_secret is null then
    raise notice 'call_job(%): Vault-Secrets formpeak_app_url / formpeak_jobs_secret fehlen', p_path;
    return;
  end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || p_path,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
end;
$$;

revoke execute on function formpeak.call_job(text) from public, anon, authenticated;

-- Alle 15 Minuten. Die Route prüft pro Nutzer die Uhrzeit in seiner Zeitzone (idempotent).
select cron.schedule('formpeak-reminders', '*/15 * * * *', $$select formpeak.call_job('/api/jobs/reminders')$$);

insert into formpeak.schema_migrations (version, name) values ('20261127000000', 'reminders');

-- ===========================================================================
-- 20261128000000_goals_feedback
-- ===========================================================================
-- FormPeak – Ziel mit Trainingsrahmen und Feedback-Erinnerung.

-- Trainingsrahmen: wie viele Zusatzeinheiten pro Woche neben dem Fußball.
-- (Verfügbare Tage, Zeitbudget und Equipment stehen schon in profiles.)
alter table formpeak.profiles
  add column extra_sessions_per_week smallint check (extra_sessions_per_week between 0 and 7),
  add column push_feedback boolean not null default true;

-- „Was willst du erreichen?“ in eigenen Worten.
alter table formpeak.goals
  add column description text check (char_length(description) <= 500);

-- Vorerst genau ein aktives Ziel pro Nutzer.
create unique index goals_one_active_idx on formpeak.goals (user_id) where active;

insert into formpeak.schema_migrations (version, name) values ('20261128000000', 'goals_feedback');

-- ===========================================================================
-- 20261129000000_goal_wizard
-- ===========================================================================
-- FormPeak – Ziel-Assistent: gewählter Selbsttest und KI-Zusammenfassung des Ziels.

alter table formpeak.goals
  add column test_key text check (
    test_key in ('yoyo_ir1', 'cooper12', 'sprint30', 'cmj', 'single_leg_hop', 'y_balance')
  ),
  -- Von der KI aus dem Freitext formulierte Zielbeschreibung (Grundlage für die Planung).
  add column ai_summary text check (char_length(ai_summary) <= 1000);

insert into formpeak.schema_migrations (version, name) values ('20261129000000', 'goal_wizard');

-- ===========================================================================
-- 20261130000000_concept_v2
-- ===========================================================================
-- FormPeak – Konzept v2 (docs/AENDERUNGEN.md):
-- neue Ziele, Referenztests mit Termin und Ergebnis, Körpermaße,
-- Vorbereitung Trainer-Modus (Rollen und Freigaben pro Spieler).

-- ---------------------------------------------------------------------------
-- Ziele: Muskelaufbau und Gewichtsabnahme, neuer Testkatalog
-- ---------------------------------------------------------------------------

alter table formpeak.goals drop constraint goals_type_check;
alter table formpeak.goals add constraint goals_type_check check (
  type in ('endurance', 'speed', 'strength', 'muscle_gain', 'weight_loss', 'prevention', 'comeback')
);

-- Alte Testschlüssel auf den neuen Katalog abbilden.
update formpeak.goals set test_key = 'run3k', unit = 'min' where test_key = 'cooper12';
update formpeak.goals set test_key = 'sprint20' where test_key = 'sprint30';

alter table formpeak.goals drop constraint goals_test_key_check;
alter table formpeak.goals add constraint goals_test_key_check check (
  test_key in (
    'yoyo_ir1', 'run3k', 'sprint10', 'sprint20', 'cmj', 'squat_5rm', 'bench_5rm',
    'body_weight', 'waist', 'single_leg_hop', 'y_balance'
  )
);

-- ---------------------------------------------------------------------------
-- Referenztests: Termin, Status, Ergebnis
-- ---------------------------------------------------------------------------

alter table formpeak.goal_tests
  alter column date drop not null,
  alter column value drop not null,
  add column test_key text not null default 'yoyo_ir1',
  add column scheduled_for date,
  add column status text not null default 'done' check (status in ('planned', 'done', 'skipped')),
  add column created_at timestamptz not null default now();
alter table formpeak.goal_tests alter column test_key drop default;
alter table formpeak.goal_tests add constraint goal_tests_test_key_check check (
  test_key in (
    'yoyo_ir1', 'run3k', 'sprint10', 'sprint20', 'cmj', 'squat_5rm', 'bench_5rm',
    'body_weight', 'waist', 'single_leg_hop', 'y_balance'
  )
);
alter table formpeak.goal_tests add constraint goal_tests_done_has_value check (
  status <> 'done' or (value is not null and date is not null)
);
create index goal_tests_goal_idx on formpeak.goal_tests (goal_id, coalesce(date, scheduled_for));

-- ---------------------------------------------------------------------------
-- Körpermaße (Muskelaufbau, Gewichtsabnahme)
-- ---------------------------------------------------------------------------

create table formpeak.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  date date not null,
  weight_kg numeric(5, 1) check (weight_kg between 30 and 250),
  waist_cm numeric(5, 1) check (waist_cm between 40 and 200),
  created_at timestamptz not null default now(),
  unique (user_id, date),
  check (weight_kg is not null or waist_cm is not null)
);
alter table formpeak.body_measurements enable row level security;
create policy body_measurements_owner on formpeak.body_measurements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Trainer-Modus (nur Datenmodell, noch keine Oberfläche)
-- ---------------------------------------------------------------------------
-- team_members.role: 'player' (Spieler) | 'coach' (Trainer) – existiert seit init.

-- Freigaben pro Spieler und Team. Ampel und Verfügbarkeit sind immer geteilt; Schmerzdetails und
-- Notizen nur mit ausdrücklicher Zustimmung. Trainer-Lesezugriff folgt mit dem Trainer-Modus
-- (eigene Policies, die diese Freigaben prüfen) – bis dahin sieht jeder nur seine eigenen Zeilen.
create table formpeak.sharing_settings (
  team_id uuid not null,
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  share_light boolean not null default true check (share_light),
  share_availability boolean not null default true check (share_availability),
  share_pain_details boolean not null default false,
  share_notes boolean not null default false,
  pain_consent_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (team_id, user_id),
  foreign key (team_id, user_id) references formpeak.team_members (team_id, user_id) on delete cascade,
  -- Schmerzdetails nur mit dokumentierter Einwilligung.
  check (not share_pain_details or pain_consent_at is not null)
);
alter table formpeak.sharing_settings enable row level security;
create policy sharing_settings_owner on formpeak.sharing_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on formpeak.body_measurements, formpeak.sharing_settings to authenticated;
grant all on formpeak.body_measurements, formpeak.sharing_settings to service_role;

insert into formpeak.schema_migrations (version, name) values ('20261130000000', 'concept_v2');

-- ===========================================================================
-- 20261201000000_week_plan
-- ===========================================================================
-- FormPeak – KI-Wochenplan (SPEC 7.2): Plan pro Woche, Einheiten mit Titel und erklärten Übungen.
-- Die vorgeschlagenen Einheiten sind normale Zeilen in `sessions` (planned_by = 'ai' bzw. 'rules').

alter table formpeak.sessions
  add column title text check (char_length(title) <= 60);

-- Ein Plan pro Nutzer und Woche (Montag). `pending` dient als Sperre gegen doppelte Erstellung.
create table formpeak.week_plans (
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  status text not null default 'pending' check (status in ('pending', 'ready', 'failed')),
  source text check (source in ('ai', 'rules')),
  -- Wochenfokus in einem Satz.
  focus text check (char_length(focus) <= 300),
  -- true, wenn die Leitplanken den Vorschlag korrigieren mussten.
  adjusted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start)
);
create trigger week_plans_touch before update on formpeak.week_plans
  for each row execute function formpeak.touch_updated_at();

-- Übungen einer vorgeschlagenen Einheit, jede mit Vorgabe und einem Satz Erklärung.
create table formpeak.planned_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  session_id uuid not null,
  position smallint not null check (position between 0 and 20),
  name text not null check (char_length(name) between 1 and 80),
  prescription text check (char_length(prescription) <= 60),
  how text check (char_length(how) <= 300),
  -- Verknüpfung zur Gym-Bibliothek (für das Gym-Log), sonst null.
  exercise_id uuid references formpeak.exercises (id) on delete set null,
  unique (session_id, position),
  foreign key (session_id, user_id) references formpeak.sessions (id, user_id) on delete cascade
);

alter table formpeak.week_plans enable row level security;
alter table formpeak.planned_exercises enable row level security;
create policy week_plans_owner on formpeak.week_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy planned_exercises_owner on formpeak.planned_exercises for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on formpeak.week_plans, formpeak.planned_exercises to authenticated;
grant all on formpeak.week_plans, formpeak.planned_exercises to service_role;

-- KI-Anfragen protokolliert der Server mit dem Token des Nutzers (RLS: nur eigene Zeilen).
grant insert on formpeak.ai_plans to authenticated;

insert into formpeak.schema_migrations (version, name) values ('20261201000000', 'week_plan');

-- ===========================================================================
-- 20261202000000_daily_adjust
-- ===========================================================================
-- FormPeak – Tägliche Anpassung (SPEC 7.2 Schritt 5): Vorschläge nach dem Morgen-Check-in
-- an Ampel und Schmerz anpassen. Markiert, warum eine Einheit heute geändert wurde.

alter table formpeak.sessions
  add column adjustment text check (adjustment in ('light_red', 'light_yellow', 'pain', 'rules')),
  add column adjusted_on date;

insert into formpeak.schema_migrations (version, name) values ('20261202000000', 'daily_adjust');

-- ===========================================================================
-- 20261204000000_offseason
-- ===========================================================================
-- FormPeak – Off-Season (SPEC 7.3): Pause ohne Teamtraining und Spiele mit eigenem Trainingsrahmen.
-- Eine Pause ist eine Saisonphase vom Typ 'break'. Ende offen (null), solange der Start der
-- Vorbereitung nicht feststeht.

alter table formpeak.season_phases alter column ends_on drop not null;

alter table formpeak.season_phases
  -- Erholungswochen zu Beginn (vom Nutzer gewählt).
  add column recovery_weeks smallint not null default 0 check (recovery_weeks between 0 and 2),
  -- Rahmen während der Pause (ersetzt den Saison-Rahmen aus profiles, solange die Pause läuft).
  add column extra_sessions_per_week smallint check (extra_sessions_per_week between 0 and 7),
  add column available_weekdays smallint[] not null default '{}'
    check (available_weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  add column time_budget_min smallint check (time_budget_min between 10 and 240),
  add column equipment text[] not null default '{}',
  add column created_at timestamptz not null default now();

-- Wissenschaftliche Grundlage einer vorgeschlagenen Einheit (Schlüssel aus einer festen Liste
-- geprüfter Quellen, siehe src/features/plan/basis.ts).
alter table formpeak.sessions
  add column basis text[] not null default '{}';

insert into formpeak.schema_migrations (version, name) values ('20261204000000', 'offseason');

-- ===========================================================================
-- 20261205000000_focus_reviews
-- ===========================================================================
-- FormPeak – Inhalte vorgeschlagener Einheiten (für Verschieben/Tauschen mit Pflichtinhalten)
-- und Wochen-/Monatsrückblicke.

alter table formpeak.sessions
  add column focus text[] not null default '{}';

-- Rückblick pro Woche (Montag) bzw. Monat (1. des Monats): Kennzahlen und ein KI-Satz.
create table formpeak.reviews (
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  kind text not null check (kind in ('week', 'month')),
  period_start date not null,
  stats jsonb not null,
  text text check (char_length(text) <= 1200),
  source text check (source in ('ai', 'rules')),
  created_at timestamptz not null default now(),
  primary key (user_id, kind, period_start)
);
alter table formpeak.reviews enable row level security;
create policy reviews_owner on formpeak.reviews for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on formpeak.reviews to authenticated;
grant all on formpeak.reviews to service_role;

insert into formpeak.schema_migrations (version, name) values ('20261205000000', 'focus_reviews');

-- ===========================================================================
-- 20261206000000_exercise_measure
-- ===========================================================================
-- FormPeak – Art der Eingabe pro geplanter Übung: Gewicht × Wdh, nur Wdh, Zeit oder nur abhaken.
alter table formpeak.planned_exercises
  add column measure text check (measure in ('weight_reps', 'reps', 'time', 'check'));

insert into formpeak.schema_migrations (version, name) values ('20261206000000', 'exercise_measure');

-- ===========================================================================
-- 20261207000000_goals_v2
-- ===========================================================================
-- FormPeak – Ziele v2: mehrere Schwerpunkte pro Ziel, Zeitraum, Archiv mit Ergebnis.
-- `type` und `test_key` bleiben als erster Schwerpunkt bzw. erster Test (Kompatibilität).

alter table formpeak.goals
  add column focuses text[] not null default '{}'
    check (focuses <@ array['endurance', 'speed', 'strength', 'muscle_gain', 'weight_loss', 'prevention', 'comeback']::text[]),
  add column test_keys text[] not null default '{}',
  -- Zielwerte pro Test, z. B. {"sprint10": 1.85}
  add column targets jsonb not null default '{}',
  add column starts_on date,
  add column ended_on date,
  add column outcome text check (outcome in ('achieved', 'partly', 'missed', 'open'));

update formpeak.goals
set focuses = array[type],
    test_keys = case when test_key is null then '{}' else array[test_key] end,
    targets = case when test_key is not null and target_value is not null
                   then jsonb_build_object(test_key, target_value) else '{}' end,
    starts_on = created_at::date;

create index goals_user_archive_idx on formpeak.goals (user_id, ended_on desc) where not active;

insert into formpeak.schema_migrations (version, name) values ('20261207000000', 'goals_v2');

-- ===========================================================================
-- 20261208000000_usage_events
-- ===========================================================================
-- FormPeak – Mehrwert messbar machen (docs/MASSNAHMEN.md 0.1).
-- Nutzungsereignisse, die sich nicht aus den übrigen Tabellen ableiten lassen (App-Start,
-- Trainingsstart/-ende, Dauer des Check-ins, Öffnen der Bilanz). Keine Gesundheitswerte.

create table formpeak.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  kind text not null check (
    kind in ('app_open', 'checkin_done', 'training_start', 'training_finish', 'balance_open')
  ),
  -- z. B. Einheit oder Routine; nie Freitext des Nutzers.
  ref text check (char_length(ref) <= 80),
  -- z. B. Dauer des Check-ins in Sekunden.
  value integer check (value between 0 and 86400),
  at timestamptz not null default now()
);
create index usage_events_user_at_idx on formpeak.usage_events (user_id, at);

alter table formpeak.usage_events enable row level security;
create policy usage_events_insert_own on formpeak.usage_events for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy usage_events_select_own on formpeak.usage_events for select to authenticated
  using (user_id = (select auth.uid()));
grant select, insert on formpeak.usage_events to authenticated;
grant all on formpeak.usage_events to service_role;

-- Admin-Übersicht: nur Summen pro Woche (Europe/Berlin), keine Werte einzelner Nutzer und keine
-- Gesundheitsdaten. Ohne Admin-Rolle liefert die Funktion nichts.
create function formpeak.admin_usage_summary(p_weeks integer default 8)
returns table (
  week_start date,
  active_users integer,
  checkins integer,
  app_opens integer,
  trainings_started integer,
  trainings_finished integer,
  median_checkin_seconds integer,
  median_minutes_to_start integer,
  fixtures_with_feedback integer,
  fixtures_past integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with weeks as (
    select (date_trunc('week', (now() at time zone 'Europe/Berlin')::date) - (g * interval '7 days'))::date as week_start
    from generate_series(0, greatest(1, least(p_weeks, 52)) - 1) as g
  ),
  ev as (
    select date_trunc('week', (e.at at time zone 'Europe/Berlin'))::date as week_start, e.user_id, e.kind, e.value
    from formpeak.usage_events e
  ),
  ci as (
    select date_trunc('week', c.date)::date as week_start, c.user_id
    from formpeak.checkins c
    where c.kind = 'morning'
  ),
  -- Zeit vom App-Start bis zum Trainingsstart (letzter App-Start bis 6 h davor).
  st as (
    select date_trunc('week', (s.at at time zone 'Europe/Berlin'))::date as week_start,
      extract(epoch from s.at - (
        select max(o.at) from formpeak.usage_events o
        where o.user_id = s.user_id and o.kind = 'app_open' and o.at <= s.at and o.at > s.at - interval '6 hours'
      )) / 60 as minutes
    from formpeak.usage_events s
    where s.kind = 'training_start'
  ),
  fx as (
    select date_trunc('week', s.date)::date as week_start, (s.status = 'done' and s.rpe is not null) as has_feedback
    from formpeak.sessions s
    where s.is_fixture and s.status <> 'cancelled' and s.date < (now() at time zone 'Europe/Berlin')::date
  )
  select
    w.week_start,
    (select count(distinct u)::int from (
      select user_id as u from ev where ev.week_start = w.week_start
      union select user_id from ci where ci.week_start = w.week_start
    ) a),
    (select count(*)::int from ci where ci.week_start = w.week_start),
    (select count(*)::int from ev where ev.week_start = w.week_start and ev.kind = 'app_open'),
    (select count(*)::int from ev where ev.week_start = w.week_start and ev.kind = 'training_start'),
    (select count(*)::int from ev where ev.week_start = w.week_start and ev.kind = 'training_finish'),
    (select percentile_cont(0.5) within group (order by ev.value)::int from ev
      where ev.week_start = w.week_start and ev.kind = 'checkin_done' and ev.value is not null),
    (select percentile_cont(0.5) within group (order by st.minutes)::int from st
      where st.week_start = w.week_start and st.minutes is not null),
    (select count(*)::int from fx where fx.week_start = w.week_start and fx.has_feedback),
    (select count(*)::int from fx where fx.week_start = w.week_start)
  from weeks w
  where (select formpeak.is_admin())
  order by w.week_start desc;
$$;
revoke all on function formpeak.admin_usage_summary(integer) from public, anon;
grant execute on function formpeak.admin_usage_summary(integer) to authenticated;

insert into formpeak.schema_migrations (version, name) values ('20261208000000', 'usage_events');

-- ===========================================================================
-- 20261209000000_steer_both_ways
-- ===========================================================================
-- FormPeak – Steuern in beide Richtungen (docs/MASSNAHMEN.md 1.2): Die tägliche Anpassung kann eine
-- Einheit auch fordernder machen. `raise` markiert eine solche Erhöhung.

alter table formpeak.sessions drop constraint sessions_adjustment_check;
alter table formpeak.sessions add constraint sessions_adjustment_check
  check (adjustment in ('light_red', 'light_yellow', 'pain', 'rules', 'raise'));

insert into formpeak.schema_migrations (version, name) values ('20261209000000', 'steer_both_ways');

-- ===========================================================================
-- 20261210000000_week_briefing
-- ===========================================================================
-- FormPeak – Sonntags-Briefing (docs/MASSNAHMEN.md C1): Rückblick und kommende Woche, der Spieler
-- bestätigt den Plan mit einem Tipp. Push am Sonntagabend, einzeln abschaltbar.

alter table formpeak.week_plans add column confirmed_at timestamptz;

alter table formpeak.profiles
  add column push_briefing boolean not null default true,
  add column briefing_time time not null default '18:00';

insert into formpeak.schema_migrations (version, name) values ('20261210000000', 'week_briefing');

-- ===========================================================================
-- 20261211000000_fixture_import
-- ===========================================================================
-- FormPeak – Spielplan-Import (docs/MASSNAHMEN.md P2) und Spielnote (B2).

-- Termine aus einem iCal-Kalender: UID des Termins, damit Verlegungen und Absagen ankommen.
alter table formpeak.sessions add column external_uid text check (char_length(external_uid) <= 200);
create unique index sessions_user_external_uid_idx on formpeak.sessions (user_id, external_uid) where external_uid is not null;

-- Abonnierter Kalender (https) und letzte Synchronisierung (täglich über den Job).
alter table formpeak.profiles
  add column fixture_ical_url text check (fixture_ical_url is null or (fixture_ical_url ~ '^https://' and char_length(fixture_ical_url) <= 500)),
  add column fixture_synced_at timestamptz;

-- Eigene Spielnote nach dem Spiel (1 = schwach … 5 = sehr gut) für „Deine Muster“.
alter table formpeak.sessions add column match_rating smallint check (match_rating between 1 and 5);
alter table formpeak.sessions add constraint sessions_match_rating_only_match check (match_rating is null or type = 'match');

insert into formpeak.schema_migrations (version, name) values ('20261211000000', 'fixture_import');

-- ===========================================================================
-- 20261212000000_onboarding
-- ===========================================================================
-- FormPeak – Onboarding (docs/MASSNAHMEN.md 4.6): geführter Einstieg und Startwert gegen den Kaltstart.

alter table formpeak.profiles
  add column onboarded_at timestamptz,
  -- Geschätzte Load-Punkte pro Woche der letzten 4 Wochen vor dem Start (nur für den ACWR).
  add column baseline_weekly_load integer check (baseline_weekly_load between 0 and 20000),
  -- Letzter Tag der Schätzung (Tag vor dem Onboarding).
  add column baseline_until date;

-- Bestehende Konten sind schon eingerichtet.
update formpeak.profiles set onboarded_at = now() where onboarded_at is null;

insert into formpeak.schema_migrations (version, name) values ('20261212000000', 'onboarding');

-- ===========================================================================
-- 20261213000000_absences
-- ===========================================================================
-- FormPeak – Pause und Rückkehr-Woche (docs/MASSNAHMEN.md 2.7, S3): krank, verletzt oder weg.
-- Während der Pause plant die App nichts; danach gilt eine Rückkehr-Woche mit gedrosseltem Rahmen.

create table formpeak.absences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references formpeak.profiles (id) on delete cascade,
  reason text not null check (reason in ('sick', 'injured', 'away')),
  starts_on date not null,
  -- Letzter Tag der Pause; null = läuft noch.
  ends_on date,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);
create index absences_user_idx on formpeak.absences (user_id, starts_on);

alter table formpeak.absences enable row level security;
create policy absences_owner on formpeak.absences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on formpeak.absences to authenticated;
grant all on formpeak.absences to service_role;

insert into formpeak.schema_migrations (version, name) values ('20261213000000', 'absences');

-- ===========================================================================
-- 20261214000000_health_import
-- ===========================================================================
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

insert into formpeak.schema_migrations (version, name) values ('20261214000000', 'health_import');
