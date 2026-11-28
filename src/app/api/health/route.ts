import { hashToken } from "@/features/health/token";
import { healthPayloadSchema, normalizeSleep, toSamples } from "@/features/health/schema";
import { userToday } from "@/lib/date";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 15;

/**
 * Werte aus Apple Health (z. B. Gewicht von der FitDays-Waage) per iPhone-Kurzbefehl
 * (docs/MASSNAHMEN.md S5). Authentifizierung mit persönlichem Token (`Authorization: Bearer …`),
 * gespeichert wird nur für die Besitzerin bzw. den Besitzer des Tokens.
 */
export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token || token.length > 200) return Response.json({ error: "unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const { data: owner } = await admin.from("api_tokens").select("id, user_id").eq("token_hash", hashToken(token)).is("revoked_at", null).maybeSingle();
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });

  const text = await request.text();
  if (text.length > 10_000) return Response.json({ error: "too_large" }, { status: 413 });
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text || "{}");
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  const sleep = raw.sleepHours == null || raw.sleepHours === "" ? undefined : Number(String(raw.sleepHours).replace(",", "."));
  const parsed = healthPayloadSchema.safeParse({ ...raw, sleepHours: Number.isFinite(sleep) ? normalizeSleep(sleep) : raw.sleepHours });
  if (!parsed.success) return Response.json({ error: "invalid_values" }, { status: 400 });

  const { data: profile } = await admin.from("profiles").select("timezone").eq("id", owner.user_id).single();
  const today = userToday(profile?.timezone ?? "Europe/Berlin");
  const date = parsed.data.date && parsed.data.date <= today ? parsed.data.date : today;
  const samples = toSamples(parsed.data);
  if (samples.length === 0) return Response.json({ error: "no_values" }, { status: 400 });

  const { error } = await admin
    .from("health_samples")
    .upsert(samples.map((s) => ({ user_id: owner.user_id, date, kind: s.kind, value: s.value })), { onConflict: "user_id,date,kind" });
  if (error) {
    console.error("[health] nicht gespeichert", error.message);
    return Response.json({ error: "failed" }, { status: 500 });
  }

  const weight = samples.find((s) => s.kind === "weight_kg");
  if (weight) await admin.from("body_measurements").upsert({ user_id: owner.user_id, date, weight_kg: weight.value }, { onConflict: "user_id,date" });
  // Check-in schon gemacht, aber ohne Puls → Ruhepuls nachtragen.
  const pulse = samples.find((s) => s.kind === "resting_hr");
  if (pulse) {
    await admin.from("checkins").update({ resting_hr: pulse.value }).eq("user_id", owner.user_id).eq("date", date).eq("kind", "morning").is("resting_hr", null);
  }
  await admin.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", owner.id);
  return Response.json({ ok: true, date, saved: samples.map((s) => s.kind) });
}
