import type { Release } from "@/core/load";
import type { Translate } from "@/lib/i18n/translate";
import { Info } from "./info";

const TONE: Record<Release, string> = {
  open: "text-muted",
  full: "text-light-green",
  full_plus: "text-light-green",
  adjusted: "text-light-yellow",
  recovery: "text-light-red",
};

/** Freigabe heute (docs/MASSNAHMEN.md 1.5): eine Ansage statt einer Zahl, Begründung im Info. */
export function ReleaseLine({ release, t, size = "md" }: { release: Release; t: Translate; size?: "md" | "lg" }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`font-display font-semibold uppercase tracking-wide ${size === "lg" ? "text-2xl" : "text-lg"} ${TONE[release]}`}>
        {t(`release.${release}`)}
      </span>
      <Info title={t("release.title")} className="-my-1">
        <p>{t(`release.why.${release}`)}</p>
        <p className="text-muted">{t("release.info")}</p>
      </Info>
    </div>
  );
}
