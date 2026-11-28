"use server";

import { revalidatePath } from "next/cache";
import { addDays, mondayOf } from "@/core/load";
import { getCurrentUser } from "@/features/auth/session";
import { recomputeDailyMetrics } from "@/features/today/metrics";
import { userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export type AbsenceState = { error?: string; ok?: boolean };

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const REASONS = ["sick", "injured", "away"] as const;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Termine in der Pause zählen nicht: offene Fußballtermine und Vorschläge im Zeitraum werden
 * abgesagt (bis höchstens `until`). Einheiten mit Feedback bleiben.
 */
async function cancelInRange(supabase: Supabase, userId: string, from: string, until: string) {
  await supabase.from("sessions").update({ status: "cancelled" }).eq("user_id", userId).eq("status", "planned").gte("date", from).lte("date", until);
}

async function afterChange(supabase: Supabase, userId: string, today: string) {
  // Wochenpläne ab dieser Woche neu (Pause bzw. Rückkehr-Woche ändern den Rahmen).
  await supabase.from("week_plans").delete().eq("user_id", userId).gte("week_start", mondayOf(today));
  await recomputeDailyMetrics(userId, today, today);
  for (const p of ["/", "/week", "/goals"]) revalidatePath(p);
}

/** Pause eintragen (docs/MASSNAHMEN.md 2.7): krank, verletzt oder weg – ab wann, optional bis wann. */
export async function startAbsence(_prev: AbsenceState, formData: FormData): Promise<AbsenceState> {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const today = userToday(user.timezone);
  const reason = String(formData.get("reason") ?? "");
  const from = String(formData.get("from") ?? "") || today;
  const until = String(formData.get("until") ?? "").trim() || null;
  if (!(REASONS as readonly string[]).includes(reason) || !isDate(from) || (until && (!isDate(until) || until < from)) || from > addDays(today, 60)) {
    return { error: t("absence.errorInvalid") };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("absences").insert({ user_id: user.id, reason, starts_on: from, ends_on: until });
  if (error) {
    console.error("[absence] nicht gespeichert", error.message);
    return { error: t("absence.errorSave") };
  }
  // Feste Pause: ganz absagen. Offene Pause: nur Vergangenes – den Rest beim Zurückkommen
  // (so bleibt z. B. das heutige Spiel erhalten, falls die Pause doch heute endet).
  const last = until ?? addDays(today, -1);
  if (last >= from) await cancelInRange(supabase, user.id, from, last);
  await afterChange(supabase, user.id, today);
  return { ok: true };
}

/** „Ich bin zurück“: Pause endet gestern, ab heute gilt die Rückkehr-Woche. */
export async function endAbsence(id: string): Promise<void> {
  const user = await getCurrentUser();
  const today = userToday(user.timezone);
  const supabase = await createClient();
  const { data } = await supabase.from("absences").select("starts_on").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data) return;
  const yesterday = addDays(today, -1);
  if (data.starts_on > yesterday) {
    // Am selben Tag zurück: die Pause hat nie stattgefunden.
    await supabase.from("absences").delete().eq("id", id).eq("user_id", user.id);
  } else {
    await supabase.from("absences").update({ ends_on: yesterday }).eq("id", id).eq("user_id", user.id);
    await cancelInRange(supabase, user.id, data.starts_on, yesterday);
  }
  await afterChange(supabase, user.id, today);
}
