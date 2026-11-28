import { describe, expect, it } from "vitest";
import { goalsServed, loadPoints } from "./summary";

describe("goalsServed", () => {
  it("nur Ziele des Spielers, in seiner Reihenfolge", () => {
    expect(goalsServed(["sprint", "strength"], ["muscle_gain", "speed"])).toEqual(["muscle_gain", "speed"]);
    expect(goalsServed(["recovery"], ["speed"])).toEqual([]);
    expect(goalsServed(["prevention"], ["comeback"])).toEqual(["comeback"]);
    expect(goalsServed([], ["speed"])).toEqual([]);
  });
});

describe("loadPoints", () => {
  it("Anstrengung × Minuten", () => {
    expect(loadPoints(7, 50)).toBe(350);
    expect(loadPoints(null, 50)).toBeNull();
  });
});
