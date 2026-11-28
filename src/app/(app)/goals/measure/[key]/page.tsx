import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/features/auth/session";
import { getGoalWithTests } from "@/features/goals/queries";
import { SELF_TESTS } from "@/features/goals/tests";
import { isVideoTest } from "@/features/goals/video-measure";
import { VideoMeasureFlow } from "@/features/goals/video-measure-flow";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Messen" };

/** Referenztest per Video messen (docs/MASSNAHMEN.md B1). */
export default async function MeasurePage({ params }: PageProps<"/goals/measure/[key]">) {
  const { key } = await params;
  if (!isVideoTest(key)) notFound();
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const { tests } = await getGoalWithTests(user.id);
  // Ergebnis landet im nächsten geplanten Test dieser Art (wie beim Eintragen von Hand).
  const next = tests
    .filter((x) => x.testKey === key && x.status === "planned")
    .sort((a, b) => (a.scheduledFor ?? "").localeCompare(b.scheduledFor ?? ""))[0];
  return (
    <section className="flex flex-col gap-6">
      <div>
        <p className="eyebrow">{t("measure.eyebrow")}</p>
        <h1 className="text-4xl font-bold">{t(`goal.tests.${key}.name`)}</h1>
      </div>
      <VideoMeasureFlow test={key} testId={next?.id ?? null} unit={SELF_TESTS[key].unit} />
    </section>
  );
}
