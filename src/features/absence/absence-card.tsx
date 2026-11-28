import type { Absence } from "@/core/load";
import { Info } from "@/features/ui/info";
import type { Translate } from "@/lib/i18n/translate";
import { endAbsence } from "./actions";

const shortDate = (d: string) => new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/** Laufende Pause auf dem Start: statt Plan nur der Hinweis und „Ich bin zurück“. */
export function AbsenceCard({ absence, t }: { absence: Absence & { id: string }; t: Translate }) {
  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="eyebrow text-xs">{t("absence.activeTitle")}</span>
          <p className="font-display text-2xl font-semibold leading-tight">{t(`absence.active.${absence.reason}`)}</p>
          <p className="text-sm text-muted">
            {absence.endsOn ? t("absence.range", { from: shortDate(absence.startsOn), until: shortDate(absence.endsOn) }) : t("absence.since", { from: shortDate(absence.startsOn) })}
          </p>
        </div>
        <Info title={t("absence.activeTitle")}>
          <p>{t(`absence.hint.${absence.reason}`)}</p>
          <p>{t("absence.comebackInfo")}</p>
        </Info>
      </div>
      <form action={endAbsence.bind(null, absence.id)}>
        <button className="btn-primary w-full">{t("absence.back")}</button>
      </form>
    </div>
  );
}
