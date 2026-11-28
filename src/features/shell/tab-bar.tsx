"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { openCoach } from "@/features/coach/open";
import { QuickSheet } from "./quick-sheet";

type Tab = { href: string; key: "nav.today" | "nav.goal" | "nav.calendar"; match: (p: string) => boolean };

const TODAY: Tab = { href: "/", key: "nav.today", match: (p) => p === "/" || p.startsWith("/today") || p.startsWith("/score") || p.startsWith("/sources") || p.startsWith("/review") };
const GOAL: Tab = { href: "/goals", key: "nav.goal", match: (p) => p.startsWith("/goals") || p.startsWith("/history") };
const CALENDAR: Tab = { href: "/week", key: "nav.calendar", match: (p) => p.startsWith("/week") || p.startsWith("/sessions") || p.startsWith("/calendar") };

const itemClass = (active: boolean) =>
  `flex w-full flex-col items-center gap-1 py-3 font-display text-xs font-semibold uppercase tracking-wider ${
    active ? "text-primary" : "text-muted hover:text-foreground"
  }`;

/**
 * Tab-Leiste (docs/MASSNAHMEN.md 4.1, 4.5): Heute · Ziel · + · Kalender · Coach.
 * „+“ öffnet das Schnell-Blatt, „Coach“ den KI-Chat (nur mit API-Schlüssel). Aktiv in Limette.
 */
export function TabBar({ coach }: { coach: boolean }) {
  const t = useT();
  const path = usePathname();
  const link = (tab: Tab) => {
    const active = tab.match(path);
    return (
      <li key={tab.href}>
        <Link href={tab.href} aria-current={active ? "page" : undefined} className={itemClass(active)}>
          <span className={`h-0.5 w-5 rounded-full ${active ? "bg-primary" : "bg-transparent"}`} />
          {t(tab.key)}
        </Link>
      </li>
    );
  };
  return (
    <nav className="sticky bottom-0 z-10 border-t print:hidden border-line bg-background pb-[env(safe-area-inset-bottom)]">
      <ul className={`mx-auto grid max-w-lg items-center ${coach ? "grid-cols-5" : "grid-cols-4"}`}>
        {link(TODAY)}
        {link(GOAL)}
        <li className="flex justify-center">
          <QuickSheet active={path.startsWith("/log") || path.startsWith("/checkin")} />
        </li>
        {link(CALENDAR)}
        {coach && (
          <li>
            <button type="button" onClick={() => openCoach()} className={itemClass(false)}>
              <span className="h-0.5 w-5 rounded-full bg-transparent" />
              {t("nav.coach")}
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}
