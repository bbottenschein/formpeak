import { addDays, mondayOf, weekdayOf, type IsoDate } from "@/core/load";

/**
 * Sonntags-Briefing (docs/MASSNAHMEN.md C1): sonntags für die kommende Woche, montags (falls noch
 * nicht bestätigt) für die laufende. Liefert die geplante Woche und die Woche des Rückblicks.
 */
export function briefingWeeks(today: IsoDate): { week: IsoDate; review: IsoDate } | null {
  const wd = weekdayOf(today);
  if (wd === 0) return { week: addDays(mondayOf(today), 7), review: mondayOf(today) };
  if (wd === 1) return { week: today, review: addDays(today, -7) };
  return null;
}

/** Push „Deine Woche steht“: sonntags ab der eingestellten Uhrzeit (3 h Fenster), einmal pro Woche. */
export function briefingPushDue(localDate: IsoDate, localTime: string, briefingTime: string, enabled: boolean, alreadySent: boolean): boolean {
  if (!enabled || alreadySent || weekdayOf(localDate) !== 0) return false;
  const min = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  const now = min(localTime);
  const at = min(briefingTime);
  return now >= at && now < at + 180;
}
