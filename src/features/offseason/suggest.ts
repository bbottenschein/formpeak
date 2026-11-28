import type { SeasonWeek } from "@/core/load";

/**
 * Season-Wechsel vorschlagen (docs/MASSNAHMEN.md 4.7). Reine Logik, getestet in suggest.test.ts.
 *
 * - Off-Season starten: im Season-Modus seit 10 Tagen und in den nächsten 10 Tagen kein Training
 *   und kein Spiel (nur wer schon Fußballtermine hatte), oder der Saisonplan ist vorbei.
 * - Off-Season beenden: in der Off-Season stehen wieder Fußballtermine an, oder laut Saisonplan
 *   läuft schon Vorbereitung bzw. Season.
 * Nie während einer Pause (krank, verletzt, weg).
 */
export type ModeSuggestion = "start_offseason" | "end_offseason" | null;

export interface SuggestInput {
  offseason: boolean;
  absent: boolean;
  /** Fußballtermine (nicht abgesagt) in den letzten bzw. nächsten 10 Tagen. */
  fixturesLast10: number;
  fixturesNext10: number;
  /** Je einen Fußballtermin eingetragen (Serie oder Einzeltermin). */
  hadFixtures: boolean;
  /** Saisonwoche laut Saisonplan heute (null = keine Phase). */
  seasonWeek: SeasonWeek | null;
  /** Saisonplan vorhanden und dessen Season ist vorbei. */
  seasonEnded: boolean;
}

export function modeSuggestion(i: SuggestInput): ModeSuggestion {
  if (i.absent) return null;
  if (i.offseason) return i.fixturesNext10 > 0 || i.seasonWeek != null ? "end_offseason" : null;
  if (i.seasonEnded && i.seasonWeek == null) return "start_offseason";
  if (i.hadFixtures && i.fixturesLast10 === 0 && i.fixturesNext10 === 0 && i.seasonWeek?.kind !== "preseason") return "start_offseason";
  return null;
}
