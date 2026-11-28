import type { GoalType } from "@/features/goals/schema";

/** Inhalt einer Einheit → Ziele, auf die sie einzahlt (Abschluss nach dem Training, 2.5). */
const FOCUS_GOALS: Record<string, GoalType[]> = {
  sprint: ["speed"],
  power: ["speed", "strength"],
  strength: ["strength", "muscle_gain"],
  hypertrophy: ["muscle_gain"],
  endurance_hiit: ["endurance", "weight_loss"],
  endurance_base: ["endurance", "weight_loss"],
  prevention: ["prevention", "comeback"],
  mobility: ["prevention", "comeback"],
  recovery: [],
};

/** Ziele des Spielers, auf die diese Einheit einzahlt – in der Reihenfolge der Ziele. */
export function goalsServed(focus: string[], goals: GoalType[]): GoalType[] {
  const served = new Set(focus.flatMap((f) => FOCUS_GOALS[f] ?? []));
  return goals.filter((g) => served.has(g));
}

/** Load-Punkte einer Einheit (Anstrengung × Minuten). */
export const loadPoints = (rpe: number | null, minutes: number) => (rpe == null ? null : rpe * minutes);
