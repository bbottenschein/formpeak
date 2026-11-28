import { addDays, seasonWeek, type SeasonPhase } from "@/core/load";
import { Info } from "@/features/ui/info";
import type { Translate } from "@/lib/i18n/translate";
import { SeasonForm } from "./season-form";
import { seasonLine } from "./season-status";

const shortDate = (d: string) => new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", year: "2-digit", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/**
 * Saisonplan unter Ziel → Trainingsvolumen (docs/MASSNAHMEN.md P4): wo du in der Saison stehst,
 * die Eckdaten und der Editor. Vorschlag für den Vorbereitungsstart: Tag nach der Off-Season.
 */
export function SeasonCard({ phases, today, breakEnd, t }: { phases: SeasonPhase[]; today: string; breakEnd: string | null; t: Translate }) {
  const w = seasonWeek(phases, today);
  const upcoming = phases.filter((p) => p.endsOn == null || p.endsOn >= today);
  const pre = upcoming.find((p) => p.kind === "preseason");
  const season = upcoming.find((p) => p.kind === "season");
  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="eyebrow text-xs">{t("season.title")}</span>
        <Info title={t("season.title")}>
          <p>{t("season.info")}</p>
        </Info>
      </div>
      {w ? (
        <p className="font-display text-xl font-semibold leading-tight">{seasonLine(w, t)}</p>
      ) : (
        <p className="text-sm text-muted">{season ? t("season.startsOn", { date: shortDate(pre?.startsOn ?? season.startsOn) }) : t("season.none")}</p>
      )}
      {season && (
        <p className="text-xs text-muted">
          {[
            pre ? t("season.prePart", { from: shortDate(pre.startsOn) }) : null,
            t("season.firstMatchPart", { date: shortDate(season.startsOn) }),
            season.endsOn ? t("season.endPart", { date: shortDate(season.endsOn) }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <SeasonForm
        preseasonStart={pre?.startsOn ?? (breakEnd ? addDays(breakEnd, 1) : "")}
        firstMatch={season?.startsOn ?? ""}
        seasonEnd={season?.endsOn ?? ""}
      />
    </div>
  );
}
