import { addDays, diffDays, mondayOf, type IsoDate } from "@/core/load";
import { epley1rm } from "@/features/gym/logic";
import type { TestKey } from "./tests";

/**
 * Zwischenwerte und Ziel-Prognose (docs/MASSNAHMEN.md 3.2, 3.3). Reine Logik, getestet in
 * forecast.test.ts.
 *
 * Zwischenwerte zwischen zwei Referenztests stammen aus dem Training:
 * - 5-Wiederholungs-Maximum (Kniebeuge, Bankdrücken): geschätzt aus dem besten Satz einer Einheit
 *   (Epley: 1RM = Gewicht × (1 + Wdh/30), 5RM = 1RM × 30/35).
 * - Körpergewicht und Taillenumfang: Wochenschnitt der Messungen.
 * Für Sprint, Sprung und Ausdauer gibt es keine Zwischenwerte – dort zählt nur der Test.
 */

export interface Point {
  date: IsoDate;
  value: number;
  /** Aus dem Training geschätzt statt gemessen. */
  estimated: boolean;
}

export interface LoggedSet {
  date: IsoDate;
  exerciseName: string;
  weightKg: number;
  reps: number;
}

const EXERCISE: Partial<Record<TestKey, RegExp>> = {
  squat_5rm: /^kniebeuge|back squat/i,
  bench_5rm: /^bankdrücken|bench press/i,
};

const roundHalf = (x: number) => Math.round(x * 2) / 2;

/** Geschätztes 5er-Maximum je Trainingstag aus dem besten Satz der passenden Übung. */
export function strengthPoints(sets: LoggedSet[], key: TestKey): Point[] {
  const match = EXERCISE[key];
  if (!match) return [];
  const best = new Map<IsoDate, number>();
  for (const s of sets) {
    if (!match.test(s.exerciseName) || s.reps < 1 || s.reps > 12 || s.weightKg <= 0) continue;
    const e1rm = epley1rm(s.weightKg, s.reps);
    if (e1rm > (best.get(s.date) ?? 0)) best.set(s.date, e1rm);
  }
  return [...best.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, e1rm]) => ({ date, value: roundHalf((e1rm * 30) / 35), estimated: true }));
}

/** Wochenschnitt (Mo–So) von Körpermaßen; Datum = Donnerstag der Woche. */
export function weeklyMeanPoints(values: { date: IsoDate; value: number | null }[]): Point[] {
  const weeks = new Map<IsoDate, number[]>();
  for (const v of values) {
    if (v.value == null) continue;
    const m = mondayOf(v.date);
    weeks.set(m, [...(weeks.get(m) ?? []), v.value]);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monday, xs]) => ({ date: addDays(monday, 3), value: Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10, estimated: true }));
}

export type ForecastStatus = "reached" | "on_track" | "behind" | "too_early";

export interface Forecast {
  status: ForecastStatus;
  /** Veränderung pro Woche (in Testeinheiten, Vorzeichen wie die Werte). */
  perWeek: number | null;
  /** Erwarteter Wert am Zieldatum (null ohne Zieldatum oder zu früh). */
  projected: number | null;
  /** Prognose reicht weit über die Daten hinaus (mehr als doppelt so lange wie beobachtet). */
  uncertain: boolean;
}

/** Mindestens so viele Tage zwischen erstem und letztem Punkt, bevor die App prognostiziert. */
export const FORECAST_MIN_SPAN_DAYS = 14;

/**
 * Prognose aus Tests und Zwischenwerten: Trend per kleinsten Quadraten, über den beobachteten
 * Zeitraum hinaus mit halbem Tempo fortgeschrieben. „Auf Kurs“, wenn der Wert am Zieldatum das Ziel
 * erreicht; „erreicht“, wenn der letzte Wert es schon tut.
 */
export function forecast(points: Point[], target: number | null, targetDate: IsoDate | null, lowerIsBetter: boolean, today: IsoDate): Forecast {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted.at(-1);
  const better = (a: number, b: number) => (lowerIsBetter ? a <= b : a >= b);
  if (latest && target != null && better(latest.value, target)) return { status: "reached", perWeek: null, projected: null, uncertain: false };
  if (sorted.length < 2) return { status: "too_early", perWeek: null, projected: null, uncertain: false };
  const first = sorted[0].date;
  const span = diffDays(first, latest!.date);
  if (span < FORECAST_MIN_SPAN_DAYS) return { status: "too_early", perWeek: null, projected: null, uncertain: false };

  const xs = sorted.map((p) => diffDays(first, p.date));
  const ys = sorted.map((p) => p.value);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const slope = sxx === 0 ? 0 : xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx;
  const intercept = my - slope * mx;
  const perWeek = Math.round(slope * 7 * 1000) / 1000;
  if (!targetDate || target == null) return { status: "too_early", perWeek, projected: null, uncertain: false };

  // Fortschritt wird mit der Zeit langsamer: Über den beobachteten Zeitraum hinaus zählt das
  // Tempo nur halb (vorsichtige Prognose statt geradliniger Hochrechnung).
  const lastX = diffDays(first, latest!.date);
  const ahead = Math.max(0, diffDays(latest!.date, targetDate));
  const effective = Math.min(ahead, span) + 0.5 * Math.max(0, ahead - span);
  const projected = Math.round((intercept + slope * (lastX + effective)) * 100) / 100;
  const uncertain = diffDays(latest!.date, targetDate) > 2 * span || targetDate < today;
  return { status: better(projected, target) ? "on_track" : "behind", perWeek, projected, uncertain };
}

/** Auf die Messgenauigkeit des Tests runden (s: 0,01 · kg/cm: 0,5 · min: 0,1 · m/%: 1). */
export function roundForUnit(value: number, unit: string): number {
  const step = unit === "s" ? 0.01 : unit === "kg" || unit === "cm" ? 0.5 : unit === "min" ? 0.1 : 1;
  return Math.round(value / step) * step;
}
