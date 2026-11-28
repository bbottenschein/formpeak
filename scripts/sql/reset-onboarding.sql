-- FormPeak – Konto zurücksetzen, um das Onboarding neu zu erleben.
-- Behält: Check-ins, Schmerzangaben, Apple-Health-Werte, Körpermaße und erledigte Einheiten
-- (mit Gym-Sätzen und Feedback) der letzten 3 Tage (heute + 2 Tage davor, Zeitzone des Profils),
-- dazu den Apple-Health-Schlüssel (der Kurzbefehl läuft weiter), Name, Rolle und Zeitzone.
-- Diese Daten werden zusätzlich ins Schema `reset_backup` kopiert.
-- Löscht alles andere: Ziele, Tests, Pläne, Termine/Serien, Saison, Pausen, Rückblicke,
-- Kennzahlen, Push-Abos, Einwilligungen, Nutzungs-Events, ältere Daten.
--
-- Ausführen im Supabase SQL-Editor. Vorher die E-Mail unten eintragen (nur hier, nicht committen).
-- Alles läuft in einer Transaktion: Bei einem Fehler wird nichts geändert.

begin;

create temp table _reset on commit drop as
select p.id as user_id,
       (now() at time zone p.timezone)::date as today,
       (now() at time zone p.timezone)::date - 2 as keep_from
from auth.users u
join public.profiles p on p.id = u.id
where u.email = 'DEINE-EMAIL@BEISPIEL.DE';

do $$
begin
  if (select count(*) from _reset) <> 1 then
    raise exception 'Konto nicht gefunden – E-Mail im Skript prüfen.';
  end if;
end $$;

-- Erhaltene Einheiten: erledigt oder mit Feedback, in den letzten 3 Tagen.
create temp table _keep_sessions on commit drop as
select s.id
from public.sessions s, _reset r
where s.user_id = r.user_id
  and s.date between r.keep_from and r.today
  and (s.status = 'done' or s.rpe is not null or s.match_minutes is not null or s.match_rating is not null);

-- 1) Sicherung der erhaltenen Daten (zusätzlich zu den Daten in der App).
create schema if not exists reset_backup;
revoke all on schema reset_backup from anon, authenticated;
drop table if exists reset_backup.checkins, reset_backup.pain_entries, reset_backup.health_samples,
  reset_backup.body_measurements, reset_backup.sessions, reset_backup.session_exercises, reset_backup.exercise_sets;
create table reset_backup.checkins as
  select c.* from public.checkins c, _reset r where c.user_id = r.user_id and c.date >= r.keep_from;
create table reset_backup.pain_entries as
  select e.* from public.pain_entries e, _reset r where e.user_id = r.user_id and e.date >= r.keep_from;
create table reset_backup.health_samples as
  select h.* from public.health_samples h, _reset r where h.user_id = r.user_id and h.date >= r.keep_from;
create table reset_backup.body_measurements as
  select b.* from public.body_measurements b, _reset r where b.user_id = r.user_id and b.date >= r.keep_from;
create table reset_backup.sessions as
  select s.* from public.sessions s where s.id in (select id from _keep_sessions);
create table reset_backup.session_exercises as
  select x.* from public.session_exercises x where x.session_id in (select id from _keep_sessions);
create table reset_backup.exercise_sets as
  select z.* from public.exercise_sets z
  where z.session_exercise_id in (select id from reset_backup.session_exercises);

-- 2) Löschen.
delete from public.sessions s using _reset r
  where s.user_id = r.user_id and s.id not in (select id from _keep_sessions);
delete from public.pain_entries e using _reset r where e.user_id = r.user_id and e.date < r.keep_from;
delete from public.checkins c using _reset r where c.user_id = r.user_id and c.date < r.keep_from;
delete from public.health_samples h using _reset r where h.user_id = r.user_id and h.date < r.keep_from;
delete from public.body_measurements b using _reset r where b.user_id = r.user_id and b.date < r.keep_from;
delete from public.goal_tests t using _reset r where t.user_id = r.user_id;
delete from public.goals g using _reset r where g.user_id = r.user_id;
delete from public.week_plans w using _reset r where w.user_id = r.user_id;
delete from public.planned_exercises x using _reset r where x.user_id = r.user_id;
delete from public.ai_plans a using _reset r where a.user_id = r.user_id;
delete from public.reviews v using _reset r where v.user_id = r.user_id;
delete from public.daily_metrics m using _reset r where m.user_id = r.user_id;
delete from public.notification_log n using _reset r where n.user_id = r.user_id;
delete from public.usage_events u using _reset r where u.user_id = r.user_id;
delete from public.season_phases s using _reset r where s.user_id = r.user_id;
delete from public.absences a using _reset r where a.user_id = r.user_id;
delete from public.fixture_series f using _reset r where f.user_id = r.user_id; -- erhaltene Termine: series_id → null
delete from public.push_subscriptions p using _reset r where p.user_id = r.user_id;
delete from public.consents c using _reset r where c.user_id = r.user_id;
delete from public.exercises e using _reset r
  where e.user_id = r.user_id
    and not exists (select 1 from public.session_exercises x where x.exercise_id = e.id);

-- 3) Profil auf „neu“ setzen (Name, Rolle, Zeitzone bleiben).
update public.profiles p set
  onboarded_at = null,
  baseline_weekly_load = null,
  baseline_until = null,
  extra_sessions_per_week = null,
  time_budget_min = null,
  available_weekdays = '{1,2,3,4,5,6,0}',
  equipment = '{}',
  fixture_ical_url = null,
  fixture_synced_at = null,
  morning_reminder = '07:30',
  push_morning = true,
  push_feedback = true,
  push_briefing = true
from _reset r
where p.id = r.user_id;

-- Kontrolle: was bleibt.
select
  (select count(*) from public.checkins c, _reset r where c.user_id = r.user_id) as checkins,
  (select count(*) from public.sessions s, _reset r where s.user_id = r.user_id) as einheiten,
  (select count(*) from public.health_samples h, _reset r where h.user_id = r.user_id) as health_werte,
  (select count(*) from public.goals g, _reset r where g.user_id = r.user_id) as ziele;

commit;
