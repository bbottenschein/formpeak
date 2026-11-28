import type { AdjustReason } from "./daily-adjust";
import type { TrafficLight } from "./types";

/**
 * Freigabe heute (docs/MASSNAHMEN.md 1.5): eine Ansage statt einer Zahl.
 * - recovery: Ampel rot oder eine Einheit wurde gegen Erholung getauscht/gestrichen.
 * - adjusted: Ampel gelb, Schmerz oder eine Einheit wurde gekürzt.
 * - full_plus: grün und die App hat heute bewusst mehr verordnet.
 * - full: grün.
 * - open: noch kein Check-in.
 */
export type Release = "open" | "full" | "full_plus" | "adjusted" | "recovery";

export function releaseToday(light: TrafficLight, hasCheckin: boolean, adjustments: AdjustReason[]): Release {
  if (!hasCheckin) return "open";
  if (light === "red" || adjustments.includes("light_red")) return "recovery";
  if (light === "yellow" || adjustments.some((a) => a === "light_yellow" || a === "pain" || a === "rules")) return "adjusted";
  if (adjustments.includes("raise")) return "full_plus";
  return "full";
}
