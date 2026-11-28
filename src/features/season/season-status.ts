import type { SeasonWeek } from "@/core/load";
import { LOAD_CONFIG } from "@/core/load";
import type { Translate } from "@/lib/i18n/translate";

/** Eine Zeile zur Saisonwoche, z. B. „Season · Woche 7 · Entlastungswoche“. */
export function seasonLine(w: SeasonWeek, t: Translate): string {
  if (w.kind === "preseason") {
    if (w.taper) return t("season.taperLine", { week: w.week });
    return w.totalWeeks
      ? t("season.preseasonLine", { week: w.week, total: w.totalWeeks, weeks: w.weeksToFirstMatch ?? 0 })
      : t("season.preseasonOpen", { week: w.week });
  }
  if (w.deload) return t("season.deloadLine", { week: w.week });
  const every = LOAD_CONFIG.season.deloadEvery;
  return t("season.seasonLine", { week: w.week, next: every - (w.week % every) });
}
