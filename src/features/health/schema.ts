import { z } from "zod";

/**
 * Was der iPhone-Kurzbefehl schickt (docs/MASSNAHMEN.md S5). Zahlen dürfen als Text kommen
 * (Kurzbefehle formatiert je nach Region mit Komma). Unbekannte Felder werden ignoriert.
 */
const num = (min: number, max: number) =>
  z.preprocess((v) => {
    if (v == null || v === "") return undefined;
    if (typeof v === "number") return v;
    const n = Number(String(v).trim().replace(",", ".").replace(/[^\d.]/g, ""));
    return Number.isFinite(n) ? n : NaN;
  }, z.number().min(min).max(max).optional());

export const healthPayloadSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  restingHr: num(25, 140),
  sleepHours: num(0, 16),
  weightKg: num(30, 250),
  hrvMs: num(5, 300),
});
export type HealthPayload = z.infer<typeof healthPayloadSchema>;

export type HealthKind = "resting_hr" | "sleep_hours" | "weight_kg" | "hrv_ms";

/** Werte als Zeilen für `health_samples` (gerundet: Puls ganzzahlig, Schlaf auf halbe Stunden). */
export function toSamples(p: HealthPayload): { kind: HealthKind; value: number }[] {
  const out: { kind: HealthKind; value: number }[] = [];
  if (p.restingHr != null) out.push({ kind: "resting_hr", value: Math.round(p.restingHr) });
  if (p.sleepHours != null) out.push({ kind: "sleep_hours", value: Math.round(p.sleepHours * 2) / 2 });
  if (p.weightKg != null) out.push({ kind: "weight_kg", value: Math.round(p.weightKg * 10) / 10 });
  if (p.hrvMs != null) out.push({ kind: "hrv_ms", value: Math.round(p.hrvMs) });
  return out;
}

/** Schlaf aus Apple Health kommt oft in Minuten oder Sekunden – auf Stunden umrechnen. */
export function normalizeSleep(value: number | undefined): number | undefined {
  if (value == null) return undefined;
  if (value > 16 * 60) return value / 3600;
  if (value > 16) return value / 60;
  return value;
}
