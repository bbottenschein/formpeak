import { describe, expect, it } from "vitest";
import { healthPayloadSchema, normalizeSleep, toSamples } from "./schema";

describe("Apple-Health-Werte", () => {
  it("Zahlen als Text mit Komma und Einheit", () => {
    const p = healthPayloadSchema.parse({ restingHr: "52 bpm", weightKg: "78,4", sleepHours: 7.3 });
    expect(p).toMatchObject({ restingHr: 52, weightKg: 78.4, sleepHours: 7.3 });
  });

  it("Grenzen und leere Felder", () => {
    expect(healthPayloadSchema.safeParse({ restingHr: 24 }).success).toBe(false);
    expect(healthPayloadSchema.safeParse({ restingHr: 25 }).success).toBe(true);
    expect(healthPayloadSchema.safeParse({ weightKg: 251 }).success).toBe(false);
    expect(healthPayloadSchema.parse({ restingHr: "", weightKg: null })).toEqual({});
    expect(healthPayloadSchema.safeParse({ date: "28.11.2026" }).success).toBe(false);
  });

  it("Zeilen: Puls ganzzahlig, Schlaf halbe Stunden, Gewicht eine Stelle", () => {
    expect(toSamples({ restingHr: 52.4, sleepHours: 7.3, weightKg: 78.44, hrvMs: 61.7 })).toEqual([
      { kind: "resting_hr", value: 52 },
      { kind: "sleep_hours", value: 7.5 },
      { kind: "weight_kg", value: 78.4 },
      { kind: "hrv_ms", value: 62 },
    ]);
  });

  it("Schlaf in Minuten oder Sekunden wird zu Stunden", () => {
    expect(normalizeSleep(450)).toBe(7.5);
    expect(normalizeSleep(27000)).toBe(7.5);
    expect(normalizeSleep(7.5)).toBe(7.5);
  });
});
