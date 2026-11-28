import { SELF_TESTS, type TestKey } from "@/features/goals/tests";
import type { Translate } from "@/lib/i18n/translate";
import type { SeasonReport } from "./queries";
import { ReportActions } from "./report-actions";

const date = (d: string) => new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", year: "2-digit", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 2 });
const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

/**
 * Saisonbericht als eine Seite zum Teilen oder Drucken: Hauptkennzahl, Beweisen (Tests, Kraft),
 * Steuern (Korridor, Sprint-Dosis), Fußball (Spiele, Minuten, Note), Planen (Umsetzung).
 */
export function SeasonReportView({ report: r, t }: { report: SeasonReport; t: Translate }) {
  const b = r.balance;
  const range = `${date(r.period.from)} – ${date(r.period.to)}`;
  const tests = b.tests.map((x) => ({
    label: t(`goal.tests.${x.key as "sprint10"}.name`),
    value: `${num(x.first)} → ${num(x.latest)} ${SELF_TESTS[x.key as TestKey]?.unit ?? ""}`.trim(),
    change: pct(x.pct),
  }));
  const gains = r.gains.map((g) => ({ label: g.name, value: `${num(g.start)} → ${num(g.end)} kg`, change: pct(g.pct) }));

  const lines = [
    `FormPeak. – ${t(`report.kind.${r.period.kind}`)} ${range}`,
    ...tests.map((x) => `${x.label}: ${x.value} (${x.change})`),
    ...gains.map((g) => `${g.label}: ${g.value} (${g.change})`),
    b.weeks > 0 ? t("report.shareCorridor", { in: b.weeksInCorridor, weeks: b.weeks }) : null,
    r.matches.played > 0 ? t("report.shareMatches", { count: r.matches.played, minutes: r.matches.minutes }) : null,
  ].filter(Boolean);

  const row = (label: string, value: string, change?: string) => (
    <li key={label} className="flex items-baseline justify-between gap-3 py-2">
      <span>{label}</span>
      <span className="font-display text-lg font-semibold tabular-nums">
        {value} {change && <span className="whitespace-nowrap text-sm text-muted">({change})</span>}
      </span>
    </li>
  );

  return (
    <section className="flex flex-col gap-6">
      <div>
        <p className="eyebrow">{t(`report.kind.${r.period.kind}`)}</p>
        <h1 className="text-4xl font-bold">{range}</h1>
      </div>

      <div className="card flex items-baseline gap-3">
        <span className="font-display text-6xl font-bold tabular-nums leading-none">{b.northStarWeeks}</span>
        <span className="text-sm text-muted">{t("balance.northStar", { weeks: b.weeks })}</span>
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="eyebrow">{t("balance.prove")}</h2>
        {tests.length + gains.length === 0 ? (
          <p className="text-sm text-muted">{t("report.noProof")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {tests.map((x) => row(x.label, x.value, x.change))}
            {gains.map((g) => row(g.label, g.value, g.change))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="eyebrow">{t("balance.steer")}</h2>
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {row(t("report.corridor"), b.weeks > 0 ? `${b.weeksInCorridor}/${b.weeks}` : "–")}
          {row(t("report.sprintWeeks"), b.completedWeeks > 0 ? `${b.sprintWeeks}/${b.completedWeeks}` : "–")}
          {row(t("report.brakesRaises"), `${b.brakes} / ${b.raises}`)}
          {row(t("report.painDays"), String(b.painDays))}
        </ul>
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="eyebrow">{t("report.football")}</h2>
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {row(t("report.matches"), String(r.matches.played))}
          {row(t("report.minutes"), String(r.matches.minutes))}
          {row(t("report.rating"), r.matches.avgRating != null ? num(r.matches.avgRating) : "–")}
        </ul>
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="eyebrow">{t("balance.plan")}</h2>
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {row(t("report.done"), String(b.done))}
          {row(t("report.completion"), b.completion != null ? `${b.completion} %` : "–")}
          {row(t("report.checkins"), b.checkinRate != null ? `${b.checkinRate} %` : "–")}
        </ul>
      </div>

      <ReportActions text={lines.join("\n")} />
      <p className="text-xs text-muted print:hidden">{t("report.privacy")}</p>
    </section>
  );
}
