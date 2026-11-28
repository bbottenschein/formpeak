import type { TestKey } from "./tests";

/**
 * Vergleichswerte nach Spielniveau (docs/MASSNAHMEN.md B4) – nur aus geprüften Studien,
 * Zahlen wörtlich aus den Originalarbeiten (Mittelwerte, Männer):
 *
 * - Yo-Yo IR1: Bangsbo, Iaia & Krustrup 2008, Sports Med 38(1):37–51, Abschnitt 3.
 * - 10-/20-m-Sprint und Sprunghöhe (CMJ): Deliceoğlu et al. 2026, Sports 14(11):521, Tabelle 1
 *   (Türkei; Lichtschranke, Start 0,5 m hinter dem ersten Tor; CMJ per Flugzeit, Hände an der Hüfte).
 * - Sprunghöhe Semiprofis: Ripley et al. 2025, PLoS One 20(5):e0324436, Tabelle 1
 *   (England, 7. Liga; Kraftmessplatte, Hände an der Hüfte).
 *
 * Es sind Gruppenmittel, keine Normen oder Ziele; Messverfahren unterscheiden sich.
 */
export type BenchmarkSource = "bangsbo2008" | "deliceoglu2026" | "ripley2025";

export interface BenchmarkRow {
  /** Schlüssel für den Gruppennamen in messages (`benchmarks.groups.*`). */
  group: string;
  value: number;
  source: BenchmarkSource;
}

export const BENCHMARKS: Partial<Record<TestKey, BenchmarkRow[]>> = {
  yoyo_ir1: [
    { group: "moderate", value: 1810, source: "bangsbo2008" },
    { group: "subElite", value: 2030, source: "bangsbo2008" },
    { group: "moderateElite", value: 2190, source: "bangsbo2008" },
    { group: "topElite", value: 2420, source: "bangsbo2008" },
  ],
  sprint10: [
    { group: "amateurTr", value: 1.94, source: "deliceoglu2026" },
    { group: "proTr", value: 1.81, source: "deliceoglu2026" },
  ],
  sprint20: [
    { group: "amateurTr", value: 3.25, source: "deliceoglu2026" },
    { group: "proTr", value: 3.03, source: "deliceoglu2026" },
  ],
  cmj: [
    { group: "amateurTr", value: 30.9, source: "deliceoglu2026" },
    { group: "semiProEng", value: 37, source: "ripley2025" },
    { group: "proTr", value: 38.2, source: "deliceoglu2026" },
  ],
};

export interface Placement {
  /** Gruppen, deren Mittel der Wert erreicht oder übertrifft (in Reihenfolge der Leistung). */
  reached: BenchmarkRow[];
  /** Nächste Gruppe darüber (null = über allen). */
  next: BenchmarkRow | null;
  /** Abstand zur nächsten Gruppe (positiv, in Testeinheiten). */
  gap: number | null;
}

/** Wo ein Wert zwischen den Gruppenmitteln liegt; Reihenfolge von schwächer nach stärker. */
export function placement(key: TestKey, value: number, lowerIsBetter: boolean): Placement | null {
  const rows = BENCHMARKS[key];
  if (!rows?.length) return null;
  const sorted = [...rows].sort((a, b) => (lowerIsBetter ? b.value - a.value : a.value - b.value));
  const ok = (r: BenchmarkRow) => (lowerIsBetter ? value <= r.value : value >= r.value);
  const reached = sorted.filter(ok);
  const next = sorted.find((r) => !ok(r)) ?? null;
  return { reached, next, gap: next ? Math.round(Math.abs(next.value - value) * 100) / 100 : null };
}
