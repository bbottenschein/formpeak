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
