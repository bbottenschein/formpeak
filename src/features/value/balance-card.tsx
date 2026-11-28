import { Info } from "@/features/ui/info";
import type { Translate } from "@/lib/i18n/translate";
import type { ValueBalance } from "./kpis";

const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toLocaleString("de-DE")} %`;

/**
 * „Deine Bilanz“ (docs/MASSNAHMEN.md 0.2): was die App im Zeitraum für dich getan hat –
 * nach den drei Pfeilern Planen · Steuern · Beweisen, oben die Hauptkennzahl.
 */
export function BalanceCard({ balance: b, t }: { balance: ValueBalance; t: Translate }) {
  const rows: { pillar: string; items: string[] }[] = [
    {
      pillar: t("balance.plan"),
      items: [t("balance.done", { count: b.done }), b.completion != null ? t("balance.completion", { value: b.completion }) : null].filter(
        (x): x is string => Boolean(x),
      ),
    },
    {
      pillar: t("balance.steer"),
      items: [
        b.weeks > 0 ? t("balance.corridor", { in: b.weeksInCorridor, weeks: b.weeks }) : t("balance.corridorCalibrating"),
        t("balance.brakes", { count: b.brakes }),
        ...(b.raises > 0 ? [t("balance.raises", { count: b.raises })] : []),
        ...(b.completedWeeks > 0 ? [t("balance.sprintWeeks", { count: b.sprintWeeks, weeks: b.completedWeeks })] : []),
        b.painDays > 0 ? t("balance.painDays", { count: b.painDays }) : t("balance.noPain"),
      ],
    },
    {
      pillar: t("balance.prove"),
      items: [
        t("balance.bests", { count: b.bests }),
        ...b.tests.map((x) => `${t(`goal.tests.${x.key as "sprint10"}.name`)} ${pct(x.pct)}`),
      ],
    },
  ];
  const usage = [
    b.checkinRate != null ? t("balance.checkins", { value: b.checkinRate }) : null,
    b.feedbackRate != null ? t("balance.feedback", { value: b.feedbackRate }) : null,
  ].filter(Boolean);

  return (
    <div className="card flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="eyebrow">{t("balance.title")}</h2>
        <Info title={t("balance.title")}>
          <p>{t("balance.info")}</p>
          <p>{t("balance.northStarInfo")}</p>
        </Info>
      </div>
      <div className="flex items-baseline gap-3">
        <span className="font-display text-5xl font-bold tabular-nums leading-none">{b.northStarWeeks}</span>
        <span className="text-sm text-muted">{t("balance.northStar", { weeks: b.weeks })}</span>
      </div>
      <dl className="flex flex-col divide-y divide-line border-y border-line">
        {rows.map((r) => (
          <div key={r.pillar} className="grid grid-cols-[5.5rem_1fr] gap-3 py-2.5">
            <dt className="eyebrow pt-0.5 text-xs">{r.pillar}</dt>
            <dd className="flex flex-col text-sm">
              {r.items.map((x) => (
                <span key={x}>{x}</span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      {usage.length > 0 && <p className="text-xs text-muted">{usage.join(" · ")}</p>}
    </div>
  );
}
