"use server";

import { revalidatePath } from "next/cache";
import { mondayOf, seasonPhasesFrom } from "@/core/load";
import { getCurrentUser } from "@/features/auth/session";
import { userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export type SeasonState = { error?: string; ok?: boolean };

const isDate = (v: string | null) => v != null && /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * Saisonplan speichern (docs/MASSNAHMEN.md P4): Vorbereitung ab (optional), erstes Pflichtspiel,
 * Season bis (optional). Ersetzt laufende und künftige Phasen; vergangene bleiben.
 */
export async function saveSeasonPlan(_prev: SeasonState, formData: FormData): Promise<SeasonState> {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const get = (k: string) => String(formData.get(k) ?? "").trim() || null;
  const preseason = get("preseasonStart");
  const firstMatch = get("firstMatch");
  const end = get("seasonEnd");
  if (!isDate(firstMatch) || (preseason && !isDate(preseason)) || (end && !isDate(end))) return { error: t("season.errorInvalid") };
  if (preseason && preseason >= firstMatch!) return { error: t("season.errorOrder") };

  const supabase = await createClient();
  const today = userToday(user.timezone);
  await supabase
    .from("season_phases")
    .delete()
    .eq("user_id", user.id)
    .in("kind", ["preseason", "season"])
    .or(`ends_on.is.null,ends_on.gte.${today}`);
  const { error } = await supabase.from("season_phases").insert(
    seasonPhasesFrom(preseason, firstMatch!, end).map((p) => ({ user_id: user.id, kind: p.kind, starts_on: p.startsOn, ends_on: p.endsOn })),
  );
  if (error) {
    console.error("[season] nicht gespeichert", error.message);
    return { error: t("season.errorSave") };
  }
  // Wochenpläne ab dieser Woche neu erstellen lassen (Entlastung/Taper ändern den Rahmen).
  await supabase.from("week_plans").delete().eq("user_id", user.id).gte("week_start", mondayOf(today));
  for (const p of ["/", "/goals", "/week"]) revalidatePath(p);
  return { ok: true };
}
