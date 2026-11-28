import { describe, expect, it } from "vitest";
import { addDays } from "@/core/load";
import { brakes, checkinRate, completedWeeks, feedbackRate, painDays, testChanges, valueBalance, weekKpis, type KpiSession } from "./kpis";

let n = 0;
const s = (date: string, extra: Partial<KpiSession> = {}): KpiSession => ({
  id: `k${++n}`,
  date,
  type: "gym",
  status: "done",
  durationMin: 60,
  rpe: 6,
  defaultRpe: 6,
  isFixture: false,
  suggested: true,
  adjusted: false,
  ...extra,
});
const training = (date: string, extra: Partial<KpiSession> = {}) =>
  s(date, { type: "training", isFixture: true, suggested: false, durationMin: 90, rpe: null, defaultRpe: 6, status: "planned", ...extra });
const match = (date: string, extra: Partial<KpiSession> = {}) =>
  s(date, { type: "match", isFixture: true, suggested: false, durationMin: 90, rpe: null, defaultRpe: 8, status: "planned", ...extra });

/** Referenzwoche: Training Di + Do, Spiel Sa, dazu Gym Mo + Mi (Vorschläge). */
function week(monday: string, gymDone = true) {
  return [
    s(monday, { status: gymDone ? "done" : "planned" }),
    training(addDays(monday, 1)),
    s(addDays(monday, 2), { status: gymDone ? "done" : "planned" }),
    training(addDays(monday, 3)),
    match(addDays(monday, 5)),
  ];
}

describe("completedWeeks", () => {
  it("nur Wochen, deren Sonntag im Zeitraum und vor heute liegt", () => {
    expect(completedWeeks("2026-11-01", "2026-12-01", "2026-11-28")).toEqual(["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16"]);
    expect(completedWeeks("2026-11-01", "2026-12-01", "2026-12-01")).toEqual(["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"]);
  });
});

describe("weekKpis – Hauptkennzahl", () => {
  const first = "2026-10-05";
  const mondays = ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02"];
  const today = "2026-11-28";

  it("gleichmäßige Wochen mit erledigtem Plan → im Korridor und Hauptkennzahl erfüllt", () => {
    const sessions = mondays.flatMap((m) => week(m));
    const [last] = weekKpis(["2026-11-02"], sessions, today, first);
    expect(last).toMatchObject({ zone: "in", completion: 100, northStar: true });
  });

  it("im Korridor, aber unter 80 % erledigt → keine Hauptkennzahl", () => {
    const sessions = [...mondays.slice(0, 4).flatMap((m) => week(m)), ...week("2026-11-02", false)];
    const [last] = weekKpis(["2026-11-02"], sessions, today, first);
    expect(last.completion).toBe(0);
    expect(last.northStar).toBe(false);
  });

  it("ohne Kalibrierung keine Zone", () => {
    const [w] = weekKpis(["2026-11-02"], week("2026-11-02"), today, "2026-11-02");
    expect(w.zone).toBeNull();
    expect(w.northStar).toBe(false);
  });
});

describe("feedbackRate", () => {
  it("Anteil vergangener Termine mit RPE", () => {
    const sessions = [training("2026-11-03", { status: "done", rpe: 6 }), training("2026-11-05"), match("2026-11-07", { status: "done", rpe: 8 }), training("2026-11-30")];
    expect(feedbackRate(sessions, "2026-11-01", "2026-12-01", "2026-11-28")).toBe(67);
    expect(feedbackRate([], "2026-11-01", "2026-12-01", "2026-11-28")).toBeNull();
  });
});

describe("checkinRate", () => {
  it("heute zählt erst mit Check-in", () => {
    expect(checkinRate(["2026-11-26", "2026-11-27"], "2026-11-25", "2026-12-01", "2026-11-28")).toBe(67);
    expect(checkinRate(["2026-11-26", "2026-11-27", "2026-11-28"], "2026-11-25", "2026-12-01", "2026-11-28")).toBe(75);
  });
});

describe("brakes und painDays", () => {
  it("zählen im Zeitraum", () => {
    expect(brakes([s("2026-11-03", { adjusted: true }), s("2026-11-04"), s("2026-12-02", { adjusted: true })], "2026-11-01", "2026-12-01")).toBe(1);
    expect(painDays(["2026-11-03", "2026-11-03", "2026-11-05", "2026-10-30"], "2026-11-01", "2026-12-01")).toBe(2);
  });
});

describe("testChanges", () => {
  it("Richtung beachten: Sprint (kleiner besser) und Kraft (größer besser)", () => {
    const lower = (k: string) => k === "sprint10";
    const res = testChanges(
      [
        { key: "sprint10", date: "2026-10-01", value: 2 },
        { key: "sprint10", date: "2026-11-05", value: 1.9 },
        { key: "squat_5rm", date: "2026-10-01", value: 100 },
        { key: "squat_5rm", date: "2026-11-05", value: 110 },
        { key: "cmj", date: "2026-10-01", value: 40 },
      ],
      lower,
    );
    expect(res).toEqual([
      { key: "sprint10", first: 2, latest: 1.9, pct: 5 },
      { key: "squat_5rm", first: 100, latest: 110, pct: 10 },
    ]);
  });
});

describe("valueBalance", () => {
  it("fasst einen Monat zusammen", () => {
    const first = "2026-10-05";
    const sessions = ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"].flatMap((m) => week(m));
    sessions.push(s("2026-11-11", { adjusted: true, status: "cancelled" }));
    const b = valueBalance(
      {
        sessions,
        checkinDates: ["2026-11-02", "2026-11-03"],
        painDates: ["2026-11-04"],
        tests: [],
        bests: 2,
        firstDataDate: first,
        lowerIsBetter: () => false,
      },
      "2026-11-01",
      "2026-12-01",
      "2026-12-01",
    );
    expect(b).toMatchObject({ weeks: 5, weeksInCorridor: 5, northStarWeeks: 5, brakes: 1, painDays: 1, bests: 2, completion: 100 });
    expect(b.done).toBe(8);
  });
});

describe("valueBalance – Steuern nach oben und Sprint-Dosis", () => {
  it("zählt Erhöhungen getrennt von Bremsungen und Wochen mit Sprint-Dosis", () => {
    const first = "2026-10-05";
    const mondays = ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09"];
    const sessions = mondays.flatMap((m) => week(m));
    // Woche ab 09.11.: zusätzlicher Sprintblock → Spiel + Sprint = 2
    sessions.push(s("2026-11-10", { type: "run_intervals", focus: ["sprint"], durationMin: 12 }));
    sessions.push(s("2026-11-04", { raised: true }));
    const b = valueBalance(
      { sessions, checkinDates: [], painDates: [], tests: [], bests: 0, firstDataDate: first, lowerIsBetter: () => false },
      "2026-11-01",
      "2026-11-16",
      "2026-11-16",
    );
    expect(b).toMatchObject({ raises: 1, brakes: 0, sprintWeeks: 1, completedWeeks: 3 });
  });
});
