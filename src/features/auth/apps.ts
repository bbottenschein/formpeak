/**
 * FormPeak teilt sich das Supabase-Projekt (und damit die Konten in auth.users) mit NinAI.
 * Zu welchen Apps ein Konto gehört, steht in app_metadata.apps – nur serverseitig gesetzt.
 */
export const APP = "formpeak";

/** Apps eines Kontos laut app_metadata (unbekannte Formen zählen als „keine“). */
export function appsOf(meta: Record<string, unknown> | null | undefined): string[] {
  const apps = meta?.apps;
  return Array.isArray(apps) ? apps.filter((a): a is string => typeof a === "string") : [];
}

/** app_metadata-Änderung, die FormPeak zu einem Konto hinzufügt (bestehende Apps bleiben). */
export function withFormPeak(meta: Record<string, unknown> | null | undefined, admin = false) {
  const apps = appsOf(meta);
  return {
    apps: apps.includes(APP) ? apps : [...apps, APP],
    formpeak_role: admin ? "admin" : "user",
  };
}

/**
 * Was beim Löschen des FormPeak-Kontos passiert: Gehört das Konto nur zu FormPeak, wird es
 * ganz gelöscht. Sonst bleibt es für die anderen Apps bestehen, nur FormPeak wird entfernt.
 */
export function deletionPlan(meta: Record<string, unknown> | null | undefined) {
  const rest = appsOf(meta).filter((a) => a !== APP);
  return rest.length === 0
    ? ({ kind: "delete-user" } as const)
    : ({ kind: "leave-app", appMetadata: { apps: rest, formpeak_role: null } } as const);
}
