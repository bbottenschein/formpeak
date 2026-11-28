/**
 * Deine Muster (docs/MASSNAHMEN.md B2): Zusammenhänge zwischen deinen Werten am Matchday und
 * deiner eigenen Spielnote. Reine Logik, getestet in patterns.test.ts.
 *
 * Es sind Zusammenhänge aus wenigen eigenen Daten, keine Ursachen – deshalb erst ab genügend
 * Spielen je Gruppe und einem spürbaren Unterschied.
 */

export interface RatedMatch {
  date: string;
  /** Eigene Spielnote 1–5. */
  rating: number;
  /** Readiness aus dem Morgen-Check-in am Matchday (null ohne Check-in). */
  readiness: number | null;
  /** Schlafdauer in der Nacht davor (Check-in am Matchday). */
  sleepHours: number | null;
  /** Load im Korridor am Matchday (null ohne Kalibrierung). */
  inCorridor: boolean | null;
}

export type PatternKey = "readiness" | "sleep" | "corridor";

export interface Pattern {
  key: PatternKey;
  /** Durchschnittliche Note mit „gutem“ Wert (Readiness ≥ 70, ≥ 8 h Schlaf, im Korridor) … */
  good: number;
  /** … und ohne. */
  other: number;
  diff: number;
  n: number;
}

export const PATTERN_MIN_PER_GROUP = 3;
export const PATTERN_MIN_DIFF = 0.3;
export const PATTERN_MIN_MATCHES = 6;

const avg = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10;

function compare(key: PatternKey, matches: RatedMatch[], good: (m: RatedMatch) => boolean | null): Pattern | null {
  const a: number[] = [];
  const b: number[] = [];
  for (const m of matches) {
    const g = good(m);
    if (g == null) continue;
    (g ? a : b).push(m.rating);
  }
  if (a.length < PATTERN_MIN_PER_GROUP || b.length < PATTERN_MIN_PER_GROUP) return null;
  const goodAvg = avg(a);
  const otherAvg = avg(b);
  const diff = Math.round((goodAvg - otherAvg) * 10) / 10;
  if (Math.abs(diff) < PATTERN_MIN_DIFF) return null;
  return { key, good: goodAvg, other: otherAvg, diff, n: a.length + b.length };
}

/** Bis zu `max` Muster, das deutlichste zuerst. */
export function findPatterns(matches: RatedMatch[], max = 2): Pattern[] {
  if (matches.length < PATTERN_MIN_MATCHES) return [];
  return [
    compare("readiness", matches, (m) => (m.readiness == null ? null : m.readiness >= 70)),
    compare("sleep", matches, (m) => (m.sleepHours == null ? null : m.sleepHours >= 8)),
    compare("corridor", matches, (m) => m.inCorridor),
  ]
    .filter((p): p is Pattern => p != null)
    .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff))
    .slice(0, max);
}
