import Link from "next/link";
import { WeekStrip } from "@/features/overview/week-strip";
import type { ReviewData } from "@/features/review/queries";
import { ReviewText } from "@/features/review/review-text";
import { Info } from "@/features/ui/info";
import type { WeekData } from "@/features/week/queries";
import type { Translate } from "@/lib/i18n/translate";
import { ConfirmWeekButton } from "./confirm-week";
import { PlanAutoStart } from "./plan-auto-start";
import { autoStartStatus, type WeekPlanStatus } from "./queries";

const shortDate = (d: string) => new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/**
 * Sonntags-Briefing (docs/MASSNAHMEN.md C1): ein Satz zur letzten Woche, die kommende Woche auf
 * einen Blick (Termine, Plan, Load-Korridor, Sprint-Dosis) und „Passt so“ mit einem Tipp.
 */
export function BriefingCard({
  week,
  plan,
  review,
  reviewText,
  today,
  t,
}: {
  week: WeekData;
  plan: WeekPlanStatus | null;
  review: ReviewData;
  reviewText: string | null;
  today: string;
  t: Translate;
}) {
  const ready = plan?.status === "ready";
  const s = review.stats;
  return (
    <div className="card flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="eyebrow">{t("briefing.title")}</h2>
        <Info title={t("briefing.title")}>
          <p>{t("briefing.info")}</p>
        </Info>
      </div>

      <div className="flex flex-col gap-1">
        <span className="eyebrow text-xs">{t("briefing.lastWeek")}</span>
        <ReviewText kind="week" from={review.from} initial={reviewText} />
        <p className="text-xs text-muted">
          {[t("briefing.done", { done: s.done, planned: s.planned }), s.zone ? `${t("corridor.title")} ${t(`review.zone.${s.zone}`)}` : null].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="eyebrow text-xs">{t("briefing.nextWeek", { from: shortDate(week.monday) })}</span>
        <WeekStrip week={week} today={today} t={t} />
        {ready ? (
          <>
            {plan?.focus && <p className="text-sm">{plan.focus}</p>}
            <p className="text-xs text-muted">
              {[
                week.corridor.zone ? `${t("corridor.title")}: ${t(`corridor.zone.${week.corridor.zone}`)}` : null,
                t("briefing.sprint", { count: week.sprint.count + week.sprint.planned, target: week.sprint.target }),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </>
        ) : (
          <PlanAutoStart weekStart={week.monday} status={autoStartStatus(plan)} />
        )}
      </div>

      {ready && (
        <div className="flex gap-2">
          <ConfirmWeekButton weekStart={week.monday} />
          <Link href={`/week?start=${week.monday}`} className="btn-secondary flex-1 text-center">
            {t("briefing.change")}
          </Link>
        </div>
      )}
    </div>
  );
}
