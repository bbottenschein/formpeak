# Änderungen am Konzept (26.–27.11.2026)

Änderungen seit dem ersten exportierten Konzept (Stand mit Gym-Log). Eingearbeitet in
`docs/KONZEPT.md`, `SPEC.md` und `CLAUDE.md`.

## 1. Zielgruppe und Value Proposition

- **Zielgruppe:** die Lücke zwischen Breiten- und Leistungssport. Spieler aus Landesliga,
  Bayernliga und Regionalliga, die viel Zeit investieren, aber kein Profi-Umfeld mit
  Athletiktrainer, Physio und Sportwissenschaft haben.
- **Value Proposition:** Jeden Morgen wissen, was heute dran ist – und alle paar Wochen schwarz
  auf weiß sehen, dass es wirkt.
- **Leitprinzip fürs Design:** kundenorientiert und nicht überfrachtet. Jeder Bereich beantwortet
  genau eine Frage des Nutzers.

## 2. Navigation: fünf Bereiche

| Bereich | Frage des Nutzers | Inhalt |
| --- | --- | --- |
| Home (Startseite) | Wie geht es mir gerade? | Performance-Ring, akutes Stress- und Belastungslevel, Verlauf, Wochenleiste |
| Heute | Was mache ich heute? | Termine des Tages mit Uhrzeit, passende Zusatzeinheit |
| Ziel | Komme ich voran? | Ziel-Übersicht, Referenztest, Fortschritt |
| Kalender | Wann ist was? | Feste Termine und geplante Einheiten |
| + (Erfassen) | Schnell eintragen | Check-ins, Feedback, Gym-Log |

Entscheidung: Profil (Einstellungen, Erinnerungen, Datenschutz, Abmelden) als Symbol oben rechts.

## 3. Home

- Performance-Score 0–100 als Ring in Ampelfarbe, mit einem Satz Erklärung („72 – gut erholt“).
- Akutes Stress- und Belastungslevel im Vergleich zum persönlichen Normalwert
  („Belastung 20 % über deinem Schnitt“). Entscheidung: zwei Kacheln –
  **Belastung** (Last 7 Tage vs. Wochenschnitt der 3 Wochen davor) und
  **Stress** (Mittel aus Morgen- und Abend-Stress 7 Tage vs. die 3 Wochen davor).
- Verlauf: Score und Belastung über 4 Wochen. Wochenleiste Mo–So. Schmerzstellen, falls aktiv.

## 4. Transparenz des Scores

Tipp auf den Ring öffnet die Aufschlüsselung: jeder Baustein mit Anteil, heutigem Beitrag in
Klartext und wissenschaftlicher Grundlage; eigene Quellenseite; Grenzen offen benennen.

| Baustein | Anteil | Grundlage |
| --- | --- | --- |
| Schlaf (Dauer + Qualität) | 30 % | Wellness-Fragebögen (Hooper & Mackinnon 1995; McLean et al. 2010; Saw et al. 2016) |
| Energie | 25 % | ebenda |
| Muskelkater | 20 % | ebenda |
| Stress | 15 % | ebenda |
| Ruhepuls-Abweichung | 10 % | Buchheit 2014 |
| Belastung 7 vs. 28 Tage | Korrektur | sRPE (Foster et al. 2001); ACWR (Gabbett 2016), kritisch (Impellizzeri et al. 2020) |

Entscheidungen:
- **Korrektur durch die Belastung:** ACWR 1,3–1,5 → −10 Punkte, über 1,5 → −20 Punkte, als eigene
  Zeile in der Aufschlüsselung.
- **Ehrlichkeit:** Die Studien begründen, *welche* Fragen gestellt werden. Die Gewichte sind
  Startwerte der App und werden später an die eigenen Daten angepasst – so steht es auch in der App.
- Alle Quellen wurden einzeln geprüft (siehe `SPEC.md` › Quellen).

## 5. Heute

- Konkreter Tagesplan mit Uhrzeit („18:30 Teamtraining“).
- Eine passende Ergänzung zum Ziel mit Start-Button und Übungen. Entscheidung: vorerst aus einer
  kuratierten Bibliothek, später von der KI.
- Ohne Check-in steht zuerst „Check-in starten“. Maximal ein Tipp pro Tag.

## 6. Ziel

- Onboarding als Click-Through: Ziel, Zieldatum, Trainingstage pro Woche, bevorzugte Tage,
  Zeit pro Einheit, Equipment.
- Ziel-Übersicht („Du willst bis X schneller werden, du hast 3 × 45 min pro Woche.“).
- Referenztest auf wissenschaftlicher Basis je Ziel, mit Anleitung.
- Erster Test zum Start, Wiederholung automatisch nach 5 Wochen im Kalender, mit Countdown.
- Fortschritt als Vorher-nachher-Vergleich der Testwerte.
- **Ergänzt (27.11.):** Ziele **Muskelaufbau** und **Gewichtsabnahme**. Die App plant nur
  Training, keine Ernährung. Gewichtsabnahme: Richtwert höchstens 0,5–1 % des Körpergewichts pro
  Woche. Comeback bleibt als Ziel erhalten.

## 7. Kalender

- Feste Fußballtermine als Serie, Ausfälle oder Zusatzspiele mit einem Tipp.
- Geplante Einheiten daneben, verschiebbar; die App prüft, ob das zur Belastung passt.

## 8. Ausblick: Trainer- und Spieler-Modus (nach dem MVP)

- Jeder Spieler hat ein eigenes Profil. Team-Overview für den Trainer, sortiert nach
  Handlungsbedarf. Empfehlungen vor dem Training. Teamtermine trägt der Trainer einmal ein.
- **Der Spieler entscheidet, was geteilt wird:** Ampel und Verfügbarkeit immer, Schmerzdetails und
  Notizen nur mit Zustimmung (ausdrückliche Einwilligung für Gesundheitsdaten).
- Möglicher Bezahlweg: Spieler-App günstig, Trainer- oder Vereinszugang kostenpflichtig.

## 9. Auswirkungen auf den Code

- Datenmodell: `teams`, `team_members` mit Rolle (Spieler, Trainer), Freigabe-Einstellungen pro
  Spieler. Trainer-Modus selbst wird noch nicht gebaut.
- Ziele: Onboarding-Antworten und Referenztests mit Termin und Ergebnis speichern.
- Score-Modul: pro Baustein Anteil und Beitrag zurückgeben.
- Navigation auf die fünf Bereiche, Startseite = Home.

## Value Proposition geschärft (28.11.2026)

Nach dem Dry Run und der UX-Prüfung neu formuliert: **FormPeak. ist ein End-to-End-Coach neben dem
Teamtraining.** Die App übersetzt individuelle Ziele in Trainingsplan und konkrete Inhalte und steuert
die Belastung in beide Richtungen – bremsen vor Übertraining, bewusst kluge Reize setzen, wo mehr drin
ist – für nachhaltig bessere Performance. Drei Pfeiler: Planen, Steuern, Beweisen. Kurzform und
Tagline: „Dein Coach neben dem Teamtraining.“ Eingearbeitet in `docs/KONZEPT.md`, `SPEC.md`,
`CLAUDE.md`, App-Tagline und Manifest.

## Messung, Tagesinhalt, Load-Korridor, kürzerer Check-in (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` 0, 2.1, 1.1 und 4.2.

- **Mehrwert messbar:** Tabelle `usage_events` (App-Start, Trainingsstart/-ende, Check-in-Dauer,
  Bilanz geöffnet) und `admin_usage_summary()` mit Wochensummen für den Admin – ohne
  Gesundheitsdaten. Kennzahlen als reine Logik in `src/features/value/kpis.ts`. Hauptkennzahl:
  Wochen im Load-Korridor mit mindestens 80 % erledigtem Plan.
- **Deine Bilanz:** im Monatsrückblick und über Ziel → Progress erreichbar, gegliedert nach
  Planen · Steuern · Beweisen.
- **Load-Korridor** (`src/core/load/corridor.ts`) ist die einzige Belastungskennzahl in Home,
  Heute, Kalender und Rückblick (unter / im / über dem Korridor, ACWR 0,8–1,3 nur im Info). Die
  Wochenprognose rechnet geplante Einheiten mit. Hinweise nur, solange sich noch etwas ändern lässt.
- **Jeder Tag hat einen Inhalt:** Matchday-Aktivierung vor dem Anpfiff, danach Feedback; MD+1
  Recovery; Teamtraining-Tag mit kurzer Prävention; Ruhetag mit Begründung.
- **Check-in in 5 Tipps** ohne Zusammenfassung; Ruhepuls nur, wenn schon einmal gemessen.
  **Abend-Check-in und seine Erinnerung entfallen** (Daten bleiben in der Datenbank).
- „Feedback fehlt“ nicht mehr in Limette (Limette nur für Aktionen).

## Steuern in beide Richtungen, Sprint-Dosis, Freigabe (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` 1.2–1.5 und S1.

- **Mehr Reiz:** Nach dem Check-in macht die App die erste Haupteinheit des Tages fordernder
  (Dauer +15 %, Ziel-RPE +1 bis höchstens 8, ein Satz mehr), wenn die Ampel grün ist, die
  Readiness mindestens 80 beträgt, kein Schmerz vorliegt und die Woche mit dem Plan unter dem
  Korridor endet. Immer im Tagesrahmen und nur, wenn die Woche danach im Korridor bleibt
  (`raiseToday` in `src/core/load/daily-adjust.ts`). Markiert als `adjustment = 'raise'`
  (Migration `20261209000000_steer_both_ways.sql`), sichtbar als „Heute mehr“ mit Begründung.
- **Freigabe heute** (Volle Freigabe · Volle Freigabe + · Angepasst · Recovery) in Home und
  Heute, Begründung im Info (`releaseToday`).
- **Sprint-Dosis:** zwei Läufe nahe der Höchstgeschwindigkeit pro Woche; ein Spiel ab 45
  Minuten zählt als einer (`sprintDose`). Anzeige im Kalender, kurze Einheit in Heute, wenn etwas
  fehlt und der Tag passt; der KI-Wochenplan plant fehlende Sprintblöcke ein.
- Der KI-Wochenplan bekommt die Korridor-Prognose ohne Plan und nutzt den Rahmen bei
  Unterlast bewusst aus.
- **Bilanz:** Erhöhungen werden getrennt von Bremsungen gezählt, dazu Wochen mit Sprint-Dosis.
- „AU“ heißt in der Oberfläche jetzt „Load-Punkte“ (Anstrengung 0–10 × Minuten).

## Ausgleich nach Spielminuten, Sonntags-Briefing (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` P1 und C1.

- **Spielminuten im Schnell-Feedback:** Bei Spielen zuerst „Wie lange hast du gespielt?“
  (0–90 in 15er-Schritten), dann die Anstrengung.
- **Ausgleich nach Spielminuten:** Unter 45 Minuten (Bank, Kurzeinsatz) erlaubt die Regel an MD+1
  statt nur Regeneration einen kurzen Ausgleichsreiz (Lauf/Intervalle, höchstens 30 min, RPE 8,
  ohne Unterkörperkraft; nicht bei roter Ampel, nicht vor dem nächsten Spiel; `needsCompensation`
  in `src/core/load/guardrails.ts`). Heute zeigt dann „Ausgleich nach dem Spiel“ mit einer
  25-Minuten-Einheit (Sprints, 15/15-Intervalle). Ohne Angabe gilt ein Spiel als voll gespielt.
- **Sonntags-Briefing:** sonntags (für die kommende Woche) und montags (falls noch offen) auf Home:
  ein Satz zur letzten Woche, die kommende Woche als Leiste, Wochenfokus, Load-Korridor und
  Sprint-Dosis mit Plan, „Passt so“ oder „Ändern“. Bestätigung in `week_plans.confirmed_at`.
  Push „Deine Woche steht“ sonntags ab 18 Uhr, in den Einstellungen abschaltbar
  (Migration `20261210000000_week_briefing.sql`).

## Startbildschirm, Progress, Sprache (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` 4.1, 3.1 und 5.x.

- **Ein Startbildschirm** statt Home und Heute: oben Status (kleiner Performance-Ring, Freigabe,
  Stimmung) bzw. Check-in-Knopf, dann Briefing (So/Mo), der Tag mit Plan, Tipp, Load-Korridor,
  Woche, Schmerzstellen und Rückblick. `/today` leitet auf `/` um. Tab-Leiste mit vier Bereichen:
  Heute · + · Ziel · Kalender.
- **Progress unter Ziel:** Tests, Umsetzungsquote, Performance- und Load-Verlauf, Gym-Progress,
  Bilanz; Wohlbefinden und Schmerzverlauf hinter „Details“. `/history` leitet auf `/goals` um.
- **Fußball-Englisch** für Fachbegriffe: Load, Recovery, Matchday, Season, Progress. ACWR-Zahlen nur
  noch im Info.
- **Kalender:** Wochenfokus und Zusatzeinheiten in einer Zeile, „Woche neu planen“ als Link; der
  Regel-Plan nennt bei mehreren Schwerpunkten alle.
- **Ziel:** nur die gewählten Schwerpunkte groß, alle sieben erst über „Ändern“.

## Schnell-Blatt, Spielplan-Import, Deine Muster (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` 4.5, P2 und B2.

- **„+“ als Schnell-Blatt:** Check-in, Feedback nachtragen, Gym-Einheit, Einheit planen, Körpermaße.
  Die Seite `/log` bleibt als Ziel für „Feedback nachtragen“ und Körpermaße.
- **Coach als Tab:** Der KI-Chat öffnet sich über „Coach“ in der Tab-Leiste (Heute · Ziel · + ·
  Kalender · Coach) statt über einen schwebenden Knopf; ohne API-Schlüssel vier Tabs.
- **Spielplan-Import** (Kalender → Feste Termine verwalten): iCal-Link (https/webcal, wird täglich im
  Job abgeglichen) oder .ics-Datei. Neue Termine, Verlegungen und Absagen kommen an; Termine am selben
  Tag aus einer Serie werden verknüpft. Nur öffentliche https-Adressen (Schutz vor internen Abrufen),
  höchstens 2 MB. Training wird am Titel erkannt, sonst Spiel.
- **Spielnote** (1–5) im Feedback nach dem Spiel (nach den Spielminuten, vor der Anstrengung).
- **Deine Muster** unter Ziel → Progress: Spielnote im Vergleich zu Readiness (≥ 70), Schlaf (≥ 8 h)
  und Load im Korridor am Matchday. Erst ab 6 bewerteten Spielen, 3 je Gruppe und 0,3 Punkten
  Unterschied; als Zusammenhang, nicht als Ursache formuliert.
- Migration `20261211000000_fixture_import.sql` (`sessions.external_uid`, `sessions.match_rating`,
  `profiles.fixture_ical_url`, `profiles.fixture_synced_at`).

## Feedback aus der Push, Push-Konzept, Run-Modus, Abschluss (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` 4.3, 4.4, 2.4 und 2.5.

- **Feedback aus der Push:** Die Feedback-Meldung öffnet `/feedback/[id]` – nur diese Karte (bei
  Spielen Minuten, Note, Anstrengung), danach automatisch zurück zum Start.
- **Push-Konzept:** höchstens 2 Meldungen pro Tag, keine Meldungen zwischen 22 und 7 Uhr (außer der
  Morgen-Erinnerung zur eingestellten Zeit). Feedback nur noch für Fußballtermine, 45 Minuten nach
  dem Ende statt 2 Stunden, mehrere Termine in einer Meldung. Was nachts liegen bleibt, erwähnt die
  Morgen-Meldung („Feedback zu gestern fehlt noch“).
- **Run-Modus:** Sprints („6 × 10 m“) und Intervalle („4 × 4 min“) Lauf für Lauf: „Lauf 2 von 4“,
  Pause 1 min je 10 m (1–3 min) bzw. 3 min nach Intervallen ab 2 min; während der Pause ist der
  nächste Lauf gesperrt (überspringbar). Intervalle laufen als Countdown.
- **Abschluss nach dem Training** (`/sessions/[id]/done`): Dauer, Anstrengung, Load-Punkte, neue
  Bestwerte, auf welches Ziel die Einheit einzahlt, Sprint-Dosis der Woche und Load danach.

## Onboarding (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` 4.6.

- **Geführter Einstieg** für neue Konten (`/welcome`, ohne Tab-Leiste), nach der Einwilligung:
  Teamtraining (Tage, Uhrzeit) → Spiele (Tag, Anstoß, optional Spielplan-Link) oder Off-Season →
  Startwert → Erinnerungen → Ziel-Assistent (`/welcome/goal`) bzw. Off-Season-Assistent. Danach
  steht auf dem Start die erste Woche. Bestehende Konten gelten als eingerichtet.
- **Startwert gegen den Kaltstart:** „Wie oft pro Woche in den letzten 4 Wochen, wie anstrengend?“
  → geschätzte Load-Punkte pro Woche (Einheiten × 75 min × RPE 4/6/8). Die App rechnet damit 28
  gleichmäßige Tage vor dem Start (`baselineSessions` in `src/core/load/baseline.ts`), nur für den
  ACWR – nie als Einheiten angezeigt, nicht in den Load-Balken. Der Load-Korridor gilt ab Tag 1,
  im Info als „teils geschätzt“ markiert, bis die Schätzung aus dem 28-Tage-Fenster fällt.
- **Erster Referenztest** an einem freien Tag (kein Fußballtermin, nicht rund ums Spiel) statt
  immer am ersten Tag.
- Migration `20261212000000_onboarding.sql` (`profiles.onboarded_at`, `baseline_weekly_load`,
  `baseline_until`; bestehende Konten werden auf „eingerichtet“ gesetzt).
- Demo: `scripts/seed-demo.mjs` legt zusätzlich `neu@test.local` (ohne Daten) für den Einstieg an.

## Saisonplanung (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` P4 (und der Rest von 1.3).

- **Saisonplan** unter Ziel → Trainingsvolumen: Vorbereitung ab (optional, Vorschlag: Tag nach der
  Off-Season), erstes Pflichtspiel, Season bis (optional). Gespeichert als Phasen `preseason` und
  `season` in `season_phases` (Pausen bleiben `break` = Off-Season); laufende Wochenpläne werden neu
  erstellt.
- **Regeln** (`src/core/load/season.ts`): Vorbereitung Woche für Woche; die letzte Woche vor dem
  ersten Pflichtspiel ist ein **Taper** (Wochenlast höchstens 70 % der Vergleichswoche). In der
  Season ist **jede 4. Woche Entlastung** (ebenfalls höchstens 70 %, Intensität bleibt). Gilt für
  KI- und Regel-Plan (`loadFactor`), die KI bekommt die Saisonphase mit.
- In Entlastungs- und Taper-Wochen gibt es keine Erhöhung nach dem Check-in und keine Hinweise auf
  „mehr Reize“ (auch nicht in Entlastungswochen der Off-Season).
- Anzeige: Zeile im Kalender („Season · Woche 7 · Entlastung in 1 Wo.“ / „Entlastungswoche“ /
  „Vorbereitung · Woche 3 von 5 · noch 3 Wo. bis zum ersten Spiel“ / „Taper vor dem ersten Spiel“),
  Karte unter Ziel, Wochenfokus des Regel-Plans.
- Keine Migration nötig (`season_phases` hatte die Phasen schon).

## Zwischenwerte und Ziel-Prognose (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` 3.2 und 3.3 (`src/features/goals/forecast.ts`).

- **Zwischenwerte** zwischen den Referenztests unter Ziel → Progress: für Kniebeuge/Bankdrücken
  (5er-Maximum) das geschätzte 5RM aus dem besten Satz je Einheit (Epley, 5RM = 1RM × 30/35), für
  Körpergewicht und Taillenumfang der Wochenschnitt. Sprint, Sprung und Ausdauer haben keine
  Zwischenwerte – dort zählt nur der Test.
- **Prognose** je Test aus Tests und Zwischenwerten: Trend per kleinsten Quadraten, über den
  beobachteten Zeitraum hinaus mit halbem Tempo fortgeschrieben (Fortschritt wird langsamer).
  „Auf Kurs: Prognose … bis …“ oder „Bei aktuellem Tempo … – Ziel …“; ohne Zieldatum das Tempo pro
  Woche; erst ab zwei Werten mit mindestens 2 Wochen Abstand; „vorläufig“, wenn das Zieldatum mehr
  als doppelt so weit entfernt ist wie der beobachtete Zeitraum. Gerundet auf die Messgenauigkeit.

## Saisonbericht, Pause und Rückkehr-Woche (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` 3.4, 2.7 und S3.

- **Saisonbericht** (`/report`, über Ziel → Progress): Zeitraum = laufende bzw. letzte Saison ab
  Vorbereitung, sonst seit Zielbeginn, sonst letztes halbes Jahr. Hauptkennzahl, Beweisen
  (Referenztests, Kraftzuwachs: bestes 1RM der ersten gegen die letzten 3 Wochen), Steuern (Korridor,
  Sprint-Dosis, gebremst/mehr Reiz, Schmerztage), Fußball (Spiele, Minuten, Spielnote), Planen.
  „Teilen“ (Web Share bzw. Zwischenablage, nur die Zahlen) und „Als PDF“ (Drucken, helle Druckansicht).
- **Pause eintragen** (Kalender bzw. Hinweis auf dem Start nach einer Woche ohne Check-in und
  Training): krank, verletzt oder weg, ab wann, optional bis wann – mit Faustregel bei Krankheit und
  Hinweis auf ärztliche Abklärung bei Verletzung. Offene Termine und Vorschläge in der Pause werden
  abgesagt (zählen nicht als Load), während der Pause kein Plan und keine Pushes. „Ich bin zurück“
  beendet die Pause gestern.
- **Rückkehr-Woche** (`src/core/load/absence.ts`): 7 Tage nach der Pause; erste 3 Tage höchstens RPE 6
  ohne schweres Beintraining, danach höchstens RPE 7, Einheiten höchstens 70 % so lang; keine
  Erhöhung nach dem Check-in, keine Hinweise auf „mehr Reize“. Anzeige „Rückkehr-Woche · Tag 2 von 7“.
- Migration `20261213000000_absences.sql` (Tabelle `absences`, RLS nur für die Besitzerin bzw. den Besitzer).

## Season-Wechsel vorschlagen (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` 4.7 (`src/features/offseason/suggest.ts`).

- **Off-Season vorschlagen**, wenn im Season-Modus 10 Tage zurück und 10 Tage voraus kein Training
  und kein Spiel stehen (nur wer schon Fußballtermine hatte, nicht in der Vorbereitung) oder der
  Saisonplan vorbei ist → Karte „Pause vom Team?“ mit „Off-Season starten“.
- **Season vorschlagen**, wenn in der Off-Season wieder Fußballtermine anstehen oder laut Saisonplan
  Vorbereitung bzw. Season läuft → „Zurück mit dem Team?“ mit „Season starten“.
- Nie während einer Pause; „Nicht jetzt“ blendet den Vorschlag 14 Tage aus (auf dem Gerät).

## Messen mit dem Handy (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` B1 (`src/features/goals/video-measure.ts`, `/goals/measure/[key]`).

- Für **10-m-Sprint, 20-m-Sprint und Sprunghöhe (CMJ)**: „Mit Video messen“ an der Testkarte, wenn
  der Test fällig ist. Anleitung zum Filmen, Video wählen oder aufnehmen, Bild für Bild (±1/±10)
  zu den zwei Momenten springen und markieren: Start/Ziel bzw. Absprung/Landung.
- Sprint = Zeit zwischen den Marken (wie MySprint); Sprung = Höhe aus der Flugzeit, h = g·t²/8
  (wie My Jump, per Meta-Analyse valide). Bildrate wird erkannt (sonst wählbar), die
  Messunsicherheit (±1 Bild je Marke) steht im Info – Zeitlupe empfohlen.
- Bis zu 3 Versuche, gespeichert wird der beste (Sprint kleinste Zeit, Sprung größte Höhe) als
  Ergebnis des fälligen Tests. Warnung bei unplausiblen Werten.
- **Das Video verlässt das Gerät nicht** – nur das Ergebnis wird gespeichert.

## Vergleichswerte nach Spielniveau (28.11.2026)

Umsetzung von `docs/MASSNAHMEN.md` B4 (`src/features/goals/benchmarks.ts`).

- Unter jeder Testkarte mit Vergleichsdaten: Gruppenmittel als Leiste und „noch … bis zum Mittel
  ‚Profis‘“. Erreichte Gruppen sind hervorgehoben. Nur Männer-Daten, nur geprüfte Quellen
  (Zahlen im Volltext kontrolliert, auf der Quellen-Seite verlinkt):
  - Yo-Yo IR1: Bangsbo, Iaia & Krustrup 2008 – internationale Spitze 2420 m, Elite 2190 m,
    Sub-Elite 2030 m, moderat trainiert 1810 m.
  - 10-/20-m-Sprint, Sprunghöhe: Deliceoğlu et al. 2026 – Amateure vs. Profis (Türkei):
    1,94/1,81 s, 3,25/3,03 s, 30,9/38,2 cm.
  - Sprunghöhe Semiprofis: Ripley et al. 2025 – 7. englische Liga 37 cm.
- Im Info: Mittelwerte zur Einordnung, keine Ziele; andere Messverfahren (Lichtschranke mit 0,5 m
  Anlauf bzw. Kraftmessplatte). Für Kraft-, Körper-, Prävention- und 3-km-Tests gibt es bewusst
  keine Vergleichswerte, solange keine passende geprüfte Studie vorliegt. Die Haugen-Daten zur
  norwegischen Liga (2013) waren nicht im Volltext zugänglich und sind deshalb nicht enthalten.

## Apple Health und Waage per Kurzbefehl (28.11.2026)

Eine Web-App kann Apple Health nicht lesen. Deshalb schickt ein iPhone-Kurzbefehl (Automation,
z. B. täglich 7:00) Ruhepuls, Schlaf, Gewicht und HRV an `POST /api/health`. Die FitDays-Waage
schreibt das Gewicht in Apple Health, von dort holt es der Kurzbefehl.

- **Verbindung:** Profil › „Apple Health & Waage“ erstellt einen persönlichen Schlüssel (`fp_…`),
  der nur einmal angezeigt wird; gespeichert wird nur die SHA-256-Prüfsumme (`api_tokens`).
  „Trennen“ oder ein neuer Schlüssel macht den alten sofort ungültig. Schritt-für-Schritt-Anleitung
  steht direkt in der Karte.
- **Daten:** `health_samples` (ein Wert pro Tag und Art, RLS nur Besitzer, im Export enthalten).
  Gewicht landet zusätzlich in den Körpermaßen (Progress), der Ruhepuls im heutigen Check-in, wenn
  dort noch keiner steht. Zahlen mit Komma oder Einheit sind erlaubt, Schlaf in h, min oder s.
- **Check-in:** Schlafdauer ist mit dem Health-Wert vorbelegt; kam der Ruhepuls aus Apple Health,
  entfällt der Puls-Schritt (kurzer Hinweis stattdessen).
- **Grenzen:** HRV wird gespeichert, fließt aber noch nicht in die Readiness ein. Ohne Kurzbefehl
  bleibt alles wie bisher (manuelle Eingabe).

## HRV in der Readiness (28.11.2026)

- Neuer Readiness-Baustein **HRV** (Gewicht 15), gespeist aus Apple Health (Kurzbefehl, `hrvMs`).
  Verglichen wird nur mit dir selbst: ln-HRV gegen das Mittel der letzten 7 Werte, Streuung aus bis
  zu 30 Werten (Plews et al. 2013; Buchheit 2014). Bis 0,5 SD unter der Basis kein Abzug, ab 2 SD
  darunter null Punkte, linear dazwischen; höhere HRV kostet nichts. Basis ab 4 Werten.
- Ist heute eine HRV da, ersetzt sie den Ruhepuls (genaueres Signal). **Fehlt sie, fragt der
  Check-in den klassischen 10-Sekunden-Ruhepuls** (überspringbar) – nicht mehr nur bei Nutzern, die
  ihn schon einmal gemessen haben.
- Grenze: Die Apple Watch speichert SDNN statt rMSSD. Weil nur gegen die eigene Basis verglichen
  wird, ist das tragbar; absolute Werte sind nicht mit anderen Geräten vergleichbar.

## Navigation: Heute · Plan · Fortschritt · Coach (28.11.2026)

Vier Tabs mit Symbol, kein „+“ mehr – die App plant, du folgst dem Plan. Jeder Bereich hat drei
Unterbereiche (Leiste oben, nur auf den Übersichtsseiten; Abläufe wie Check-in oder Training ohne):

| Bereich | Frage | Unterbereiche |
| --- | --- | --- |
| Heute | Was mache ich heute – und darf ich? | Tag · Readiness · Nachtragen |
| Plan | Was steht wann an? | Woche · Saison (Season/Off-Season, Rahmen, Saisonplan) · Termine |
| Fortschritt | Komme ich voran? | Ziel (Tests, Prognose) · Trends · Berichte (Woche, Monat, Saison) |
| Coach | Warum – und was kann ich besser machen? | Chat · Muster · Wissen (Quellen) |

Manuelles Eintragen (Einheit, Gym ohne Plan, Körpermaße, Feedback nachholen) liegt unter
Heute › Nachtragen – erreichbar, aber nicht mehr prominent. Die Ziel-Seite enthält nur noch Ziel
und Referenztests; Trainingsrahmen und Saison stehen unter Plan › Saison, Trends unter
Fortschritt › Trends, die Muster unter Coach › Muster.
