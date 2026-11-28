import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/session";
import { GoalForm } from "@/features/goals/goal-form";
import { getGoal } from "@/features/goals/queries";
import { emptyGoal } from "@/features/goals/schema";
import { Brand } from "@/features/shell/brand";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Dein Ziel" };

/** Letzter Schritt des Einstiegs: das Ziel – danach entsteht die erste Woche. */
export default async function WelcomeGoalPage() {
  const user = await getCurrentUser();
  if (!user.onboarded) redirect("/welcome");
  const { goal, frame } = await getGoal(user.id);
  if (goal) redirect("/");
  const t = getT(user.locale);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-6 px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <Brand />
      <p className="eyebrow">{t("onboarding.goalEyebrow")}</p>
      <GoalForm initial={emptyGoal(frame)} nextHref="/" />
    </main>
  );
}
