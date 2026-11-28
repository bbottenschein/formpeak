"use server";

import { getCurrentUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { track } from "./track";

/** Ereignisse, die nur der Browser kennt (App-Start, Trainingsstart). */
const CLIENT_KINDS = ["app_open", "training_start"] as const;

export async function trackEvent(kind: (typeof CLIENT_KINDS)[number], ref: string | null = null): Promise<void> {
  if (!(CLIENT_KINDS as readonly string[]).includes(kind)) return;
  const user = await getCurrentUser();
  await track(await createClient(), user.id, kind, typeof ref === "string" ? ref : null);
}
