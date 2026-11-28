import { Info } from "@/features/ui/info";
import type { Translate } from "@/lib/i18n/translate";
import { findPatterns, PATTERN_MIN_MATCHES, type RatedMatch } from "./patterns";

const num = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** „Deine Muster“ unter Ziel → Progress (docs/MASSNAHMEN.md B2). */
export function PatternsCard({ matches, t }: { matches: RatedMatch[]; t: Translate }) {
  const patterns = findPatterns(matches);
  return (
    <div className="card flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="eyebrow">{t("patterns.title")}</h3>
        <Info title={t("patterns.title")}>
          <p>{t("patterns.info")}</p>
        </Info>
      </div>
      {matches.length < PATTERN_MIN_MATCHES ? (
        <p className="text-sm text-muted">{t("patterns.empty")}</p>
      ) : patterns.length === 0 ? (
        <p className="text-sm text-muted">{t("patterns.none")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {patterns.map((p) => (
            <li key={p.key} className="text-sm">
              {t(`patterns.${p.key}`, { good: num(p.good), other: num(p.other) })}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">{t("patterns.count", { count: matches.length })}</p>
    </div>
  );
}
