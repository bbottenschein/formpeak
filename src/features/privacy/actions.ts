"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/session";
import { deletionPlan } from "@/features/auth/apps";
import { CONSENT_VERSION } from "@/features/auth/invite-logic";
import { getT } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type PrivacyState = { error?: string };

/** Einwilligung nachholen (Konten, die vor dem Einwilligungs-Schritt angelegt wurden). */
export async function giveConsent(): Promise<PrivacyState> {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("consents")
    .insert({ user_id: user.id, kind: "health_data", version: CONSENT_VERSION });
  if (error) {
    console.error("[consent] nicht gespeichert", error.message);
    return { error: getT(user.locale)("consent.error") };
  }
  redirect("/");
}

/**
 * Konto mit allen Daten löschen. Alle Nutzertabellen hängen per `on delete cascade` am Profil,
 * das Profil am Auth-Konto. Braucht den Secret Key, weil Nutzer ihr Auth-Konto nicht selbst löschen dürfen.
 * Gehört das Konto auch zu NinAI (gemeinsames Supabase-Projekt), bleibt das Auth-Konto bestehen:
 * Dann werden nur das FormPeak-Profil samt Daten und der FormPeak-Eintrag in app_metadata entfernt.
 */
export async function deleteAccount(_prev: PrivacyState, formData: FormData): Promise<PrivacyState> {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  if (String(formData.get("confirm") ?? "").trim() !== t("privacy.deleteConfirmWord")) {
    return { error: t("privacy.deleteWrong") };
  }
  const { error } = await removeFromFormPeak(user.id);
  if (error) {
    console.error("[privacy] Konto nicht gelöscht", error.message);
    return { error: t("privacy.deleteFailed") };
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?deleted=1");
}

async function removeFromFormPeak(userId: string): Promise<{ error: { message: string } | null }> {
  const admin = createAdminClient();
  const { data, error: readError } = await admin.auth.admin.getUserById(userId);
  if (readError || !data.user) return { error: readError ?? { message: "Konto nicht gefunden" } };

  const plan = deletionPlan(data.user.app_metadata);
  if (plan.kind === "delete-user") return admin.auth.admin.deleteUser(userId);

  // Erst den App-Eintrag entfernen, damit der Trigger das Profil nicht neu anlegt.
  const { error: metaError } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: plan.appMetadata,
  });
  if (metaError) return { error: metaError };
  return admin.from("profiles").delete().eq("id", userId);
}
