import { describe, expect, it } from "vitest";
import { BENCHMARKS, placement } from "./benchmarks";

describe("Vergleichswerte", () => {
  it("Werte wie in den Studien (Stichprobe)", () => {
    expect(BENCHMARKS.yoyo_ir1?.map((r) => r.value)).toEqual([1810, 2030, 2190, 2420]);
    expect(BENCHMARKS.sprint10?.map((r) => r.value)).toEqual([1.94, 1.81]);
    expect(BENCHMARKS.cmj?.map((r) => r.value)).toEqual([30.9, 37, 38.2]);
  });

  it("Sprint (kleiner besser): 1,91 s schneller als Amateure, 0,1 s bis zum Profi-Mittel", () => {
    const p = placement("sprint10", 1.91, true)!;
    expect(p.reached.map((r) => r.group)).toEqual(["amateurTr"]);
    expect(p.next?.group).toBe("proTr");
    expect(p.gap).toBe(0.1);
  });

  it("Grenze: genau das Gruppenmittel zählt als erreicht", () => {
    expect(placement("sprint10", 1.81, true)!.next).toBeNull();
    expect(placement("cmj", 37, false)!.reached.map((r) => r.group)).toEqual(["amateurTr", "semiProEng"]);
  });

  it("Yo-Yo (größer besser): 2100 m über Sub-Elite, 90 m bis moderate Elite", () => {
    const p = placement("yoyo_ir1", 2100, false)!;
    expect(p.reached.map((r) => r.group)).toEqual(["moderate", "subElite"]);
    expect(p).toMatchObject({ next: { group: "moderateElite" }, gap: 90 });
  });

  it("unter allen Gruppen und Tests ohne Vergleichswerte", () => {
    expect(placement("cmj", 25, false)).toMatchObject({ reached: [], next: { group: "amateurTr" }, gap: 5.9 });
    expect(placement("squat_5rm", 100, false)).toBeNull();
  });
});
