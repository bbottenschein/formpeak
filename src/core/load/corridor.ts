import { computeAcwr } from "./acwr";
import { LOAD_CONFIG, type LoadConfig } from "./config";
import { addDays, type IsoDate } from "./dates";
import { expectedLoad } from "./session-load";
import type { Session } from "./types";

/**
 * Belastungskorridor (docs/MASSNAHMEN.md 1.1): die eine Belastungskennzahl der App.
 * Grundlage ist der ACWR (7 vs. 28 Tage); angezeigt wird nur die Zone, die Zahl steht im Info.
 *
 * - below: unter 0,8 – Luft für mehr Reize
 * - in: 0,8 bis 1,3 – im Korridor
 * - above: über 1,3 bis 1,5 – erhöht
 * - spike: über 1,5 – Belastungsspitze
 */
export type LoadZone = "below" | "in" | "above" | "spike";

export function loadZone(acwr: number | null, config: LoadConfig = LOAD_CONFIG): LoadZone | null {
  if (acwr == null) return null;
  if (acwr < config.acwr.underload) return "below";
  if (acwr <= config.acwr.green) return "in";
  if (acwr <= config.acwr.yellow) return "above";
  return "spike";
}

/**
 * ACWR an `date` inklusive geplanter Einheiten: Vergangenes zählt tatsächlich, Kommendes mit der
 * geplanten Last (`expectedLoad`). Damit lässt sich sagen, wo die Woche mit dem Plan endet.
 */
export function projectedAcwr(
  sessions: Session[],
  date: IsoDate,
  today: IsoDate,
  firstDataDate: IsoDate | null,
  config: LoadConfig = LOAD_CONFIG,
): number | null {
  const loads = new Map<IsoDate, number>();
  for (const s of sessions) {
    if (s.date > date) continue;
    const load = expectedLoad(s, today);
    if (load > 0) loads.set(s.date, (loads.get(s.date) ?? 0) + load);
  }
  return computeAcwr(loads, date, firstDataDate, config).ratio;
}

export interface WeekCorridor {
  /** ACWR und Zone am Sonntag, wenn der Plan so umgesetzt wird. */
  acwr: number | null;
  zone: LoadZone | null;
  /** Nach heute stehen in dieser Woche noch geplante Zusatzeinheiten, die sich kürzen oder tauschen lassen. */
  adjustable: boolean;
  /** Tage nach heute in dieser Woche ohne Einheit (Platz für einen zusätzlichen Reiz). */
  freeDays: number;
}

/** Wo die Woche ab `monday` mit dem aktuellen Plan endet. */
export function weekCorridor(
  monday: IsoDate,
  sessions: Session[],
  today: IsoDate,
  firstDataDate: IsoDate | null,
  config: LoadConfig = LOAD_CONFIG,
): WeekCorridor {
  const sunday = addDays(monday, 6);
  const acwr = projectedAcwr(sessions, sunday, today, firstDataDate, config);
  const after = sessions.filter((s) => s.date > today && s.date >= monday && s.date <= sunday && s.status !== "cancelled");
  const busy = new Set(after.map((s) => s.date));
  let freeDays = 0;
  for (let d = addDays(today < monday ? addDays(monday, -1) : today, 1); d <= sunday; d = addDays(d, 1)) if (!busy.has(d)) freeDays++;
  return {
    acwr,
    zone: loadZone(acwr, config),
    adjustable: after.some((s) => !s.isFixture && s.status === "planned"),
    freeDays,
  };
}

/**
 * Hinweis zur Woche nur, solange man noch etwas ändern kann: über dem Korridor → bremsen, wenn nach
 * heute noch eine Zusatzeinheit geplant ist; darunter → Luft für Reize, wenn nach heute noch ein
 * freier Tag bleibt (nicht in Erholungsphasen).
 */
export function corridorHint(c: WeekCorridor, restPhase = false): "week_above" | "week_below" | null {
  if (c.zone == null) return null;
  if ((c.zone === "above" || c.zone === "spike") && c.adjustable) return "week_above";
  if (c.zone === "below" && c.freeDays > 0 && !restPhase) return "week_below";
  return null;
}
