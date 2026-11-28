import type { Translate } from "@/lib/i18n/translate";
import type { UsageWeek } from "@/features/value/queries";

const shortDate = (d: string) => new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/** Nutzung pro Woche – nur Summen über alle Spieler, keine Gesundheitsdaten (docs/MASSNAHMEN.md 0.1). */
export function UsageTable({ weeks, t }: { weeks: UsageWeek[]; t: Translate }) {
  const cols: { label: string; value: (w: UsageWeek) => string }[] = [
    { label: t("admin.usage.active"), value: (w) => String(w.active_users) },
    { label: t("admin.usage.checkins"), value: (w) => String(w.checkins) },
    { label: t("admin.usage.checkinSeconds"), value: (w) => (w.median_checkin_seconds == null ? "–" : `${w.median_checkin_seconds} s`) },
    { label: t("admin.usage.trainings"), value: (w) => `${w.trainings_finished}/${w.trainings_started}` },
    { label: t("admin.usage.toStart"), value: (w) => (w.median_minutes_to_start == null ? "–" : `${w.median_minutes_to_start} min`) },
    { label: t("admin.usage.feedback"), value: (w) => (w.fixtures_past ? `${Math.round((w.fixtures_with_feedback / w.fixtures_past) * 100)} %` : "–") },
  ];
  return (
    <div className="flex flex-col gap-2">
      <h2 className="eyebrow">{t("admin.usage.title")}</h2>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="px-3 py-2 font-normal">{t("admin.usage.week")}</th>
              {cols.map((c) => (
                <th key={c.label} className="px-3 py-2 font-normal">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.week_start} className="border-b border-line last:border-0">
                <td className="px-3 py-2 tabular-nums">{shortDate(w.week_start)}</td>
                {cols.map((c) => (
                  <td key={c.label} className="px-3 py-2 tabular-nums">
                    {c.value(w)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">{t("admin.usage.note")}</p>
    </div>
  );
}
