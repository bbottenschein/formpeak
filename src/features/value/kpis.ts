import { addDays, loadZone, mondayOf, projectedAcwr, sprintDose, type IsoDate, type LoadZone, type Session } from "@/core/load";
import { completionRate, type PlanOutcome } from "@/features/review/logic";

/**
 * Mehrwert-Kennzahlen (docs/MASSNAHMEN.md 0.1): reine Logik, getestet in kpis.test.ts.
 * Jede Kennzahl gehört zu einem Pfeiler der Value Proposition (Planen · Steuern · Beweisen) oder
 * misst die Nutzung. Hauptkennzahl: Wochen im Korridor mit ≥ 80 % erledigtem Plan.
 */

export interface KpiSession extends Session {
  /** Vorschlag der App (ai/rules). */
  suggested: boolean;
  /** Von der täglichen Anpassung gebremst (gekürzt, getauscht, gestrichen). */
  adjusted: boolean;
  /** Von der täglichen Anpassung bewusst erhöht (mehr Reiz). */
  raised?: boolean;
}

export interface WeekKpi {
  monday: IsoDate;
  zone: LoadZone | null;
  /** Anteil erledigter Vorschläge (null ohne Vorschläge). */
  completion: number | null;
  /** Woche im Korridor und ≥ 80 % des Plans erledigt. */
  northStar: boolean;
  /** Sprint-Dosis der Woche erreicht. */
  sprintDose: boolean;
}

export const NORTH_STAR_COMPLETION = 80;

const outcome = (s: KpiSession): PlanOutcome => ({ date: s.date, status: s.status, suggested: s.suggested, adjusted: s.adjusted });

/** Abgeschlossene Wochen (Mo–So), deren Sonntag in [from, to) liegt und vor heute ist. */
export function completedWeeks(from: IsoDate, to: IsoDate, today: IsoDate): IsoDate[] {
  const out: IsoDate[] = [];
  for (let m = mondayOf(from); addDays(m, 6) < to; m = addDays(m, 7)) {
    const sunday = addDays(m, 6);
    if (sunday >= from && sunday < today) out.push(m);
  }
  return out;
}

export function weekKpis(weeks: IsoDate[], sessions: KpiSession[], today: IsoDate, firstDataDate: IsoDate | null): WeekKpi[] {
  return weeks.map((monday) => {
    const sunday = addDays(monday, 6);
    const zone = loadZone(projectedAcwr(sessions, sunday, today, firstDataDate));
    const completion = completionRate(sessions.map(outcome), monday, addDays(sunday, 1), today);
    const dose = sprintDose(monday, sessions, today);
    return {
      monday,
      zone,
      completion,
      northStar: zone === "in" && completion != null && completion >= NORTH_STAR_COMPLETION,
      sprintDose: dose.count >= dose.target,
    };
  });
}

/** Anteil vergangener Fußballtermine im Zeitraum mit eingetragenem Feedback (RPE), null ohne Termine. */
export function feedbackRate(sessions: Session[], from: IsoDate, to: IsoDate, today: IsoDate): number | null {
  const past = sessions.filter((s) => s.isFixture && s.status !== "cancelled" && s.date >= from && s.date < to && s.date < today);
  if (past.length === 0) return null;
  return Math.round((past.filter((s) => s.status === "done" && s.rpe != null).length / past.length) * 100);
}

/** Anteil der Tage im Zeitraum (bis gestern bzw. heute mit Check-in) mit Morgen-Check-in. */
export function checkinRate(dates: IsoDate[], from: IsoDate, to: IsoDate, today: IsoDate): number | null {
  const set = new Set(dates);
  let days = 0;
  let hits = 0;
  for (let d = from; d < to && d <= today; d = addDays(d, 1)) {
    if (d === today && !set.has(d)) continue;
    days++;
    if (set.has(d)) hits++;
  }
  return days === 0 ? null : Math.round((hits / days) * 100);
}

/** Wie oft die App im Zeitraum gebremst hat (tägliche Anpassung hat eine Einheit gekürzt, getauscht oder gestrichen). */
export function brakes(sessions: KpiSession[], from: IsoDate, to: IsoDate): number {
  return sessions.filter((s) => s.adjusted && s.date >= from && s.date < to).length;
}

/** Tage mit Schmerzeintrag im Zeitraum. */
export function painDays(dates: IsoDate[], from: IsoDate, to: IsoDate): number {
  return new Set(dates.filter((d) => d >= from && d < to)).size;
}

export interface TestChange {
  key: string;
  first: number;
  latest: number;
  /** Veränderung in Prozent, positiv = besser. */
  pct: number;
}

/** Erster gegen letzten Referenztest je Test (mindestens zwei Werte). */
export function testChanges(tests: { key: string; date: IsoDate; value: number }[], lowerIsBetter: (key: string) => boolean): TestChange[] {
  const byKey = new Map<string, { date: IsoDate; value: number }[]>();
  for (const t of tests) byKey.set(t.key, [...(byKey.get(t.key) ?? []), t]);
  const out: TestChange[] = [];
  for (const [key, list] of byKey) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const first = sorted[0].value;
    const latest = sorted[sorted.length - 1].value;
    const sign = lowerIsBetter(key) ? -1 : 1;
    out.push({ key, first, latest, pct: first === 0 ? 0 : Math.round(((latest - first) / Math.abs(first)) * sign * 1000) / 10 });
  }
  return out;
}

export interface ValueBalance {
  /** Planen */
  done: number;
  completion: number | null;
  /** Steuern */
  weeks: number;
  weeksInCorridor: number;
  brakes: number;
  raises: number;
  /** Abgeschlossene Wochen mit erreichter Sprint-Dosis. */
  sprintWeeks: number;
  completedWeeks: number;
  painDays: number;
  /** Beweisen */
  bests: number;
  tests: TestChange[];
  /** Nutzung */
  checkinRate: number | null;
  feedbackRate: number | null;
  /** Hauptkennzahl */
  northStarWeeks: number;
}

export interface BalanceInput {
  sessions: KpiSession[];
  checkinDates: IsoDate[];
  painDates: IsoDate[];
  tests: { key: string; date: IsoDate; value: number }[];
  bests: number;
  firstDataDate: IsoDate | null;
  lowerIsBetter: (key: string) => boolean;
}

/** „Deine Bilanz“ für einen Zeitraum [from, to). */
export function valueBalance(i: BalanceInput, from: IsoDate, to: IsoDate, today: IsoDate): ValueBalance {
  const weeks = weekKpis(completedWeeks(from, to, today), i.sessions, today, i.firstDataDate);
  const inRange = i.sessions.filter((s) => s.date >= from && s.date < to);
  return {
    done: inRange.filter((s) => s.suggested && s.status === "done").length,
    completion: completionRate(i.sessions.map(outcome), from, to, today),
    weeks: weeks.filter((w) => w.zone != null).length,
    weeksInCorridor: weeks.filter((w) => w.zone === "in").length,
    brakes: brakes(i.sessions, from, to),
    raises: i.sessions.filter((s) => s.raised && s.date >= from && s.date < to).length,
    sprintWeeks: weeks.filter((w) => w.sprintDose).length,
    completedWeeks: weeks.length,
    painDays: painDays(i.painDates, from, to),
    bests: i.bests,
    tests: testChanges(
      i.tests.filter((t) => t.date < to),
      i.lowerIsBetter,
    ),
    checkinRate: checkinRate(i.checkinDates, from, to, today),
    feedbackRate: feedbackRate(i.sessions, from, to, today),
    northStarWeeks: weeks.filter((w) => w.northStar).length,
  };
}
