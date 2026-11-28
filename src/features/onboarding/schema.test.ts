import { describe, expect, it } from "vitest";
import { baselineFrom, EMPTY_ONBOARDING, onboardingSchema, seriesFrom } from "./schema";

describe("Onboarding", () => {
  it("Referenzwoche: Training Di + Do, Spiel Sa → zwei Serien", () => {
    expect(seriesFrom(EMPTY_ONBOARDING)).toEqual([
      { kind: "training", weekdays: [2, 4], startTime: "19:00", durationMin: 90, expectedIntensity: "medium", defaultRpe: 6 },
      { kind: "match", weekdays: [6], startTime: "15:00", durationMin: 90, expectedIntensity: "high", defaultRpe: 8 },
    ]);
  });

  it("Off-Season → keine festen Termine; ohne Training nur das Spiel", () => {
    expect(seriesFrom({ ...EMPTY_ONBOARDING, offseason: true })).toEqual([]);
    expect(seriesFrom({ ...EMPTY_ONBOARDING, trainingDays: [] }).map((s) => s.kind)).toEqual(["match"]);
    expect(seriesFrom({ ...EMPTY_ONBOARDING, matchDay: null }).map((s) => s.kind)).toEqual(["training"]);
  });

  it("Startwert: Einheiten × 75 min × Anstrengung, ohne Angabe keiner", () => {
    expect(baselineFrom({ ...EMPTY_ONBOARDING, perWeek: 3, rpe: 8 })).toBe(1800);
    expect(baselineFrom({ ...EMPTY_ONBOARDING, perWeek: 3, rpe: null })).toBe(1350);
    expect(baselineFrom({ ...EMPTY_ONBOARDING, perWeek: 0, rpe: 6 })).toBe(0);
    expect(baselineFrom(EMPTY_ONBOARDING)).toBeNull();
  });

  it("Schema prüft Uhrzeiten und Werte", () => {
    expect(onboardingSchema.safeParse(EMPTY_ONBOARDING).success).toBe(true);
    expect(onboardingSchema.safeParse({ ...EMPTY_ONBOARDING, trainingTime: "25:00" }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...EMPTY_ONBOARDING, rpe: 5 }).success).toBe(false);
  });
});
