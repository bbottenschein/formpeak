import "server-only";
import { addDays, type Absence, type AbsenceReason } from "@/core/load";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Pausen, die den Zeitraum oder die Rückkehr-Woche danach berühren. */
export async function getAbsences(supabase: Supabase, userId: string, from: string, to: string): Promise<(Absence & { id: string })[]> {
  const { data } = await supabase
    .from("absences")
    .select("id, reason, starts_on, ends_on")
    .eq("user_id", userId)
    .lte("starts_on", to)
    .or(`ends_on.is.null,ends_on.gte.${addDays(from, -8)}`)
    .order("starts_on");
  return (data ?? []).map((r) => ({ id: r.id, reason: r.reason as AbsenceReason, startsOn: r.starts_on, endsOn: r.ends_on }));
}
