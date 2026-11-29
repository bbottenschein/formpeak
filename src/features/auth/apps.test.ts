import { describe, expect, it } from "vitest";
import { appsOf, deletionPlan, withFormPeak } from "./apps";

describe("appsOf", () => {
  it("liest nur Text-Einträge", () => {
    expect(appsOf({ apps: ["ninaai", 3, "formpeak"] })).toEqual(["ninaai", "formpeak"]);
  });
  it("ohne apps oder kaputte Form: leer", () => {
    expect(appsOf(undefined)).toEqual([]);
    expect(appsOf({})).toEqual([]);
    expect(appsOf({ apps: "formpeak" })).toEqual([]);
  });
});

describe("withFormPeak", () => {
  it("ergänzt FormPeak und behält andere Apps", () => {
    expect(withFormPeak({ apps: ["ninaai"], role: "admin" })).toEqual({
      apps: ["ninaai", "formpeak"],
      formpeak_role: "user",
    });
  });
  it("doppelt nichts und setzt die Admin-Rolle", () => {
    expect(withFormPeak({ apps: ["formpeak"] }, true)).toEqual({
      apps: ["formpeak"],
      formpeak_role: "admin",
    });
  });
});

describe("deletionPlan", () => {
  it("nur FormPeak: Konto ganz löschen", () => {
    expect(deletionPlan({ apps: ["formpeak"] })).toEqual({ kind: "delete-user" });
    expect(deletionPlan({})).toEqual({ kind: "delete-user" });
  });
  it("auch NinAI: Konto bleibt, FormPeak wird entfernt", () => {
    expect(deletionPlan({ apps: ["ninaai", "formpeak"], role: "admin" })).toEqual({
      kind: "leave-app",
      appMetadata: { apps: ["ninaai"], formpeak_role: null },
    });
  });
});
