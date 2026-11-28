import { describe, expect, it } from "vitest";
import { corridorHint, loadZone, projectedAcwr, weekCorridor } from "./corridor";
import { addDays } from "./dates";
import { match, session, training } from "./test-helpers";

describe("loadZone", () => {
  it("Grenzwerte 0,8 / 1,3 / 1,5", () => {
    expect(loadZone(null)).toBeNull();
    expect(loadZone(0.79)).toBe("below");
    expect(loadZone(0.8)).toBe("in");
    expect(loadZone(1.3)).toBe("in");
    expect(loadZone(1.31)).toBe("above");
    expect(loadZone(1.5)).toBe("above");
    expect(loadZone(1.51)).toBe("spike");
  });
});

/** Vier gleichmäßige Wochen Di + Do Training, Sa Spiel – ab dem Montag `from`. */
function regularWeeks(from: string, weeks: number) {
  const out = [];
  for (let w = 0; w < weeks; w++) {
    const mon = addDays(from, w * 7);
    out.push(training(addDays(mon, 1)), training(addDays(mon, 3)), match(addDays(mon, 5)));
  }
  return out;
}

describe("projectedAcwr", () => {
  const first = "2026-11-02";
  const monday = "2026-11-30";

  it("Referenzwoche (Di + Do Training, Sa Spiel) mit gleicher Woche geplant → 1,0", () => {
    const sessions = regularWeeks(first, 5);
    // Heute ist Montag: Die Woche ist noch geplant und zählt mit ihrer geplanten Last.
    expect(projectedAcwr(sessions, addDays(monday, 6), monday, first)).toBe(1);
  });

  it("zusätzliche geplante Einheit hebt die Prognose", () => {
    const sessions = [...regularWeeks(first, 5), session({ date: "2026-12-02", status: "planned", rpe: null, targetRpe: 8, durationMin: 60 })];
    expect(projectedAcwr(sessions, addDays(monday, 6), monday, first)!).toBeGreaterThan(1.2);
  });

  it("ohne Kalibrierung null", () => {
    expect(projectedAcwr(regularWeeks(monday, 1), addDays(monday, 6), monday, monday)).toBeNull();
  });

  it("abgesagte Einheiten zählen nicht", () => {
    const sessions = [...regularWeeks(first, 4), training("2026-12-01", { status: "cancelled" })];
    // Nur die Wochen davor: akute Woche leer → 0
    expect(projectedAcwr(sessions, addDays(monday, 6), monday, first)).toBe(0);
  });
});

describe("weekCorridor + corridorHint", () => {
  const first = "2026-11-02";
  const monday = "2026-11-30";

  it("im Korridor → kein Hinweis", () => {
    const c = weekCorridor(monday, regularWeeks(first, 5), monday, first);
    expect(c.zone).toBe("in");
    expect(corridorHint(c)).toBeNull();
  });

  it("darüber und noch änderbar → bremsen", () => {
    const extra = [1, 2, 4].map((d) => session({ date: addDays(monday, d), status: "planned", rpe: null, targetRpe: 8, durationMin: 75 }));
    const c = weekCorridor(monday, [...regularWeeks(first, 5), ...extra], monday, first);
    expect(c.zone === "above" || c.zone === "spike").toBe(true);
    expect(corridorHint(c)).toBe("week_above");
  });

  it("darunter → Luft für Reize, außer in der Erholungsphase", () => {
    const sessions = [...regularWeeks(first, 4), match("2026-12-05")];
    const c = weekCorridor(monday, sessions, monday, first);
    expect(c.zone).toBe("below");
    expect(c.freeDays).toBe(5);
    expect(corridorHint(c)).toBe("week_below");
    expect(corridorHint(c, true)).toBeNull();
  });

  it("darüber, aber nach heute keine Zusatzeinheit mehr (z. B. Matchday Samstag) → kein Hinweis", () => {
    const extra = [1, 2, 4].map((d) => session({ date: addDays(monday, d), rpe: 8, durationMin: 75 }));
    const saturday = addDays(monday, 5);
    const c = weekCorridor(monday, [...regularWeeks(first, 5), ...extra], saturday, first);
    expect(c.zone === "above" || c.zone === "spike").toBe(true);
    expect(c.adjustable).toBe(false);
    expect(corridorHint(c)).toBeNull();
  });

  it("darunter am Sonntag: kein freier Tag mehr → kein Hinweis", () => {
    const sessions = [...regularWeeks(first, 4), match("2026-12-05")];
    const c = weekCorridor(monday, sessions, addDays(monday, 6), first);
    expect(c.freeDays).toBe(0);
    expect(corridorHint(c)).toBeNull();
  });

  it("kommende Woche: alle freien Tage zählen", () => {
    const c = weekCorridor(addDays(monday, 7), regularWeeks(first, 6), monday, first);
    expect(c.freeDays).toBe(4);
  });
});
