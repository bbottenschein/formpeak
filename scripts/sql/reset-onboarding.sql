-- FormPeak – Konto zurücksetzen, um das Onboarding neu zu erleben.
-- Behält: Check-ins, Schmerzangaben, Apple-Health-Werte, Körpermaße und erledigte Einheiten
-- (mit Gym-Sätzen und Feedback) der letzten 3 Tage (heute + 2 Tage davor, Zeitzone des Profils),
-- dazu den Apple-Health-Schlüssel (der Kurzbefehl läuft weiter), Name, Rolle und Zeitzone.
-- Diese Daten werden zusätzlich ins Schema `reset_backup` kopiert.
-- Löscht alles andere: Ziele, Tests, Pläne, Termine/Serien, Saison, Pausen, Rückblicke,
-- Kennzahlen, Push-Abos, Einwilligungen, Nutzungs-Events, ältere Daten.
--
-- Ausführen im Supabase SQL-Editor. Die E-Mail steht ZWEIMAL im Skript (Block und Kontrolle) –
-- beide ersetzen (nur im Editor, nicht committen).
-- Ein einziger Block ohne Hilfstabellen: Bei einem Fehler wird nichts geändert.

do $$
declare
  v_email constant text := 'DEINE-EMAIL@BEISPIEL.DE';
  v_user uuid;
  v_today date;
  v_from date;
  v_keep uuid[];
begin
  select p.id, (now() at time zone p.timezone)::date
    into v_user, v_today
  from auth.users u
  join public.profiles p on p.id = u.id
  where lower(u.email) = lower(v_email);
  if v_user is null then
    raise exception 'Konto nicht gefunden – E-Mail im Skript prüfen.';
  end if;
  v_from := v_today - 2;

  -- Erhaltene Einheiten: erledigt oder mit Feedback, in den letzten 3 Tagen.
  select coalesce(array_agg(s.id), '{}') into v_keep
  from public.sessions s
  where s.user_id = v_user
    and s.date between v_from and v_today
    and (s.status = 'done' or s.rpe is not null or s.match_minutes is not null or s.match_rating is not null);

  -- 1) Sicherung der erhaltenen Daten (zusätzlich zu den Daten in der App).
  create schema if not exists reset_backup;
  revoke all on schema reset_backup from anon, authenticated;
  drop table if exists reset_backup.checkins, reset_backup.pain_entries, reset_backup.health_samples,
    reset_backup.body_measurements, reset_backup.sessions, reset_backup.session_exercises, reset_backup.exercise_sets;
  create table reset_backup.checkins (like public.checkins);
  create table reset_backup.pain_entries (like public.pain_entries);
  create table reset_backup.health_samples (like public.health_samples);
  create table reset_backup.body_measurements (like public.body_measurements);
  create table reset_backup.sessions (like public.sessions);
  create table reset_backup.session_exercises (like public.session_exercises);
  create table reset_backup.exercise_sets (like public.exercise_sets);
  insert into reset_backup.checkins select * from public.checkins where user_id = v_user and date >= v_from;
  insert into reset_backup.pain_entries select * from public.pain_entries where user_id = v_user and date >= v_from;
  insert into reset_backup.health_samples select * from public.health_samples where user_id = v_user and date >= v_from;
  insert into reset_backup.body_measurements select * from public.body_measurements where user_id = v_user and date >= v_from;
  insert into reset_backup.sessions select * from public.sessions where id = any (v_keep);
  insert into reset_backup.session_exercises select * from public.session_exercises where session_id = any (v_keep);
  insert into reset_backup.exercise_sets select * from public.exercise_sets
    where session_exercise_id in (select id from reset_backup.session_exercises);

  -- 2) Löschen.
  delete from public.sessions where user_id = v_user and not (id = any (v_keep));
  delete from public.pain_entries where user_id = v_user and date < v_from;
  delete from public.checkins where user_id = v_user and date < v_from;
  delete from public.health_samples where user_id = v_user and date < v_from;
  delete from public.body_measurements where user_id = v_user and date < v_from;
  delete from public.goal_tests where user_id = v_user;
  delete from public.goals where user_id = v_user;
  delete from public.week_plans where user_id = v_user;
  delete from public.planned_exercises where user_id = v_user;
  delete from public.ai_plans where user_id = v_user;
  delete from public.reviews where user_id = v_user;
  delete from public.daily_metrics where user_id = v_user;
  delete from public.notification_log where user_id = v_user;
  delete from public.usage_events where user_id = v_user;
  delete from public.season_phases where user_id = v_user;
  delete from public.absences where user_id = v_user;
  delete from public.fixture_series where user_id = v_user; -- erhaltene Termine: series_id → null
  delete from public.push_subscriptions where user_id = v_user;
  delete from public.consents where user_id = v_user;
  delete from public.exercises e
    where e.user_id = v_user and not exists (select 1 from public.session_exercises x where x.exercise_id = e.id);

  -- 3) Profil auf „neu“ setzen (Name, Rolle, Zeitzone bleiben).
  update public.profiles set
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
  where id = v_user;
end $$;

-- Kontrolle: was bleibt (Ziele = 0, Onboarding offen).
select
  (select count(*) from public.checkins c where c.user_id = u.id) as checkins,
  (select count(*) from public.sessions s where s.user_id = u.id) as einheiten,
  (select count(*) from public.health_samples h where h.user_id = u.id) as health_werte,
  (select count(*) from public.goals g where g.user_id = u.id) as ziele,
  (select onboarded_at is null from public.profiles p where p.id = u.id) as onboarding_offen
from auth.users u
where lower(u.email) = lower('DEINE-EMAIL@BEISPIEL.DE');
