import { describe, expect, it } from "vitest";
import { findPatterns, type RatedMatch } from "./patterns";

const m = (rating: number, readiness: number | null, sleepHours: number | null = null, inCorridor: boolean | null = null): RatedMatch => ({
  date: "2026-11-01",
  rating,
  readiness,
  sleepHours,
  inCorridor,
});

describe("findPatterns", () => {
  it("unter 6 bewerteten Spielen nichts", () => {
    expect(findPatterns([m(5, 80), m(5, 80), m(5, 80), m(2, 50), m(2, 50)])).toEqual([]);
  });

  it("Readiness ≥ 70 (Grenzwert genau 70) gegen darunter", () => {
    const res = findPatterns([m(4, 70), m(5, 85), m(4, 75), m(3, 69), m(2, 50), m(3, 60)]);
    expect(res).toEqual([{ key: "readiness", good: 4.3, other: 2.7, diff: 1.6, n: 6 }]);
  });

  it("zu kleiner Unterschied (< 0,3) wird nicht gezeigt", () => {
    expect(findPatterns([m(4, 80), m(3, 80), m(4, 80), m(4, 50), m(3, 50), m(4, 50)])).toEqual([]);
  });

  it("jede Gruppe braucht mindestens 3 Spiele; fehlende Werte zählen nicht", () => {
    expect(findPatterns([m(5, 80), m(5, 80), m(5, 80), m(2, 50), m(2, 50), m(2, null), m(2, null)])).toEqual([]);
  });

  it("mehrere Muster, das deutlichste zuerst, höchstens zwei", () => {
    const res = findPatterns([
      m(5, 80, 8.5, true),
      m(5, 80, 8, true),
      m(4, 75, 7, true),
      m(2, 50, 8, false),
      m(2, 55, 7, false),
      m(3, 60, 6.5, false),
    ]);
    expect(res.map((p) => p.key)).toEqual(["readiness", "corridor"]);
    expect(res[0].diff).toBe(2.4);
  });

  it("auch negative Zusammenhänge werden gezeigt", () => {
    const res = findPatterns([m(2, 80), m(2, 85), m(3, 90), m(4, 50), m(4, 55), m(5, 60)]);
    expect(res[0]).toMatchObject({ key: "readiness", diff: -2 });
  });
});
