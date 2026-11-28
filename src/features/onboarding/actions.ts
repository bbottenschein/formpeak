"use server";

import { redirect } from "next/navigation";
import { addDays } from "@/core/load";
import { getCurrentUser } from "@/features/auth/session";
import { isAllowedCalendarUrl } from "@/features/calendar/ical";
import { fetchCalendar, syncFixtures } from "@/features/calendar/import";
import { recomputeDailyMetrics } from "@/features/today/metrics";
import { userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { baselineFrom, onboardingSchema, seriesFrom } from "./schema";

export type OnboardingState = { error?: string };

/**
 * Onboarding abschließen (docs/MASSNAHMEN.md 4.6): feste Termine, optional Spielplan-Link,
 * Startwert gegen den Kaltstart. Danach Ziel (Season) bzw. Off-Season-Assistent.
 */
export async function completeOnboarding(_prev: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return { error: t("onboarding.error") };
  }
  const parsed = onboardingSchema.safeParse(raw);
  if (!parsed.success) return { error: t("onboarding.error") };
  const input = parsed.data;
  const supabase = await createClient();
  const today = userToday(user.timezone);

  // Erneutes Absenden (Zurück-Taste) legt keine doppelten Serien an.
  const { count } = await supabase.from("fixture_series").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if (!count) {
    const series = seriesFrom(input);
    if (series.length) {
      const { error } = await supabase.from("fixture_series").insert(
        series.map((s) => ({
          user_id: user.id,
          kind: s.kind,
          weekdays: s.weekdays,
          start_time: s.startTime,
          duration_min: s.durationMin,
          expected_intensity: s.expectedIntensity,
          default_rpe: s.defaultRpe,
          valid_from: today,
        })),
      );
      if (error) {
        console.error("[onboarding] Serien nicht gespeichert", error.message);
        return { error: t("onboarding.error") };
      }
    }
  }

  const url = input.icalUrl.replace(/^webcal:\/\//i, "https://");
  if (url && isAllowedCalendarUrl(url)) {
    const ics = await fetchCalendar(url);
    if (ics) await syncFixtures(supabase, user.id, user.timezone, ics);
    await supabase.from("profiles").update({ fixture_ical_url: url, fixture_synced_at: new Date().toISOString() }).eq("id", user.id);
  }

  const baseline = baselineFrom(input);
  const { error } = await supabase
    .from("profiles")
    .update({
      onboarded_at: new Date().toISOString(),
      baseline_weekly_load: baseline,
      baseline_until: baseline == null ? null : addDays(today, -1),
    })
    .eq("id", user.id);
  if (error) {
    console.error("[onboarding] Profil nicht gespeichert", error.message);
    return { error: t("onboarding.error") };
  }
  await recomputeDailyMetrics(user.id, today, today);
  redirect(input.offseason ? "/offseason" : "/welcome/goal");
}
