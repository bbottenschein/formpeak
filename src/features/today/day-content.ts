import type { MatchdayContext, TrafficLight } from "@/core/load";
import { ROUTINES, type Routine } from "./routines";

/**
 * Jeder Tag hat einen Inhalt (docs/MASSNAHMEN.md 2.1). Gilt, wenn der Wochenplan für heute keine
 * Zusatzeinheit vorsieht – damit „Heute“ nie leer ist:
 *
 * - Matchday vor dem Anpfiff → kurze Aktivierung am Morgen; nach dem Anpfiff → Feedback und Recovery-Ausblick.
 * - MD+1 → Recovery; wer kaum gespielt hat (unter 45 min), bekommt einen Ausgleichsreiz.
 * - Teamtraining heute → kurze Prävention vor dem Training.
 * - Sonst Ruhetag mit Begründung (vor dem Spiel, nach hoher Last/Ampel rot, im Plan vorgesehen).
 */
export type DayContent =
  | { kind: "matchday_pre"; routine: Routine }
  | { kind: "matchday_post" }
  | { kind: "recovery"; routine: Routine }
  | { kind: "compensation"; routine: Routine }
  | { kind: "pre_training"; routine: Routine }
  | { kind: "rest"; reason: RestReason };

export type RestReason = "before_match" | "recover" | "planned" | "offseason_recover";

export interface DayContentInput {
  md: MatchdayContext;
  light: TrafficLight;
  /** Spiel heute: Anstoß (HH:MM) oder null ohne Uhrzeit. */
  matchStart: string | null;
  hasMatchToday: boolean;
  hasTrainingToday: boolean;
  /** Aktuelle Uhrzeit beim Nutzer (HH:MM). */
  now: string;
  /** Off-Season im Abschnitt „Erholen“. */
  restPhase: boolean;
  /** Ausgleich nach Spielminuten fällig (Regel `needsCompensation` für das Spiel gestern). */
  compensation?: boolean;
}

export function dayContent(i: DayContentInput): DayContent {
  if (i.hasMatchToday) {
    // Ohne Uhrzeit gilt der Tag bis 12 Uhr als „vor dem Spiel“.
    const kickoff = i.matchStart ?? "12:00";
    return i.now < kickoff ? { kind: "matchday_pre", routine: ROUTINES.activation_md } : { kind: "matchday_post" };
  }
  if (i.restPhase) return { kind: "rest", reason: "offseason_recover" };
  // Kaum gespielt: Ausgleichsreiz statt Recovery (nicht bei roter Ampel, nicht vor dem nächsten Spiel).
  if (i.compensation && i.md.daysSinceLast === 1 && i.light !== "red" && i.md.daysToNext !== 1) {
    return { kind: "compensation", routine: ROUTINES.compensation };
  }
  if (i.md.daysSinceLast === 1 || i.light === "red") return { kind: "recovery", routine: ROUTINES.recovery_flush };
  if (i.hasTrainingToday) return { kind: "pre_training", routine: ROUTINES.pre_training };
  if (i.md.daysToNext === 1) return { kind: "rest", reason: "before_match" };
  return { kind: "rest", reason: i.light === "yellow" ? "recover" : "planned" };
}
