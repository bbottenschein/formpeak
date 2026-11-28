import Link from "next/link";
import { Info } from "@/features/ui/info";
import type { MessageKey, Translate } from "@/lib/i18n/translate";
import type { DayContent } from "./day-content";
import { ROUTINES } from "./routines";

const EYEBROW: Record<DayContent["kind"], MessageKey> = {
  matchday_pre: "day.matchdayTitle",
  matchday_post: "day.matchdayTitle",
  recovery: "day.recoveryTitle",
  compensation: "day.compensationTitle",
  pre_training: "day.preTrainingTitle",
  rest: "day.restTitle",
};

/** Inhalt des Tages, wenn der Plan keine Zusatzeinheit vorsieht (docs/MASSNAHMEN.md 2.1). */
export function DayContentCard({ content, t }: { content: DayContent; t: Translate }) {
  if (content.kind === "matchday_post") {
    return (
      <div className="card flex flex-col gap-1">
        <span className="eyebrow text-xs">{t(EYEBROW.matchday_post)}</span>
        <p>{t("day.matchdayPost")}</p>
      </div>
    );
  }

  if (content.kind === "rest") {
    const optional = content.reason === "planned" ? ROUTINES.mobility_hip_groin : null;
    return (
      <div className="card flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <p className="font-display text-2xl font-semibold leading-tight">{t("day.restTitle")}</p>
            <p className="text-sm text-muted">{t(`day.restShort.${content.reason}`)}</p>
          </div>
          <Info title={t("day.restWhyTitle")}>
            <p>{t(`day.rest.${content.reason}`)}</p>
          </Info>
        </div>
        {optional && (
          <Link href={`/today/routine/${optional.key}`} className="self-start text-sm text-muted underline underline-offset-4">
            {t("day.optional", { title: t(`routines.titles.${optional.key}`), minutes: optional.minutes })}
          </Link>
        )}
      </div>
    );
  }

  const { routine } = content;
  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="eyebrow text-xs">{t(EYEBROW[content.kind])}</span>
          <p className="font-display text-2xl font-semibold leading-tight">{t(`routines.titles.${routine.key}`)}</p>
          <p className="text-sm text-muted">{t("today2.minutes", { value: routine.minutes })}</p>
        </div>
        <Info title={t(`routines.titles.${routine.key}`)}>
          {content.kind === "matchday_pre" && <p>{t("day.matchdayPre")}</p>}
          <p>{t(`today2.routineWhy.${routine.key}`)}</p>
        </Info>
      </div>
      <Link href={`/today/routine/${routine.key}`} className="btn-primary text-center">
        {t("training.start")}
      </Link>
    </div>
  );
}
