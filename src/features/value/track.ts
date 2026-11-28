import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Nutzungsereignisse (docs/MASSNAHMEN.md 0.1) – keine Gesundheitswerte, kein Freitext. */
export type UsageKind = "app_open" | "checkin_done" | "training_start" | "training_finish" | "balance_open";

/** Schreibt ein Ereignis; Fehler bremsen nie die eigentliche Aktion. */
export async function track(supabase: Supabase, userId: string, kind: UsageKind, ref: string | null = null, value: number | null = null) {
  const { error } = await supabase.from("usage_events").insert({
    user_id: userId,
    kind,
    ref: ref?.slice(0, 80) ?? null,
    value: value == null ? null : Math.max(0, Math.min(86_400, Math.round(value))),
  });
  if (error) console.error("[usage] nicht gespeichert", kind, error.message);
}
