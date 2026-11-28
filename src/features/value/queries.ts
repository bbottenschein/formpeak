import "server-only";
import { addDays, computeReadiness, loadZone, projectedAcwr, type IsoDate } from "@/core/load";
import { lowerIsBetter, type TestKey } from "@/features/goals/tests";
import type { GoalType } from "@/features/goals/schema";
import { loadSessions, toCoreSession } from "@/features/sessions/data";
import { loadStart } from "@/features/today/metrics";
import type { createClient } from "@/lib/supabase/server";
import { valueBalance, type ValueBalance } from "./kpis";
import type { RatedMatch } from "./patterns";
import { matchStats, reportPeriod, strengthGains, type MatchStats, type ReportPeriod, type ReportSet, type StrengthGain } from "./report";
import { getSeasonPhases } from "@/features/season/queries";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** „Deine Bilanz“ (docs/MASSNAHMEN.md 0.2) für [from, to); `bests` kommt aus dem Rückblick. */
export async function getBalance(supabase: Supabase, userId: string, from: IsoDate, to: IsoDate, today: IsoDate, bests: number): Promise<ValueBalance> {
  const [rows, first, { data: checkins }, { data: pains }, { data: goal }] = await Promise.all([
    // 28 Tage vor dem Zeitraum für den Load-Korridor der ersten Woche.
    loadSessions(supabase, userId, addDays(from, -35), addDays(to, -1)),
    loadStart(supabase, userId),
    supabase.from("checkins").select("date").eq("user_id", userId).eq("kind", "morning").gte("date", from).lt("date", to),
    supabase.from("pain_entries").select("date").eq("user_id", userId).gt("intensity", 0).gte("date", from).lt("date", to),
    supabase.from("goals").select("id, type").eq("user_id", userId).eq("active", true).maybeSingle(),
  ]);
  const { data: tests } = goal
    ? await supabase.from("goal_tests").select("test_key, date, value").eq("goal_id", goal.id).eq("status", "done")
    : { data: [] as { test_key: string; date: string | null; value: number | string | null }[] };

  return valueBalance(
    {
      sessions: [
        ...first.baseline.map((b) => ({ ...b, suggested: false, adjusted: false })),
        ...rows.map((r) => ({
        ...toCoreSession(r),
        suggested: r.planned_by === "ai" || r.planned_by === "rules",
        adjusted: r.adjustment != null && r.adjustment !== "raise",
        raised: r.adjustment === "raise",
        })),
      ],
      checkinDates: (checkins ?? []).map((c) => c.date),
      painDates: (pains ?? []).map((p) => p.date),
      tests: (tests ?? [])
        .filter((x) => x.date && x.value != null)
        .map((x) => ({ key: x.test_key as string, date: x.date as string, value: Number(x.value) })),
      bests,
      firstDataDate: first.first,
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

/** Bewertete Spiele des letzten Jahres mit Readiness, Schlaf und Load am Matchday (B2). */
export async function getRatedMatches(supabase: Supabase, userId: string, today: IsoDate): Promise<RatedMatch[]> {
  const from = addDays(today, -365);
  const { data: matches } = await supabase
    .from("sessions")
    .select("date, match_rating")
    .eq("user_id", userId)
    .eq("type", "match")
    .eq("status", "done")
    .not("match_rating", "is", null)
    .gte("date", from)
    .lte("date", today);
  const rated = (matches ?? []) as { date: string; match_rating: number }[];
  if (rated.length === 0) return [];
  const dates = rated.map((m) => m.date);
  const earliest = dates.reduce((a, b) => (a < b ? a : b));
  const [{ data: metrics }, { data: checkins }, rows, first] = await Promise.all([
    supabase.from("daily_metrics").select("date, readiness").eq("user_id", userId).in("date", dates),
    supabase
      .from("checkins")
      .select("date, sleep_hours, sleep_quality, energy, soreness, stress, resting_hr")
      .eq("user_id", userId)
      .eq("kind", "morning")
      .in("date", dates),
    loadSessions(supabase, userId, addDays(earliest, -35), today),
    loadStart(supabase, userId),
  ]);
  const core = [...first.baseline, ...rows.map(toCoreSession)];
  return rated.map((m) => {
    const zone = loadZone(projectedAcwr(core, m.date, today, first.first));
    const c = (checkins ?? []).find((x) => x.date === m.date);
    // Readiness aus daily_metrics; fehlt sie, aus dem Check-in des Tages (ohne Ruhepuls-Vergleich).
    const stored = (metrics ?? []).find((x) => x.date === m.date)?.readiness ?? null;
    const readiness =
      stored ??
      (c
        ? computeReadiness(
            { date: c.date, sleepHours: Number(c.sleep_hours), sleepQuality: c.sleep_quality, energy: c.energy, soreness: c.soreness, stress: c.stress, restingHr: null },
            [],
          ).score
        : null);
    return {
      date: m.date,
      rating: m.match_rating,
      readiness,
      sleepHours: c ? Number(c.sleep_hours) : null,
      inCorridor: zone == null ? null : zone === "in",
    };
  });
}

export interface SeasonReport {
  period: ReportPeriod;
  balance: ValueBalance;
  gains: StrengthGain[];
  matches: MatchStats;
}

/** Saisonbericht (docs/MASSNAHMEN.md 3.4) für die Saison bzw. den Zielzeitraum. */
export async function getSeasonReport(supabase: Supabase, userId: string, today: IsoDate): Promise<SeasonReport> {
  const [phases, { data: goal }] = await Promise.all([
    getSeasonPhases(supabase, userId),
    supabase.from("goals").select("starts_on").eq("user_id", userId).eq("active", true).maybeSingle(),
  ]);
  const period = reportPeriod(phases, goal?.starts_on ?? null, today);
  const [{ data: gym }, { data: matches }] = await Promise.all([
    supabase
      .from("session_exercises")
      .select("exercises(name), sessions!inner(date, status), exercise_sets(weight_kg, reps, set_type)")
      .eq("user_id", userId)
      .eq("sessions.status", "done")
      .gte("sessions.date", period.from)
      .lte("sessions.date", period.to)
      .limit(2000),
    supabase.from("sessions").select("status, match_minutes, match_rating").eq("user_id", userId).eq("type", "match").gte("date", period.from).lte("date", period.to),
  ]);
  const sets: ReportSet[] = [];
  for (const row of (gym ?? []) as unknown as {
    exercises: { name: string } | null;
    sessions: { date: string };
    exercise_sets: { weight_kg: number | string; reps: number; set_type: string }[];
  }[]) {
    for (const s of row.exercise_sets ?? []) {
      if (s.set_type === "working") sets.push({ date: row.sessions.date, exerciseName: row.exercises?.name ?? "", weightKg: Number(s.weight_kg), reps: s.reps });
    }
  }
  const gains = strengthGains(sets, period.from, period.to);
  const balance = await getBalance(supabase, userId, period.from, addDays(period.to, 1), today, gains.length);
  return {
    period,
    balance,
    gains,
    matches: matchStats((matches ?? []).map((m) => ({ status: m.status, minutes: m.match_minutes, rating: m.match_rating }))),
  };
}
