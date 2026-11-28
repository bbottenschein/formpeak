import { LOAD_CONFIG, type LoadConfig } from "./config";
import { addDays, diffDays, mondayOf, type IsoDate } from "./dates";

/**
 * Saisonplanung (docs/MASSNAHMEN.md P4): Vorbereitung bis zum ersten Pflichtspiel, danach Season.
 * Pausen (Winter/Sommer) sind Off-Season (`offseason.ts`).
 *
 * - Vorbereitung: Aufbau Woche für Woche; die letzte Woche vor dem ersten Pflichtspiel ist ein
 *   Taper (Umfang −30 %, frisch ins erste Spiel).
 * - Season: jede 4. Woche Entlastung (Zusatzeinheiten −30 %, Intensität bleibt).
 * Wochen laufen Mo–So; Woche 1 ist die Woche, in der die Phase beginnt.
 */
export interface SeasonPhase {
  kind: "preseason" | "season";
  startsOn: IsoDate;
  /** Letzter Tag; null = offen (Season bis zur nächsten Pause). */
  endsOn: IsoDate | null;
}

export interface SeasonWeek {
  kind: "preseason" | "season";
  week: number;
  totalWeeks: number | null;
  /** Entlastungswoche in der Season. */
  deload: boolean;
  /** Letzte Vorbereitungswoche vor dem ersten Pflichtspiel. */
  taper: boolean;
  /** Ganze Wochen bis zum ersten Pflichtspiel (nur Vorbereitung). */
  weeksToFirstMatch: number | null;
}

const weekIndex = (start: IsoDate, date: IsoDate) => Math.floor(diffDays(mondayOf(start), mondayOf(date)) / 7) + 1;

export function seasonWeek(phases: SeasonPhase[], date: IsoDate, config: LoadConfig = LOAD_CONFIG): SeasonWeek | null {
  const phase = phases
    .filter((p) => date >= p.startsOn && (p.endsOn == null || date <= p.endsOn))
    .sort((a, b) => b.startsOn.localeCompare(a.startsOn))[0];
  if (!phase) return null;
  const week = weekIndex(phase.startsOn, date);
  const totalWeeks = phase.endsOn ? weekIndex(phase.startsOn, phase.endsOn) : null;
  if (phase.kind === "preseason") {
    const taper = phase.endsOn != null && mondayOf(date) === mondayOf(phase.endsOn) && (totalWeeks ?? 0) > 1;
    const weeksToFirstMatch = phase.endsOn ? Math.max(0, Math.ceil((diffDays(mondayOf(date), phase.endsOn) + 1) / 7)) : null;
    return { kind: "preseason", week, totalWeeks, deload: false, taper, weeksToFirstMatch };
  }
  return { kind: "season", week, totalWeeks, deload: week % config.season.deloadEvery === 0, taper: false, weeksToFirstMatch: null };
}

/** Obergrenze der Wochenlast relativ zum Vergleichswert in dieser Woche (1 + 15 %, Entlastung/Taper 0,7). */
export function seasonLoadFactor(w: SeasonWeek | null, config: LoadConfig = LOAD_CONFIG): number | null {
  if (!w) return null;
  if (w.taper) return config.season.taperFactor;
  if (w.deload) return config.season.deloadFactor;
  return null;
}

/** Saisonplan aus drei Daten: Vorbereitung ab, erstes Pflichtspiel, Season bis (optional). */
export function seasonPhasesFrom(preseasonStart: IsoDate | null, firstMatch: IsoDate, seasonEnd: IsoDate | null): SeasonPhase[] {
  const out: SeasonPhase[] = [];
  if (preseasonStart && preseasonStart < firstMatch) {
    out.push({ kind: "preseason", startsOn: preseasonStart, endsOn: addDays(firstMatch, -1) });
  }
  out.push({ kind: "season", startsOn: firstMatch, endsOn: seasonEnd && seasonEnd >= firstMatch ? seasonEnd : null });
  return out;
}
