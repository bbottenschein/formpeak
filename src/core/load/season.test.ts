import { describe, expect, it } from "vitest";
import { seasonLoadFactor, seasonPhasesFrom, seasonWeek } from "./season";

// Vorbereitung ab Mo 04.01.2027, erstes Pflichtspiel Sa 06.02.2027, Season bis 30.05.2027.
const phases = seasonPhasesFrom("2027-01-04", "2027-02-06", "2027-05-30");

describe("seasonPhasesFrom", () => {
  it("Vorbereitung endet am Tag vor dem ersten Pflichtspiel", () => {
    expect(phases).toEqual([
      { kind: "preseason", startsOn: "2027-01-04", endsOn: "2027-02-05" },
      { kind: "season", startsOn: "2027-02-06", endsOn: "2027-05-30" },
    ]);
  });
  it("ohne Vorbereitung nur Season; Ende vor dem Start wird ignoriert", () => {
    expect(seasonPhasesFrom(null, "2027-02-06", "2027-01-01")).toEqual([{ kind: "season", startsOn: "2027-02-06", endsOn: null }]);
  });
});

describe("seasonWeek", () => {
  it("Vorbereitung: Woche zählen, Wochen bis zum ersten Spiel", () => {
    expect(seasonWeek(phases, "2027-01-04")).toEqual({ kind: "preseason", week: 1, totalWeeks: 5, deload: false, taper: false, weeksToFirstMatch: 5 });
    expect(seasonWeek(phases, "2027-01-20")).toMatchObject({ week: 3, taper: false, weeksToFirstMatch: 3 });
  });
  it("letzte Vorbereitungswoche ist Taper", () => {
    expect(seasonWeek(phases, "2027-02-01")).toMatchObject({ kind: "preseason", week: 5, taper: true, weeksToFirstMatch: 1 });
    expect(seasonWeek(phases, "2027-02-05")).toMatchObject({ taper: true });
  });
  it("Season: jede 4. Woche Entlastung (Grenzen: Woche 3 nein, 4 ja, 5 nein, 8 ja)", () => {
    expect(seasonWeek(phases, "2027-02-06")).toMatchObject({ kind: "season", week: 1, deload: false });
    expect(seasonWeek(phases, "2027-02-21")).toMatchObject({ week: 3, deload: false });
    expect(seasonWeek(phases, "2027-02-22")).toMatchObject({ week: 4, deload: true });
    expect(seasonWeek(phases, "2027-03-01")).toMatchObject({ week: 5, deload: false });
    expect(seasonWeek(phases, "2027-03-22")).toMatchObject({ week: 8, deload: true });
  });
  it("außerhalb der Phasen null", () => {
    expect(seasonWeek(phases, "2027-01-03")).toBeNull();
    expect(seasonWeek(phases, "2027-05-31")).toBeNull();
  });
  it("Vorbereitung von nur einer Woche ist kein Taper", () => {
    expect(seasonWeek(seasonPhasesFrom("2027-02-01", "2027-02-06", null), "2027-02-02")).toMatchObject({ taper: false });
  });
});

describe("seasonLoadFactor", () => {
  it("Taper und Entlastung 0,7, sonst keine Vorgabe", () => {
    expect(seasonLoadFactor(seasonWeek(phases, "2027-02-01"))).toBe(0.7);
    expect(seasonLoadFactor(seasonWeek(phases, "2027-02-22"))).toBe(0.7);
    expect(seasonLoadFactor(seasonWeek(phases, "2027-02-15"))).toBeNull();
    expect(seasonLoadFactor(null)).toBeNull();
  });
});
