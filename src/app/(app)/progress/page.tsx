import type { Metadata } from "next";
import { getCurrentUser } from "@/features/auth/session";
import { ProgressTrends } from "@/features/goals/progress-trends";
import { getConsistency } from "@/features/review/queries";
import { computeTodayWithTrend } from "@/features/today/metrics";
import { Info } from "@/features/ui/info";
import { userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Trends" };

/** Fortschritt › Trends: Dranbleiben, Score, Load und Körpermaße über die Zeit. */
export default async function ProgressPage() {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const today = userToday(user.timezone);
  const supabase = await createClient();
  const [{ trend }, consistency] = await Promise.all([computeTodayWithTrend(user.id, today, 28), getConsistency(supabase, user.id, today)]);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-4xl font-bold">{t("nav.subs.trends")}</h1>
        <Info title={t("goalView.sectionProgress")}>
          <p>{t("goalView.progressInfo")}</p>
        </Info>
      </div>
      {consistency.rate != null && (
        <div className="flex items-center justify-between gap-2 border-y border-line py-2.5 text-sm">
          <span>{t("goalView.completion", { value: consistency.rate })}</span>
          <Info title={t("home.consistencyTitle")}>
            <p>{t("home.consistencyInfo")}</p>
          </Info>
        </div>
      )}
      <ProgressTrends userId={user.id} today={today} trend={trend} t={t} />
    </section>
  );
}
