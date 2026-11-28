import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/features/auth/session";
import { QuickFeedback } from "@/features/overview/quick-feedback";
import { SESSION_COLUMNS, type SessionRow } from "@/features/sessions/data";
import { formatLongDate, userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Feedback" };

/**
 * Feedback direkt aus der Push-Meldung (docs/MASSNAHMEN.md 4.3): nur diese eine Karte –
 * bei Spielen Minuten, Note und Anstrengung, sonst nur die Anstrengung. Danach zurück zum Start.
 */
export default async function FeedbackPage({ params }: PageProps<"/feedback/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const supabase = await createClient();
  const { data } = await supabase.from("sessions").select(SESSION_COLUMNS).eq("id", id).eq("user_id", user.id).maybeSingle();
  const s = data as SessionRow | null;
  if (!s || s.status === "cancelled" || s.date > userToday(user.timezone)) notFound();

  return (
    <section className="flex flex-col gap-6">
      <div>
        <p className="eyebrow">{formatLongDate(s.date)}</p>
        <h1 className="text-4xl font-bold">{t("feedbackPage.title")}</h1>
      </div>
      {s.status === "done" ? (
        <p className="text-sm text-muted">{t("feedbackPage.alreadyDone")}</p>
      ) : (
        <QuickFeedback
          sessionId={s.id}
          isMatch={s.type === "match"}
          title={s.title ?? t(`sessionTypes.${s.type}`)}
          meta={[s.start_time?.slice(0, 5), t("common.minutes", { value: s.duration_min })].filter(Boolean).join(" · ")}
          doneHref="/"
        />
      )}
      <Link href="/" className="btn-secondary text-center">
        {t("feedbackPage.toStart")}
      </Link>
    </section>
  );
}
