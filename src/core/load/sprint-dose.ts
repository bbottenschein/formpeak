import { LOAD_CONFIG, type LoadConfig } from "./config";
import { addDays, type IsoDate } from "./dates";
import type { Session } from "./types";

/**
 * Sprint-Dosis (docs/MASSNAHMEN.md S1): Läufe nahe der Höchstgeschwindigkeit regelmäßig zu
 * erreichen, schützt die hintere Oberschenkelmuskulatur. Ziel pro Woche: `sprintDosePerWeek`.
 *
 * Es zählen: ein Spiel ab 45 Minuten (ohne Angabe gilt ein vergangenes Spiel als gespielt) und
 * Einheiten mit Inhalt „sprint“. Erledigt bzw. vergangen → `count`, noch geplant → `planned`.
 */
export interface SprintDose {
  count: number;
  planned: number;
  target: number;
  /** Was mit dem Plan noch fehlt. */
  missing: number;
}

export function sprintDose(monday: IsoDate, sessions: Session[], today: IsoDate, config: LoadConfig = LOAD_CONFIG): SprintDose {
  const sunday = addDays(monday, 6);
  const target = config.steer.sprintDosePerWeek;
  let count = 0;
  let planned = 0;
  for (const s of sessions) {
    if (s.date < monday || s.date > sunday || s.status === "cancelled") continue;
    if (s.type === "match") {
      const past = s.status === "done" || s.date < today;
      if (past) {
        if (s.matchMinutes == null || s.matchMinutes >= config.steer.matchMinutesForSprintDose) count++;
      } else planned++;
      continue;
    }
    if (!s.focus?.includes("sprint")) continue;
    if (s.status === "done") count++;
    else if (s.date >= today) planned++;
  }
  return { count, planned, target, missing: Math.max(0, target - count - planned) };
}
