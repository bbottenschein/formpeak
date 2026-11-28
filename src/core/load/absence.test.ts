import { describe, expect, it } from "vitest";
import { absenceOn, comebackDay, comebackLimits, type Absence } from "./absence";
import { dayAllowances } from "./guardrails";
import { match, training } from "./test-helpers";

const sick: Absence = { startsOn: "2026-11-23", endsOn: "2026-11-27", reason: "sick" };

describe("Pause und Rückkehr-Woche", () => {
  it("Pause gilt von Start bis Ende einschließlich; offen bis auf Weiteres", () => {
    expect(absenceOn([sick], "2026-11-22")).toBeNull();
    expect(absenceOn([sick], "2026-11-23")).toBe(sick);
    expect(absenceOn([sick], "2026-11-27")).toBe(sick);
    expect(absenceOn([sick], "2026-11-28")).toBeNull();
    expect(absenceOn([{ ...sick, endsOn: null }], "2026-12-20")).not.toBeNull();
  });

  it("Rückkehr-Woche: Tag 1 bis 7 nach dem Ende (Grenzen)", () => {
    expect(comebackDay([sick], "2026-11-27")).toBeNull();
    expect(comebackDay([sick], "2026-11-28")).toBe(1);
    expect(comebackDay([sick], "2026-12-04")).toBe(7);
    expect(comebackDay([sick], "2026-12-05")).toBeNull();
    expect(comebackDay([{ ...sick, endsOn: null }], "2026-12-01")).toBeNull();
  });

  it("Grenzen: Tag 3 noch RPE 6 ohne Beinkraft, ab Tag 4 RPE 7", () => {
    expect(comebackLimits(1)).toEqual({ maxRpe: 6, minutesFactor: 0.7, lowerBody: false });
    expect(comebackLimits(3)).toEqual({ maxRpe: 6, minutesFactor: 0.7, lowerBody: false });
    expect(comebackLimits(4)).toEqual({ maxRpe: 7, minutesFactor: 0.7, lowerBody: true });
  });

  it("Rahmen: während der Pause nichts, danach gedrosselt (Referenzwoche)", () => {
    const a = dayAllowances({
      weekStart: "2026-11-30",
      today: "2026-11-30",
      sessions: [training("2026-12-01"), training("2026-12-03"), match("2026-12-05")],
      availableWeekdays: [1, 3],
      timeBudgetMin: 60,
      absences: [{ startsOn: "2026-11-23", endsOn: "2026-11-29", reason: "injured" }],
    });
    // Mo 30.11. = Tag 1 (MD−5): Haupteinheit erlaubt, aber höchstens RPE 6, 42 min, kein Beintraining.
    expect(a[0]).toMatchObject({ main: true, maxRpe: 6, maxMinutes: 42, lowerBody: false });
    expect(a[0].reasons).toContain("return_week");
    // Mi 02.12. = Tag 3 → noch früh; Spieltag bleibt Spieltag.
    expect(a[2]).toMatchObject({ maxRpe: 6, lowerBody: false });
    expect(a[5].reasons).toEqual(["matchday"]);
  });

  it("offene Pause: keine Einheiten", () => {
    const a = dayAllowances({
      weekStart: "2026-11-30",
      today: "2026-11-30",
      sessions: [],
      availableWeekdays: [1, 3],
      timeBudgetMin: 60,
      absences: [{ startsOn: "2026-11-28", endsOn: null, reason: "sick" }],
    });
    expect(a.every((d) => d.reasons[0] === "absence" && d.kinds.length === 0)).toBe(true);
  });
});
