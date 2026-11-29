-- FormPeak – Onboarding (docs/MASSNAHMEN.md 4.6): geführter Einstieg und Startwert gegen den Kaltstart.

alter table formpeak.profiles
  add column onboarded_at timestamptz,
  -- Geschätzte Load-Punkte pro Woche der letzten 4 Wochen vor dem Start (nur für den ACWR).
  add column baseline_weekly_load integer check (baseline_weekly_load between 0 and 20000),
  -- Letzter Tag der Schätzung (Tag vor dem Onboarding).
  add column baseline_until date;

-- Bestehende Konten sind schon eingerichtet.
update formpeak.profiles set onboarded_at = now() where onboarded_at is null;
