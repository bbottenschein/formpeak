import { describe, expect, it } from "vitest";
import { modeSuggestion, type SuggestInput } from "./suggest";

const base: SuggestInput = { offseason: false, absent: false, fixturesLast10: 3, fixturesNext10: 3, hadFixtures: true, seasonWeek: null, seasonEnded: false };
const season = { kind: "season" as const, week: 3, totalWeeks: null, deload: false, taper: false, weeksToFirstMatch: null };
const pre = { ...season, kind: "preseason" as const };

describe("modeSuggestion", () => {
  it("normale Season-Woche → nichts", () => {
    expect(modeSuggestion(base)).toBeNull();
  });
  it("10 Tage zurück und voraus ohne Fußball → Off-Season vorschlagen", () => {
    expect(modeSuggestion({ ...base, fixturesLast10: 0, fixturesNext10: 0 })).toBe("start_offseason");
    expect(modeSuggestion({ ...base, fixturesLast10: 0, fixturesNext10: 1 })).toBeNull();
    expect(modeSuggestion({ ...base, fixturesLast10: 1, fixturesNext10: 0 })).toBeNull();
  });
  it("neue Konten ohne je einen Termin → nichts; in der Vorbereitung ohne Termine → nichts", () => {
    expect(modeSuggestion({ ...base, hadFixtures: false, fixturesLast10: 0, fixturesNext10: 0 })).toBeNull();
    expect(modeSuggestion({ ...base, fixturesLast10: 0, fixturesNext10: 0, seasonWeek: pre })).toBeNull();
  });
  it("Saisonplan vorbei → Off-Season vorschlagen", () => {
    expect(modeSuggestion({ ...base, seasonEnded: true })).toBe("start_offseason");
  });
  it("in der Off-Season: Termine oder Saisonphase → beenden vorschlagen", () => {
    const off = { ...base, offseason: true, fixturesLast10: 0, fixturesNext10: 0 };
    expect(modeSuggestion(off)).toBeNull();
    expect(modeSuggestion({ ...off, fixturesNext10: 2 })).toBe("end_offseason");
    expect(modeSuggestion({ ...off, seasonWeek: pre })).toBe("end_offseason");
  });
  it("während einer Pause nie", () => {
    expect(modeSuggestion({ ...base, absent: true, fixturesLast10: 0, fixturesNext10: 0 })).toBeNull();
  });
});
