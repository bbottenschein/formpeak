"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { subSectionFor } from "./sections";

/** Unterbereiche des aktiven Tabs als Leiste oben – nur auf den Übersichtsseiten selbst. */
export function SubNav() {
  const t = useT();
  const hit = subSectionFor(usePathname());
  if (!hit) return null;
  return (
    <nav aria-label={t(`nav.sections.${hit.section.key}`)} className="mb-5 print:hidden">
      <ul className="flex gap-1 rounded-lg border border-line p-1">
        {hit.section.subs.map((s) => {
          const on = s.key === hit.sub.key;
          return (
            <li key={s.key} className="flex-1">
              <Link
                href={s.href}
                aria-current={on ? "page" : undefined}
                className={`block rounded-md px-2 py-1.5 text-center font-display text-sm font-semibold uppercase tracking-wide ${
                  on ? "bg-surface-raised text-foreground" : "text-muted hover:text-foreground"
                }`}
              >
                {t(`nav.subs.${s.key}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
