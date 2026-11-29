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
  join formpeak.profiles p on p.id = u.id
  where lower(u.email) = lower(v_email);
  if v_user is null then
    raise exception 'Konto nicht gefunden – E-Mail im Skript prüfen.';
  end if;
  v_from := v_today - 2;

  -- Erhaltene Einheiten: erledigt oder mit Feedback, in den letzten 3 Tagen.
  select coalesce(array_agg(s.id), '{}') into v_keep
  from formpeak.sessions s
  where s.user_id = v_user
    and s.date between v_from and v_today
    and (s.status = 'done' or s.rpe is not null or s.match_minutes is not null or s.match_rating is not null);

  -- 1) Sicherung der erhaltenen Daten (zusätzlich zu den Daten in der App).
  create schema if not exists reset_backup;
  revoke all on schema reset_backup from anon, authenticated;
  drop table if exists reset_backup.checkins, reset_backup.pain_entries, reset_backup.health_samples,
    reset_backup.body_measurements, reset_backup.sessions, reset_backup.session_exercises, reset_backup.exercise_sets;
  create table reset_backup.checkins (like formpeak.checkins);
  create table reset_backup.pain_entries (like formpeak.pain_entries);
  create table reset_backup.health_samples (like formpeak.health_samples);
  create table reset_backup.body_measurements (like formpeak.body_measurements);
  create table reset_backup.sessions (like formpeak.sessions);
  create table reset_backup.session_exercises (like formpeak.session_exercises);
  create table reset_backup.exercise_sets (like formpeak.exercise_sets);
  insert into reset_backup.checkins select * from formpeak.checkins where user_id = v_user and date >= v_from;
  insert into reset_backup.pain_entries select * from formpeak.pain_entries where user_id = v_user and date >= v_from;
  insert into reset_backup.health_samples select * from formpeak.health_samples where user_id = v_user and date >= v_from;
  insert into reset_backup.body_measurements select * from formpeak.body_measurements where user_id = v_user and date >= v_from;
  insert into reset_backup.sessions select * from formpeak.sessions where id = any (v_keep);
  insert into reset_backup.session_exercises select * from formpeak.session_exercises where session_id = any (v_keep);
  insert into reset_backup.exercise_sets select * from formpeak.exercise_sets
    where session_exercise_id in (select id from reset_backup.session_exercises);

  -- 2) Löschen.
  delete from formpeak.sessions where user_id = v_user and not (id = any (v_keep));
  delete from formpeak.pain_entries where user_id = v_user and date < v_from;
  delete from formpeak.checkins where user_id = v_user and date < v_from;
  delete from formpeak.health_samples where user_id = v_user and date < v_from;
  delete from formpeak.body_measurements where user_id = v_user and date < v_from;
  delete from formpeak.goal_tests where user_id = v_user;
  delete from formpeak.goals where user_id = v_user;
  delete from formpeak.week_plans where user_id = v_user;
  delete from formpeak.planned_exercises where user_id = v_user;
  delete from formpeak.ai_plans where user_id = v_user;
  delete from formpeak.reviews where user_id = v_user;
  delete from formpeak.daily_metrics where user_id = v_user;
  delete from formpeak.notification_log where user_id = v_user;
  delete from formpeak.usage_events where user_id = v_user;
  delete from formpeak.season_phases where user_id = v_user;
  delete from formpeak.absences where user_id = v_user;
  delete from formpeak.fixture_series where user_id = v_user; -- erhaltene Termine: series_id → null
  delete from formpeak.push_subscriptions where user_id = v_user;
  delete from formpeak.consents where user_id = v_user;
  delete from formpeak.exercises e
    where e.user_id = v_user and not exists (select 1 from formpeak.session_exercises x where x.exercise_id = e.id);

  -- 3) Profil auf „neu“ setzen (Name, Rolle, Zeitzone bleiben).
  update formpeak.profiles set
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
  (select count(*) from formpeak.checkins c where c.user_id = u.id) as checkins,
  (select count(*) from formpeak.sessions s where s.user_id = u.id) as einheiten,
  (select count(*) from formpeak.health_samples h where h.user_id = u.id) as health_werte,
  (select count(*) from formpeak.goals g where g.user_id = u.id) as ziele,
  (select onboarded_at is null from formpeak.profiles p where p.id = u.id) as onboarding_offen
from auth.users u
where lower(u.email) = lower('DEINE-EMAIL@BEISPIEL.DE');
