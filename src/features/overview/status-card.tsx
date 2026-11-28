import Link from "next/link";
import type { DailyMetrics, Release } from "@/core/load";
import { ReleaseLine } from "@/features/ui/release-line";
import type { Translate } from "@/lib/i18n/translate";
import { ReadinessRing } from "./readiness-ring";

/**
 * Status in einer Karte (docs/MASSNAHMEN.md 4.1): kleiner Performance-Ring, Freigabe heute,
 * Stimmung. Ohne Check-in nur der Knopf zum Check-in. Details hinter „Woraus sich das ergibt“.
 */
export function StatusCard({ metrics, release, hasCheckin, t }: { metrics: DailyMetrics; release: Release; hasCheckin: boolean; t: Translate }) {
  const perf = metrics.performance;
  if (!hasCheckin || !perf) {
    return (
      <Link href="/checkin" className="btn-primary text-center">
        {t("home.checkinCta")}
      </Link>
    );
  }
  return (
    <div className="card flex items-center gap-4">
      <Link href="/score" aria-label={t("home.tapForDetails")}>
        <ReadinessRing value={perf.score} light={metrics.light} label={t("home.scoreLabel")} emptyLabel="" size={84} />
      </Link>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="eyebrow text-xs">{t("release.title")}</span>
        <ReleaseLine release={release} t={t} size="lg" />
        <Link href="/score" className="text-sm text-muted">
          {t(`home.mood.${perf.mood}`)} · {t("home.detailsShort")} →
        </Link>
      </div>
    </div>
  );
}
