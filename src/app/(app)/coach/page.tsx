import type { Metadata } from "next";
import { getCurrentUser } from "@/features/auth/session";
import { CoachStart } from "@/features/coach/coach-start";
import { hasAnthropicKey } from "@/lib/env.server";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Coach" };

/** Coach › Chat: Fragen stellen oder das heutige Training anpassen lassen. */
export default async function CoachPage() {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-4xl font-bold">{t("nav.sections.coach")}</h1>
        {hasAnthropicKey() && <p className="mt-1 text-sm text-muted">{t("coach.intro")}</p>}
      </div>
      <CoachStart enabled={hasAnthropicKey()} />
    </section>
  );
}
