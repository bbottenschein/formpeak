"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { SECTIONS, sectionFor, type SectionKey } from "./sections";

const ICON: Record<SectionKey, React.ReactNode> = {
  today: (
    <>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />
    </>
  ),
  plan: (
    <>
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M4 10h16M8.5 3v4M15.5 3v4M8 14h2M14 14h2M8 17.5h2" />
    </>
  ),
  progress: (
    <>
      <path d="M4 20h16" />
      <path d="M6 16v-2M10 16v-5M14 16v-3M18 16V9" />
      <path d="m5 10 4.5-4 4 3L19 4m0 0h-3.5M19 4v3.5" />
    </>
  ),
  coach: (
    <>
      <path d="M11 4c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6Z" />
      <path d="M18 3v3M16.5 4.5h3M18.5 16v3M17 17.5h3" />
    </>
  ),
};

/**
 * Tab-Leiste: Heute · Plan · Fortschritt · Coach (docs/AENDERUNGEN.md › Navigation).
 * Kein „+“ mehr – nachgetragen wird unter Heute › Nachtragen. Aktiv in Limette.
 */
export function TabBar() {
  const t = useT();
  const active = sectionFor(usePathname())?.key;
  return (
    <nav className="sticky bottom-0 z-10 border-t border-line bg-background pb-[env(safe-area-inset-bottom)] print:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {SECTIONS.map((s) => {
          const on = s.key === active;
          return (
            <li key={s.key}>
              <Link
                href={s.href}
                aria-current={on ? "page" : undefined}
                className={`flex w-full flex-col items-center gap-1 pb-2 pt-2.5 text-xs font-medium ${on ? "text-primary" : "text-muted hover:text-foreground"}`}
              >
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {ICON[s.key]}
                </svg>
                {t(`nav.sections.${s.key}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
