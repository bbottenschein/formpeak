/**
 * Die vier Bereiche der App und ihre Unterbereiche (docs/AENDERUNGEN.md › Navigation).
 * Jeder Bereich beantwortet genau eine Frage:
 * - Heute: Was mache ich heute – und darf ich?
 * - Plan: Was steht wann an?
 * - Fortschritt: Komme ich voran?
 * - Coach: Warum – und was kann ich besser machen?
 * Manuelles Eintragen ist bewusst kein eigener Tab mehr (die App plant, du folgst dem Plan),
 * sondern der Unterbereich „Nachtragen“ unter Heute.
 */
export type SectionKey = "today" | "plan" | "progress" | "coach";

export type SubKey = "day" | "readiness" | "log" | "week" | "season" | "fixtures" | "goal" | "trends" | "reports" | "chat" | "patterns" | "knowledge";

export interface SubSection {
  href: string;
  key: SubKey;
  /** Pfade, die zu diesem Unterbereich gehören (Präfix, „/“ nur exakt). */
  paths: string[];
}

export interface Section {
  key: SectionKey;
  href: string;
  /** Pfade, bei denen der Tab aktiv ist (Präfix, „/“ nur exakt). */
  paths: string[];
  subs: SubSection[];
}

export const SECTIONS: Section[] = [
  {
    key: "today",
    href: "/",
    paths: ["/", "/today", "/score", "/log", "/checkin", "/feedback"],
    subs: [
      { href: "/", key: "day", paths: ["/"] },
      { href: "/score", key: "readiness", paths: ["/score"] },
      { href: "/log", key: "log", paths: ["/log"] },
    ],
  },
  {
    key: "plan",
    href: "/week",
    paths: ["/week", "/season", "/calendar", "/sessions", "/offseason"],
    subs: [
      { href: "/week", key: "week", paths: ["/week"] },
      { href: "/season", key: "season", paths: ["/season"] },
      { href: "/calendar", key: "fixtures", paths: ["/calendar"] },
    ],
  },
  {
    key: "progress",
    href: "/goals",
    paths: ["/goals", "/progress", "/review", "/report", "/history"],
    subs: [
      { href: "/goals", key: "goal", paths: ["/goals"] },
      { href: "/progress", key: "trends", paths: ["/progress"] },
      { href: "/review", key: "reports", paths: ["/review", "/report"] },
    ],
  },
  {
    key: "coach",
    href: "/coach",
    paths: ["/coach", "/sources"],
    subs: [
      { href: "/coach", key: "chat", paths: ["/coach"] },
      { href: "/coach/patterns", key: "patterns", paths: ["/coach/patterns"] },
      { href: "/sources", key: "knowledge", paths: ["/sources"] },
    ],
  },
];

const matches = (path: string, p: string) => (p === "/" ? path === "/" : path === p || path.startsWith(`${p}/`));

/** Aktiver Bereich zu einem Pfad (null z. B. im Profil). */
export function sectionFor(path: string): Section | null {
  return SECTIONS.find((s) => s.paths.some((p) => matches(path, p))) ?? null;
}

/**
 * Aktiver Unterbereich – nur auf den Übersichtsseiten selbst, nicht in Abläufen wie Check-in,
 * Training oder Ziel bearbeiten (dort stört die Leiste). Der spezifischste Treffer gewinnt.
 */
export function subSectionFor(path: string): { section: Section; sub: SubSection } | null {
  const section = sectionFor(path);
  if (!section) return null;
  let best: { sub: SubSection; len: number } | null = null;
  for (const sub of section.subs)
    for (const p of sub.paths) if (path === p && (!best || p.length > best.len)) best = { sub, len: p.length };
  return best ? { section, sub: best.sub } : null;
}
