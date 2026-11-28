import "server-only";
import { addDays } from "@/core/load";
import { createClient } from "@/lib/supabase/server";
import { EMPTY_MORNING, type MorningCheckinInput } from "./schema";

export interface MorningFormData {
  values: MorningCheckinInput;
  /** true = heute existiert schon ein Check-in (Bearbeiten). */
  existing: boolean;
  /** Hat in den letzten 60 Tagen den Ruhepuls gemessen (ohne HRV fragt der Check-in ohnehin danach). */
  measuresPulse: boolean;
  /** Heute per Kurzbefehl aus Apple Health übernommen (docs/MASSNAHMEN.md S5). */
  fromHealth: { restingHr: number | null; sleepHours: number | null; hrv: number | null };
}

/** Heutige Werte aus Apple Health (Kurzbefehl), falls vorhanden. */
async function healthToday(userId: string, today: string): Promise<MorningFormData["fromHealth"]> {
  const supabase = await createClient();
  const { data } = await supabase.from("health_samples").select("kind, value").eq("user_id", userId).eq("date", today);
  const get = (k: string) => {
    const row = data?.find((r) => r.kind === k);
    return row ? Number(row.value) : null;
  };
  const sleep = get("sleep_hours");
  return {
    restingHr: get("resting_hr"),
    hrv: get("hrv_ms"),
    // Der Schieberegler kennt 3–12 h in halben Stunden.
    sleepHours: sleep == null ? null : Math.min(12, Math.max(3, Math.round(sleep * 2) / 2)),
  };
}

/**
 * Vorbelegung des Morgen-Check-ins: heutiger Check-in (Bearbeiten), sonst der letzte
 * Check-in (Werte vom Vortag, aber ohne Ruhepuls und mit dessen Schmerzstellen).
 */
export async function getMorningFormData(userId: string, today: string): Promise<MorningFormData> {
  const supabase = await createClient();
  const { count: pulses } = await supabase
    .from("checkins")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", "morning")
    .gte("date", addDays(today, -60))
    .not("resting_hr", "is", null);
  const fromHealth = await healthToday(userId, today);
  const measuresPulse = (pulses ?? 0) > 0;
  const { data: latest } = await supabase
    .from("checkins")
    .select("id, date, sleep_hours, sleep_quality, energy, soreness, stress, resting_hr")
    .eq("user_id", userId)
    .eq("kind", "morning")
    .lte("date", today)
    .gte("date", addDays(today, -14))
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!latest)
    return {
      existing: false,
      measuresPulse,
      fromHealth,
      values: { ...EMPTY_MORNING, sleepHours: fromHealth.sleepHours ?? EMPTY_MORNING.sleepHours, restingHr: fromHealth.restingHr },
    };

  const existing = latest.date === today;
  const { data: pains } = await supabase
    .from("pain_entries")
    .select("region, side, intensity, kind, swollen")
    .eq("checkin_id", latest.id);

  return {
    existing,
    measuresPulse,
    fromHealth,
    values: {
      sleepHours: existing ? Number(latest.sleep_hours) : (fromHealth.sleepHours ?? Number(latest.sleep_hours)),
      sleepQuality: latest.sleep_quality,
      energy: latest.energy,
      soreness: latest.soreness,
      stress: latest.stress,
      // Der Puls wird jeden Tag neu gemessen – nur beim Bearbeiten vorbelegen.
      restingHr: existing ? (latest.resting_hr ?? fromHealth.restingHr) : fromHealth.restingHr,
      pains: (pains ?? []).filter((p) => p.intensity > 0) as MorningCheckinInput["pains"],
    },
  };
}

/** Welche Check-ins es heute schon gibt. */
export async function getCheckinStatus(userId: string, today: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("checkins").select("kind").eq("user_id", userId).eq("date", today).eq("kind", "morning");
  return { morning: (data ?? []).length > 0 };
}
