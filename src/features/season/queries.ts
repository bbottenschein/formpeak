import "server-only";
import { seasonWeek, type SeasonPhase, type SeasonWeek } from "@/core/load";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Vorbereitung und Season aus `season_phases` (Pausen sind Off-Season). */
export async function getSeasonPhases(supabase: Supabase, userId: string): Promise<SeasonPhase[]> {
  const { data } = await supabase
    .from("season_phases")
    .select("kind, starts_on, ends_on")
    .eq("user_id", userId)
    .in("kind", ["preseason", "season"])
    .order("starts_on");
  return (data ?? []).map((r) => ({ kind: r.kind as SeasonPhase["kind"], startsOn: r.starts_on, endsOn: r.ends_on }));
}

/** Saisonwoche an einem Datum (null ohne Saisonplan oder außerhalb). */
export async function getSeasonWeek(supabase: Supabase, userId: string, date: string): Promise<SeasonWeek | null> {
  return seasonWeek(await getSeasonPhases(supabase, userId), date);
}
