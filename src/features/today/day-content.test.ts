import { describe, expect, it } from "vitest";
import { dayContent, type DayContentInput } from "./day-content";

const base: DayContentInput = {
  md: { daysToNext: null, daysSinceLast: null },
  light: "green",
  matchStart: null,
  hasMatchToday: false,
  hasTrainingToday: false,
  now: "08:00",
  restPhase: false,
};

describe("dayContent", () => {
  it("Matchday vor dem Anpfiff → Aktivierung, danach → Feedback", () => {
    const md = { ...base, md: { daysToNext: 0, daysSinceLast: 0 }, hasMatchToday: true, matchStart: "15:00" };
    expect(dayContent(md)).toMatchObject({ kind: "matchday_pre", routine: { key: "activation_md" } });
    expect(dayContent({ ...md, now: "14:59" }).kind).toBe("matchday_pre");
    expect(dayContent({ ...md, now: "15:00" }).kind).toBe("matchday_post");
  });

  it("Matchday ohne Uhrzeit: bis 12 Uhr vor dem Spiel", () => {
    const md = { ...base, hasMatchToday: true };
    expect(dayContent({ ...md, now: "11:59" }).kind).toBe("matchday_pre");
    expect(dayContent({ ...md, now: "12:00" }).kind).toBe("matchday_post");
  });

  it("Matchday hat Vorrang vor roter Ampel und Erholungsphase", () => {
    expect(dayContent({ ...base, hasMatchToday: true, light: "red", restPhase: true }).kind).toBe("matchday_pre");
  });

  it("MD+1 oder Ampel rot → Recovery", () => {
    expect(dayContent({ ...base, md: { daysToNext: 6, daysSinceLast: 1 } })).toMatchObject({ kind: "recovery", routine: { key: "recovery_flush" } });
    expect(dayContent({ ...base, light: "red", hasTrainingToday: true }).kind).toBe("recovery");
  });

  it("Teamtraining heute → Prävention vor dem Training", () => {
    expect(dayContent({ ...base, hasTrainingToday: true })).toMatchObject({ kind: "pre_training", routine: { key: "pre_training" } });
  });

  it("Ruhetag mit Begründung", () => {
    expect(dayContent({ ...base, md: { daysToNext: 1, daysSinceLast: 6 } })).toEqual({ kind: "rest", reason: "before_match" });
    expect(dayContent({ ...base, light: "yellow" })).toEqual({ kind: "rest", reason: "recover" });
    expect(dayContent(base)).toEqual({ kind: "rest", reason: "planned" });
    expect(dayContent({ ...base, restPhase: true, md: { daysToNext: null, daysSinceLast: 1 } })).toEqual({ kind: "rest", reason: "offseason_recover" });
  });

  it("Referenzwoche (Training Di + Do, Spiel Sa)", () => {
    // Mo = MD+2, Di = Training, Mi = MD−3, Do = Training, Fr = MD−1, Sa = MD, So = MD+1
    expect(dayContent({ ...base, md: { daysToNext: 5, daysSinceLast: 2 } }).kind).toBe("rest");
    expect(dayContent({ ...base, md: { daysToNext: 4, daysSinceLast: 3 }, hasTrainingToday: true }).kind).toBe("pre_training");
    expect(dayContent({ ...base, md: { daysToNext: 1, daysSinceLast: 6 } })).toEqual({ kind: "rest", reason: "before_match" });
    expect(dayContent({ ...base, md: { daysToNext: 0, daysSinceLast: 0 }, hasMatchToday: true, matchStart: "15:00" }).kind).toBe("matchday_pre");
    expect(dayContent({ ...base, md: { daysToNext: 6, daysSinceLast: 1 } }).kind).toBe("recovery");
  });

  it("MD+1 nach wenig Spielzeit → Ausgleich statt Recovery (nicht bei Rot, nicht vor dem nächsten Spiel)", () => {
    const md1 = { ...base, md: { daysToNext: 6, daysSinceLast: 1 }, compensation: true };
    expect(dayContent(md1)).toMatchObject({ kind: "compensation", routine: { key: "compensation" } });
    expect(dayContent({ ...md1, light: "red" }).kind).toBe("recovery");
    expect(dayContent({ ...md1, md: { daysToNext: 1, daysSinceLast: 1 } }).kind).toBe("recovery");
    expect(dayContent({ ...md1, compensation: false }).kind).toBe("recovery");
    // MD+2 ist ein normaler Tag – der Ausgleich gilt nur am Tag danach.
    expect(dayContent({ ...md1, md: { daysToNext: 5, daysSinceLast: 2 } }).kind).toBe("rest");
  });
});
