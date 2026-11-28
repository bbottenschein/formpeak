import "server-only";
import { addDays, type IsoDate } from "@/core/load";
import { lowerIsBetter, type TestKey } from "@/features/goals/tests";
import type { GoalType } from "@/features/goals/schema";
import { loadSessions, toCoreSession } from "@/features/sessions/data";
import { firstDataDate } from "@/features/today/metrics";
import type { createClient } from "@/lib/supabase/server";
import { valueBalance, type ValueBalance } from "./kpis";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** „Deine Bilanz“ (docs/MASSNAHMEN.md 0.2) für [from, to); `bests` kommt aus dem Rückblick. */
export async function getBalance(supabase: Supabase, userId: string, from: IsoDate, to: IsoDate, today: IsoDate, bests: number): Promise<ValueBalance> {
  const [rows, first, { data: checkins }, { data: pains }, { data: goal }] = await Promise.all([
    // 28 Tage vor dem Zeitraum für den Load-Korridor der ersten Woche.
    loadSessions(supabase, userId, addDays(from, -35), addDays(to, -1)),
    firstDataDate(supabase, userId),
    supabase.from("checkins").select("date").eq("user_id", userId).eq("kind", "morning").gte("date", from).lt("date", to),
    supabase.from("pain_entries").select("date").eq("user_id", userId).gt("intensity", 0).gte("date", from).lt("date", to),
    supabase.from("goals").select("id, type").eq("user_id", userId).eq("active", true).maybeSingle(),
  ]);
  const { data: tests } = goal
    ? await supabase.from("goal_tests").select("test_key, date, value").eq("goal_id", goal.id).eq("status", "done")
    : { data: [] as { test_key: string; date: string | null; value: number | string | null }[] };

  return valueBalance(
    {
      sessions: rows.map((r) => ({
        ...toCoreSession(r),
        suggested: r.planned_by === "ai" || r.planned_by === "rules",
        adjusted: r.adjustment != null && r.adjustment !== "raise",
        raised: r.adjustment === "raise",
      })),
      checkinDates: (checkins ?? []).map((c) => c.date),
      painDates: (pains ?? []).map((p) => p.date),
      tests: (tests ?? [])
        .filter((x) => x.date && x.value != null)
        .map((x) => ({ key: x.test_key as string, date: x.date as string, value: Number(x.value) })),
      bests,
      firstDataDate: first,
      lowerIsBetter: (key) => lowerIsBetter(key as TestKey, (goal?.type ?? "strength") as GoalType),
    },
    from,
    to,
    today,
  );
}

export interface UsageWeek {
  week_start: string;
  active_users: number;
  checkins: number;
  app_opens: number;
  trainings_started: number;
  trainings_finished: number;
  median_checkin_seconds: number | null;
  median_minutes_to_start: number | null;
  fixtures_with_feedback: number;
  fixtures_past: number;
}

/** Nutzung als Summen pro Woche – nur für den Admin, ohne Gesundheitsdaten. */
export async function getUsageSummary(supabase: Supabase, weeks = 8): Promise<UsageWeek[]> {
  const { data, error } = await supabase.rpc("admin_usage_summary", { p_weeks: weeks });
  if (error) {
    console.error("[usage] Übersicht nicht lesbar", error.message);
    return [];
  }
  return (data ?? []) as UsageWeek[];
}
