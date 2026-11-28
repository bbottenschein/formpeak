"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { newToken } from "./token";

/** Verbindung für den Kurzbefehl erstellen: altes Token widerrufen, neues einmal anzeigen. */
export async function createHealthToken(): Promise<{ token?: string; error?: boolean }> {
  const user = await getCurrentUser();
  const supabase = await createClient();
  await supabase.from("api_tokens").update({ revoked_at: new Date().toISOString() }).eq("user_id", user.id).is("revoked_at", null);
  const { token, hash } = newToken();
  const { error } = await supabase.from("api_tokens").insert({ user_id: user.id, token_hash: hash });
  if (error) {
    console.error("[health] Token nicht gespeichert", error.message);
    return { error: true };
  }
  revalidatePath("/settings");
  return { token };
}

/** Verbindung trennen: Token widerrufen. */
export async function revokeHealthToken(): Promise<void> {
  const user = await getCurrentUser();
  const supabase = await createClient();
  await supabase.from("api_tokens").update({ revoked_at: new Date().toISOString() }).eq("user_id", user.id).is("revoked_at", null);
  revalidatePath("/settings");
}
