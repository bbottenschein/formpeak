import "server-only";
import { strengthPoints, weeklyMeanPoints, type LoggedSet, type Point } from "./forecast";
import { createClient } from "@/lib/supabase/server";
import type { TestEntry } from "./progress";
import type { GoalInput } from "./schema";
import type { TestKey } from "./tests";

export interface GoalData {
  goal: GoalInput | null;
  /** Rahmen aus dem Profil, auch ohne Ziel vorhanden. */
  frame: Pick<GoalInput, "extraSessionsPerWeek" | "timeBudgetMin" | "availableWeekdays" | "equipment"> | null;
}

/** Aktives Ziel und Trainingsrahmen des Nutzers. */
export async function getGoal(userId: string): Promise<GoalData> {
  const supabase = await createClient();
  const [{ data: goal }, { data: profile }] = await Promise.all([
    supabase
      .from("goals")
      .select("type, focuses, test_keys, targets, description, test_key, test_name, baseline_value, target_value, unit, target_date, ai_summary")
      .eq("user_id", userId)
      .eq("active", true)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("extra_sessions_per_week, time_budget_min, available_weekdays, equipment")
      .eq("id", userId)
      .single(),
  ]);

  const frame =
    profile && profile.extra_sessions_per_week != null && profile.time_budget_min != null
      ? {
          extraSessionsPerWeek: profile.extra_sessions_per_week,
          timeBudgetMin: profile.time_budget_min,
          availableWeekdays: profile.available_weekdays,
          equipment: profile.equipment as GoalInput["equipment"],
        }
      : null;

  return {
    frame,
    goal:
      goal && frame
        ? {
            type: goal.type,
            focuses: (goal.focuses?.length ? goal.focuses : [goal.type]) as GoalInput["focuses"],
            testKeys: (goal.test_keys?.length ? goal.test_keys : goal.test_key ? [goal.test_key] : []) as GoalInput["testKeys"],
            targets: (goal.targets ?? {}) as Record<string, number>,
            description: goal.description ?? "",
            testKey: goal.test_key,
            testName: goal.test_name,
            aiSummary: goal.ai_summary,
            baselineValue: goal.baseline_value == null ? null : Number(goal.baseline_value),
            targetValue: goal.target_value == null ? null : Number(goal.target_value),
            unit: goal.unit,
            targetDate: goal.target_date,
            ...frame,
          }
        : null,
  };
}

/** Aktives Ziel mit Id und allen Referenztests. */
export async function getGoalWithTests(userId: string) {
  const supabase = await createClient();
  const { data: goal } = await supabase
    .from("goals")
    .select("id, created_at")
    .eq("user_id", userId)
    .eq("active", true)
    .maybeSingle();
  if (!goal) return { goalId: null, tests: [] as TestEntry[] };
  const { data } = await supabase
    .from("goal_tests")
    .select("id, test_key, status, date, scheduled_for, value")
    .eq("goal_id", goal.id)
    .order("created_at");
  return {
    goalId: goal.id as string,
    tests: (data ?? []).map(
      (r): TestEntry => ({
        id: r.id,
        testKey: r.test_key as TestKey,
        status: r.status,
        date: r.date,
        scheduledFor: r.scheduled_for,
        value: r.value == null ? null : Number(r.value),
      }),
    ),
  };
}

/**
 * Zwischenwerte je Referenztest seit Zielbeginn (docs/MASSNAHMEN.md 3.2): geschätztes 5er-Maximum
 * aus dem Gym-Log, Wochenschnitt aus Körpermaßen. Tests ohne Zwischenwerte fehlen im Ergebnis.
 */
export async function getIntermediates(userId: string, testKeys: TestKey[], since: string): Promise<Partial<Record<TestKey, Point[]>>> {
  const supabase = await createClient();
  const out: Partial<Record<TestKey, Point[]>> = {};
  const strength = testKeys.filter((k) => k === "squat_5rm" || k === "bench_5rm");
  const body = testKeys.filter((k) => k === "body_weight" || k === "waist");
  const [gym, measurements] = await Promise.all([
    strength.length
      ? supabase
          .from("session_exercises")
          .select("exercises(name), sessions!inner(date, status), exercise_sets(weight_kg, reps, set_type)")
          .eq("user_id", userId)
          .eq("sessions.status", "done")
          .gte("sessions.date", since)
          .limit(1000)
      : Promise.resolve({ data: [] }),
    body.length
      ? supabase.from("body_measurements").select("date, weight_kg, waist_cm").eq("user_id", userId).gte("date", since).order("date")
      : Promise.resolve({ data: [] }),
  ]);
  const sets: LoggedSet[] = [];
  for (const row of (gym.data ?? []) as unknown as {
    exercises: { name: string } | null;
    sessions: { date: string };
    exercise_sets: { weight_kg: number | string; reps: number; set_type: string }[];
  }[]) {
    for (const s of row.exercise_sets ?? []) {
      if (s.set_type !== "working") continue;
      sets.push({ date: row.sessions.date, exerciseName: row.exercises?.name ?? "", weightKg: Number(s.weight_kg), reps: s.reps });
    }
  }
  for (const k of strength) out[k] = strengthPoints(sets, k);
  const m = (measurements.data ?? []) as { date: string; weight_kg: number | string | null; waist_cm: number | string | null }[];
  if (body.includes("body_weight")) out.body_weight = weeklyMeanPoints(m.map((x) => ({ date: x.date, value: x.weight_kg == null ? null : Number(x.weight_kg) })));
  if (body.includes("waist")) out.waist = weeklyMeanPoints(m.map((x) => ({ date: x.date, value: x.waist_cm == null ? null : Number(x.waist_cm) })));
  return out;
}
