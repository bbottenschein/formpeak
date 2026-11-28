/**
 * Liest aus einer Vorgabe wie „4 × 5, 60 kg“, „3 × 8 je Seite“ oder „60 s je Seite“ die Zahl der
 * Sätze, Wiederholungen und eine Zeit für den Timer. Unbekanntes Format → null.
 */
export interface ParsedPrescription {
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  /** Dauer für den Timer in Sekunden (pro Satz bzw. gesamt). */
  seconds: number | null;
}

export function parsePrescription(text: string): ParsedPrescription {
  const setsMatch = text.match(/^\s*(\d+)\s*[×x]\s*(\d+)(?!\d)(?!\s*(?:m\b|s\b|sek|min))/i);
  const onlySets = text.match(/^\s*(\d+)\s*[×x]/i);
  const time = text.match(/(\d+(?:[.,]\d+)?)\s*(s|sek|sec|min)\b/i);
  const weight = text.match(/(\d+(?:[.,]\d+)?)\s*kg\b/i);
  const num = (s: string) => Number(s.replace(",", "."));
  return {
    sets: setsMatch ? Number(setsMatch[1]) : onlySets ? Number(onlySets[1]) : null,
    reps: setsMatch ? Number(setsMatch[2]) : null,
    weightKg: weight ? num(weight[1]) : null,
    seconds: time ? Math.round(num(time[1]) * (time[2].toLowerCase() === "min" ? 60 : 1)) : null,
  };
}

/** Sekunden als m:ss. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Was pro Satz eingetragen wird. */
export const MEASURES = ["weight_reps", "reps", "time", "check"] as const;
export type Measure = (typeof MEASURES)[number];

/**
 * Eingabeart aus Vorgabe und Bibliothek ableiten (für Übungen ohne gespeicherte Art):
 * Zeitvorgabe ohne Wiederholungen → Zeit, Strecke → abhaken, Körpergewicht → nur Wiederholungen,
 * sonstige Gym-Übung → Gewicht × Wiederholungen.
 */
export function inferMeasure(prescription: string, libraryEquipment: string | null): Measure {
  const p = parsePrescription(prescription);
  if (p.seconds != null && p.reps == null) return "time";
  if (/\d\s*m\b/i.test(prescription)) return "check";
  if (libraryEquipment) return libraryEquipment === "bodyweight" ? "reps" : "weight_reps";
  if (p.reps != null) return "reps";
  return "check";
}

/**
 * Run-Modus (docs/MASSNAHMEN.md 2.4): Sprints („6 × 10 m“) und Intervalle („4 × 4 min“) Lauf für
 * Lauf mit Pause. Sprintpause: 1 min je 10 m (mindestens 1, höchstens 3 min) – volle Erholung.
 * Intervallpause: ab 2 min Belastung 3 min, sonst so lang wie die Belastung.
 */
export interface RunPlan {
  kind: "sprint" | "interval";
  reps: number;
  /** Belastung je Wiederholung (nur Intervalle). */
  workSeconds: number | null;
  restSeconds: number;
}

export function runPlan(text: string): RunPlan | null {
  const sprint = text.match(/^\s*(\d+)\s*[×x]\s*(\d+)\s*m\b/i);
  if (sprint) {
    const meters = Number(sprint[2]);
    return { kind: "sprint", reps: Number(sprint[1]), workSeconds: null, restSeconds: Math.min(180, Math.max(60, Math.ceil(meters / 10) * 60)) };
  }
  const interval = text.match(/^\s*(\d+)\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*(min|s|sek)\b/i);
  if (interval) {
    const work = Math.round(Number(interval[2].replace(",", ".")) * (interval[3].toLowerCase() === "min" ? 60 : 1));
    return { kind: "interval", reps: Number(interval[1]), workSeconds: work, restSeconds: work >= 120 ? 180 : work };
  }
  return null;
}
