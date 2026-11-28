import { describe, expect, it } from "vitest";
import { briefingPushDue, briefingWeeks } from "./briefing";

describe("briefingWeeks", () => {
  it("Sonntag → kommende Woche, Rückblick auf die laufende", () => {
    expect(briefingWeeks("2026-11-29")).toEqual({ week: "2026-11-30", review: "2026-11-23" });
  });
  it("Montag → laufende Woche, Rückblick auf die Vorwoche", () => {
    expect(briefingWeeks("2026-11-30")).toEqual({ week: "2026-11-30", review: "2026-11-23" });
  });
  it("sonst kein Briefing", () => {
    expect(briefingWeeks("2026-11-28")).toBeNull();
    expect(briefingWeeks("2026-12-01")).toBeNull();
  });
});

describe("briefingPushDue", () => {
  it("sonntags ab 18:00 für 3 Stunden, einmal", () => {
    expect(briefingPushDue("2026-11-29", "17:59", "18:00:00", true, false)).toBe(false);
    expect(briefingPushDue("2026-11-29", "18:00", "18:00:00", true, false)).toBe(true);
    expect(briefingPushDue("2026-11-29", "20:59", "18:00", true, false)).toBe(true);
    expect(briefingPushDue("2026-11-29", "21:00", "18:00", true, false)).toBe(false);
    expect(briefingPushDue("2026-11-29", "18:30", "18:00", true, true)).toBe(false);
    expect(briefingPushDue("2026-11-29", "18:30", "18:00", false, false)).toBe(false);
  });
  it("nicht an anderen Tagen", () => {
    expect(briefingPushDue("2026-11-28", "18:30", "18:00", true, false)).toBe(false);
  });
});
