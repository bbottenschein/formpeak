import { addDays, type IsoDate, type SeasonPhase } from "@/core/load";
import { epley1rm } from "@/features/gym/logic";

/** Epley nur für sinnvolle Sätze (1–12 Wiederholungen). */
const epley1rmSafe = (weightKg: number, reps: number) => (reps >= 1 && reps <= 12 && weightKg > 0 ? epley1rm(weightKg, reps) : 0);

/**
 * Saisonbericht (docs/MASSNAHMEN.md 3.4): Vorher-nachher über eine Saison bzw. den Zielzeitraum.
 * Reine Logik, getestet in report.test.ts.
 */

export interface ReportPeriod {
  from: IsoDate;
  to: IsoDate;
  kind: "season" | "goal" | "half_year";
}

/**
 * Zeitraum: die laufende bzw. zuletzt begonnene Saison (ab Vorbereitung), sonst seit Zielbeginn,
 * sonst das letzte halbe Jahr. Endet spätestens heute.
 */
export function reportPeriod(phases: SeasonPhase[], goalStart: IsoDate | null, today: IsoDate): ReportPeriod {
  const seasons = phases.filter((p) => p.kind === "season" && p.startsOn <= today).sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  const season = seasons[0];
  if (season) {
    const pre = phases.find((p) => p.kind === "preseason" && p.endsOn != null && addDays(p.endsOn, 1) === season.startsOn);
    const end = season.endsOn && season.endsOn < today ? season.endsOn : today;
    return { from: pre?.startsOn ?? season.startsOn, to: end, kind: "season" };
  }
  if (goalStart && goalStart < today) return { from: goalStart, to: today, kind: "goal" };
  return { from: addDays(today, -182), to: today, kind: "half_year" };
}

export interface StrengthGain {
  name: string;
  start: number;
  end: number;
  pct: number;
}

export interface ReportSet {
  date: IsoDate;
  exerciseName: string;
  weightKg: number;
  reps: number;
}

const WINDOW_DAYS = 21;
const round = (x: number) => Math.round(x * 2) / 2;

/**
 * Kraftzuwachs je Übung: bestes geschätztes 1RM in den ersten 3 Wochen gegen die letzten 3 Wochen
 * des Zeitraums. Nur Übungen mit Werten in beiden Fenstern; die größten Zuwächse zuerst.
 */
export function strengthGains(sets: ReportSet[], from: IsoDate, to: IsoDate, max = 3): StrengthGain[] {
  const startEnd = addDays(from, WINDOW_DAYS - 1);
  const endStart = addDays(to, -(WINDOW_DAYS - 1));
  if (endStart <= startEnd) return [];
  const best = new Map<string, { start: number; end: number }>();
  for (const s of sets) {
    if (s.date < from || s.date > to) continue;
    const e = epley1rmSafe(s.weightKg, s.reps);
    if (e <= 0) continue;
    const b = best.get(s.exerciseName) ?? { start: 0, end: 0 };
    if (s.date <= startEnd) b.start = Math.max(b.start, e);
    if (s.date >= endStart) b.end = Math.max(b.end, e);
    best.set(s.exerciseName, b);
  }
  return [...best.entries()]
    .filter(([, b]) => b.start > 0 && b.end > 0)
    .map(([name, b]) => ({ name, start: round(b.start), end: round(b.end), pct: Math.round(((b.end - b.start) / b.start) * 1000) / 10 }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, max);
}

export interface MatchStats {
  played: number;
  minutes: number;
  /** Durchschnittliche eigene Spielnote (null ohne Noten). */
  avgRating: number | null;
}

/** Gespielte Spiele (mit Feedback), Minuten und Spielnote. */
export function matchStats(matches: { status: string; minutes: number | null; rating: number | null }[]): MatchStats {
  const played = matches.filter((m) => m.status === "done" && (m.minutes == null || m.minutes > 0));
  const ratings = played.map((m) => m.rating).filter((r): r is number => r != null);
  return {
    played: played.length,
    minutes: played.reduce((a, m) => a + (m.minutes ?? 0), 0),
    avgRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
  };
}
