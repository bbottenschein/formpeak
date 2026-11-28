import type { DailyMetrics, WeekHint } from "@/core/load";

/** Hinweis aus dem Load-Korridor der Woche (`corridorHint`). */
export type CorridorTip = "week_above" | "week_below";

/**
 * Höchstens ein Tipp pro Tag (docs/AENDERUNGEN.md › Heute). Reihenfolge nach Wichtigkeit:
 * Schmerz-Rot vor Ampel vor fehlendem Feedback vor Load-Korridor/Wochenhinweisen vor Trends.
 */
export type Tip =
  | { code: "pain_red" }
  | { code: "light_red" }
  | { code: "feedback_open"; count: number }
  | { code: "week_hint"; hint: WeekHint }
  | { code: "stress_high"; percent: number }
  | { code: CorridorTip }
  | { code: "test_due"; days: number };

export interface TipInput {
  metrics: DailyMetrics;
  openFeedback: number;
  weekHints: WeekHint[];
  /** Tage bis zum nächsten Referenztest (null = keiner geplant). */
  testDueInDays: number | null;
  /** Wo die Woche mit dem Plan im Load-Korridor endet – nur, solange sich noch etwas ändern lässt. */
  corridor?: CorridorTip | null;
}

/** Ab dieser Abweichung vom Normalwert wird ein Trend erwähnt. */
const TREND_THRESHOLD_PCT = 20;

export function pickTip({ metrics, openFeedback, weekHints, testDueInDays, corridor = null }: TipInput): Tip | null {
  if (metrics.painSpots.some((s) => s.level === "red")) return { code: "pain_red" };
  if (metrics.light === "red") return { code: "light_red" };
  if (openFeedback > 0) return { code: "feedback_open", count: openFeedback };
  if (testDueInDays != null && testDueInDays <= 0) return { code: "test_due", days: testDueInDays };
  if (corridor === "week_above") return { code: "week_above" };
  if (weekHints.length > 0) return { code: "week_hint", hint: weekHints[0] };
  if (metrics.stressDelta != null && metrics.stressDelta >= TREND_THRESHOLD_PCT) {
    return { code: "stress_high", percent: metrics.stressDelta };
  }
  if (corridor === "week_below") return { code: "week_below" };
  return null;
}
