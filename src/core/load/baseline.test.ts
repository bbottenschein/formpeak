import { describe, expect, it } from "vitest";
import { computeAcwr } from "./acwr";
import { baselineActive, baselineSessions, baselineWeeklyLoad } from "./baseline";
import { projectedAcwr } from "./corridor";
import { dailyLoads } from "./session-load";
import { training } from "./test-helpers";

describe("Startwert (Kaltstart)", () => {
  it("Wochenlast: Einheiten × 75 min × RPE", () => {
    expect(baselineWeeklyLoad(3, 6)).toBe(1350);
    expect(baselineWeeklyLoad(0, 8)).toBe(0);
  });

  it("28 gleichmäßige Tage bis einschließlich `until`", () => {
    const s = baselineSessions(1400, "2026-11-30");
    expect(s).toHaveLength(28);
    expect(s[0].date).toBe("2026-11-03");
    expect(s[27].date).toBe("2026-11-30");
    expect(s.every((x) => x.durationMin * (x.rpe ?? 0) === 200)).toBe(true);
    expect(baselineSessions(0, "2026-11-30")).toEqual([]);
  });

  it("Korridor ab Tag 1: gleiche Belastung wie geschätzt → ACWR 1,0", () => {
    const first = "2026-11-03";
    const base = baselineSessions(1260, "2026-11-30"); // 180 pro Tag
    // Erste echte Woche: 2 × 90 min RPE 7 = 1260
    const week = [training("2026-12-01", { status: "done", rpe: 7 }), training("2026-12-03", { status: "done", rpe: 7 })];
    const acwr = computeAcwr(dailyLoads([...base, ...week], "2026-12-08"), "2026-12-07", first);
    expect(acwr.calibrationDaysLeft).toBe(0);
    expect(acwr.ratio).toBe(1);
    expect(projectedAcwr([...base, ...week], "2026-12-07", "2026-12-08", first)).toBe(1);
  });

  it("aktiv, solange die Schätzung im 28-Tage-Fenster liegt", () => {
    expect(baselineActive("2026-11-30", "2026-12-27")).toBe(true);
    expect(baselineActive("2026-11-30", "2026-12-28")).toBe(false);
    expect(baselineActive(null, "2026-12-01")).toBe(false);
  });
});
