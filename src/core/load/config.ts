/**
 * Alle Schwellen der Belastungslogik an einer Stelle (SPEC.md Abschnitt 4).
 * Später pro Nutzer anpassbar; Funktionen bekommen die Konfiguration als Parameter.
 */
export const LOAD_CONFIG = {
  acwr: {
    acuteDays: 7,
    chronicDays: 28,
    /** ACWR ≤ green → Grün möglich, ≤ yellow → Gelb, darüber Rot. */
    green: 1.3,
    yellow: 1.5,
    /** Unter diesem Wert: Hinweis auf Unterlast. */
    underload: 0.8,
    ewmaAcuteDays: 7,
    ewmaChronicDays: 28,
  },
  readiness: {
    green: 70,
    yellow: 50,
    weights: {
      sleepDuration: 15,
      sleepQuality: 15,
      energy: 25,
      soreness: 20,
      stress: 15,
      restingHr: 10,
      /** HRV aus Apple Health (Uhr/Ring). Fehlt sie, zählt der 10-Sekunden-Ruhepuls. */
      hrv: 15,
    },
    sleepZeroHours: 5,
    sleepFullHours: 8,
    restingHr: {
      baselineSize: 7,
      minMeasurements: 3,
      /** Abweichung (Schläge/min) ab der Punkte abgezogen werden – Messauflösung 10 s × 6. */
      toleranceBpm: 8,
      /** Ab dieser Abweichung zählt der Faktor 0. */
      zeroAtBpm: 20,
    },
    /**
     * HRV gegen die eigene Basis (Plews et al. 2012/2013, Buchheit 2014): ln-Wert gegen das Mittel
     * der letzten 7 Werte; Abzug erst unterhalb der kleinsten bedeutsamen Änderung (0,5 SD).
     */
    hrv: {
      baselineSize: 7,
      minMeasurements: 4,
      /** Streuung (SD der ln-Werte) aus so vielen früheren Werten. */
      sdWindow: 30,
      /** Unter Basis − swcSd·SD beginnt der Abzug … */
      swcSd: 0.5,
      /** … bei Basis − zeroAtSd·SD zählt der Faktor 0. */
      zeroAtSd: 2,
      /** Untergrenze der SD (ln), damit sehr stabile Werte nicht überempfindlich werden. */
      minSd: 0.03,
    },
  },
  score: {
    /** Abzug vom Performance-Score bei erhöhter Belastung (1,3 < ACWR ≤ 1,5). */
    elevatedCorrection: 10,
    /** Abzug bei Belastungsspitze (ACWR > 1,5). */
    spikeCorrection: 20,
  },
  pain: {
    restrictIntensity: 4,
    restrictSeriesDays: 2,
    redIntensity: 6,
    /** Serie länger als so viele Tage → Rot. */
    redSeriesLongerThanDays: 5,
    lookbackDays: 60,
  },
  planning: {
    /** RPE ab dem eine Einheit als intensiv gilt. */
    intenseRpe: 7,
    /** Erlaubte Steigerung der Wochenlast gegenüber der Vorwoche. */
    maxWeeklyIncrease: 0.15,
    /** Unterkörperkraft frühestens MD+n … spätestens MD−n. */
    lowerBodyEarliestAfterMatch: 2,
    lowerBodyLatestBeforeMatch: 3,
    yellowReduction: 0.3,
  },
  /** Steuern nach oben (docs/MASSNAHMEN.md 1.2, S1): bewusst Reize setzen, wenn Luft ist. */
  steer: {
    /** Mehr nur bei grüner Ampel und mindestens dieser Readiness. */
    raiseMinReadiness: 80,
    /** Dauer +15 %, Ziel-RPE +1 (höchstens 8), ein Satz mehr (Faktor auf die Satzzahl). */
    raiseDurationFactor: 1.15,
    raiseRpeStep: 1,
    raiseMaxRpe: 8,
    raiseSetFactor: 1.25,
    /** Sprint-Dosis: Läufe nahe Höchstgeschwindigkeit pro Woche (Spiel ab 45 min zählt als einer). */
    sprintDosePerWeek: 2,
    matchMinutesForSprintDose: 45,
    /** Ausgleich nach Spielminuten (P1): unter so vielen Minuten gibt es an MD+1 einen Ausgleichsreiz statt nur Recovery. */
    compensationBelowMinutes: 45,
    compensationMaxMinutes: 30,
    compensationMaxRpe: 8,
  },
  /** Rückkehr nach Pause, Krankheit oder Verletzung (docs/MASSNAHMEN.md 2.7, S3). */
  comeback: {
    /** So viele Tage nach dem Ende der Pause gilt die Rückkehr-Woche. */
    days: 7,
    /** Erste Tage: höchstens RPE 6, kein schweres Beintraining; danach höchstens RPE 7. */
    earlyDays: 3,
    earlyMaxRpe: 6,
    lateMaxRpe: 7,
    /** Dauer der Einheiten höchstens 70 % des üblichen Rahmens. */
    minutesFactor: 0.7,
  },
  /** Saisonplanung (docs/MASSNAHMEN.md P4): Vorbereitung → Season mit Entlastung → Pause. */
  season: {
    /** In der Season jede n-te Woche Entlastung (Zusatzeinheiten −30 %, Intensität bleibt). */
    deloadEvery: 4,
    deloadFactor: 0.7,
    /** Letzte Woche der Vorbereitung vor dem ersten Pflichtspiel: Umfang runter, frisch ins Spiel. */
    taperFactor: 0.7,
  },
  /** Off-Season (Pause ohne Teamtraining/Spiele), SPEC 7.3. */
  offseason: {
    /** Abschnitt „Erholen“: nur locker. */
    recoverMaxRpe: 4,
    /** Entlastung jede n-te Aufbauwoche … */
    deloadEvery: 4,
    /** … auf höchstens diesen Anteil der Vergleichswoche (Umfang −30 %). */
    deloadFactor: 0.7,
    /** Ruhetage pro Woche (höchstens 7 − gewählte Einheiten). */
    minRestDays: 2,
    /** „Zurück zum Fußball“: Dauer abhängig von den Wochen nach der Erholung (absteigend). */
    returnWeeks: [
      { minWeeks: 6, weeks: 3 },
      { minWeeks: 4, weeks: 2 },
      { minWeeks: 2, weeks: 1 },
    ],
  },
  /** Leitplanken für den Wochenplan (KI oder Regeln), SPEC 4.6 / 7.2. */
  guardrails: {
    /** Kurze Zusatzeinheit (Mobilität/Regeneration) an Tagen ohne Haupteinheit. */
    shortExtraMinutes: 15,
    /** MD−1: nur kurz aktivieren. */
    activationMaxMinutes: 20,
    activationMaxRpe: 4,
    /** MD+1 oder Ampel rot: nur Regeneration. */
    recoveryMaxMinutes: 30,
    recoveryMaxRpe: 3,
    /** RPE-Obergrenze für leichte Einheiten an Tagen ohne Haupteinheit. */
    extraMaxRpe: 4,
    /** Höchstens so viele Einheiten pro Tag (Fußball nicht mitgezählt). */
    maxUnitsPerDay: 2,
    /** Kürzer wird eine Haupteinheit beim Kürzen der Wochenlast nicht – sonst fällt sie weg. */
    minMainMinutes: 20,
  },
} as const;

export type LoadConfig = typeof LOAD_CONFIG;
