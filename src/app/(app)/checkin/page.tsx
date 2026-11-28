import type { Metadata } from "next";
import { getCurrentUser } from "@/features/auth/session";
import { MorningForm } from "@/features/checkin/morning-form";
import { getMorningFormData } from "@/features/checkin/queries";
import { userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Check-in" };
// Nach dem Speichern passt die App den heutigen Plan an (KI im Hintergrund).
export const maxDuration = 120;

export default async function CheckinPage() {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const { values, existing, measuresPulse, fromHealth } = await getMorningFormData(user.id, userToday(user.timezone));

  return (
    <section className="flex flex-col gap-6">
      <p className="eyebrow">
        {t("checkin.title")}
        {existing && ` · ${t("checkin.editing")}`}
      </p>
      <MorningForm initial={values} measuresPulse={measuresPulse} pulseFromHealth={fromHealth.restingHr} />
    </section>
  );
}
