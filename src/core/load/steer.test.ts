import { describe, expect, it } from "vitest";
import { increasePrescription, raiseToday, type RaiseInput, type TodayUnit } from "./daily-adjust";
import type { DayAllowance } from "./guardrails";
import { releaseToday } from "./release";
import { sprintDose } from "./sprint-dose";
import { match, session, training } from "./test-helpers";

const free: DayAllowance = {
  date: "2026-11-30",
  main: true,
  kinds: ["gym", "run_intervals", "mobility", "recovery"],
  maxMinutes: 60,
  maxRpe: 9,
  lowerBody: true,
  reasons: [],
};
const gym: TodayUnit = { id: "g", date: "2026-11-30", kind: "gym", durationMin: 45, targetRpe: 7, lowerBody: true };
const mob: TodayUnit = { id: "m", date: "2026-11-30", kind: "mobility", durationMin: 15, targetRpe: 2, lowerBody: false };
const ok: RaiseInput = { light: "green", readiness: 85, hasPain: false, restPhase: false, projectedAcwr: 0.7, projectedWith: () => 0.78 };

describe("raiseToday – Steuern nach oben", () => {
  it("grün, Readiness ≥ 80, Woche unter dem Korridor → Dauer +15 %, RPE +1, ein Satz mehr", () => {
    expect(raiseToday([mob, gym], free, ok)).toEqual({
      id: "g",
      change: { action: "raise", durationMin: 50, targetRpe: 8, setFactor: 1.25 },
      spare: false,
      reason: "raise",
    });
  });

  it("Grenzwerte: Readiness genau 80 ja, 79 nein; ACWR genau 0,8 nein", () => {
    expect(raiseToday([gym], free, { ...ok, readiness: 80 })).not.toBeNull();
    expect(raiseToday([gym], free, { ...ok, readiness: 79 })).toBeNull();
    expect(raiseToday([gym], free, { ...ok, projectedAcwr: 0.8 })).toBeNull();
    expect(raiseToday([gym], free, { ...ok, projectedAcwr: 0.79 })).not.toBeNull();
  });

  it("nicht bei gelber Ampel, Schmerz, Erholungsphase, ohne Check-in oder ohne Kalibrierung", () => {
    expect(raiseToday([gym], free, { ...ok, light: "yellow" })).toBeNull();
    expect(raiseToday([gym], free, { ...ok, hasPain: true })).toBeNull();
    expect(raiseToday([gym], free, { ...ok, restPhase: true })).toBeNull();
    expect(raiseToday([gym], free, { ...ok, readiness: null })).toBeNull();
    expect(raiseToday([gym], free, { ...ok, projectedAcwr: null })).toBeNull();
  });

  it("nie über den Tagesrahmen (Minuten, RPE, Haupteinheit, Unterkörper)", () => {
    expect(raiseToday([gym], { ...free, maxMinutes: 45, maxRpe: 7 }, ok)).toBeNull();
    expect(raiseToday([gym], { ...free, maxMinutes: 48 }, ok)?.change).toMatchObject({ durationMin: 48, targetRpe: 8 });
    expect(raiseToday([gym], { ...free, main: false }, ok)).toBeNull();
    expect(raiseToday([gym], { ...free, lowerBody: false }, ok)).toBeNull();
  });

  it("höchstens RPE 8", () => {
    expect(raiseToday([{ ...gym, targetRpe: 8 }], free, ok)?.change).toMatchObject({ targetRpe: 8, durationMin: 50 });
  });

  it("leichte Einheiten werden nicht erhöht", () => {
    expect(raiseToday([mob], free, ok)).toBeNull();
  });

  it("nicht, wenn die Woche danach über dem Korridor endet (> 1,3)", () => {
    expect(raiseToday([gym], free, { ...ok, projectedWith: () => 1.31 })).toBeNull();
    expect(raiseToday([gym], free, { ...ok, projectedWith: () => 1.3 })).not.toBeNull();
  });

  it("die Zusatzlast wird korrekt übergeben (50 × 8 − 45 × 7 = 85)", () => {
    let extra = 0;
    raiseToday([gym], free, { ...ok, projectedWith: (x) => ((extra = x), 0.75) });
    expect(extra).toBe(85);
  });
});

describe("increasePrescription", () => {
  it("ein Satz mehr, höchstens +1", () => {
    expect(increasePrescription("3 × 5, 60 kg", 1.25)).toBe("4 × 5, 60 kg");
    expect(increasePrescription("4x8", 1.25)).toBe("5x8");
    expect(increasePrescription("8 × 5", 1.5)).toBe("9 × 5");
    expect(increasePrescription("2 × 10", 1.25)).toBe("3 × 10");
    expect(increasePrescription("30 s halten", 1.25)).toBe("30 s halten");
    expect(increasePrescription("3 × 5", 1)).toBe("3 × 5");
  });
});

describe("sprintDose", () => {
  const monday = "2026-11-23";

  it("Referenzwoche: Spiel Sa zählt als Sprint, Training nicht", () => {
    const sessions = [training("2026-11-24"), training("2026-11-26"), match("2026-11-28")];
    expect(sprintDose(monday, sessions, "2026-11-29")).toEqual({ count: 1, planned: 0, target: 2, missing: 1 });
    expect(sprintDose(monday, sessions, "2026-11-25")).toEqual({ count: 0, planned: 1, target: 2, missing: 1 });
  });

  it("Spiel unter 45 Minuten zählt nicht, ab 45 schon", () => {
    expect(sprintDose(monday, [match("2026-11-28", { status: "done", matchMinutes: 44 })], "2026-11-29").count).toBe(0);
    expect(sprintDose(monday, [match("2026-11-28", { status: "done", matchMinutes: 45 })], "2026-11-29").count).toBe(1);
  });

  it("Einheiten mit Inhalt Sprint: erledigt zählt, geplant ab heute ist geplant, verpasst zählt nicht", () => {
    const sessions = [
      session({ date: "2026-11-23", type: "run_intervals", focus: ["sprint"] }),
      session({ date: "2026-11-24", type: "run_intervals", status: "planned", focus: ["sprint"] }),
      session({ date: "2026-11-27", type: "gym", status: "planned", focus: ["sprint"] }),
      session({ date: "2026-11-25", type: "gym", focus: ["strength"] }),
      session({ date: "2026-11-30", type: "run_intervals", focus: ["sprint"] }),
    ];
    expect(sprintDose(monday, sessions, "2026-11-26")).toEqual({ count: 1, planned: 1, target: 2, missing: 0 });
  });

  it("abgesagte zählen nicht", () => {
    expect(sprintDose(monday, [match("2026-11-28", { status: "cancelled" })], "2026-11-29").count).toBe(0);
  });
});

describe("releaseToday", () => {
  it("ohne Check-in offen", () => expect(releaseToday("grey", false, [])).toBe("open"));
  it("rot → Recovery", () => {
    expect(releaseToday("red", true, [])).toBe("recovery");
    expect(releaseToday("green", true, ["light_red"])).toBe("recovery");
  });
  it("gelb, Schmerz oder Regel → angepasst", () => {
    expect(releaseToday("yellow", true, [])).toBe("adjusted");
    expect(releaseToday("green", true, ["pain"])).toBe("adjusted");
  });
  it("grün mit Erhöhung → voll +, sonst voll", () => {
    expect(releaseToday("green", true, ["raise"])).toBe("full_plus");
    expect(releaseToday("green", true, [])).toBe("full");
  });
});
