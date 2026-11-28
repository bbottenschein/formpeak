import type { Metadata } from "next";
import { getCurrentUser } from "@/features/auth/session";
import { ReportsSwitch } from "@/features/review/reports-switch";
import { SeasonReportView } from "@/features/value/season-report";
import { getSeasonReport } from "@/features/value/queries";
import { userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Saisonbericht" };

/** Saisonbericht (docs/MASSNAHMEN.md 3.4). */
export default async function ReportPage() {
  const user = await getCurrentUser();
  const today = userToday(user.timezone);
  const report = await getSeasonReport(await createClient(), user.id, today);
  const t = getT(user.locale);
  return (
    <div className="flex flex-col gap-6">
      <div className="print:hidden">
        <ReportsSwitch active="season" t={t} />
      </div>
      <SeasonReportView report={report} t={t} />
    </div>
  );
}
