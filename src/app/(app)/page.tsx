import type { Metadata } from "next";
import Link from "next/link";
import { absenceOn, addDays, baselineActive, comebackDay, corridorHint, seasonWeek, loadZone, matchdayContext, mondayOf, needsCompensation, offseasonWeek, releaseToday, weekdayOf, type AdjustReason } from "@/core/load";
import { getCurrentUser } from "@/features/auth/session";
import { getCheckinStatus } from "@/features/checkin/queries";
import { StatusCard } from "@/features/overview/status-card";
import { WeekStrip } from "@/features/overview/week-strip";
import { briefingWeeks } from "@/features/plan/briefing";
import { BriefingCard } from "@/features/plan/briefing-card";
import { getConsistency, getReviewData, previousMonthStart } from "@/features/review/queries";
import { ReviewCard } from "@/features/review/review-card";
import { PainList } from "@/features/today/pain-list";
import { LoadCorridor } from "@/features/ui/load-corridor";
import { getSeasonPhases, getSeasonWeek } from "@/features/season/queries";
import { ModeSuggestionCard } from "@/features/offseason/mode-suggestion-card";
import { modeSuggestion } from "@/features/offseason/suggest";
import { ensureFixtures } from "@/features/sessions/data";
import { AbsenceCard } from "@/features/absence/absence-card";
import { AbsenceSheet } from "@/features/absence/absence-sheet";
import { getAbsences } from "@/features/absence/queries";
import { getGoal, getGoalWithTests } from "@/features/goals/queries";
import { testSchedule } from "@/features/goals/progress";
import { getOffseason } from "@/features/offseason/queries";
import { QuickFeedback } from "@/features/overview/quick-feedback";
import { PlanAutoStart } from "@/features/plan/plan-auto-start";
import { PlannedSessionCard } from "@/features/plan/planned-session";
import { Info } from "@/features/ui/info";
import { autoStartStatus, getPlannedExercises, getWeekPlan } from "@/features/plan/queries";
import { SessionCard, hintText } from "@/features/sessions/session-card";
import { computeMetricsFor } from "@/features/today/metrics";
import { suggestRoutine } from "@/features/today/routines";
import { dayContent } from "@/features/today/day-content";
import { DayContentCard } from "@/features/today/day-content-card";
import { ROUTINES } from "@/features/today/routines";
import { pickTip, type Tip } from "@/features/today/tip";
import { getWeek } from "@/features/week/queries";
import { formatLongDate, userToday, zonedParts } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { Translate } from "@/lib/i18n/translate";

export const metadata: Metadata = { title: "Heute" };
// Der Text des Rückblicks entsteht beim ersten Öffnen (KI).
// Server Actions dieser Seite (Wochenplan mit KI) dürfen länger laufen.
export const maxDuration = 300;

function tipText(tip: Tip, t: Translate): string {
  switch (tip.code) {
    case "feedback_open":
      return t("today2.tips.feedback_open", { count: tip.count });
    case "stress_high":
      return t(`today2.tips.${tip.code}`, { percent: tip.percent });
    case "week_hint":
      return tip.hint.code === "weekly_load_increase"
        ? t("week.hints.weekly_load_increase", { percent: tip.hint.percent })
        : t("week.hints.no_rest_day");
    default:
      return t(`today2.tips.${tip.code}`);
  }
}

/**
 * Start – „Was mache ich heute?“ (docs/MASSNAHMEN.md 4.1): Home und Heute in einem Bildschirm.
 * Oben Status und Freigabe, dann der Tag mit Plan, darunter Load, Woche und Rückblick.
 * Verläufe stehen unter Ziel → Progress.
 */
export default async function StartPage() {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const today = userToday(user.timezone);
  const metrics = await computeMetricsFor(user.id, today, today);
  const monday = mondayOf(today);
  const [week, status, { goal, frame }, { tests }, plan, off] = await Promise.all([
    getWeek(user.id, monday, today, metrics),
    getCheckinStatus(user.id, today),
    getGoal(user.id),
    getGoalWithTests(user.id),
    getWeekPlan(user.id, monday),
    createClient().then((sb) => getOffseason(sb, user.id, today)),
  ]);
  const supabase = await createClient();
  // Rückblick: sonntags die laufende Woche, montags die Vorwoche, am 1.–3. der Vormonat.
  const weekday = weekdayOf(today);
  const reviewWeek = weekday === 0 ? monday : weekday === 1 ? addDays(monday, -7) : null;
  const reviewMonth = Number(today.slice(8, 10)) <= 3 ? previousMonthStart(today) : null;
  const briefing = briefingWeeks(today);
  const [consistency, weekReview, monthReview, { data: texts }, briefingPlan] = await Promise.all([
    getConsistency(supabase, user.id, today),
    reviewWeek ? getReviewData(supabase, user.id, "week", reviewWeek, today) : Promise.resolve(null),
    reviewMonth ? getReviewData(supabase, user.id, "month", reviewMonth, today) : Promise.resolve(null),
    supabase
      .from("reviews")
      .select("kind, period_start, text")
      .eq("user_id", user.id)
      .in("period_start", [reviewWeek, reviewMonth].filter((x): x is string => Boolean(x))),
    briefing && (goal || off) ? getWeekPlan(user.id, briefing.week) : Promise.resolve(null),
  ]);
  const cachedText = (kind: string, from: string | null) => (texts ?? []).find((r) => r.kind === kind && r.period_start === from)?.text ?? null;
  // Wochenplan gibt es mit Ziel – in der Off-Season auch ohne.
  const planned = Boolean(goal || off);
  // Sonntags-Briefing (C1): sonntags die kommende, montags die laufende Woche – bis bestätigt.
  const showBriefing = Boolean(briefing && weekReview && planned && !briefingPlan?.confirmedAt);
  const briefingWeek = showBriefing && briefing ? (briefing.week === monday ? week : await getWeek(user.id, briefing.week, today, null)) : null;

  const isPlan = (s: { planned_by: string }) => s.planned_by === "ai" || s.planned_by === "rules";
  const dayRows = week.days.find((d) => d.date === today)?.sessions ?? [];
  // Nach dem Check-in gestrichene Vorschläge (tägliche Anpassung).
  const removedToday = dayRows.filter((s) => s.status === "cancelled" && isPlan(s));
  const dayAll = dayRows
    .filter((s) => s.status !== "cancelled")
    .sort((a, b) => (a.start_time ?? "99").localeCompare(b.start_time ?? "99"));
  // Vorschläge aus dem Wochenplan stehen in eigenen Karten mit Übungen.
  const planToday = planned ? dayAll.filter(isPlan) : [];
  const todaySessions = dayAll.filter((s) => !planToday.includes(s));
  const exercises = await getPlannedExercises(planToday.map((s) => s.id));
  const nowTime = zonedParts(new Date(), user.timezone).time;
  const openFeedback = week.days
    .flatMap((d) => d.sessions)
    .filter((s) => s.feedbackDue && (s.date < today || !s.start_time || s.start_time.slice(0, 5) <= nowTime))
    .filter((s) => !planToday.includes(s));
  // Unter „Dein Tag“ nur heutiges Feedback; ältere offene Einheiten nennt der Tipp (→ Erfassen).
  const openToday = openFeedback.filter((s) => s.date === today);
  const openIds = new Set(openToday.map((s) => s.id));
  const matchDates = week.days.flatMap((d) => d.sessions).filter((s) => s.type === "match" && s.status !== "cancelled").map((s) => s.date);
  const md = matchdayContext(today, matchDates);
  // Erholung (Off-Season), Entlastung oder Taper (Saisonplan): keine Hinweise auf „mehr Reize“.
  const seasonW = off ? null : await getSeasonWeek(supabase, user.id, today);
  // Pause und Rückkehr-Woche (2.7); in der Woche nach einer Pause inaktiv? → Hinweis.
  await ensureFixtures(supabase, user.id, today, addDays(today, 10));
  const fixtureCount = (from: string, to: string) =>
    supabase.from("sessions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_fixture", true).neq("status", "cancelled").gte("date", from).lte("date", to);
  const [absences, { count: recentCheckins }, { count: recentDone }, { count: olderCheckins }, { count: last10 }, { count: next10 }, { count: everFixtures }, phases] = await Promise.all([
    getAbsences(supabase, user.id, today, today),
    supabase.from("checkins").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("date", addDays(today, -7)),
    supabase
      .from("sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "done")
      .gte("date", addDays(today, -7)),
    // Nur wer schon länger dabei ist, bekommt den Hinweis (nicht direkt nach dem Einstieg).
    supabase.from("checkins").select("id", { count: "exact", head: true }).eq("user_id", user.id).lt("date", addDays(today, -7)),
    fixtureCount(addDays(today, -10), addDays(today, -1)),
    fixtureCount(today, addDays(today, 10)),
    supabase.from("sessions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_fixture", true),
    getSeasonPhases(supabase, user.id),
  ]);
  const absence = absences.find((a) => absenceOn([a], today)) ?? null;
  const comeback = absence ? null : comebackDay(absences, today);
  const inactive = !absence && comeback == null && (recentCheckins ?? 0) === 0 && (recentDone ?? 0) === 0 && (olderCheckins ?? 0) > 0;
  // Season-Wechsel vorschlagen (4.7).
  const seasonsPlanned = phases.filter((p) => p.kind === "season");
  const suggestion = modeSuggestion({
    offseason: Boolean(off),
    absent: absence != null,
    fixturesLast10: last10 ?? 0,
    fixturesNext10: next10 ?? 0,
    hadFixtures: (everFixtures ?? 0) > 0,
    seasonWeek: seasonWeek(phases, today),
    seasonEnded: seasonsPlanned.length > 0 && seasonsPlanned.every((p) => p.endsOn != null && p.endsOn < today),
  });
  const restPhase =
    absence != null ||
    comeback != null ||
    (off ? offseasonWeek(off.phase, today).block === "recover" || offseasonWeek(off.phase, today).deload : Boolean(seasonW?.deload || seasonW?.taper));
  const routine = suggestRoutine({
    goalType: goal?.type ?? null,
    light: metrics.light,
    md,
    hasFixtureToday: todaySessions.some((s) => s.is_fixture),
    equipment: frame?.equipment ?? [],
  });
  // Jeder Tag hat einen Inhalt – auch ohne Zusatzeinheit im Plan (docs/MASSNAHMEN.md 2.1).
  const matchToday = todaySessions.find((s) => s.type === "match");
  const content = dayContent({
    md,
    light: metrics.light,
    matchStart: matchToday?.start_time?.slice(0, 5) ?? null,
    hasMatchToday: Boolean(matchToday),
    hasTrainingToday: todaySessions.some((s) => s.type === "training"),
    now: nowTime,
    restPhase,
    compensation: needsCompensation(week.matches.find((m) => m.date === addDays(today, -1))?.minutes),
  });
  // Freigabe heute aus Ampel und Anpassungen (docs/MASSNAHMEN.md 1.5).
  const release = releaseToday(
    metrics.light,
    status.morning,
    dayRows.filter((s) => s.adjusted_on === today && s.adjustment).map((s) => s.adjustment as AdjustReason),
  );
  // Sprint-Dosis (S1): fehlt diese Woche ein Sprintreiz und passt heute (grün, schmerzfrei, nicht
  // rund ums Spiel, kein Fußball heute, keine Sprint-Einheit im Plan), kommt eine kurze Einheit dazu.
  const sprintToday =
    planned &&
    week.sprint.missing > 0 &&
    metrics.light === "green" &&
    metrics.painSpots.every((p) => p.level === "note") &&
    !restPhase &&
    md.daysToNext !== 0 &&
    md.daysToNext !== 1 &&
    md.daysSinceLast !== 0 &&
    md.daysSinceLast !== 1 &&
    !todaySessions.some((s) => s.is_fixture) &&
    !planToday.some((s) => s.focus?.includes("sprint"))
      ? ROUTINES.sprint_dose
      : null;
  const tip = pickTip({
    metrics,
    // Heutiges Feedback steht schon direkt unter „Dein Tag“ – der Tipp nennt nur ältere.
    openFeedback: openFeedback.filter((s) => s.date < today).length,
    weekHints: week.hints,
    testDueInDays: testSchedule(tests, today).daysUntil,
    corridor: corridorHint(week.corridor, restPhase),
  });

  return (
    <section className="flex flex-col gap-6">
      <div>
        <p className="eyebrow">{formatLongDate(today)}</p>
        <h1 className="text-4xl font-bold">{t("today.greeting", { name: user.name })}</h1>
      </div>

      <StatusCard metrics={metrics} release={release} hasCheckin={status.morning} t={t} />

      {showBriefing && briefingWeek && weekReview && (
        <BriefingCard week={briefingWeek} plan={briefingPlan} review={weekReview} reviewText={cachedText("week", reviewWeek)} today={today} t={t} />
      )}

      {todaySessions.length > 0 && !absence && (
        <div className="flex flex-col gap-2">
          <h2 className="eyebrow">{t("today2.schedule")}</h2>
          {todaySessions
            .filter((s) => !openIds.has(s.id))
            .map((s) => (
              <SessionCard key={s.id} session={s} hints={s.hints} feedbackDue={s.feedbackDue} t={t} />
            ))}
          {openToday.map((s) => (
            <QuickFeedback
              key={s.id}
              sessionId={s.id}
              isMatch={s.type === "match"}
              title={t(`sessionTypes.${s.type}`)}
              meta={[s.start_time?.slice(0, 5), t("common.minutes", { value: s.duration_min })].filter(Boolean).join(" · ")}
            />
          ))}
        </div>
      )}

      {absence && <AbsenceCard absence={absence} t={t} />}

      {suggestion && <ModeSuggestionCard kind={suggestion} />}

      {inactive && (
        <div className="card flex flex-col gap-2">
          <span className="eyebrow text-xs">{t("absence.inactiveTitle")}</span>
          <p className="text-sm">{t("absence.inactiveText")}</p>
          <AbsenceSheet today={today} label={t("absence.open")} variant="button" />
        </div>
      )}

      {comeback != null && (
        <div className="flex items-center gap-1.5 text-sm">
          <span className="font-display font-semibold uppercase tracking-wide">{t("absence.comeback", { day: comeback })}</span>
          <Info title={t("absence.comeback", { day: comeback })}>
            <p>{t("absence.comebackInfo")}</p>
          </Info>
        </div>
      )}

      {planned && !absence && (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <h2 className="eyebrow">{t("plan.today")}</h2>
            {plan?.status === "ready" && (
              <Link href="/week" className="text-sm text-muted hover:text-foreground">
                {t("plan.week")} →
              </Link>
            )}
          </div>
          {!plan || plan.status !== "ready" ? (
            <PlanAutoStart weekStart={monday} status={autoStartStatus(plan)} />
          ) : planToday.length > 0 ? (
            planToday.map((s) => <PlannedSessionCard key={s.id} session={s} exercises={exercises[s.id] ?? []} today={today} t={t} />)
          ) : (
            <DayContentCard content={content} t={t} />
          )}
          {removedToday.map((s) => (
            <div key={s.id} className="flex items-center gap-1.5 text-sm text-muted">
              <span className="line-through">{s.title ?? t(`sessionTypes.${s.type}`)}</span>
              <Info title={t("plan.adjust.removedShort")}>
                <p>{s.adjustment && s.adjusted_on === today ? t(`plan.adjust.why.${s.adjustment}`) : t("plan.choices.dropped")}</p>
              </Info>
            </div>
          ))}
        </div>
      )}

      {sprintToday && (
        <div className="card flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <span className="eyebrow text-xs">{t("sprint.cardTitle")} · {t("sprint.value", { count: week.sprint.count, target: week.sprint.target })}</span>
              <p className="text-sm">{t("sprint.missingTip")}</p>
            </div>
            <Info title={t("sprint.title")}>
              <p>{t("sprint.info")}</p>
              <p>{t("sprint.cardWhy")}</p>
            </Info>
          </div>
          <Link href={`/today/routine/${sprintToday.key}`} className="btn-secondary text-center">
            {t("training.start")} · {t("today2.minutes", { value: sprintToday.minutes })}
          </Link>
        </div>
      )}

      {!planned && !routine && <DayContentCard content={content} t={t} />}

      {!planned && routine && (
        <div className="flex flex-col gap-2">
          <h2 className="eyebrow">{t("today2.suggestionNoGoal")}</h2>
          <div className="card flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <p className="font-display text-2xl font-semibold leading-tight">{t(`routines.titles.${routine.key}`)}</p>
                <p className="text-sm text-muted">{t("today2.minutes", { value: routine.minutes })}</p>
              </div>
              <Info title={t(`routines.titles.${routine.key}`)}>
                <p>{t(`today2.routineWhy.${routine.key}`)}</p>
              </Info>
            </div>
            <Link href={`/today/routine/${routine.key}`} className="btn-primary text-center">
              {t("training.start")}
            </Link>
          </div>
          <div className="flex items-center gap-1.5">
            <Link href="/goals" className="text-sm underline underline-offset-4">
              {t("plan.goalCta")}
            </Link>
            <Info title={t("plan.goalCta")}>
              <p>{t("plan.noGoal")}</p>
            </Info>
          </div>
        </div>
      )}

      {(tip || todaySessions.some((s) => s.hints.length > 0)) && (
        <div className="flex flex-col gap-2 border-l-2 border-line pl-3">
          <h2 className="eyebrow">{t("today2.tip")}</h2>
          {tip && <p className="text-sm">{tipText(tip, t)}</p>}
          {tip?.code === "feedback_open" && (
            <Link href="/log" className="self-start text-sm underline underline-offset-4">
              {t("today2.toLog")}
            </Link>
          )}
          {todaySessions.flatMap((s) => s.hints).length > 0 && (
            <p className="text-xs text-muted">{hintText(todaySessions.flatMap((s) => s.hints)[0], t)}</p>
          )}
        </div>
      )}

      <LoadCorridor acwr={metrics.acwr} zone={loadZone(metrics.acwr)} title={t("corridor.title")} t={t} estimated={baselineActive(user.baselineUntil, today)} />

      {(consistency.streak > 0 || consistency.rate != null) && (
        <div className="flex items-center justify-between gap-2 border-y border-line py-2.5 text-sm">
          <span>
            {[
              consistency.streak > 0 ? t("home.streak", { days: consistency.streak }) : null,
              consistency.rate != null ? t("home.rate", { value: consistency.rate }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <Info title={t("home.consistencyTitle")}>
            <p>{t("home.consistencyInfo")}</p>
          </Info>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <h2 className="eyebrow">{t("home.weekTitle")}</h2>
        <WeekStrip week={week} today={today} t={t} />
      </div>

      <PainList spots={metrics.painSpots} t={t} />

      {!showBriefing && weekReview && <ReviewCard data={weekReview} text={cachedText("week", reviewWeek)} t={t} />}
      {monthReview && <ReviewCard data={monthReview} text={cachedText("month", reviewMonth)} t={t} />}
    </section>
  );
}
