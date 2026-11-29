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
