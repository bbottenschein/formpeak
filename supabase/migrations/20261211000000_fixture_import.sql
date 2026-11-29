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
