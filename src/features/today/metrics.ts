import "server-only";
import {
  addDays,
  baselineSessions,
  type Session,
  computeDailyMetrics,
  computeTrend,
  type DailyInput,
  type DailyMetrics,
  type MorningCheckin,
  type PainEntry,
  type TrendPoint,
} from "@/core/load";
import { ensureFixtures, loadSessions, toCoreSession } from "@/features/sessions/data";
import { createClient } from "@/lib/supabase/server";

/** So weit zurück werden Daten für ACWR (28 Tage), EWMA und Schmerzserien geladen. */
const LOOKBACK_DAYS = 90;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Beginn der Daten für den ACWR: erster echter Tag oder – mit Startwert aus dem Onboarding –
 * der Beginn der Schätzung, dazu die geschätzten Tage selbst (nur für die Belastungsrechnung).
 */
export async function loadStart(supabase: Supabase, userId: string): Promise<{ first: string | null; baseline: Session[] }> {
  const [first, { data: profile }] = await Promise.all([
    realFirstDataDate(supabase, userId),
    supabase.from("profiles").select("baseline_weekly_load, baseline_until").eq("id", userId).maybeSingle(),
  ]);
  const baseline =
    profile?.baseline_weekly_load && profile.baseline_until ? baselineSessions(profile.baseline_weekly_load, profile.baseline_until) : [];
  const start = baseline[0]?.date ?? null;
  return { first: start && (!first || start < first) ? start : first, baseline };
}

/** Beginn der Daten für den ACWR (inklusive Startwert aus dem Onboarding). */
export async function firstDataDate(supabase: Supabase, userId: string): Promise<string | null> {
  return (await loadStart(supabase, userId)).first;
}

/** Erster Tag mit echten Daten. */
async function realFirstDataDate(supabase: Supabase, userId: string): Promise<string | null> {
  const [checkin, session] = await Promise.all([
    supabase.from("checkins").select("date").eq("user_id", userId).order("date").limit(1).maybeSingle(),
    supabase.from("sessions").select("date").eq("user_id", userId).order("date").limit(1).maybeSingle(),
  ]);
  const dates = [checkin.data?.date, session.data?.date].filter((d): d is string => Boolean(d));
  return dates.length ? dates.sort()[0] : null;
}

/** Lädt alles, was die Belastungslogik bis zu einem Tag braucht. */
async function loadDailyInput(userId: string, date: string, today: string): Promise<DailyInput> {
  const supabase = await createClient();
  const from = addDays(date, -LOOKBACK_DAYS);

  // Feste Termine müssen als Einheit existieren, damit vergangene Termine in die Last eingehen.
  await ensureFixtures(supabase, userId, from, addDays(date, 14));

  const [sessions, checkins, pains, first, hrv] = await Promise.all([
    loadSessions(supabase, userId, from, date),
    supabase
      .from("checkins")
      .select("date, sleep_hours, sleep_quality, energy, soreness, stress, resting_hr")
      .eq("user_id", userId)
      .eq("kind", "morning")
      .gte("date", from)
      .lte("date", date),
    supabase
      .from("pain_entries")
      .select("date, region, side, intensity, kind, swollen")
      .eq("user_id", userId)
      .gte("date", from)
      .lte("date", date),
    loadStart(supabase, userId),
    // HRV aus Apple Health (docs/MASSNAHMEN.md S5) – fehlt sie, zählt der 10-Sekunden-Ruhepuls.
    supabase.from("health_samples").select("date, value").eq("user_id", userId).eq("kind", "hrv_ms").gte("date", from).lte("date", date),
  ]);
  for (const r of [checkins, pains]) {
    if (r.error) throw new Error(`Daten für Kennzahlen nicht lesbar: ${r.error.message}`);
  }

  return {
    // Startwert aus dem Onboarding zählt nur für die Belastungsrechnung (Tage vor dem Start).
    sessions: [...first.baseline, ...sessions.map(toCoreSession)],
    morningCheckins: (checkins.data ?? []).map(
      (c): MorningCheckin => ({
        date: c.date,
        sleepHours: Number(c.sleep_hours),
        sleepQuality: c.sleep_quality,
        energy: c.energy,
        soreness: c.soreness,
        stress: c.stress,
        restingHr: c.resting_hr,
      }),
    ),
    painEntries: (pains.data ?? []) as PainEntry[],
    firstDataDate: first.first,
    today,
    hrv: (hrv.data ?? []).map((h) => ({ date: h.date, value: Number(h.value) })),
  };
}

/** Kennzahlen eines Tages. */
export async function computeMetricsFor(userId: string, date: string, today: string): Promise<DailyMetrics> {
  return computeDailyMetrics(date, await loadDailyInput(userId, date, today));
}

/** Kennzahlen für heute plus Verlauf der letzten `days` Tage (inkl. heute), mit einem Datenabruf. */
export async function computeTodayWithTrend(
  userId: string,
  today: string,
  days = 28,
): Promise<{ metrics: DailyMetrics; trend: TrendPoint[] }> {
  const input = await loadDailyInput(userId, today, today);
  // Geschätzte Tage (Startwert) nicht als echte Last in den Balken zeigen.
  const estimated = new Map<string, number>();
  for (const s of input.sessions) if (s.id.startsWith("baseline-")) estimated.set(s.date, s.durationMin * (s.rpe ?? 0));
  return {
    metrics: computeDailyMetrics(today, input),
    trend: computeTrend(addDays(today, -(days - 1)), today, input).map((p) =>
      estimated.has(p.date) ? { ...p, load: Math.max(0, p.load - estimated.get(p.date)!) } : p,
    ),
  };
}

/** Berechnet die Kennzahlen eines Tages neu und speichert sie in `daily_metrics`. */
export async function recomputeDailyMetrics(
  userId: string,
  date: string,
  today: string,
): Promise<DailyMetrics> {
  const m = await computeMetricsFor(userId, date, today);
  const supabase = await createClient();
  const { error } = await supabase.from("daily_metrics").upsert({
    user_id: userId,
    date,
    day_load: Math.round(m.dayLoad),
    acute_load: Math.round(m.acute),
    chronic_load: m.chronic,
    acwr: m.acwr,
    ewma_ratio: m.ewmaRatio,
    calibration_days_left: m.calibrationDaysLeft,
    readiness: m.readiness,
    light: m.light,
    reasons: m.reasons,
    pain_spots: m.painSpots,
    computed_at: new Date().toISOString(),
  });
  if (error) console.error("[metrics] daily_metrics nicht gespeichert", error.message);
  return m;
}
