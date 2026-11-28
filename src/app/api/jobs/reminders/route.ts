import { syncSubscribedCalendars } from "@/features/calendar/import";
import { runReminders } from "@/features/notifications/job";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAuthorizedJob } from "@/lib/jobs";

export const maxDuration = 60;

/** Erinnerungen und Kalender-Abgleich (Spielplan-Import), alle 15 Minuten von pg_cron aufgerufen. */
export async function POST(request: Request) {
  if (!isAuthorizedJob(request)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const reminders = await runReminders();
    // Kalender-Abgleich darf die Erinnerungen nicht blockieren.
    const calendars = await syncSubscribedCalendars(createAdminClient()).catch((error) => {
      console.error("[calendar] Abgleich fehlgeschlagen", error);
      return 0;
    });
    return Response.json({ ...reminders, calendars });
  } catch (error) {
    console.error("[reminders] fehlgeschlagen", error);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
