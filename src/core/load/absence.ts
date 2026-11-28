import { LOAD_CONFIG, type LoadConfig } from "./config";
import { addDays, diffDays, type IsoDate } from "./dates";

/**
 * Pause (krank, verletzt, weg) und Rückkehr-Woche (docs/MASSNAHMEN.md 2.7, S3).
 * Während der Pause plant die App nichts. In den 7 Tagen danach ist der Rahmen gedrosselt:
 * erste 3 Tage höchstens RPE 6 und kein schweres Beintraining, danach höchstens RPE 7,
 * Einheiten höchstens 70 % so lang. Kein „mehr Reiz“ in dieser Zeit.
 */
export type AbsenceReason = "sick" | "injured" | "away";

export interface Absence {
  startsOn: IsoDate;
  /** Letzter Tag der Pause; null = läuft noch. */
  endsOn: IsoDate | null;
  reason: AbsenceReason;
}

export function absenceOn(absences: Absence[], date: IsoDate): Absence | null {
  return absences.find((a) => date >= a.startsOn && (a.endsOn == null || date <= a.endsOn)) ?? null;
}

/** Tag der Rückkehr-Woche (1 … 7) oder null. */
export function comebackDay(absences: Absence[], date: IsoDate, config: LoadConfig = LOAD_CONFIG): number | null {
  let best: number | null = null;
  for (const a of absences) {
    if (a.endsOn == null || date <= a.endsOn) continue;
    const n = diffDays(a.endsOn, date);
    if (n >= 1 && n <= config.comeback.days && (best == null || n < best)) best = n;
  }
  return best;
}

export interface ComebackLimits {
  maxRpe: number;
  minutesFactor: number;
  lowerBody: boolean;
}

export function comebackLimits(day: number, config: LoadConfig = LOAD_CONFIG): ComebackLimits {
  const c = config.comeback;
  const early = day <= c.earlyDays;
  return { maxRpe: early ? c.earlyMaxRpe : c.lateMaxRpe, minutesFactor: c.minutesFactor, lowerBody: !early };
}

/** Letzter Tag der Rückkehr-Woche einer beendeten Pause. */
export const comebackEnds = (a: Absence, config: LoadConfig = LOAD_CONFIG): IsoDate | null =>
  a.endsOn ? addDays(a.endsOn, config.comeback.days) : null;
