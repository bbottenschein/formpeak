import { z } from "zod";
import { baselineWeeklyLoad } from "@/core/load";

/** Eingaben des Onboardings (docs/MASSNAHMEN.md 4.6). */
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const onboardingSchema = z.object({
  trainingDays: z.array(z.number().int().min(0).max(6)).max(7),
  trainingTime: time,
  matchDay: z.number().int().min(0).max(6).nullable(),
  matchTime: time,
  offseason: z.boolean(),
  icalUrl: z.string().trim().max(500),
  /** Einheiten pro Woche in den letzten 4 Wochen (inkl. Teamtraining und Spiele), null = übersprungen. */
  perWeek: z.number().int().min(0).max(14).nullable(),
  /** Anstrengung im Schnitt: leicht 4, mittel 6, hart 8. */
  rpe: z.union([z.literal(4), z.literal(6), z.literal(8)]).nullable(),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const EMPTY_ONBOARDING: OnboardingInput = {
  trainingDays: [2, 4],
  trainingTime: "19:00",
  matchDay: 6,
  matchTime: "15:00",
  offseason: false,
  icalUrl: "",
  perWeek: null,
  rpe: null,
};

export interface SeriesDraft {
  kind: "training" | "match";
  weekdays: number[];
  startTime: string;
  durationMin: number;
  expectedIntensity: "medium" | "high";
  defaultRpe: number;
}

/** Feste Termine aus den Angaben – in der Off-Season keine (Pause ohne Team). */
export function seriesFrom(i: OnboardingInput): SeriesDraft[] {
  if (i.offseason) return [];
  const out: SeriesDraft[] = [];
  const days = [...new Set(i.trainingDays)].sort();
  if (days.length) out.push({ kind: "training", weekdays: days, startTime: i.trainingTime, durationMin: 90, expectedIntensity: "medium", defaultRpe: 6 });
  if (i.matchDay != null) out.push({ kind: "match", weekdays: [i.matchDay], startTime: i.matchTime, durationMin: 90, expectedIntensity: "high", defaultRpe: 8 });
  return out;
}

/** Startwert in Load-Punkten pro Woche, null ohne Angabe. Ohne Anstrengung gilt „mittel“. */
export function baselineFrom(i: OnboardingInput): number | null {
  if (i.perWeek == null) return null;
  return baselineWeeklyLoad(i.perWeek, i.rpe ?? 6);
}
