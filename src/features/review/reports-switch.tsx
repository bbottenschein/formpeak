import Link from "next/link";
import type { Translate } from "@/lib/i18n/translate";

export type ReportKind = "week" | "month" | "season";

/** Fortschritt › Berichte: Woche · Monat (Bilanz) · Saison. */
export function ReportsSwitch({ active, t }: { active: ReportKind; t: Translate }) {
  const items: { kind: ReportKind; href: string }[] = [
    { kind: "week", href: "/review" },
    { kind: "month", href: "/review?kind=month" },
    { kind: "season", href: "/report" },
  ];
  return (
    <div className="flex gap-4 border-b border-line text-sm">
      {items.map((i) => (
        <Link
          key={i.kind}
          href={i.href}
          aria-current={i.kind === active ? "page" : undefined}
          className={`-mb-px border-b-2 pb-2 ${i.kind === active ? "border-primary text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
        >
          {t(`reports.${i.kind}`)}
        </Link>
      ))}
    </div>
  );
}
