import { addDays, type IsoDate } from "./dates";
import type { Session } from "./types";

/**
 * Startwert gegen den Kaltstart (Onboarding): Statt vier Wochen ohne Load-Korridor schätzt der
 * Spieler seine Belastung der letzten vier Wochen. Daraus werden gleichmäßige Tage bis `until`
 * (einschließlich) – nur für den ACWR, nie als echte Einheiten angezeigt.
 */
export const BASELINE_DAYS = 28;
/** Angenommene Dauer einer Einheit für den Startwert. */
export const BASELINE_SESSION_MINUTES = 75;

/** Wöchentliche Load-Punkte aus „Einheiten pro Woche“ und Anstrengung (RPE). */
export function baselineWeeklyLoad(sessionsPerWeek: number, rpe: number): number {
  return Math.max(0, Math.round(sessionsPerWeek * BASELINE_SESSION_MINUTES * rpe));
}

export function baselineSessions(weeklyLoad: number, until: IsoDate, days = BASELINE_DAYS): Session[] {
  const daily = Math.round(weeklyLoad / 7);
  if (daily <= 0) return [];
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(until, -(days - 1 - i));
    return {
      id: `baseline-${date}`,
      date,
      type: "training" as const,
      status: "done" as const,
      durationMin: daily,
      rpe: 1,
      defaultRpe: 1,
      isFixture: false,
    };
  });
}

/** Ist der Startwert noch Teil des Korridors (chronische Last reicht 28 Tage zurück)? */
export function baselineActive(until: IsoDate | null, today: IsoDate, days = BASELINE_DAYS): boolean {
  return until != null && addDays(until, days) > today;
}
