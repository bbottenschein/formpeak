import "server-only";
import { addDays, startOfLocalDay, zonedParts } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { claimNotification, sendPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";
import { briefingPushDue } from "@/features/plan/briefing";
import { dueFeedback, dueReminders, pushAllowed, todayLine, type ReminderKind } from "./reminders";

/**
 * Erinnerungs-Job (alle 15 Minuten über pg_cron). Prüft für jeden Nutzer mit Push-Abo die
 * lokale Uhrzeit und schickt fällige Erinnerungen – jede höchstens einmal pro Tag.
 */
export async function runReminders(now: Date = new Date()) {
  const admin = createAdminClient();
  const { data: subs } = await admin.from("push_subscriptions").select("user_id");
  const userIds = [...new Set((subs ?? []).map((s) => s.user_id as string))];
  if (userIds.length === 0) return { users: 0, sent: 0 };

  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, timezone, locale, morning_reminder, push_morning, push_feedback, push_briefing, briefing_time")
    .in("id", userIds);
  if (error) throw error;

  let sent = 0;
  for (const p of profiles ?? []) {
    const { date, time } = zonedParts(now, p.timezone);
    const yesterday = addDays(date, -1);
    const [{ data: checkins }, { data: log }, { data: recent }, { data: feedbackLog }, { count: sentCount }] = await Promise.all([
      admin.from("checkins").select("kind").eq("user_id", p.id).eq("date", date),
      admin.from("notification_log").select("kind").eq("user_id", p.id).eq("ref", date),
      admin
        .from("sessions")
        .select("id, date, type, start_time, duration_min, status, title, planned_by, is_fixture")
        .eq("user_id", p.id)
        .gte("date", yesterday)
        .lte("date", date)
        .eq("status", "planned"),
      admin.from("notification_log").select("ref").eq("user_id", p.id).eq("kind", "feedback"),
      // Push-Konzept (4.4): heute schon verschickte Meldungen zählen gegen das Tageslimit.
      admin
        .from("notification_log")
        .select("kind", { count: "exact", head: true })
        .eq("user_id", p.id)
        .gte("created_at", startOfLocalDay(date, p.timezone).toISOString()),
    ]);
    const sessions = (recent ?? []).filter((x) => x.date === date);
    // Während einer Pause (krank, verletzt, weg) keine Erinnerungen.
    const { count: absent } = await admin
      .from("absences")
      .select("id", { count: "exact", head: true })
      .eq("user_id", p.id)
      .lte("starts_on", date)
      .or(`ends_on.is.null,ends_on.gte.${date}`);
    if (absent) continue;
    let sentToday = sentCount ?? 0;
    const kinds = new Set((checkins ?? []).map((c) => c.kind));
    const due = dueReminders(
      {
        morningReminder: p.morning_reminder,
        pushMorning: p.push_morning,
      },
      {
        localTime: time,
        morningDone: kinds.has("morning"),
        alreadySent: new Set((log ?? []).map((l) => l.kind as ReminderKind)),
      },
    );

    const t = getT(p.locale);
    for (const kind of due) {
      if (!pushAllowed("morning", sentToday, time)) continue;
      if (!(await claimNotification(p.id, kind, date))) continue;
      sentToday++;
      // Morgens mit dem Plan des Tages: „Heute: Kraft Unterkörper · 50 min“ – ein Grund, die App zu öffnen.
      const line = todayLine(
        (sessions ?? []).map((x) => ({
          type: x.type,
          title: x.planned_by === "user" ? null : x.title,
          durationMin: x.duration_min,
          startTime: x.start_time,
        })),
        (type) => t(`sessionTypes.${type as "training"}`),
      );
      // Offenes Feedback von gestern (z. B. spätes Training) kommt in die Morgen-Meldung statt nachts.
      const openYesterday = (recent ?? []).some((x) => x.date === yesterday && x.is_fixture);
      const morningBody =
        (line.length > 0
          ? t("push.morningPlan", { plan: line.map((l) => `${l.label} · ${l.detail}`).join(", ") })
          : t("push.morningRest")) + (openYesterday ? ` ${t("push.morningFeedback")}` : "");
      sent += await sendPush([p.id], {
        title: t("push.morningTitle"),
        body: morningBody,
        url: "/checkin",
        tag: `checkin-${kind}`,
      });
    }

    // Sonntags-Briefing (C1): „Deine Woche steht“ – einmal pro Sonntag.
    if (
      briefingPushDue(date, time, p.briefing_time, p.push_briefing, false) &&
      pushAllowed("briefing", sentToday, time) &&
      (await claimNotification(p.id, "briefing", date))
    ) {
      sentToday++;
      sent += await sendPush([p.id], { title: t("push.briefingTitle"), body: t("push.briefingBody"), url: "/", tag: "briefing" });
    }

    if (!p.push_feedback) continue;
    // Feedback nur für Fußballtermine (Einheiten aus dem Plan bekommen ihr Feedback im Training).
    const fixtures = sessions.filter((x) => x.is_fixture);
    const due_ = dueFeedback(
      fixtures.map((x) => ({ id: x.id, date: x.date, startTime: x.start_time, durationMin: x.duration_min, status: x.status })),
      date,
      time,
      new Set((feedbackLog ?? []).map((l) => l.ref as string)),
    );
    if (due_.length === 0 || !pushAllowed("feedback", sentToday, time)) continue;
    const claimed: typeof due_ = [];
    for (const s of due_) if (await claimNotification(p.id, "feedback", s.id)) claimed.push(s);
    if (claimed.length === 0) continue;
    sentToday++;
    // Mehrere offene Termine → eine Meldung (Push-Konzept 4.4); einer → direkt zum Ein-Tipp-Feedback (4.3).
    const type = fixtures.find((x) => x.id === claimed[0].id)?.type ?? "training";
    sent += await sendPush([p.id], {
      title: t("push.feedbackTitle"),
      body:
        claimed.length === 1
          ? t("push.feedbackBody", { type: t(`sessionTypes.${type as "training"}`) })
          : t("push.feedbackBodyMany", { count: claimed.length }),
      url: claimed.length === 1 ? `/feedback/${claimed[0].id}` : "/log",
      tag: claimed.length === 1 ? `feedback-${claimed[0].id}` : "feedback",
    });
  }
  return { users: profiles?.length ?? 0, sent };
}
