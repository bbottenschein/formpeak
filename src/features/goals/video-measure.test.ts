import { describe, expect, it } from "vitest";
import { bestAttempt, estimateFps, flightHeightCm, frameUncertainty, isPlausible, measureResult } from "./video-measure";

describe("Video-Messung", () => {
  it("Sprunghöhe aus der Flugzeit: 0,5 s → 30,7 cm, 0,6 s → 44,1 cm", () => {
    expect(flightHeightCm(0.5)).toBe(30.7);
    expect(flightHeightCm(0.6)).toBe(44.1);
    expect(flightHeightCm(0)).toBe(0);
  });

  it("Ergebnis aus zwei Marken; Ende vor Start → nichts", () => {
    expect(measureResult("sprint10", 1.0, 2.9167)).toBe(1.92);
    expect(measureResult("cmj", 3.2, 3.7)).toBe(30.7);
    expect(measureResult("sprint10", 2, 1.5)).toBeNull();
  });

  it("Plausibilität (Grenzen eingeschlossen)", () => {
    expect(isPlausible("sprint10", 1.4)).toBe(true);
    expect(isPlausible("sprint10", 1.39)).toBe(false);
    expect(isPlausible("sprint10", 2.8)).toBe(true);
    expect(isPlausible("cmj", 76)).toBe(false);
  });

  it("bester Versuch: Sprint kleinste Zeit, Sprung größte Höhe", () => {
    expect(bestAttempt("sprint10", [1.95, 1.91, 1.93])).toBe(1.91);
    expect(bestAttempt("cmj", [38.2, 41, 39.5])).toBe(41);
    expect(bestAttempt("cmj", [])).toBeNull();
  });

  it("Bildrate aus Zeitstempeln: 240 und 30 Bilder/s, zu wenig Daten → null", () => {
    const at = (fps: number, n: number) => Array.from({ length: n }, (_, i) => i / fps);
    expect(estimateFps(at(240, 20))).toBe(240);
    expect(estimateFps(at(29.97, 20))).toBe(30);
    expect(estimateFps([0, 0.033])).toBeNull();
  });

  it("Messunsicherheit: ±1 Bild je Marke", () => {
    expect(frameUncertainty(30)).toBe(0.067);
    expect(frameUncertainty(240)).toBe(0.008);
  });
});
