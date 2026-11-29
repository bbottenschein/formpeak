-- FormPeak – Sonntags-Briefing (docs/MASSNAHMEN.md C1): Rückblick und kommende Woche, der Spieler
-- bestätigt den Plan mit einem Tipp. Push am Sonntagabend, einzeln abschaltbar.

alter table formpeak.week_plans add column confirmed_at timestamptz;

alter table formpeak.profiles
  add column push_briefing boolean not null default true,
  add column briefing_time time not null default '18:00';
