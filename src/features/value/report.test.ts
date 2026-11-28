import { describe, expect, it } from "vitest";
import { matchStats, reportPeriod, strengthGains } from "./report";

describe("reportPeriod", () => {
  const today = "2026-11-28";
  it("laufende Saison ab Vorbereitung", () => {
    expect(
      reportPeriod(
        [
          { kind: "preseason", startsOn: "2026-07-01", endsOn: "2026-08-07" },
          { kind: "season", startsOn: "2026-08-08", endsOn: null },
        ],
        "2026-10-17",
        today,
      ),
    ).toEqual({ from: "2026-07-01", to: today, kind: "season" });
  });
  it("beendete Saison endet am Saisonende; künftige Saison zählt nicht", () => {
    expect(reportPeriod([{ kind: "season", startsOn: "2026-02-01", endsOn: "2026-06-01" }, { kind: "season", startsOn: "2027-02-06", endsOn: null }], null, today)).toEqual({
      from: "2026-02-01",
      to: "2026-06-01",
      kind: "season",
    });
  });
  it("ohne Saisonplan: seit Zielbeginn, sonst halbes Jahr", () => {
    expect(reportPeriod([], "2026-10-17", today)).toEqual({ from: "2026-10-17", to: today, kind: "goal" });
    expect(reportPeriod([], null, today)).toEqual({ from: "2026-05-30", to: today, kind: "half_year" });
  });
});

describe("strengthGains", () => {
  const s = (date: string, exerciseName: string, weightKg: number, reps = 5) => ({ date, exerciseName, weightKg, reps });
  it("erste gegen letzte 3 Wochen, größter Zuwachs zuerst", () => {
    const res = strengthGains(
      [s("2026-09-01", "Kniebeuge", 80), s("2026-09-15", "Kniebeuge", 82.5), s("2026-11-20", "Kniebeuge", 92.5), s("2026-09-03", "Bankdrücken", 70), s("2026-11-25", "Bankdrücken", 72.5), s("2026-11-25", "Klimmzug", 10)],
      "2026-09-01",
      "2026-11-28",
    );
    expect(res.map((r) => r.name)).toEqual(["Kniebeuge", "Bankdrücken"]);
    expect(res[0]).toMatchObject({ start: 96.5, end: 108, pct: 12.1 });
  });
  it("zu kurzer Zeitraum → nichts", () => {
    expect(strengthGains([s("2026-11-01", "Kniebeuge", 80), s("2026-11-20", "Kniebeuge", 85)], "2026-11-01", "2026-11-28")).toEqual([]);
  });
});

describe("matchStats", () => {
  it("nur gespielte Spiele mit Feedback; 0 Minuten zählt nicht", () => {
    expect(
      matchStats([
        { status: "done", minutes: 90, rating: 4 },
        { status: "done", minutes: 60, rating: 3 },
        { status: "done", minutes: 0, rating: null },
        { status: "planned", minutes: null, rating: null },
        { status: "done", minutes: null, rating: null },
      ]),
    ).toEqual({ played: 3, minutes: 150, avgRating: 3.5 });
  });
});
