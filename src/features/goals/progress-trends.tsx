import { GymProgress, WellbeingCharts } from "@/features/history/charts";
import { e1rmSeries, painHistory } from "@/features/history/logic";
import { getHistory } from "@/features/history/queries";
import { LoadTrend, ReadinessTrend } from "@/features/overview/trend-charts";
import type { TrendPoint } from "@/core/load";
import type { Translate } from "@/lib/i18n/translate";

const DAYS = 28;
const shortDate = (d: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/**
 * Progress – Verläufe unter Ziel (docs/MASSNAHMEN.md 3.1): Performance und Load der letzten
 * 4 Wochen, Kraftentwicklung; Wohlbefinden und Schmerzverlauf hinter „Details“.
 */
export async function ProgressTrends({ userId, today, trend, t }: { userId: string; today: string; trend: TrendPoint[]; t: Translate }) {
  const h = await getHistory(userId, today, DAYS);
  const pain = painHistory(h.pains, h.from, today);
  const series = Object.fromEntries(
    Object.keys(h.exerciseNames)
      .map((id) => [id, e1rmSeries(h.sets, id)] as const)
      .filter(([, s]) => s.length > 0),
  );
  const scorePoints = trend.filter((p) => p.score != null).length;

  return (
    <>
      <div className="card flex flex-col gap-2">
        <h3 className="eyebrow">{t("home.trendScore")}</h3>
        {scorePoints >= 2 ? <ReadinessTrend data={trend} /> : <p className="text-sm text-muted">{t("overview.trendEmpty")}</p>}
      </div>
      <div className="card flex flex-col gap-2">
        <h3 className="eyebrow">{t("home.trendLoad")}</h3>
        <LoadTrend data={trend} />
      </div>
      {Object.keys(series).length > 0 && (
        <div className="card flex flex-col gap-2">
          <h3 className="eyebrow">{t("history.gym")}</h3>
          <GymProgress series={series} names={h.exerciseNames} />
        </div>
      )}
      <details className="card group">
        <summary className="flex cursor-pointer list-none items-center justify-between font-display text-sm font-semibold uppercase tracking-wide">
          {t("history.details")}
          <span aria-hidden className="text-muted transition group-open:rotate-90">
            →
          </span>
        </summary>
        <div className="mt-4 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h3 className="eyebrow">{t("history.wellbeing")}</h3>
            <WellbeingCharts data={h.wellbeing} />
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="eyebrow">{t("history.pain")}</h3>
            {pain.length === 0 && <p className="text-sm text-muted">{t("history.painEmpty")}</p>}
            {pain.map((row) => (
              <div key={`${row.region}|${row.side}`} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">
                    {t(`bodymap.regions.${row.region}`)}
                    {row.side !== "center" && ` ${t(`bodymap.sides.${row.side}`)}`}
                  </span>
                  <span className="text-xs text-muted">{t("history.painSummary", { days: row.daysWithPain, max: row.maxIntensity })}</span>
                </div>
                {/* Ein Feld pro Tag; Deckkraft = Stärke (eine Farbe, hell → dunkel). Wert im Tooltip. */}
                <div className="grid gap-px" style={{ gridTemplateColumns: `repeat(${row.days.length}, minmax(0, 1fr))` }}>
                  {row.days.map((d) => (
                    <span
                      key={d.date}
                      title={`${shortDate(d.date)}: ${d.intensity || "–"}`}
                      className="h-4 rounded-[2px]"
                      style={{
                        background: d.intensity ? "var(--light-red)" : "var(--line)",
                        opacity: d.intensity ? 0.25 + (d.intensity / 10) * 0.75 : 1,
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
            {pain.length > 0 && (
              <div className="flex justify-between text-[0.7rem] text-muted">
                <span>{shortDate(h.from)}</span>
                <span>{shortDate(today)}</span>
              </div>
            )}
          </div>
        </div>
      </details>
    </>
  );
}
