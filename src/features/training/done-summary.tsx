import Link from "next/link";
import { loadZone, mondayOf, sprintDose } from "@/core/load";
import { best1rm, type GymSet } from "@/features/gym/logic";
import { bestE1rms } from "@/features/gym/queries";
import { getGoal } from "@/features/goals/queries";
import { getOffseason } from "@/features/offseason/queries";
import { loadSessions, SESSION_COLUMNS, toCoreSession, type SessionRow } from "@/features/sessions/data";
import { computeMetricsFor } from "@/features/today/metrics";
import { LoadCorridor } from "@/features/ui/load-corridor";
import type { Translate } from "@/lib/i18n/translate";
import type { createClient } from "@/lib/supabase/server";
import { addDays } from "@/core/load";
import { goalsServed, loadPoints } from "./summary";

type Supabase = Awaited<ReturnType<typeof createClient>>;

interface SetRow {
  weight_kg: number | string;
  reps: number;
  rir: number | null;
  set_type: "warmup" | "working";
}

const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });

/**
 * Abschluss nach dem Training (docs/MASSNAHMEN.md 2.5): was die Einheit gebracht hat – Load-Punkte,
 * neue Bestwerte, worauf sie fürs Ziel einzahlt, Sprint-Dosis und Load-Korridor danach.
 */
export async function DoneSummary({ supabase, userId, sessionId, today, t }: { supabase: Supabase; userId: string; sessionId: string; today: string; t: Translate }) {
  const { data } = await supabase.from("sessions").select(SESSION_COLUMNS).eq("id", sessionId).eq("user_id", userId).maybeSingle();
  const session = data as SessionRow | null;
  if (!session) return null;

  const monday = mondayOf(today);
  const [{ data: gym }, metrics, { goal }, off, rows] = await Promise.all([
    supabase
      .from("session_exercises")
      .select("exercise_id, exercises(name), exercise_sets(weight_kg, reps, rir, set_type)")
      .eq("session_id", sessionId)
      .eq("user_id", userId),
    computeMetricsFor(userId, today, today),
    getGoal(userId),
    getOffseason(supabase, userId, today),
    loadSessions(supabase, userId, monday, addDays(monday, 6)),
  ]);

  // Bestwerte: bestes geschätztes Maximum heute über dem bisher besten.
  const ids = (gym ?? []).map((g) => g.exercise_id as string);
  const before = await bestE1rms(supabase, userId, ids, sessionId);
  const bests = (gym ?? [])
    .map((g) => ({
      name: (g.exercises as unknown as { name: string } | null)?.name ?? "",
      e1rm: best1rm(((g.exercise_sets ?? []) as SetRow[]).map((x): GymSet => ({ weightKg: Number(x.weight_kg), reps: x.reps, rir: x.rir, setType: x.set_type }))),
      prev: before[g.exercise_id as string] ?? 0,
    }))
    .filter((b) => b.prev > 0 && b.e1rm > b.prev + 0.25);

  const points = loadPoints(session.rpe, session.duration_min);
  const served = goalsServed(session.focus ?? [], goal?.focuses ?? []);
  const dose = sprintDose(monday, rows.map(toCoreSession), today);
  const hadSprint = (session.focus ?? []).includes("sprint");

  return (
    <section className="flex flex-col gap-6">
      <div>
        <p className="eyebrow">{t("done.eyebrow")}</p>
        <h1 className="text-4xl font-bold">{session.title ?? t(`sessionTypes.${session.type}`)}</h1>
        <p className="mt-1 text-sm text-muted">
          {[t("common.minutes", { value: session.duration_min }), session.rpe != null ? t("done.rpe", { value: session.rpe }) : null, points != null ? t("done.points", { value: points }) : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      {bests.length > 0 && (
        <div className="card flex flex-col gap-2">
          <h2 className="eyebrow">{t("done.bests")}</h2>
          <ul className="flex flex-col divide-y divide-line">
            {bests.map((b) => (
              <li key={b.name} className="flex items-baseline justify-between gap-3 py-2">
                <span>{b.name}</span>
                <span className="font-display text-lg font-semibold tabular-nums">
                  {num(b.e1rm)} kg <span className="text-sm text-muted">(+{num(b.e1rm - b.prev)})</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(served.length > 0 || hadSprint) && (
        <div className="card flex flex-col gap-1">
          {served.length > 0 && <p>{t("done.goal", { goals: served.map((g) => t(`goal.types.${g}`)).join(" + ") })}</p>}
          {hadSprint && !off && (
            <p className="text-sm text-muted">
              {t("done.sprint", { count: dose.count, target: dose.target })}
              {dose.count >= dose.target ? ` · ${t("done.sprintReached")}` : ""}
            </p>
          )}
        </div>
      )}

      <LoadCorridor acwr={metrics.acwr} zone={loadZone(metrics.acwr)} title={t("done.loadAfter")} t={t} />

      <Link href="/" className="btn-primary text-center">
        {t("done.finish")}
      </Link>
    </section>
  );
}
