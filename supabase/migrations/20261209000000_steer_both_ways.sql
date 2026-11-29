-- FormPeak – Steuern in beide Richtungen (docs/MASSNAHMEN.md 1.2): Die tägliche Anpassung kann eine
-- Einheit auch fordernder machen. `raise` markiert eine solche Erhöhung.

alter table formpeak.sessions drop constraint sessions_adjustment_check;
alter table formpeak.sessions add constraint sessions_adjustment_check
  check (adjustment in ('light_red', 'light_yellow', 'pain', 'rules', 'raise'));
