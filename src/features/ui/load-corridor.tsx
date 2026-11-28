import { LOAD_CONFIG, type LoadZone } from "@/core/load";
import type { Translate } from "@/lib/i18n/translate";
import { Info } from "./info";

/** Skala der Leiste: 0 bis 2,0; dahinter wird der Punkt am Rand gehalten. */
const MAX = 2;
const pct = (x: number) => `${(Math.min(Math.max(x, 0), MAX) / MAX) * 100}%`;

const ZONE_TEXT: Record<LoadZone, string> = {
  below: "text-foreground",
  in: "text-light-green",
  above: "text-light-yellow",
  spike: "text-light-red",
};

/**
 * Die eine Belastungskennzahl der App (docs/MASSNAHMEN.md 1.1): Zone im Korridor als Leiste.
 * Die Zahl (ACWR) steht nur im Info.
 */
export function LoadCorridor({
  acwr,
  zone,
  title,
  t,
  compact = false,
  estimated = false,
}: {
  acwr: number | null;
  zone: LoadZone | null;
  /** Überschrift, z. B. „Load“ oder „Load · Woche mit Plan“. */
  title: string;
  t: Translate;
  compact?: boolean;
  /** Korridor stützt sich noch auf den geschätzten Startwert aus dem Onboarding. */
  estimated?: boolean;
}) {
  const a = LOAD_CONFIG.acwr;
  const value = acwr?.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <div className={`flex flex-col gap-2 ${compact ? "" : "card"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="eyebrow text-xs">{title}</span>
        <Info title={t("corridor.infoTitle")} className="-my-1">
          <p>{t("corridor.info")}</p>
          {value && <p>{t("corridor.infoValue", { value })}</p>}
          {estimated && <p>{t("corridor.estimated")}</p>}
          <p className="text-muted">{t("corridor.infoLimits")}</p>
        </Info>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`font-display text-2xl font-semibold leading-none ${zone ? ZONE_TEXT[zone] : "text-muted"}`}>
          {zone ? t(`corridor.zone.${zone}`) : t("corridor.calibrating")}
        </span>
        {zone && <span className="text-xs text-muted">{t(`corridor.action.${zone}`)}</span>}
      </div>
      <div className="relative h-2 rounded-full bg-line" aria-hidden>
        <div className="absolute inset-y-0 rounded-full bg-light-green/35" style={{ left: pct(a.underload), width: `calc(${pct(a.green)} - ${pct(a.underload)})` }} />
        {acwr != null && (
          <div
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground"
            style={{ left: pct(acwr) }}
          />
        )}
      </div>
    </div>
  );
}
