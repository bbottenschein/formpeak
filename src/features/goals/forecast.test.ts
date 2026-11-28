import { describe, expect, it } from "vitest";
import { forecast, strengthPoints, weeklyMeanPoints, type Point } from "./forecast";

const p = (date: string, value: number, estimated = false): Point => ({ date, value, estimated });

describe("strengthPoints", () => {
  it("bester Satz je Tag → geschätztes 5er-Maximum, nur passende Übung", () => {
    const pts = strengthPoints(
      [
        { date: "2026-11-02", exerciseName: "Kniebeuge (Back Squat)", weightKg: 80, reps: 5 },
        { date: "2026-11-02", exerciseName: "Kniebeuge (Back Squat)", weightKg: 85, reps: 3 },
        { date: "2026-11-09", exerciseName: "Kniebeuge (Back Squat)", weightKg: 85, reps: 5 },
        { date: "2026-11-09", exerciseName: "Bulgarian Split Squat", weightKg: 40, reps: 8 },
        { date: "2026-11-10", exerciseName: "Bankdrücken", weightKg: 70, reps: 5 },
      ],
      "squat_5rm",
    );
    // 80 × 5 → 1RM 93,3 → 5RM 80; 85 × 3 → 1RM 93,5 → 80 (gerundet); 85 × 5 → 85.
    expect(pts).toEqual([
      { date: "2026-11-02", value: 80, estimated: true },
      { date: "2026-11-09", value: 85, estimated: true },
    ]);
  });
  it("Tests ohne Zwischenwerte (Sprint) → leer", () => {
    expect(strengthPoints([{ date: "2026-11-02", exerciseName: "Kniebeuge", weightKg: 80, reps: 5 }], "sprint10")).toEqual([]);
  });
});

describe("weeklyMeanPoints", () => {
  it("Wochenschnitt, Datum = Donnerstag", () => {
    expect(
      weeklyMeanPoints([
        { date: "2026-11-02", value: 80 },
        { date: "2026-11-05", value: 79 },
        { date: "2026-11-10", value: 78.6 },
        { date: "2026-11-11", value: null },
      ]),
    ).toEqual([
      { date: "2026-11-05", value: 79.5, estimated: true },
      { date: "2026-11-12", value: 78.6, estimated: true },
    ]);
  });
});

describe("forecast", () => {
  const today = "2026-11-28";

  it("zu wenige Punkte oder zu kurzer Zeitraum (Grenze 14 Tage)", () => {
    expect(forecast([p("2026-11-01", 80)], 100, "2027-03-01", false, today).status).toBe("too_early");
    expect(forecast([p("2026-11-01", 80), p("2026-11-14", 82)], 100, "2027-03-01", false, today).status).toBe("too_early");
    expect(forecast([p("2026-11-01", 80), p("2026-11-15", 82)], 100, "2027-03-01", false, today).status).not.toBe("too_early");
  });

  it("Kraft: +1 kg pro Woche; über die beobachteten 6 Wochen hinaus halbes Tempo", () => {
    const pts = [p("2026-10-04", 80), p("2026-10-18", 82), p("2026-11-01", 84), p("2026-11-15", 86)];
    // Bis 14.03.: 119 Tage voraus = 42 volle + 77 halbe → 80,5 Tage × 1/7 kg = 11,5 kg → 97,5 kg.
    const f = forecast(pts, 95, "2027-03-14", false, today);
    expect(f).toMatchObject({ status: "on_track", perWeek: 1, projected: 97.5 });
    expect(forecast(pts, 100, "2027-03-14", false, today).status).toBe("behind");
  });

  it("innerhalb des beobachteten Zeitraums volles Tempo", () => {
    const pts = [p("2026-10-04", 80), p("2026-11-15", 86)];
    expect(forecast(pts, 90, "2026-12-13", false, today).projected).toBe(90);
  });

  it("Sprint (kleiner ist besser): zu langsam besser → hinter Plan", () => {
    const pts = [p("2026-10-01", 1.96), p("2026-11-05", 1.94)];
    const f = forecast(pts, 1.85, "2027-01-15", true, today);
    expect(f.status).toBe("behind");
    expect(f.perWeek).toBe(-0.004);
    expect(f.projected).toBeGreaterThan(1.85);
  });

  it("Ziel schon erreicht", () => {
    expect(forecast([p("2026-10-01", 1.96), p("2026-11-05", 1.84)], 1.85, "2027-01-15", true, today).status).toBe("reached");
    expect(forecast([p("2026-11-05", 101)], 100, null, false, today).status).toBe("reached");
  });

  it("ohne Zieldatum nur Tempo pro Woche", () => {
    expect(forecast([p("2026-10-04", 80), p("2026-11-01", 84)], 100, null, false, today)).toEqual({ status: "too_early", perWeek: 1, projected: null, uncertain: false });
  });

  it("weit über die Daten hinaus → vorläufig", () => {
    const f = forecast([p("2026-11-01", 80), p("2026-11-15", 82)], 100, "2027-06-01", false, today);
    expect(f.uncertain).toBe(true);
  });
});

describe("roundForUnit", () => {
  it("Messgenauigkeit je Einheit", async () => {
    const { roundForUnit } = await import("./forecast");
    expect(roundForUnit(113.49, "kg")).toBe(113.5);
    expect(roundForUnit(1.734, "s")).toBeCloseTo(1.73);
    expect(roundForUnit(12.37, "min")).toBeCloseTo(12.4);
    expect(roundForUnit(1843, "m")).toBe(1843);
  });
});
