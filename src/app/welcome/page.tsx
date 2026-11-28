import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/session";
import { OnboardingFlow } from "@/features/onboarding/onboarding-flow";
import { hasHealthConsent } from "@/features/privacy/consent";
import { Brand } from "@/features/shell/brand";
import { vapidConfig } from "@/lib/env.server";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Willkommen" };

/** Geführter Einstieg für neue Konten (docs/MASSNAHMEN.md 4.6). */
export default async function WelcomePage() {
  const user = await getCurrentUser();
  if (!(await hasHealthConsent(user.id))) redirect("/consent");
  if (user.onboarded) redirect("/");
  const t = getT(user.locale);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-6 px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <Brand />
      <p className="text-sm text-muted">{t("onboarding.intro", { name: user.name })}</p>
      <OnboardingFlow publicKey={vapidConfig()?.publicKey ?? null} />
    </main>
  );
}
