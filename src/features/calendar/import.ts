import "server-only";
import { addDays } from "@/core/load";
import { userToday, zonedParts } from "@/lib/date";
import type { createClient } from "@/lib/supabase/server";
import { isAllowedCalendarUrl, parseIcs, toFixtures } from "./ical";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 3;

/** Lädt einen iCal-Kalender (webcal:// wird zu https://). Null bei Fehlern. */
export async function fetchCalendar(raw: string): Promise<string | null> {
  let url = raw.trim().replace(/^webcal:\/\//i, "https://");
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    if (!isAllowedCalendarUrl(url)) return null;
    let res: Response;
    try {
      res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000), headers: { accept: "text/calendar, text/plain" } });
    } catch {
      return null;
    }
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) return null;
      url = new URL(next, url).toString();
      continue;
    }
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > MAX_BYTES || !/BEGIN:VCALENDAR/i.test(text)) return null;
    return text;
  }
  return null;
}

export interface SyncResult {
  added: number;
  updated: number;
  cancelled: number;
}

/**
 * Gleicht kommende Termine (heute bis +1 Jahr) mit den Einheiten ab: neue Termine anlegen,
 * Verlegungen und Absagen übernehmen. Gibt es am selben Tag schon einen Fußballtermin gleicher Art
 * (z. B. aus einer Serie), wird dieser verknüpft statt doppelt angelegt.
 */
export async function syncFixtures(supabase: Supabase, userId: string, timeZone: string, ics: string): Promise<SyncResult> {
  const today = userToday(timeZone);
  const fixtures = toFixtures(parseIcs(ics, timeZone), today, addDays(today, 365), (at) => zonedParts(at, timeZone));
  const result: SyncResult = { added: 0, updated: 0, cancelled: 0 };
  if (fixtures.length === 0) return result;

  const { data: existing } = await supabase
    .from("sessions")
    .select("id, date, start_time, type, status, external_uid, is_fixture")
    .eq("user_id", userId)
    .eq("is_fixture", true)
    .gte("date", addDays(today, -1));
  const rows = existing ?? [];
  const byUid = new Map(rows.filter((r) => r.external_uid).map((r) => [r.external_uid as string, r]));

  for (const f of fixtures) {
    const known = byUid.get(f.uid);
    const time = f.time ? `${f.time}:00` : null;
    if (known) {
      if (known.status === "done") continue;
      const status = f.cancelled ? "cancelled" : known.status === "cancelled" ? "planned" : known.status;
      if (known.date !== f.date || (known.start_time ?? null) !== time || known.status !== status) {
        await supabase.from("sessions").update({ date: f.date, start_time: time, status }).eq("id", known.id).eq("user_id", userId);
        if (status === "cancelled" && known.status !== "cancelled") result.cancelled++;
        else result.updated++;
      }
      continue;
    }
    if (f.cancelled) continue;
    const sameDay = rows.find((r) => r.date === f.date && r.type === f.kind && !r.external_uid && r.status !== "cancelled");
    if (sameDay) {
      await supabase.from("sessions").update({ external_uid: f.uid, start_time: time ?? sameDay.start_time }).eq("id", sameDay.id).eq("user_id", userId);
      sameDay.external_uid = f.uid;
      result.updated++;
      continue;
    }
    const { error } = await supabase.from("sessions").insert({
      user_id: userId,
      date: f.date,
      start_time: time,
      type: f.kind,
      status: "planned",
      is_fixture: true,
      expected_intensity: f.kind === "training" ? "medium" : null,
      duration_min: f.durationMin,
      default_rpe: f.kind === "match" ? 8 : 6,
      planned_by: "user",
      title: f.title || null,
      external_uid: f.uid,
    });
    if (!error) result.added++;
    else console.error("[calendar] Termin nicht importiert", error.message);
  }
  return result;
}

/**
 * Täglicher Abgleich abonnierter Kalender (läuft im Erinnerungs-Job mit dem Admin-Client).
 * Höchstens `limit` Kalender pro Lauf, jeder frühestens nach 20 Stunden erneut.
 */
export async function syncSubscribedCalendars(admin: Supabase, now: Date = new Date(), limit = 10): Promise<number> {
  const due = new Date(now.getTime() - 20 * 3_600_000).toISOString();
  const { data } = await admin
    .from("profiles")
    .select("id, timezone, fixture_ical_url, fixture_synced_at")
    .not("fixture_ical_url", "is", null)
    .or(`fixture_synced_at.is.null,fixture_synced_at.lt.${due}`)
    .limit(limit);
  let synced = 0;
  for (const p of data ?? []) {
    // Zeitstempel zuerst setzen, damit ein fehlerhafter Kalender nicht jeden Lauf blockiert.
    await admin.from("profiles").update({ fixture_synced_at: now.toISOString() }).eq("id", p.id);
    const ics = await fetchCalendar(p.fixture_ical_url as string);
    if (!ics) continue;
    await syncFixtures(admin, p.id, p.timezone, ics);
    synced++;
  }
  return synced;
}
